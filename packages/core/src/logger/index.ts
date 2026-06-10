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

import { consola, type ConsolaInstance, type LogLevel } from "consola"
import { configureRedact, redact, type RedactConfig } from "./redact.ts"
import { getLogContext } from "./context.ts"

export { runWithLogContext, getLogContext, type LogContext } from "./context.ts"
export type { RedactConfig } from "./redact.ts"

const LEVEL_MAP: Record<string, LogLevel> = {
  silent: -999,
  fatal: 0,
  error: 0,
  warn: 1,
  log: 2,
  info: 3,
  success: 3,
  fail: 3,
  ready: 3,
  start: 3,
  box: 3,
  debug: 4,
  trace: 5,
  verbose: 999,
}

export type LoggerLevelName = keyof typeof LEVEL_MAP

export interface LoggerOptions {
  /** Minimum level to emit. Default "info". */
  level?: LoggerLevelName
  /** Auto-redaction settings. */
  redact?: RedactConfig
}

/**
 * Configure the global logger. Called by `startApp()` once, early.
 * Subsequent calls override previous settings.
 */
export function configureLogger(options: LoggerOptions = {}): void {
  const level = LEVEL_MAP[options.level ?? "info"] ?? 3
  consola.level = level
  configureRedact(options.redact)
}

// ──────────────────────────── useLogger ────────────────────────────

// Methods we proxy through to consola; each one gets its args redacted and
// (if present) the current LogContext.userId folded into the tag.
const PROXIED_METHODS = new Set([
  "info",
  "warn",
  "error",
  "debug",
  "success",
  "fail",
  "start",
  "ready",
  "box",
  "log",
  "trace",
  "verbose",
  "fatal",
])

/**
 * Get a logger scoped to `namespace`. If the current AsyncLocalStorage context
 * has a `userId` (set by the dispatcher for each command/event invocation),
 * the output is formatted as `[namespace] [userId]`; otherwise `[namespace]`.
 *
 * All args are recursively redacted before being passed to consola.
 */
export function useLogger(namespace?: string): ConsolaInstance {
  // Proxy so each call re-reads the LogContext (which can change per async path).
  return new Proxy({} as ConsolaInstance, {
    get(_target, property) {
      const context = getLogContext()
      const userId = context?.userId

      // Compose a tag string that consola will render with brackets.
      // Trick: passing "ns] [uid" to withTag yields visual "[ns] [uid]".
      const tagString =
        namespace && userId
          ? `${namespace}] [${userId}`
          : (namespace ?? userId ?? "")

      const instance = tagString ? consola.withTag(tagString) : consola
      const value = (instance as Record<string | symbol, unknown>)[
        property as string
      ]

      if (
        typeof value === "function" &&
        PROXIED_METHODS.has(property as string)
      ) {
        return (...args: unknown[]) =>
          (value as (...a: unknown[]) => unknown).call(
            instance,
            ...args.map((argument) => redact(argument)),
          )
      }
      return value
    },
  })
}
