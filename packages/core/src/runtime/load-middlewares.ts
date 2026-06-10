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
import type { MiddlewareDefinition } from "../types.ts"

const logger = useLogger("middlewares")

export interface LoadedMiddlewares {
  /** All middlewares, pre-sorted by `order` ascending (low order runs first). */
  all: MiddlewareDefinition[]
}

export async function loadMiddlewares(
  rootDir: string,
  srcDir: string,
): Promise<LoadedMiddlewares> {
  const directory = join(rootDir, srcDir, "middlewares")
  const result: LoadedMiddlewares = { all: [] }
  if (!existsSync(directory)) return result

  const files = await glob("**/*.{ts,mts,js,mjs}", {
    cwd: directory,
    ignore: ["**/_*"],
    absolute: true,
  })

  for (const absolute of files) {
    const relativePath = relative(directory, absolute)
    const module_ = (await import(absolute)) as {
      default?: MiddlewareDefinition | MiddlewareDefinition[]
    }
    const exported = module_.default
    if (!exported) {
      logger.warn(
        `middlewares/${relativePath}: missing default export from defineMiddleware(); skipping`,
      )
      continue
    }
    const list = Array.isArray(exported) ? exported : [exported]
    for (const definition of list) {
      if (
        typeof definition.execute !== "function" ||
        typeof definition.name !== "string"
      ) {
        logger.warn(
          `middlewares/${relativePath}: invalid middleware (missing name or execute)`,
        )
        continue
      }
      result.all.push(definition)
    }
  }

  result.all.sort((a, b) => (a.order ?? 100) - (b.order ?? 100))
  logger.info(`Loaded ${result.all.length} middleware(s)`)
  return result
}
