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

import {
  ACTIVITY_KIND_TO_TYPE,
  ACTIVITY_TYPE,
  PRESENCE_STATUS,
  type ActivityKind,
  type ActivityType,
  type PresenceStatus,
} from "./constants.ts"
import { useLogger } from "./logger/index.ts"
import type { GatewayPresenceUpdateData, GatewayActivity } from "./types.ts"

const logger = useLogger("presence")

/**
 * Ergonomic activity shape used by definePresence().
 * Mapped to Discord's wire format internally.
 */
export interface ActivityInput {
  /** Short keyword form: playing | streaming | listening | watching | custom | competing. */
  type: ActivityKind | ActivityType
  /**
   * Main name. Required for all types EXCEPT "custom" (where `state` is what
   * Discord renders; `name` is auto-filled with the literal "Custom Status").
   */
  name?: string
  /** Second line / custom-status text. */
  state?: string
  /** Required when type=streaming. Must be a Twitch or YouTube URL. */
  url?: string
}

export interface PresenceInput {
  /** Default: "online". */
  status?: PresenceStatus
  /** Bot displays at most one activity; this is the convenience field. */
  activity?: ActivityInput
  /** Advanced: pass multiple activities directly. Overrides `activity`. */
  activities?: ActivityInput[]
  /** AFK flag — generally irrelevant for bots. Default: false. */
  afk?: boolean
  /** ms epoch for AFK start. Set when transitioning to idle. */
  since?: number | null
}

/**
 * Convert ergonomic presence input into Discord's gateway IDENTIFY/PRESENCE_UPDATE
 * payload shape. Validates Streaming URLs, rewrites Custom Status, and accepts
 * either keyword (`"watching"`) or numeric (`ACTIVITY_TYPE.WATCHING`) type values.
 */
export function definePresence(
  input: PresenceInput,
): GatewayPresenceUpdateData {
  const status = input.status ?? PRESENCE_STATUS.ONLINE
  const sourceActivities =
    input.activities ?? (input.activity ? [input.activity] : [])
  const activities = sourceActivities.map(toWireActivity)
  return {
    status,
    afk: input.afk ?? false,
    since: input.since ?? null,
    activities,
  }
}

function toWireActivity(input: ActivityInput): GatewayActivity {
  const numericType =
    typeof input.type === "number"
      ? input.type
      : ACTIVITY_KIND_TO_TYPE[input.type]

  // Custom Status (type 4): bots must set name to "Custom Status" — Discord
  // displays `state` instead. If the caller put their text in `name`, move it.
  if (numericType === ACTIVITY_TYPE.CUSTOM) {
    return {
      type: 4,
      name: "Custom Status",
      state: input.state ?? input.name ?? "",
    }
  }

  if (!input.name) {
    logger.warn(
      `Activity of type ${numericType} requires \`name\`; got empty — Discord may reject`,
    )
  }

  // Streaming: url required and must be Twitch/YouTube; otherwise Discord
  // silently falls back to Playing. Warn the user.
  if (numericType === ACTIVITY_TYPE.STREAMING) {
    if (!input.url) {
      logger.warn(
        `Streaming activity "${input.name}" is missing url — Discord will show it as "Playing"`,
      )
    } else if (
      !/^https:\/\/(www\.)?(twitch\.tv|youtube\.com)\//.test(input.url)
    ) {
      logger.warn(
        `Streaming url "${input.url}" is not Twitch/YouTube — Discord will show it as "Playing"`,
      )
    }
  }

  return {
    type: numericType,
    name: input.name ?? "",
    url: input.url,
    state: input.state,
  }
}

// ──────────────────────────── Rate limit guard ────────────────────────────

/**
 * Discord limits PRESENCE_UPDATE to 5 calls per 60 seconds per shard.
 * We keep a sliding window per Client instance and reject sends that would
 * exceed it (caller can await the returned promise — it resolves once a slot
 * frees up rather than failing).
 */
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 5

export class PresenceThrottle {
  #timestamps: number[] = []

  /**
   * Block until a presence update slot is available, then record this call.
   * Worst-case wait: ~60s when fully saturated.
   */
  async acquire(): Promise<void> {
    while (true) {
      const now = Date.now()
      this.#timestamps = this.#timestamps.filter((ts) => now - ts < WINDOW_MS)
      if (this.#timestamps.length < MAX_PER_WINDOW) {
        this.#timestamps.push(now)
        return
      }
      const oldest = this.#timestamps[0] ?? now
      const waitMs = WINDOW_MS - (now - oldest) + 50 // small jitter
      logger.warn(
        `presence rate-limit reached (5/min), waiting ${waitMs}ms before next update`,
      )
      await new Promise<void>((resolve) => setTimeout(resolve, waitMs))
    }
  }
}
