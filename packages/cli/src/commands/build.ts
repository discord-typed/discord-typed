/*
 * discord-typed — modern, type-safe Discord framework
 * Copyright (C) 2026 naruko_hstk
 * Copyright (C) 2026 Anthropic, PBC
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import { defineCommand } from "citty"
import { existsSync, mkdirSync, writeFileSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { spawn } from "node:child_process"
import { createRequire } from "node:module"
import { join, relative, resolve } from "pathe"
import { glob } from "tinyglobby"
import { loadDiscordTypedConfig } from "@discord-typed/kit"
import { useLogger } from "discord-typed/logger"

const logger = useLogger("build")

export const buildCommand = defineCommand({
  meta: {
    name: "build",
    description:
      "Compile the bot to a single binary using `bun build --compile`.",
  },
  args: {
    cwd: { type: "string", description: "Working directory.", default: "." },
    target: {
      type: "string",
      description:
        "Bun --target (e.g. bun-linux-x64, bun-darwin-arm64, bun-windows-x64).",
      required: false,
    },
    minify: {
      type: "boolean",
      description: "Pass --minify to bun build.",
      default: true,
    },
    sourcemap: {
      type: "boolean",
      description: "Emit a sourcemap alongside the binary.",
      default: false,
    },
    output: {
      type: "string",
      description: "Output binary path. Default: <outDir>/bot",
      required: false,
    },
  },
  async run({ args }) {
    const cwd = resolve(process.cwd(), args.cwd)
    const { config, rootDir } = await loadDiscordTypedConfig({ cwd })
    const outDir = config.outDir ?? ".discord-typed"
    const absoluteOutDir = join(rootDir, outDir)

    if (!existsSync(absoluteOutDir)) {
      mkdirSync(absoluteOutDir, { recursive: true })
    }

    // Scan src/ for every loader-target file and generate a manifest entry
    // with STATIC imports. `bun build --compile` only bundles what it can
    // statically see — runtime dynamic imports (the dev loaders) would
    // produce a broken binary that can't find user modules.
    const srcDir = config.srcDir ?? "src"
    const absoluteSourceDir = join(rootDir, srcDir)
    const bootstrapPath = join(absoluteOutDir, "prod-entry.mjs")
    // GPL §6: every binary we help produce must point recipients at the
    // corresponding source. Detect the installed framework version so the
    // URL resolves to the exact published release the binary was built
    // against (npm version → git tag).
    const frameworkSourceUrl = await detectFrameworkSourceUrl(rootDir)
    const manifestSource = await generateManifestEntry(
      absoluteSourceDir,
      bootstrapPath,
      frameworkSourceUrl,
    )
    writeFileSync(bootstrapPath, manifestSource, "utf8")

    const output = args.output ?? join(absoluteOutDir, "bot")
    const bunArgs = ["build", "--compile", "--outfile", output, bootstrapPath]
    if (args.minify) bunArgs.push("--minify")
    if (args.sourcemap) bunArgs.push("--sourcemap")
    if (args.target) bunArgs.push("--target", args.target)

    // Production binaries don't need template-download deps. giget gets pulled in
    // transitively via c12 (optional `extends` remote loading) — mark external
    // so bun doesn't choke on node-fetch-native CJS/ESM interop.
    const alwaysExternal = ["giget", "node-fetch-native"]
    for (const dep of alwaysExternal) {
      bunArgs.push("--external", dep)
    }

    logger.start(`bun ${bunArgs.join(" ")}`)
    logger.info(
      "Note: WASM modules (e.g. PGlite) need either the base64-embedded bundle " +
        "or `with { type: 'file' }` import attributes — see docs.",
    )

    const child = spawn("bun", bunArgs, {
      cwd: rootDir,
      stdio: "inherit",
      env: process.env,
    })

    child.on("exit", (code) => {
      if (code === 0) {
        logger.success(`Built → ${output}`)
      } else {
        logger.error(`bun build exited with code ${code ?? "?"}`)
      }
      process.exit(code ?? 0)
    })
  },
})

// ──────────────────────── framework version detection ────────────────────────

const REPO_BASE_URL = "https://github.com/discord-typed/discord-typed"

/**
 * Locate the `discord-typed` package the user's bot is built against and
 * produce the canonical "tree at the matching git tag" URL. Falls back to
 * the bare repo URL if version detection fails — that's still enough for
 * GPL §6 because the source is reachable, just not pinned.
 */
