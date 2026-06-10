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

export const DISCORD_API_VERSION = 10 as const

export const DISCORD_API_BASE = `https://discord.com/api/v${DISCORD_API_VERSION}`

export const DISCORD_GATEWAY_VERSION = 10 as const

export const DISCORD_CDN_BASE = "https://cdn.discordapp.com"

export const USER_AGENT = (version: string) =>
  `DiscordBot (https://github.com/discord-typed/discord-typed, ${version})`

export const GATEWAY_OPCODES = {
  Dispatch: 0,
  Heartbeat: 1,
  Identify: 2,
  PresenceUpdate: 3,
  VoiceStateUpdate: 4,
  Resume: 6,
  Reconnect: 7,
  RequestGuildMembers: 8,
  InvalidSession: 9,
  Hello: 10,
  HeartbeatAck: 11,
} as const

export type GatewayOpcode =
  (typeof GATEWAY_OPCODES)[keyof typeof GATEWAY_OPCODES]

/**
 * Discord ApplicationCommandOptionType values.
 * Provided as a typed object so user code can write
 * `{ type: OPTION_TYPE.USER, ... }` instead of magic numbers.
 * https://discord.com/developers/docs/interactions/application-commands#application-command-object-application-command-option-type
 */
export const OPTION_TYPE = {
  SUB_COMMAND: 1,
  SUB_COMMAND_GROUP: 2,
  STRING: 3,
  INTEGER: 4,
  BOOLEAN: 5,
  USER: 6,
  CHANNEL: 7,
  ROLE: 8,
  MENTIONABLE: 9,
  NUMBER: 10,
  ATTACHMENT: 11,
} as const

export type OptionType = (typeof OPTION_TYPE)[keyof typeof OPTION_TYPE]

/**
 * Presence status values accepted by the gateway IDENTIFY and PRESENCE_UPDATE
 * opcodes. Note: bots cannot meaningfully set "offline" — the gateway ignores
 * it. To go offline, disconnect.
 */
export const PRESENCE_STATUS = {
  ONLINE: "online",
  IDLE: "idle",
  DND: "dnd",
  INVISIBLE: "invisible",
  OFFLINE: "offline",
} as const

export type PresenceStatus =
  (typeof PRESENCE_STATUS)[keyof typeof PRESENCE_STATUS]

/**
 * Activity type numeric values from Discord's API.
 * Use these instead of raw numbers when calling definePresence().
 */
export const ACTIVITY_TYPE = {
  PLAYING: 0,
  STREAMING: 1,
  LISTENING: 2,
  WATCHING: 3,
  CUSTOM: 4,
  COMPETING: 5,
} as const

export type ActivityType = (typeof ACTIVITY_TYPE)[keyof typeof ACTIVITY_TYPE]

/** Short keyword aliases used by definePresence() for ergonomic input. */
export type ActivityKind =
  | "playing"
  | "streaming"
  | "listening"
  | "watching"
  | "custom"
  | "competing"

export const ACTIVITY_KIND_TO_TYPE: Record<ActivityKind, ActivityType> = {
  playing: ACTIVITY_TYPE.PLAYING,
  streaming: ACTIVITY_TYPE.STREAMING,
  listening: ACTIVITY_TYPE.LISTENING,
  watching: ACTIVITY_TYPE.WATCHING,
  custom: ACTIVITY_TYPE.CUSTOM,
  competing: ACTIVITY_TYPE.COMPETING,
}

// ──────────────────────────── Message Components ────────────────────────────

export const COMPONENT_TYPE = {
  ACTION_ROW: 1,
  BUTTON: 2,
  STRING_SELECT: 3,
  TEXT_INPUT: 4,
  USER_SELECT: 5,
  ROLE_SELECT: 6,
  MENTIONABLE_SELECT: 7,
  CHANNEL_SELECT: 8,
} as const

export type ComponentTypeValue =
  (typeof COMPONENT_TYPE)[keyof typeof COMPONENT_TYPE]

export const BUTTON_STYLE = {
  PRIMARY: 1, // blurple
  SECONDARY: 2, // grey
  SUCCESS: 3, // green
  DANGER: 4, // red
  LINK: 5, // grey, opens url (no interaction sent to bot)
} as const

export type ButtonStyle = (typeof BUTTON_STYLE)[keyof typeof BUTTON_STYLE]

export type ButtonStyleKind = "primary" | "secondary" | "success" | "danger"

export const BUTTON_STYLE_KIND_TO_VALUE: Record<ButtonStyleKind, ButtonStyle> =
  {
    primary: BUTTON_STYLE.PRIMARY,
    secondary: BUTTON_STYLE.SECONDARY,
    success: BUTTON_STYLE.SUCCESS,
    danger: BUTTON_STYLE.DANGER,
  }

export const TEXT_INPUT_STYLE = {
  SHORT: 1,
  PARAGRAPH: 2,
} as const

export type TextInputStyle =
  (typeof TEXT_INPUT_STYLE)[keyof typeof TEXT_INPUT_STYLE]

export type TextInputStyleKind = "short" | "paragraph"

export const TEXT_INPUT_STYLE_KIND_TO_VALUE: Record<
  TextInputStyleKind,
  TextInputStyle
> = {
  short: TEXT_INPUT_STYLE.SHORT,
  paragraph: TEXT_INPUT_STYLE.PARAGRAPH,
}

/** Interaction callback types. */
export const INTERACTION_CALLBACK_TYPE = {
  PONG: 1,
  CHANNEL_MESSAGE_WITH_SOURCE: 4,
  DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE: 5,
  DEFERRED_UPDATE_MESSAGE: 6,
  UPDATE_MESSAGE: 7,
  APPLICATION_COMMAND_AUTOCOMPLETE_RESULT: 8,
  MODAL: 9,
} as const

/** Custom-id separator characters accepted when parsing component routing. */
export const CUSTOM_ID_SEPARATORS = [":", "_"] as const

// ──────────────────────────── Channel / Thread types ────────────────────────────

/** Discord ChannelType values relevant to threads + announcements. */
export const CHANNEL_TYPE = {
  GUILD_TEXT: 0,
  DM: 1,
  GUILD_VOICE: 2,
  GROUP_DM: 3,
  GUILD_CATEGORY: 4,
  /** "Announcement" channel — supports crosspost / follow. */
  GUILD_ANNOUNCEMENT: 5,
  ANNOUNCEMENT_THREAD: 10,
  PUBLIC_THREAD: 11,
  PRIVATE_THREAD: 12,
  GUILD_STAGE_VOICE: 13,
  GUILD_DIRECTORY: 14,
  GUILD_FORUM: 15,
  GUILD_MEDIA: 16,
} as const

export type ChannelTypeValue = (typeof CHANNEL_TYPE)[keyof typeof CHANNEL_TYPE]

/**
 * Thread auto-archive duration in minutes. Discord enforces this exact set.
 * 60 = 1h, 1440 = 1d, 4320 = 3d, 10080 = 1w.
 */
export const THREAD_AUTO_ARCHIVE = {
  ONE_HOUR: 60,
  ONE_DAY: 1440,
  THREE_DAYS: 4320,
  ONE_WEEK: 10_080,
} as const

export type ThreadAutoArchiveDuration =
  (typeof THREAD_AUTO_ARCHIVE)[keyof typeof THREAD_AUTO_ARCHIVE]
