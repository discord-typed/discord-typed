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

import { createHash } from "node:crypto"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "pathe"
import { useLogger } from "../logger/index.ts"
import { OPTION_TYPE } from "../constants.ts"
import type { RestClient } from "../rest.ts"
import type {
  RESTPostAPIApplicationCommandsJSONBody,
  SubcommandDefinition,
} from "../types.ts"
import type { ResolvedCommand } from "./load-commands.ts"

const logger = useLogger("slash-sync")

const CACHE_RELATIVE_PATH = ".discord-typed/.deploy-cache.json"

export interface SyncOptions {
  rest: RestClient
  applicationId: string
  commands: ResolvedCommand[]
  /** Override deploy target globally — pushes every command to `forceGuild`. */
  forceGuild?: string
  dryRun?: boolean
  /**
   * Skip the per-target hash cache. The cache lets us short-circuit a deploy
   * when the payload bytes match the last successful push — essential for
   * `dt dev`, where each hot reload would otherwise burn through the
   * `/applications/{id}/commands` rate limit.
   */
  force?: boolean
  /**
   * Project root. If provided, deploy cache is read/written under
   * `<rootDir>/.discord-typed/.deploy-cache.json`. Defaults to cwd.
   */
  rootDir?: string
}

export interface SyncResult {
  global: number
  perGuild: Record<string, number>
  /** Targets whose deploy was skipped due to cache hit. */
  skipped: string[]
}

type DeployCache = Record<string, string>

export async function syncSlashCommands(
  options: SyncOptions,
): Promise<SyncResult> {
  const {
    rest,
    applicationId,
    commands,
    forceGuild,
    dryRun,
    force,
    rootDir = process.cwd(),
  } = options

  const buckets = new Map<
    string | null,
    RESTPostAPIApplicationCommandsJSONBody[]
  >()
  buckets.set(null, [])

  for (const resolved of commands) {
    const { definition } = resolved
    if (definition.type === "message") continue
    const body = toApiBody(resolved)
    const guildIds = "guildIds" in definition ? definition.guildIds : undefined
    const targets: (string | null)[] = forceGuild
      ? [forceGuild]
      : guildIds && guildIds.length > 0
        ? guildIds
        : [null]
    for (const target of targets) {
      const list = buckets.get(target) ?? []
      list.push(body)
      buckets.set(target, list)
    }
  }

  const cache = force ? {} : readCache(rootDir)
  const nextCache: DeployCache = { ...cache }
  const result: SyncResult = { global: 0, perGuild: {}, skipped: [] }

  for (const [target, bodies] of buckets) {
    if (bodies.length === 0 && target !== null) continue
    const cacheKey = `${applicationId}:${target ?? "global"}`
    const hash = hashPayload(bodies)
    const targetLabel = target ?? "global"

    if (!force && cache[cacheKey] === hash) {
      logger.info(
        `[cache hit] ${targetLabel} unchanged (${bodies.length} command(s)) — skipping`,
      )
      result.skipped.push(targetLabel)
      if (target === null) result.global = bodies.length
      else result.perGuild[target] = bodies.length
      continue
    }

    if (target === null) {
      if (dryRun) {
        logger.info(`[dry-run] Would push ${bodies.length} global command(s)`)
      } else {
        await rest.put(`/applications/${applicationId}/commands`, bodies)
        logger.success(`Pushed ${bodies.length} global command(s)`)
        nextCache[cacheKey] = hash
      }
      result.global = bodies.length
    } else {
      if (dryRun) {
        logger.info(
          `[dry-run] Would push ${bodies.length} command(s) to guild ${target}`,
        )
      } else {
        await rest.put(
          `/applications/${applicationId}/guilds/${target}/commands`,
          bodies,
        )
        logger.success(`Pushed ${bodies.length} command(s) to guild ${target}`)
        nextCache[cacheKey] = hash
      }
      result.perGuild[target] = bodies.length
    }
  }

  if (!dryRun) writeCache(rootDir, nextCache)
  return result
}

function toApiBody(
  resolved: ResolvedCommand,
): RESTPostAPIApplicationCommandsJSONBody {
  const { definition, subs } = resolved
  const base: RESTPostAPIApplicationCommandsJSONBody = {
    name: definition.name,
    description:
      "description" in definition && definition.description
        ? definition.description
        : "(no description)",
    default_member_permissions:
      "defaultMemberPermissions" in definition
        ? definition.defaultMemberPermissions
        : undefined,
    dm_permission:
      "dmPermission" in definition ? definition.dmPermission : undefined,
    nsfw: "nsfw" in definition ? definition.nsfw : undefined,
  }

  if (subs && subs.size > 0) {
    base.options = [...subs.values()].map(toSubOption)
  } else if ("options" in definition) {
    base.options = definition.options
  }

  return base
}

function toSubOption(sub: SubcommandDefinition): {
  type: number
  name: string
  description: string
  options?: unknown
} {
  return {
    type: OPTION_TYPE.SUB_COMMAND,
    name: sub.name,
    description: sub.description,
    options: sub.options,
  }
}

// ──────────────────────────── cache ────────────────────────────

function hashPayload(
  bodies: readonly RESTPostAPIApplicationCommandsJSONBody[],
): string {
  // Sort keys deterministically so different property orderings still
  // hash equally — JSON.stringify alone would be sensitive to insertion order.
  const canonical = JSON.stringify(bodies, (_, value: unknown) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(
          Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
            a.localeCompare(b),
          ),
        )
      : value,
  )
  return createHash("sha256").update(canonical).digest("hex")
}

function readCache(rootDir: string): DeployCache {
  const path = join(rootDir, CACHE_RELATIVE_PATH)
  if (!existsSync(path)) return {}
  try {
    const raw = readFileSync(path, "utf8")
    return JSON.parse(raw) as DeployCache
  } catch (error) {
    logger.warn(`Failed to read deploy cache (${path}):`, error)
    return {}
  }
}

function writeCache(rootDir: string, cache: DeployCache): void {
  const path = join(rootDir, CACHE_RELATIVE_PATH)
  try {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, JSON.stringify(cache, null, 2), "utf8")
  } catch (error) {
    logger.warn(`Failed to write deploy cache (${path}):`, error)
  }
}