async function detectFrameworkSourceUrl(rootDir: string): Promise<string> {
  try {
    const require = createRequire(join(rootDir, "package.json"))
    const pkgPath = require.resolve("discord-typed/package.json")
    const pkg = JSON.parse(await readFile(pkgPath, "utf8")) as {
      version?: string
    }
    if (pkg.version) return `${REPO_BASE_URL}/tree/v${pkg.version}`
  } catch {
    // Resolution failed — workspace dev, broken install, or pre-publish
    // state. Fall through to the bare URL.
  }
  return REPO_BASE_URL
}

// ──────────────────────────── manifest generator ────────────────────────────

/**
 * Walk every loader directory under `src/` and emit a JS file with static
 * imports for each module. The compiled binary loads its definitions from
 * the in-memory manifest instead of doing filesystem scans at runtime.
 */
async function generateManifestEntry(
  srcDir: string,
  outputPath: string,
  frameworkSourceUrl: string,
): Promise<string> {
  const imports: string[] = []
  const commandFiles: string[] = []
  const componentNames: string[] = []
  const modalNames: string[] = []
  const middlewareNames: string[] = []
  const cronNames: string[] = []
  const eventNames: string[] = []
  let identifierCounter = 0
  const nextId = (prefix: string): string =>
    `__${prefix}_${identifierCounter++}`

  const toRelative = (absolute: string): string => {
    let path = relative(join(outputPath, ".."), absolute)
    if (!path.startsWith(".")) path = `./${path}`
    return path
  }

  const importDefault = (absolute: string, prefix: string): string => {
    const identifier = nextId(prefix)
    imports.push(
      `import ${identifier} from ${JSON.stringify(toRelative(absolute))}`,
    )
    return identifier
  }

  // ── bot.ts ──
  const botCandidates = [".ts", ".mts", ".js", ".mjs"].map((extension) =>
    join(srcDir, `bot${extension}`),
  )
  const botFile = botCandidates.find((path) => existsSync(path))
  if (!botFile) throw new Error(`No bot.ts found in ${srcDir}/`)
  const botIdentifier = importDefault(botFile, "bot")

  // ── commands/ ──
  const commandsDir = join(srcDir, "commands")
  if (existsSync(commandsDir)) {
    const files = await glob("**/*.{ts,mts,js,mjs}", {
      cwd: commandsDir,
      ignore: ["**/_*"],
      absolute: true,
    })
    for (const absolute of files) {
      const identifier = importDefault(absolute, "cmd")
      const relativeToCommandsDir = relative(commandsDir, absolute)
      commandFiles.push(
        `  { relativePath: ${JSON.stringify(relativeToCommandsDir)}, definition: ${identifier} }`,
      )
    }
  }

  // ── components / modals / middlewares / crons / events ──
  for (const [folder, names, prefix] of [
    ["components", componentNames, "component"],
    ["modals", modalNames, "modal"],
    ["middlewares", middlewareNames, "middleware"],
    ["crons", cronNames, "cron"],
    ["events", eventNames, "event"],
  ] as const) {
    const directory = join(srcDir, folder)
    if (!existsSync(directory)) continue
    const files = await glob("**/*.{ts,mts,js,mjs}", {
      cwd: directory,
      ignore: ["**/_*"],
      absolute: true,
    })
    for (const absolute of files) {
      names.push(importDefault(absolute, prefix))
    }
  }

  return [
    "// Generated by `discord-typed build` — do not edit.",
    ...imports,
    'import { startCompiledApp } from "discord-typed/runtime"',
    "",
    `await startCompiledApp({`,
    `  bot: ${botIdentifier},`,
    `  commandFiles: [`,
    ...commandFiles.map((line) => `  ${line},`),
    `  ],`,
    `  components: [${componentNames.join(", ")}],`,
    `  modals: [${modalNames.join(", ")}],`,
    `  middlewares: [${middlewareNames.join(", ")}],`,
    `  crons: [${cronNames.join(", ")}],`,
    `  events: [${eventNames.join(", ")}],`,
    `}, {`,
    `  rootDir: ${JSON.stringify(join(outputPath, "..", ".."))},`,
    `  deploy: "off",`,
    `  frameworkSourceUrl: ${JSON.stringify(frameworkSourceUrl)},`,
    `})`,
    "",
  ].join("\n")
}
