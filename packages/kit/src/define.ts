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

import { makeComponent, makeModal } from "discord-typed/components"
import type {
  ApiDefinition,
  BotDefinition,
  Component,
  ComponentDefinition,
  CommandDefinition,
  CronDefinition,
  EventDefinition,
  MiddlewareDefinition,
  Modal,
  ModalDefinition,
  ModalFieldDefinition,
  SubcommandDefinition,
  SubcommandOption,
  WebDefinition,
} from "discord-typed"

/** Define a Discord bot. */
export function defineBot(definition: BotDefinition): BotDefinition {
  return definition
}

/** Define a command (slash / message / both). */
export function defineCommand<T extends CommandDefinition>(definition: T): T {
  return definition
}

/**
 * Define a subcommand. Put one of these per file under
 * `commands/<parent>/<sub>.ts` (or `commands/<category>/<parent>/<sub>.ts`).
 * Use `as const` on the `options` array for full type inference into
 * `context.options`.
 */
export function defineSubcommand<T extends readonly SubcommandOption[]>(
  definition: SubcommandDefinition<T>,
): SubcommandDefinition<T> {
  return definition
}

/** Define a Gateway event handler. */
export function defineEvent<T = unknown>(
  definition: EventDefinition<T>,
): EventDefinition<T> {
  return definition
}

/** Define a command middleware (cooldown, permission check, …). */
export function defineMiddleware(
  definition: MiddlewareDefinition,
): MiddlewareDefinition {
  return definition
}

/** Define a cron-scheduled task. */
export function defineCron(definition: CronDefinition): CronDefinition {
  return definition
}

/** Define the HTTP API layer (opt-in). */
export function defineApi(definition: ApiDefinition): ApiDefinition {
  return definition
}

/** Define the Web UI layer (opt-in, requires api). */
export function defineWeb(definition: WebDefinition): WebDefinition {
  return definition
}

/**
 * Define a message-component handler (button / select menu).
 *
 * `group` is the prefix of `custom_id`; `types` (optional) narrows the
 * allowed action set so the returned `.button({ type })` builder rejects
 * undeclared values at compile time.
 *
 * @example
 *   const vote = defineComponent({
 *     group: "vote",
 *     types: ["yes", "no"] as const,
 *     execute: (context) => {
 *       switch (context.type) {  // "yes" | "no"
 *         case "yes": ...
 *         case "no":  ...
 *       }
 *     },
 *   })
 *   // Later, in a command:
 *   row(vote.button({ type: "yes", style: "success", label: "Yes" }))
 */
export function defineComponent<TTypes extends readonly string[]>(
  definition: ComponentDefinition<TTypes>,
): Component<TTypes> {
  return makeComponent(definition)
}

/**
 * Define a modal (popup form) handler. Same `group` rule as components;
 * `fields` declares text inputs (max 5 per Discord rules).
 */
export function defineModal<TFields extends readonly ModalFieldDefinition[]>(
  definition: ModalDefinition<TFields>,
): Modal<TFields> {
  return makeModal(definition)
}
