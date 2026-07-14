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

export {
  defineConfig,
  defineModule,
  loadDiscordTypedConfig,
  type DiscordTypedConfig,
  type DiscordTypedModule,
  type ResolvedConfig,
} from "./config.ts"

export {
  defineApi,
  defineBot,
  defineCommand,
  defineComponent,
  defineCron,
  defineEvent,
  defineMiddleware,
  defineModal,
  defineSubcommand,
  defineWeb,
} from "./define.ts"

// Component builders for use inside command execute() bodies.
export { linkButton, row } from "discord-typed/components"

// Middleware built-ins
export {
  defineCooldown,
  guildOnly,
  ownerOnly,
  type CooldownOptions,
  type CooldownScope,
} from "discord-typed"

// Embed builder + COLOR constants
export {
  COLOR,
  Embed,
  type ColorInput,
  type ColorName,
  type EmbedAuthorInput,
  type EmbedFieldInput,
  type EmbedFooterInput,
} from "discord-typed"

// Message helper types
export type { AttachmentInput, MessagePayload } from "discord-typed"

// Threads / Forum / News
export {
  CHANNEL_TYPE,
  THREAD_AUTO_ARCHIVE,
  type ChannelTypeValue,
  type CreateForumPostOptions,
  type CreateThreadOptions,
  type ThreadAutoArchiveDuration,
} from "discord-typed"
export {
  BUTTON_STYLE,
  TEXT_INPUT_STYLE,
  type ButtonStyle,
  type ButtonStyleKind,
  type TextInputStyle,
  type TextInputStyleKind,
} from "discord-typed"

// Re-export Discord OPTION_TYPE constants for ergonomic use in defineSubcommand options.
export {
  ACTIVITY_TYPE,
  OPTION_TYPE,
  PRESENCE_STATUS,
  definePresence,
  type ActivityInput,
  type ActivityKind,
  type ActivityType,
  type OptionType,
  type PresenceInput,
  type PresenceStatus,
} from "discord-typed"

// Storage (Wave 11)
export {
  createStorage,
  useStorage,
  type Storage,
  type StorageValue,
} from "discord-typed"

// Re-export logger primitives for ergonomic single-import usage in user code.
export {
  configureLogger,
  useLogger,
  runWithLogContext,
  getLogContext,
  type LogContext,
  type LoggerLevelName,
  type LoggerOptions,
  type RedactConfig,
} from "discord-typed/logger"
