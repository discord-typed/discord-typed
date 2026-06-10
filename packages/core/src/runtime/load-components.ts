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
import type { Component, Modal } from "../types.ts"

const logger = useLogger("components")

export interface LoadedComponents {
  /** group → Component (button / select handler). */
  byGroup: Map<string, Component>
  total: number
}

export interface LoadedModals {
  /** group → Modal handler. */
  byGroup: Map<string, Modal>
  total: number
}

export async function loadComponents(
  rootDir: string,
  srcDir: string,
): Promise<LoadedComponents> {
  return loadGroupable<Component>(
    rootDir,
    srcDir,
    "components",
    (definition) =>
      typeof definition.execute === "function" &&
      typeof definition.group === "string",
    logger,
    "defineComponent",
  )
}

export async function loadModals(
  rootDir: string,
  srcDir: string,
): Promise<LoadedModals> {
  const modalsLogger = useLogger("modals")
  return loadGroupable<Modal>(
    rootDir,
    srcDir,
    "modals",
    (definition) =>
      typeof definition.execute === "function" &&
      typeof definition.group === "string" &&
      Array.isArray(definition.fields),
    modalsLogger,
    "defineModal",
  )
}

async function loadGroupable<T extends { group: string }>(
  rootDir: string,
  srcDir: string,
  folder: string,
  validate: (definition: T) => boolean,
  logger: ReturnType<typeof useLogger>,
  defineName: string,
): Promise<{ byGroup: Map<string, T>; total: number }> {
  const directory = join(rootDir, srcDir, folder)
  const result = { byGroup: new Map<string, T>(), total: 0 }
  if (!existsSync(directory)) return result

  const files = await glob("**/*.{ts,mts,js,mjs}", {
    cwd: directory,
    ignore: ["**/_*"],
    absolute: true,
  })

  for (const absolute of files) {
    const relativePath = relative(directory, absolute)
    const module_ = (await import(absolute)) as { default?: T }
    const definition = module_.default
    if (
      !definition ||
      typeof definition !== "object" ||
      !validate(definition)
    ) {
      logger.warn(
        `${folder}/${relativePath}: missing default export from ${defineName}(); skipping`,
      )
      continue
    }
    if (result.byGroup.has(definition.group)) {
      throw new Error(
        `${folder}/${relativePath}: duplicate group "${definition.group}"`,
      )
    }
    result.byGroup.set(definition.group, definition)
    result.total++
  }

  logger.info(`Loaded ${result.total} ${folder.slice(0, -1)} handler(s)`)
  return result
}
