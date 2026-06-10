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
import { spawn } from "node:child_process"
import { join, resolve } from "pathe"
import { loadDiscordTypedConfig } from "@discord-typed/kit"
import { useLogger } from "discord-typed/logger"
import { loadEnv } from "../utils/env.ts"

const logger = useLogger("dev")

export const devCommand = defineCommand({
  meta: {
    name: "dev",
    description:
      "Run the bot in development mode — watches src/, auto-deploys slash commands to the dev guild on start.",
  },
  args: {
    cwd: { type: "string", description: "Working directory.", default: "." },
    envFile: {
      type: "string",
      description: "Env file to load via dotenvx.",
      default: ".env",
      alias: ["env-file"],
    },
    noDeploy: {
      type: "boolean",
      description:
        "Skip auto slash deploy on start (otherwise pushes to config.application.devGuildId).",
      default: false,
      alias: ["no-deploy"],
    },
  },
  async run({ args }) {
    const cwd = resolve(process.cwd(), args.cwd)
    loadEnv({ cwd, file: args.envFile })
    const { config, rootDir } = await loadDiscordTypedConfig({ cwd })
    const outDir = config.outDir ?? ".discord-typed"
    const absoluteOutDir = join(rootDir, outDir)

    if (!existsSync(absoluteOutDir)) {
      mkdirSync(absoluteOutDir, { recursive: true })
    }

    // Write a tiny bootstrap file the watcher can target.
    // Doing this (instead of `bun --watch -e "..."`) gives Bun a stable file
    // path to track and gives us source-map-friendly error traces.
    const bootstrapPath = join(absoluteOutDir, "dev-entry.mjs")
    const deployMode = args.noDeploy ? '"off"' : '"dev"'
    writeFileSync(
      bootstrapPath,
      `import { startApp } from "discord-typed/runtime"\nawait startApp({ deploy: ${deployMode}, rootDir: ${JSON.stringify(rootDir)} })\n`,
      "utf8",
    )

    logger.start(`Starting dev (bootstrap=${bootstrapPath})`)
    logger.info(`watching: ${join(rootDir, config.srcDir ?? "src")}`)
    if (!args.noDeploy && !config.application?.devGuildId) {
      logger.warn(
        "config.application.devGuildId not set — slash deploy will be skipped",
      )
    }

    // env is already loaded in-process (above); bun subprocess inherits it.
    const child = spawn("bun", ["--watch", bootstrapPath], {
      cwd: rootDir,
      stdio: "inherit",
      env: process.env,
    })

    child.on("exit", (code) => {
      logger.info(`dev process exited with code ${code ?? "?"}`)
      process.exit(code ?? 0)
    })

    const forward = (signal: NodeJS.Signals) => () => child.kill(signal)
    process.on("SIGINT", forward("SIGINT"))
    process.on("SIGTERM", forward("SIGTERM"))
  },
})
