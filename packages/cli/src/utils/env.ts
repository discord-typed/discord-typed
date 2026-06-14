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

import { config as dotenvxConfig } from "@dotenvx/dotenvx"
import { resolve } from "pathe"
import { consola } from "consola"

export interface LoadEnvironmentOptions {
  cwd: string
  file?: string
  override?: boolean
}

export function loadEnv(options: LoadEnvironmentOptions): void {
  const path = resolve(options.cwd, options.file ?? ".env")
  const result = dotenvxConfig({
    path,
    override: options.override ?? false,
    ignore: ["MISSING_ENV_FILE"],
  })
  if (result.error) {
    consola.warn(`dotenvx: ${result.error.message}`)
  }
}
