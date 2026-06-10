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

import { AsyncLocalStorage } from "node:async_hooks"

export interface LogContext {
  /** Discord user id of the actor that triggered the current command/event. */
  userId?: string
  /** Optional structured extras carried alongside every log within this scope. */
  extra?: Record<string, string>
}

const storage = new AsyncLocalStorage<LogContext>()

/**
 * Run `callback` with `context` bound to all `useLogger()` calls inside it
 * (including async continuations via AsyncLocalStorage).
 */
export function runWithLogContext<T>(
  context: LogContext,
  callback: () => T,
): T {
  return storage.run(context, callback)
}

export function getLogContext(): LogContext | undefined {
  return storage.getStore()
}
