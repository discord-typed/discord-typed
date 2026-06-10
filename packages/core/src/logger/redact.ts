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

/**
 * Recursive redaction for log output.
 *
 * Strategy (per user spec):
 *   - Object keys matching the redact key list are OMITTED entirely (not "[REDACTED]"),
 *     so the field doesn't show up in the rendered output at all.
 *   - String values that contain any blocked substring (e.g. the actual bot token)
 *     are wholly replaced with "[REDACTED]" — we can't safely drop part of a sentence,
 *     but we can drop the secret out of it.
 *   - Circular references are detected and labelled.
 */

const DEFAULT_KEYS = new Set([
  "token",
  "password",
  "secret",
  "apikey",
  "api_key",
  "authorization",
  "auth",
  "x-api-key",
  "client_secret",
  "clientsecret",
])

export interface RedactConfig {
  /** Extra key names (case-insensitive). Merged with built-in defaults. */
  keys?: string[]
  /** Literal strings to scrub out of all string output (e.g. process.env.DISCORD_TOKEN). */
  values?: string[]
}

let activeKeys = new Set<string>(DEFAULT_KEYS)
let activeValues: string[] = []

/** Replace the active redaction config. Called by `configureLogger`. */
export function configureRedact(config: RedactConfig = {}): void {
  activeKeys = new Set([
    ...DEFAULT_KEYS,
    ...(config.keys ?? []).map((key) => key.toLowerCase()),
  ])
  activeValues = (config.values ?? []).filter((value) => value.length >= 8)
  // ↑ guard: < 8 chars is too short to be confident it's a secret;
  //          replacing short strings indiscriminately corrupts output
}

export function redact(value: unknown): unknown {
  return redactRecursive(value, new WeakSet())
}

function redactRecursive(value: unknown, seen: WeakSet<object>): unknown {
  if (value === null || value === undefined) return value

  if (typeof value === "string") return redactString(value)

  if (typeof value !== "object") return value

  // Special-case Error: preserve message + stack, but apply string redaction
  if (value instanceof Error) {
    const copy = new Error(redactString(value.message))
    copy.stack = value.stack ? redactString(value.stack) : undefined
    copy.name = value.name
    return copy
  }

  if (seen.has(value)) return "[Circular]"
  seen.add(value)

  if (Array.isArray(value)) {
    return value.map((entry) => redactRecursive(entry, seen))
  }

  const output: Record<string, unknown> = {}
  for (const [key, propertyValue] of Object.entries(value)) {
    if (activeKeys.has(key.toLowerCase())) continue // omit per spec
    output[key] = redactRecursive(propertyValue, seen)
  }
  return output
}

function redactString(input: string): string {
  if (activeValues.length === 0) return input
  let output = input
  for (const value of activeValues) {
    if (output.includes(value)) {
      output = output.split(value).join("[REDACTED]")
    }
  }
  return output
}
