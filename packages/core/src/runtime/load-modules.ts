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

import { useLogger } from "../logger/index.ts"
import type {
  CommandDefinition,
  CronDefinition,
  EventDefinition,
  MiddlewareDefinition,
  ModuleContext,
} from "../types.ts"
import type { Client } from "../client.ts"

const logger = useLogger("modules")

interface ModuleDefinition {
  name: string
  setup: (context: ModuleContext) => void | Promise<void>
  defaults?: Record<string, unknown>
}

interface ModuleRegistrations {
  commands: CommandDefinition[]
  events: EventDefinition[]
  middlewares: MiddlewareDefinition[]
  crons: CronDefinition[]
}

/**
 * Resolve and run all modules declared in config.
 *
 * String entries are dynamically imported — the package must export a
 * `DiscordTypedModule` as its default export (or as a named `module` export).
 *
 * Returns the extra registrations from all modules so `startApp` can merge
 * them with the file-based command/event/middleware/cron lists.
 */
export async function loadModules(
  moduleEntries: (string | ModuleDefinition)[],
  client: Client,
  config: unknown,
): Promise<ModuleRegistrations> {
  const registrations: ModuleRegistrations = {
    commands: [],
    events: [],
    middlewares: [],
    crons: [],
  }

  const context: ModuleContext = {
    config,
    client,
    addCommand(definition) {
      registrations.commands.push(definition)
    },
    addEvent(definition) {
      registrations.events.push(definition as EventDefinition)
    },
    addMiddleware(definition) {
      registrations.middlewares.push(definition)
    },
    addCron(definition) {
      registrations.crons.push(definition)
    },
  }

  for (const entry of moduleEntries) {
    const moduleDefinition = await resolveModule(entry)
    if (!moduleDefinition) continue

    logger.debug(`Setting up module: ${moduleDefinition.name}`)
    try {
      await moduleDefinition.setup(context)
      logger.info(`Module ready: ${moduleDefinition.name}`)
    } catch (error) {
      logger.error(`Module setup failed: ${moduleDefinition.name}`, error)
      throw error
    }
  }

  return registrations
}

async function resolveModule(
  entry: string | ModuleDefinition,
): Promise<ModuleDefinition | null> {
  if (typeof entry !== "string") return entry

  try {
    const imported = (await import(entry)) as Record<string, unknown>
    const definition =
      (imported.default as ModuleDefinition | undefined) ??
      (imported.module as ModuleDefinition | undefined)

    if (!definition?.name || typeof definition.setup !== "function") {
      logger.warn(
        `Module "${entry}" does not export a valid DiscordTypedModule — skipping`,
      )
      return null
    }

    return definition
  } catch (error) {
    logger.error(`Failed to import module "${entry}"`, error)
    throw error
  }
}
