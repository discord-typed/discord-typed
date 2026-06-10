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

import { existsSync, statSync } from "node:fs"
import { basename, dirname, join, relative } from "pathe"
import { glob } from "tinyglobby"
import { useLogger } from "../logger/index.ts"
import type { CommandDefinition, SubcommandDefinition } from "../types.ts"

const logger = useLogger("commands")

/**
 * After loading, each command sits inside a ResolvedCommand record so the
 * dispatcher and slash-sync can see both the parent definition and any
 * subcommands attached via folder convention.
 */
export interface ResolvedCommand {
  definition: CommandDefinition
  /** Subcommands keyed by name (undefined when the command has none). */
  subs?: Map<string, SubcommandDefinition>
}

export interface LoadedCommands {
  /** Slash + Both records, keyed by command name. */
  slash: Map<string, ResolvedCommand>
  /** Message + Both records, keyed by command name AND each alias. */
  message: Map<string, ResolvedCommand>
  /** All resolved commands in load order — primarily for /help generation. */
  all: ResolvedCommand[]
}

interface CommandFile {
  absolute: string
  /** Path under commands/, e.g. "ping.ts" or "admin/user.ts". */
  relativePath: string
  /** Path segments without extension, e.g. ["admin", "user"]. */
  segments: string[]
}

export async function loadCommands(
  rootDir: string,
  srcDir: string,
): Promise<LoadedCommands> {
  const commandsDir = join(rootDir, srcDir, "commands")
  const result: LoadedCommands = {
    slash: new Map(),
    message: new Map(),
    all: [],
  }

  if (!existsSync(commandsDir)) {
    logger.debug(`No commands/ directory at ${commandsDir}`)
    return result
  }

  const allFiles = await glob("**/*.{ts,mts,js,mjs}", {
    cwd: commandsDir,
    ignore: ["**/_*"],
    absolute: true,
  })

  const entries: CommandFile[] = allFiles.map((absolute) => {
    const relativePath = relative(commandsDir, absolute)
    return {
      absolute,
      relativePath,
      segments: relativePath.replace(/\.(ts|mts|js|mjs)$/, "").split(/[\\/]/),
    }
  })

  // ── Classify every file into one of three roles ────────────────────
  //   topLevel    : commands/<X>.ts            (no folder sibling)
  //   parent      : commands/<X>.ts            (with commands/<X>/ folder sibling)
  //   inCategory  : commands/<C>/<Y>.ts        (where <C>.ts does not exist)
  //   parentInCat : commands/<C>/<Y>.ts        (with commands/<C>/<Y>/ folder sibling)
  //   sub         : commands/<P>/<S>.ts        (where <P>.ts sibling exists)
  //   subInCat    : commands/<C>/<P>/<S>.ts    (where <C>/<P>.ts sibling exists)
  //   subCategory : commands/<C>/<X>/<Y>.ts    (where <C>/<X>.ts does NOT exist) → ERROR

  for (const entry of entries) {
    const depth = entry.segments.length

    if (depth > 3) {
      throw new Error(
        `commands/${entry.relativePath}: maximum nesting depth is 3 ` +
          `(commands/<category>/<parent>/<sub>.ts). Got depth ${depth}.`,
      )
    }
  }

  // Build a fast lookup: which folders represent "is parent of this command"?
  // A folder at <commandsDir>/<...>/<X>/ is a sub-folder iff the file
  // <commandsDir>/<...>/<X>.{ts,mts,js,mjs} also exists.
  const subFolderOwners = new Map<string, CommandFile>()
  for (const entry of entries) {
    const folderPath = join(commandsDir, ...entry.segments)
    if (existsSync(folderPath) && statSync(folderPath).isDirectory()) {
      // Sibling folder of the same name exists → this command is a parent.
      subFolderOwners.set(folderPath, entry)
    }
  }

  // Now process files.
  for (const entry of entries) {
    const depth = entry.segments.length
    const fullPathNoExtension = join(commandsDir, ...entry.segments)
    const parentDir = dirname(entry.absolute)

    if (depth === 3) {
      // Must be a sub of commands/<C>/<P>.ts → parent .ts at parentDir.ext
      const parentFile = subFolderOwners.get(parentDir)
      if (!parentFile) {
        throw new Error(
          `commands/${entry.relativePath}: subcategories are not supported. ` +
            `Either move this file up to commands/${entry.segments[0]}/, ` +
            `or create commands/${entry.segments[0]}/${entry.segments[1]}.ts ` +
            `to declare /${entry.segments[1]} as a parent command.`,
        )
      }
      // depth-3 = sub of parentFile. Handled in the sub-loading loop below.
      continue
    }

    if (depth === 2 && subFolderOwners.has(fullPathNoExtension)) {
      // This is a parent meta file (depth 2, has folder sibling).
      await loadParentWithSubs(entry, commandsDir, result)
      continue
    }

    if (depth === 1 && subFolderOwners.has(fullPathNoExtension)) {
      // Top-level parent (depth 1, has folder sibling).
      await loadParentWithSubs(entry, commandsDir, result)
      continue
    }

    if (depth === 2) {
      // commands/<C>/<Y>.ts where Y is a standalone command in category C.
      // Make sure C.ts doesn't exist (would mean Y is a sub, handled separately).
      const categoryFile = join(commandsDir, `${entry.segments[0]}.ts`)
      const categoryFileMjs = categoryFile.replace(/\.ts$/, ".mjs")
      const categoryFileJs = categoryFile.replace(/\.ts$/, ".js")
      const categoryFileMts = categoryFile.replace(/\.ts$/, ".mts")
      if (
        existsSync(categoryFile) ||
        existsSync(categoryFileMjs) ||
        existsSync(categoryFileJs) ||
        existsSync(categoryFileMts)
      ) {
        // Y.ts is actually a sub of /<C>. Load via parent path.
        continue // Will be picked up when we process the parent.
      }
      await loadStandaloneCommand(entry, entry.segments[0], result)
      continue
    }

    // depth === 1, no folder sibling → top-level standalone command.
    await loadStandaloneCommand(entry, undefined, result)
  }

  logger.info(
    `Loaded ${result.all.length} command(s) — slash=${result.slash.size}, message keys=${result.message.size}`,
  )
  return result
}

