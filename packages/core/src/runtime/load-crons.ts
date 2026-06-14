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
import { useLogger } from "../logger/index.ts"
import type { CronDefinition } from "../types.ts"

const logger = useLogger("crons")

export interface LoadedCrons {
  all: CronDefinition[]
}

export async function loadCrons(
  rootDir: string,
  srcDir: string,
): Promise<LoadedCrons> {
  const directory = join(rootDir, srcDir, "crons")
  const result: LoadedCrons = { all: [] }
  if (!existsSync(directory)) return result

  const files = await glob("**/*.{ts,mts,js,mjs}", {
    cwd: directory,
    ignore: ["**/_*"],
    absolute: true,
  })

  const seenNames = new Set<string>()
  for (const absolute of files) {
    const relativePath = relative(directory, absolute)
    const module_ = (await import(absolute)) as {
      default?: CronDefinition | CronDefinition[]
    }
    const exported = module_.default
    if (!exported) {
      logger.warn(
        `crons/${relativePath}: missing default export from defineCron(); skipping`,
      )
      continue
    }
    const list = Array.isArray(exported) ? exported : [exported]
    for (const definition of list) {
      if (
        typeof definition.execute !== "function" ||
        typeof definition.name !== "string" ||
        typeof definition.schedule !== "string"
      ) {
        logger.warn(
          `crons/${relativePath}: invalid cron (missing name/schedule/execute)`,
        )
        continue
      }
      if (seenNames.has(definition.name)) {
        throw new Error(
          `crons/${relativePath}: duplicate cron name "${definition.name}"`,
        )
      }
      seenNames.add(definition.name)
      result.all.push(definition)
    }
  }

  logger.info(`Loaded ${result.all.length} cron(s)`)
  return result
}
