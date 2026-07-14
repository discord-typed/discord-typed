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

export { Client, createClient } from "./client.ts"
export { RestClient, createRestClient } from "./rest.ts"
export { GatewayClient, createGatewayClient } from "./gateway.ts"
export {
  ACTIVITY_KIND_TO_TYPE,
  ACTIVITY_TYPE,
  DISCORD_API_BASE,
  DISCORD_API_VERSION,
  DISCORD_CDN_BASE,
  DISCORD_GATEWAY_VERSION,
  GATEWAY_OPCODES,
  OPTION_TYPE,
  PRESENCE_STATUS,
  type ActivityKind,
  type ActivityType,
  type OptionType,
  type PresenceStatus,
} from "./constants.ts"
export {
  definePresence,
  type ActivityInput,
  type PresenceInput,
} from "./presence.ts"

// Middleware built-ins
export {
  defineCooldown,
  guildOnly,
  ownerOnly,
  type CooldownOptions,
  type CooldownScope,
} from "./middleware-builtins.ts"

// Embed builder + COLOR constants
export {
  COLOR,
  Embed,
  isEmbed,
  type ColorInput,
  type ColorName,
  type EmbedAuthorInput,
  type EmbedFieldInput,
  type EmbedFooterInput,
} from "./embed.ts"

// Channel / Message APIs (re-exported via client.channels / client.messages)
export {
  ChannelsApi,
  MessagesApi,
  buildMessageBody,
  normaliseEmbeds,
  type AttachmentInput,
  type MessagePayload,
} from "./messages.ts"
export {
  ThreadsApi,
  type CreateForumPostOptions,
  type CreateThreadOptions,
} from "./threads.ts"
export {
  CHANNEL_TYPE,
  THREAD_AUTO_ARCHIVE,
  type ChannelTypeValue,
  type ThreadAutoArchiveDuration,
} from "./constants.ts"

// Components & Modals re-export (subpath: discord-typed/components for SSR isolation)
export {
  linkButton,
  makeComponent,
  makeModal,
  parseCustomId,
  row,
  type ParsedCustomId,
} from "./components.ts"
export {
  BUTTON_STYLE,
  COMPONENT_TYPE,
  CUSTOM_ID_SEPARATORS,
  INTERACTION_CALLBACK_TYPE,
  TEXT_INPUT_STYLE,
  type ButtonStyle,
  type ButtonStyleKind,
  type ComponentTypeValue,
  type TextInputStyle,
  type TextInputStyleKind,
} from "./constants.ts"
export type { ModuleContext } from "./types.ts"
export type * from "./types.ts"
export { GatewayIntentBits } from "discord-api-types/v10"

// Runtime re-export (also available via `discord-typed/runtime`).
export {
  startApp,
  type StartAppOptions,
  type StartedApp,
} from "./runtime/index.ts"

// Voice (Wave 19)
export {
  VoiceConnection,
  AudioPlayer,
  AudioResource,
  createAudioResource,
  VOICE_OPCODES,
  VOICE_SPEAKING_FLAGS,
  OPUS_SAMPLE_RATE,
  OPUS_CHANNELS,
  OPUS_FRAME_SIZE,
  PCM_BYTES_PER_FRAME,
  type VoiceConnectionStatus,
  type VoiceConnectionEvents,
  type VoiceConnectionOptions,
  type AudioPlayerStatus,
  type AudioPlayerEvents,
  type AudioResourceOptions,
} from "./voice/index.ts"

// Storage (Wave 11)
export {
  createStorage,
  useStorage,
  type Storage,
  type StorageValue,
} from "./storage.ts"

// Logger re-export (also available via `discord-typed/logger`).
export {
  configureLogger,
  useLogger,
  runWithLogContext,
  getLogContext,
  type LoggerOptions,
  type LoggerLevelName,
  type LogContext,
  type RedactConfig,
} from "./logger/index.ts"