async function loadStandaloneCommand(
  entry: CommandFile,
  category: string | undefined,
  out: LoadedCommands,
): Promise<void> {
  const module_ = (await import(entry.absolute)) as {
    default?: CommandDefinition
  }
  const definition = module_.default
  if (
    !definition ||
    typeof definition !== "object" ||
    !("type" in definition)
  ) {
    logger.warn(
      `commands/${entry.relativePath}: missing default export from defineCommand(); skipping`,
    )
    return
  }

  // Standalone commands need execute.
  if (!definition.execute) {
    logger.warn(
      `commands/${entry.relativePath}: missing execute() — if you meant this to be a parent with subs, create a folder commands/.../${definition.name}/`,
    )
    return
  }

  if (category && !definition.category) {
    ;(definition as { category?: string }).category = category
  }

  warnIfFilenameMismatch(entry, definition.name)
  register({ definition }, out, entry.relativePath)
}

async function loadParentWithSubs(
  parentEntry: CommandFile,
  commandsDir: string,
  out: LoadedCommands,
): Promise<void> {
  const module_ = (await import(parentEntry.absolute)) as {
    default?: CommandDefinition
  }
  const definition = module_.default
  if (
    !definition ||
    typeof definition !== "object" ||
    !("type" in definition)
  ) {
    logger.warn(
      `commands/${parentEntry.relativePath}: missing default export; skipping (parent meta file)`,
    )
    return
  }

  if (definition.execute) {
    throw new Error(
      `commands/${parentEntry.relativePath}: parent command (folder sibling exists) cannot have execute(). ` +
        `Move that logic into a subcommand file under the matching folder.`,
    )
  }

  // Auto-inject category for parentInCategory case (depth=2 with folder).
  if (parentEntry.segments.length === 2 && !definition.category) {
    ;(definition as { category?: string }).category = parentEntry.segments[0]
  }

  warnIfFilenameMismatch(parentEntry, definition.name)

  // Scan the sub folder.
  const subDir = join(commandsDir, ...parentEntry.segments)
  const subFiles = await glob("*.{ts,mts,js,mjs}", {
    cwd: subDir,
    ignore: ["_*"],
    absolute: true,
  })

  const subs = new Map<string, SubcommandDefinition>()
  for (const subAbs of subFiles) {
    const subRelativePath = relative(commandsDir, subAbs)
    const subModule = (await import(subAbs)) as {
      default?: SubcommandDefinition
    }
    const subDefinition = subModule.default
    if (
      !subDefinition ||
      typeof subDefinition !== "object" ||
      typeof subDefinition.execute !== "function"
    ) {
      logger.warn(
        `commands/${subRelativePath}: missing default export from defineSubcommand(); skipping`,
      )
      continue
    }
    if (subs.has(subDefinition.name)) {
      throw new Error(
        `commands/${subRelativePath}: duplicate subcommand name "${subDefinition.name}" under parent /${definition.name}`,
      )
    }
    subs.set(subDefinition.name, subDefinition)
  }

  if (subs.size === 0) {
    logger.warn(
      `commands/${parentEntry.relativePath}: parent has empty subs folder; the command won't deploy`,
    )
    return
  }

  register({ definition, subs }, out, parentEntry.relativePath)
}

function register(
  command: ResolvedCommand,
  out: LoadedCommands,
  relativePath: string,
): void {
  const { definition } = command
  out.all.push(command)

  if (definition.type === "slash" || definition.type === "both") {
    if (out.slash.has(definition.name)) {
      throw new Error(
        `${relativePath}: duplicate slash command name "${definition.name}"`,
      )
    }
    out.slash.set(definition.name, command)
  }

  if (definition.type === "message" || definition.type === "both") {
    const keys = [
      definition.name,
      ...("aliases" in definition ? (definition.aliases ?? []) : []),
    ]
    for (const key of keys) {
      if (out.message.has(key)) {
        throw new Error(
          `${relativePath}: duplicate message command key "${key}"`,
        )
      }
      out.message.set(key, command)
    }
  }
}

