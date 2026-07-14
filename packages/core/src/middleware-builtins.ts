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

import type { MiddlewareDefinition } from "./types.ts"
import { useStorage } from "./storage.ts"

/**
 * Common cooldown scopes — keyed off invocation context.
 *   "user"    : one cooldown per user (shared across all guilds)
 *   "guild"   : one cooldown per guild
 *   "channel" : one cooldown per channel
 *   "user-guild": per-user-per-guild
 */
export type CooldownScope = "user" | "guild" | "channel" | "user-guild"

export interface CooldownOptions {
  /** Cooldown window length in seconds. */
  seconds: number
  /** What counts as "the same caller". Default "user". */
  scope?: CooldownScope
  /** Restrict to specific commands by name. Omit for global. */
  commands?: readonly string[]
  /** Friendly name shown in logs. Default "cooldown". */
  name?: string
  /** Message to reply with when cooldown blocks (slash → ephemeral). */
  blockedMessage?: (remainingSeconds: number) => string
}

/**
 * Cooldown middleware backed by the global unstorage instance.
 * Works across shards when a shared driver (redis, etc.) is configured.
 */
export function defineCooldown(options: CooldownOptions): MiddlewareDefinition {
  const windowMs = options.seconds * 1000
  const scope: CooldownScope = options.scope ?? "user"
  const storage = useStorage("cooldown")

  return {
    name: options.name ?? `cooldown(${options.seconds}s,${scope})`,
    commands: options.commands,
    order: 50, // runs early so we short-circuit before heavier middlewares
    execute: async (context) => {
      const key = buildCooldownKey(scope, context)
      if (!key) return // missing required field → don't enforce

      const now = Date.now()
      const expires = await storage.getItem<number>(key)
      if (expires && expires > now) {
        const remaining = Math.ceil((expires - now) / 1000)
        const message =
          options.blockedMessage?.(remaining) ??
          `⏳ Slow down — try again in ${remaining}s`
        if (context.kind === "slash") {
          await context.invocation.reply({ content: message, ephemeral: true })
        } else {
          await context.invocation.reply({ content: message })
        }
        return false
      }
      await storage.setItem(key, now + windowMs)
      return true
    },
  }
}

function buildCooldownKey(
  scope: CooldownScope,
  context: { userId?: string; guildId?: string; invocation: unknown },
): string | null {
  const userId = context.userId
  const guildId = context.guildId
  // Channel id lives inside the invocation context — pull it out structurally.
  const inv = context.invocation as {
    interaction?: { channel?: { id?: string }; channel_id?: string }
    message?: { channel_id?: string }
  }
  const channelId =
    inv.interaction?.channel?.id ??
    inv.interaction?.channel_id ??
    inv.message?.channel_id

  switch (scope) {
    case "user":
      return userId ? `user:${userId}` : null
    case "guild":
      return guildId ? `guild:${guildId}` : null
    case "channel":
      return channelId ? `channel:${channelId}` : null
    case "user-guild":
      return userId && guildId ? `user-guild:${userId}:${guildId}` : null
  }
}

/**
 * Reject commands invoked outside a guild (DMs).
 */
export function guildOnly(options?: {
  commands?: readonly string[]
  message?: string
}): MiddlewareDefinition {
  return {
    name: "guild-only",
    commands: options?.commands,
    execute: async (context) => {
      if (context.guildId) return true
      const text = options?.message ?? "🚫 This command only works in a server."
      if (context.kind === "slash") {
        await context.invocation.reply({ content: text, ephemeral: true })
      } else {
        await context.invocation.reply({ content: text })
      }
      return false
    },
  }
}

/**
 * Allow only the application owner(s) to run a command.
 * Pass user ids directly OR rely on `process.env.DISCORD_OWNER_ID` (comma-separated allowed).
 */
export function ownerOnly(options?: {
  ownerIds?: readonly string[]
  commands?: readonly string[]
  message?: string
}): MiddlewareDefinition {
  const envOwners = (process.env.DISCORD_OWNER_ID ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean)
  const owners = new Set([...(options?.ownerIds ?? []), ...envOwners])

  return {
    name: "owner-only",
    commands: options?.commands,
    execute: async (context) => {
      if (context.userId && owners.has(context.userId)) return true
      const text =
        options?.message ?? "🚫 Only the bot owner can run this command."
      if (context.kind === "slash") {
        await context.invocation.reply({ content: text, ephemeral: true })
      } else {
        await context.invocation.reply({ content: text })
      }
      return false
    },
  }
}
