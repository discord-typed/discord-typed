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

import { existsSync } from "node:fs"
import { join, relative } from "pathe"
import { glob } from "tinyglobby"
import { consola } from "consola"
import type { EventDefinition } from "../types.ts"

const logger = consola.withTag("events")

export interface LoadedEvents {
  /** event name → handlers (preserves load order; multiple handlers per event allowed). */
  handlers: Map<string, EventDefinition[]>
  /** Total handler count. */
  total: number
}

export async function loadEvents(
  rootDir: string,
  srcDir: string,
): Promise<LoadedEvents> {
  const eventsDir = join(rootDir, srcDir, "events")
  const result: LoadedEvents = { handlers: new Map(), total: 0 }

  if (!existsSync(eventsDir)) {
    logger.debug(`No events/ directory at ${eventsDir}`)
    return result
  }

  const files = await glob("**/*.{ts,mts,js,mjs}", {
    cwd: eventsDir,
    ignore: ["**/_*"],
    absolute: true,
  })

  for (const absolute of files) {
    const relativePath = relative(eventsDir, absolute)
    const module_ = (await import(absolute)) as {
      default?: EventDefinition | EventDefinition[]
    }
    const exported = module_.default

    if (!exported) {
      logger.warn(`${relativePath}: missing default export; skipping`)
      continue
    }

    const list = Array.isArray(exported) ? exported : [exported]
    for (const definition of list) {
      if (!definition.event || typeof definition.execute !== "function") {
        logger.warn(
          `${relativePath}: invalid event definition (missing event or execute)`,
        )
        continue
      }
      const existing = result.handlers.get(definition.event) ?? []
      existing.push(definition)
      result.handlers.set(definition.event, existing)
      result.total++
    }
  }

  logger.info(
    `Loaded ${result.total} event handler(s) across ${result.handlers.size} event(s)`,
  )
  return result
}
