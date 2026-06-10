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
import { join } from "pathe"
import { consola } from "consola"

const logger = consola.withTag("runtime")

/**
 * Resolve and dynamically import an entry file (`bot.ts`, `api.ts`, `web.ts`).
 * Tries `.ts`, `.mts`, `.js`, `.mjs` in order.
 */
export async function loadEntry<T = unknown>(
  rootDir: string,
  srcDir: string,
  baseName: string,
): Promise<T | null> {
  const extensions = [".ts", ".mts", ".js", ".mjs"]
  for (const extension of extensions) {
    const abs = join(rootDir, srcDir, `${baseName}${extension}`)
    if (existsSync(abs)) {
      logger.debug(`Loading ${baseName}${extension} from ${abs}`)
      const module_ = (await import(abs)) as { default?: T } & Record<string, T>
      return module_.default ?? null
    }
  }
  return null
}

export function entryExists(
  rootDir: string,
  srcDir: string,
  baseName: string,
): boolean {
  const extensions = [".ts", ".mts", ".js", ".mjs"]
  return extensions.some((extension) =>
    existsSync(join(rootDir, srcDir, `${baseName}${extension}`)),
  )
}