function warnIfFilenameMismatch(entry: CommandFile, name: string): void {
  const fileName = basename(entry.absolute).replace(/\.(ts|mts|js|mjs)$/, "")
  if (fileName !== name) {
    logger.warn(
      `commands/${entry.relativePath}: filename "${fileName}" differs from definition.name "${name}"`,
    )
  }
}

// ──────────────────────────── compiled-binary entry ────────────────────────────

/**
 * Input shape used by compiled binaries. Mirrors what `loadCommands` would
 * produce from filesystem scanning, but with definitions already imported
 * statically so `bun build --compile` can bundle them.
 */
export interface PreloadedCommand {
  /** Path relative to `commands/`, e.g. "ping.ts" or "admin/user/kick.ts". */
  relativePath: string
  /** The default export from defineCommand() or defineSubcommand(). */
  definition: unknown
}

/**
 * Pure classifier — same rules as `loadCommands` but operates on pre-loaded
 * definitions. Used by `startCompiledApp` so compiled binaries don't need
 * a filesystem under them.
 */
export function classifyCommandFiles(
  files: readonly PreloadedCommand[],
): LoadedCommands {
  const result: LoadedCommands = {
    slash: new Map(),
    message: new Map(),
    all: [],
  }

  // Build a quick lookup for "does parent .ts exist?" detection.
  const allPaths = new Set(files.map((file) => file.relativePath))

  // Group sub files by their parent path so loadParentWithSubs equivalent works.
  const subsByParent = new Map<string, PreloadedCommand[]>()
  for (const file of files) {
    const segments = file.relativePath
      .replace(/\.(ts|mts|js|mjs)$/, "")
      .split("/")
    if (segments.length === 3) {
      // depth-3 = sub of <C>/<P>.ts
      const parentBase = `${segments[0]}/${segments[1]}`
      const parentExtensions = [".ts", ".mts", ".js", ".mjs"].map(
        (extension) => `${parentBase}${extension}`,
      )
      const parentPath = parentExtensions.find((path) => allPaths.has(path))
      if (!parentPath) {
        throw new Error(
          `commands/${file.relativePath}: subcategories are not supported (no parent ${segments[0]}/${segments[1]}.ts).`,
        )
      }
      const list = subsByParent.get(parentPath) ?? []
      list.push(file)
      subsByParent.set(parentPath, list)
    } else if (segments.length === 2) {
      // depth-2 = either standalone-in-category OR sub-of-top-level-parent
      const topParentExtensions = [".ts", ".mts", ".js", ".mjs"].map(
        (extension) => `${segments[0]}${extension}`,
      )
      if (topParentExtensions.some((path) => allPaths.has(path))) {
        // sub of top-level parent
        const parentPath = topParentExtensions.find((path) =>
          allPaths.has(path),
        )!
        const list = subsByParent.get(parentPath) ?? []
        list.push(file)
        subsByParent.set(parentPath, list)
      }
    }
  }

  for (const file of files) {
    const segments = file.relativePath
      .replace(/\.(ts|mts|js|mjs)$/, "")
      .split("/")
    const depth = segments.length
    if (depth > 3) {
      throw new Error(
        `commands/${file.relativePath}: maximum nesting depth is 3.`,
      )
    }
    if (depth === 3) continue // handled via parent

    const fileBase = file.relativePath.replace(/\.(ts|mts|js|mjs)$/, "")
    const parentExtensions = [".ts", ".mts", ".js", ".mjs"].map(
      (extension) => `${fileBase}${extension}`,
    )
    const folderPath = `${fileBase}/`
    const hasSubFolder = files.some((other) =>
      other.relativePath.startsWith(folderPath),
    )

    const definition = file.definition as
      | (CommandDefinition & { category?: string })
      | undefined
    if (!definition || !("type" in definition)) continue

    if (hasSubFolder) {
      // parent meta file
      if (definition.execute) {
        throw new Error(
          `commands/${file.relativePath}: parent command cannot have execute().`,
        )
      }
      const matchedParent = parentExtensions.find((parentName) =>
        subsByParent.has(parentName),
      )
      const subEntries = matchedParent ? subsByParent.get(matchedParent)! : []
      const subs = new Map<string, SubcommandDefinition>()
      for (const subFile of subEntries) {
        const subDefinition = subFile.definition as SubcommandDefinition
        if (subs.has(subDefinition.name)) {
          throw new Error(
            `commands/${subFile.relativePath}: duplicate subcommand "${subDefinition.name}"`,
          )
        }
        subs.set(subDefinition.name, subDefinition)
      }
      if (depth === 2 && !definition.category) {
        definition.category = segments[0]
      }
      register({ definition, subs }, result, file.relativePath)
    } else if (depth === 1) {
      // top-level standalone
      register({ definition }, result, file.relativePath)
    } else {
      // depth === 2 standalone-in-category
      definition.category ??= segments[0]
      register({ definition }, result, file.relativePath)
    }
  }

  logger.info(
    `Classified ${result.all.length} command(s) from manifest — slash=${result.slash.size}, message keys=${result.message.size}`,
  )
  return result
}
