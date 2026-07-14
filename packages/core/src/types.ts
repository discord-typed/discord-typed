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

import type {
  APIChatInputApplicationCommandInteraction,
  APIEmbed,
  APIInteraction,
  APIMessage,
  GatewayDispatchEvents,
  RESTPostAPIApplicationCommandsJSONBody,
} from "discord-api-types/v10"
import type { PresenceInput } from "./presence.ts"
import type {
  ButtonStyle,
  ButtonStyleKind,
  TextInputStyle,
  TextInputStyleKind,
} from "./constants.ts"
import type { AttachmentInput } from "./messages.ts"

export type {
  APIApplicationCommand,
  APIApplicationCommandInteraction,
  APIApplicationCommandInteractionDataOption,
  APIChannel,
  APIChatInputApplicationCommandInteraction,
  APIEmbed,
  APIGuild,
  APIGuildMember,
  APIInteraction,
  APIMessage,
  APIUser,
  GatewayDispatchEvents,
  GatewayDispatchPayload,
  GatewayIntentBits,
  GatewayReceivePayload,
  GatewaySendPayload,
  RESTGetAPIGatewayBotResult,
  RESTPostAPIApplicationCommandsJSONBody,
  RESTPostAPIChannelMessageJSONBody,
} from "discord-api-types/v10"

export type Awaitable<T> = T | Promise<T>

export type DeepPartial<T> = T extends object
  ? { [K in keyof T]?: DeepPartial<T[K]> }
  : T

// ──────────────────────────── Client ────────────────────────────

export interface ClientOptions {
  token: string
  intents: number
  apiVersion?: number
  rest?: {
    baseURL?: string
    timeout?: number
    retries?: number
  }
  gateway?: {
    largeThreshold?: number
    shards?: number | "auto"
    presence?: GatewayPresenceUpdateData
  }
}

export interface GatewayPresenceUpdateData {
  status?: "online" | "dnd" | "idle" | "invisible" | "offline"
  afk?: boolean
  since?: number | null
  activities?: GatewayActivity[]
}

export interface GatewayActivity {
  name: string
  type: 0 | 1 | 2 | 3 | 4 | 5
  url?: string
  state?: string
}

export interface ClientHooks {
  "client:ready": () => Awaitable<void>
  "client:error": (error: Error) => Awaitable<void>
  "gateway:open": () => Awaitable<void>
  "gateway:close": (code: number, reason: string) => Awaitable<void>
  "gateway:packet": (op: number, t: string | null, d: unknown) => void
  "rest:request": (method: string, path: string) => void
  "rest:response": (method: string, path: string, status: number) => void
}

// ──────────────────────────── Bot ────────────────────────────

export interface BotDefinition extends ClientOptions {
  /** Optional name shown in dev logs. */
  name?: string
  /**
   * Initial presence sent inside the IDENTIFY payload. Accepts the ergonomic
   * form (use `definePresence(...)` or a literal object) — the framework
   * converts it to Discord's wire shape.
   *
   * Note: `gateway.presence` (legacy ClientOptions location) still works but
   * expects the raw wire shape. Prefer this top-level field.
   */
  presence?: PresenceInput
  /** Setup hook — runs after Client is created, before login. */
  setup?: (context: BotContext) => Awaitable<void>
  /** Called after gateway READY. */
  ready?: (context: BotContext) => Awaitable<void>
}

export interface BotContext {
  /** Set later by framework — typed loosely to avoid circular imports. */
  readonly client: unknown
  readonly config: unknown
}

// ──────────────────────────── Commands ────────────────────────────

export type CommandType = "slash" | "message" | "both"

export interface ReplyPayload {
  content?: string
  /** Accepts plain APIEmbed objects or Embed builder instances — framework calls .toJSON(). */
  embeds?: (APIEmbed | { toJSON(): APIEmbed })[]
  /** Action rows of buttons / select menus. Use `row()` + `component.button()` to build. */
  components?: unknown[]
  /** File attachments. Only honoured by message context replies for now — slash will warn. */
  files?: AttachmentInput[]
  ephemeral?: boolean
}

export interface SlashCommandContext {
  interaction: APIChatInputApplicationCommandInteraction
  client: unknown
  reply: (response: string | ReplyPayload) => Promise<void>
  /** Show a modal — wraps INTERACTION_CALLBACK type=9 with the modal payload. */
  showModal: (modal: {
    custom_id: string
    title: string
    components: unknown[]
  }) => Promise<void>
}

export interface MessageCommandContext {
  message: APIMessage
  args: string[]
  rawArgs: string
  prefix: string
  client: unknown
  reply: (response: string | Omit<ReplyPayload, "ephemeral">) => Promise<void>
}

/** Shared fields auto-injected by the loader. */
export interface CommandMetadata {
  /** Category derived from parent folder, e.g. commands/admin/kick.ts → "admin". */
  category?: string
  /**
   * If set, deploy only to these guilds; otherwise deploy globally.
   * Combine `guildIds` per command in different files to mix scopes within one project.
   */
  guildIds?: string[]
}

export interface SlashCommandDefinition extends CommandMetadata {
  type: "slash"
  name: string
  description: string
  options?: RESTPostAPIApplicationCommandsJSONBody["options"]
  defaultMemberPermissions?: string
  dmPermission?: boolean
  nsfw?: boolean
  /**
   * Required UNLESS this command acts as a parent that has subcommands
   * declared via folder convention (commands/<name>/<sub>.ts). When subs
   * exist, Discord disallows invoking the parent directly, so execute must
   * be omitted; the loader enforces this.
   */
  execute?: (context: SlashCommandContext) => Awaitable<void>
}

export interface MessageCommandDefinition extends CommandMetadata {
  type: "message"
  name: string
  aliases?: string[]
  description?: string
  /** See SlashCommandDefinition.execute — same parent-with-subs rule applies. */
  execute?: (context: MessageCommandContext) => Awaitable<void>
}

export interface BothCommandDefinition extends CommandMetadata {
  type: "both"
  name: string
  description: string
  aliases?: string[]
  options?: RESTPostAPIApplicationCommandsJSONBody["options"]
  /** See SlashCommandDefinition.execute — same parent-with-subs rule applies. */
  execute?: (
    context:
      | ({ kind: "slash" } & SlashCommandContext)
      | ({ kind: "message" } & MessageCommandContext),
  ) => Awaitable<void>
}

export type CommandDefinition =
  | SlashCommandDefinition
  | MessageCommandDefinition
  | BothCommandDefinition

// ──────────────────────────── Subcommands ────────────────────────────

/**
 * Single option definition for a subcommand. Mirrors Discord's
 * ApplicationCommandOption shape, minus the SUB_COMMAND / SUB_COMMAND_GROUP
 * types (those are expressed through the folder convention).
 */
export interface SubcommandOption {
  /** OPTION_TYPE.* — STRING/INTEGER/BOOLEAN/USER/CHANNEL/ROLE/MENTIONABLE/NUMBER/ATTACHMENT. */
  type: 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11
  name: string
  description: string
  required?: boolean
  choices?: readonly { name: string; value: string | number }[]
  min_value?: number
  max_value?: number
  min_length?: number
  max_length?: number
  channel_types?: readonly number[]
  autocomplete?: boolean
}

/** Map a Discord option type number to the JS value type the user receives. */
export type SubcommandOptionValueOf<T extends number> = T extends
  | 3
  | 6
  | 7
  | 8
  | 9
  | 11
  ? string
  : T extends 4 | 10
    ? number
    : T extends 5
      ? boolean
      : unknown

type IsRequired<O> = O extends { required: true } ? true : false

/** Build a typed `options` map from a tuple of option defs. */
export type InferOptions<T extends readonly SubcommandOption[]> = {
  [K in T[number] as IsRequired<K> extends true
    ? K["name"]
    : never]: SubcommandOptionValueOf<K["type"]>
} & {
  [K in T[number] as IsRequired<K> extends true
    ? never
    : K["name"]]?: SubcommandOptionValueOf<K["type"]>
}

export interface SubcommandContext<Options = Record<string, unknown>> {
  /** Either the slash interaction or the synthesised message context. */
  source:
    | { kind: "slash"; interaction: APIChatInputApplicationCommandInteraction }
    | { kind: "message"; message: APIMessage; prefix: string }
  /** Parent slash command name, e.g. "user" for /user kick. */
  parent: string
  /** Parsed options matching this sub's `options` declaration. */
  options: Options
  client: unknown
  reply: (response: string | ReplyPayload) => Promise<void>
}

export interface SubcommandDefinition<
  T extends readonly SubcommandOption[] = readonly SubcommandOption[],
> {
  name: string
  description: string
  options?: T
  execute: (context: SubcommandContext<InferOptions<T>>) => Awaitable<void>
}

// ──────────────────────────── Components ────────────────────────────

/**
 * Discord message-component interaction (button click, select menu).
 * Our router pulls `group` and `type` out of `data.custom_id` for you.
 */
export interface ComponentContext<TType extends string = string> {
  interaction: APIInteraction
  /** Full original custom_id (escape hatch). */
  customId: string
  /** First segment after group — typically the "action" identifier. */
  type: TType
  /** All segments after group, split by separator (`:` or `_`). */
  params: string[]
  /** Raw rest of custom_id after group + separator (untokenised). */
  tail: string
  client: unknown
  reply: (response: string | ReplyPayload) => Promise<void>
  /** Edit the original message the component is attached to. */
  update: (response: string | ReplyPayload) => Promise<void>
  /** Acknowledge silently — no visible response, no "interaction failed" error. */
  defer: () => Promise<void>
  /** Open a modal in response to this component click. */
  showModal: (modal: {
    custom_id: string
    title: string
    components: unknown[]
  }) => Promise<void>
}

export interface ComponentDefinition<
  TTypes extends readonly string[] = readonly string[],
> {
  /** Logical group / subclass name. Matches custom_ids starting with `${group}{sep}…`. */
  group: string
  /**
   * Optional fixed set of `type` values. When declared:
   *  - `context.type` is narrowed to the union of these literals
   *  - runtime silently skips unknown types (defense in depth)
   *  - the typed `.button()` builder rejects out-of-set type at compile time
   */
  types?: TTypes
  execute: (
    context: ComponentContext<
      TTypes extends readonly string[] ? TTypes[number] : string
    >,
  ) => Awaitable<void>
}

/** Wire-shape pieces we emit to Discord. */
export interface ApiButton {
  type: 2
  style: ButtonStyle
  label?: string
  emoji?: { name?: string; id?: string; animated?: boolean }
  custom_id?: string
  url?: string
  disabled?: boolean
}

export interface ApiTextInput {
  type: 4
  style: TextInputStyle
  custom_id: string
  label: string
  placeholder?: string
  value?: string
  required?: boolean
  min_length?: number
  max_length?: number
}

export interface ApiActionRow<T = ApiButton | ApiTextInput> {
  type: 1
  components: T[]
}

/**
 * Component instance returned by `defineComponent` — the bare definition
 * plus typed builder methods that automatically prepend `group + ":"` to
 * the custom_id and narrow `type` to the declared union.
 */
export interface Component<
  TTypes extends readonly string[] = readonly string[],
> extends ComponentDefinition<TTypes> {
  /** Build a clickable button with custom_id `${group}:${type}`. */
  button(options: {
    type: TTypes extends readonly string[] ? TTypes[number] : string
    style?: ButtonStyle | ButtonStyleKind
    label?: string
    emoji?: string | { name?: string; id?: string; animated?: boolean }
    disabled?: boolean
    /** Optional suffix appended after `${group}:${type}:` — for dynamic params. */
    suffix?: string
  }): ApiButton
}

// ──────────────────────────── Modals ────────────────────────────

export interface ModalFieldDefinition {
  /**
   * Field key — used both as Discord's internal `custom_id` for the text input
   * AND as the property name on `context.fields[name]` when the modal submits.
   * Framework owns the wire-level id; you just pick a stable name.
   */
  name: string
  label: string
  style: TextInputStyle | TextInputStyleKind
  placeholder?: string
  required?: boolean
  /** Default value pre-filled into the input. */
  value?: string
  minLength?: number
  maxLength?: number
}

export interface ModalContext<
  TFields extends readonly ModalFieldDefinition[] =
    readonly ModalFieldDefinition[],
> {
  interaction: APIInteraction
  customId: string
  /** First segment after group (may be undefined when modal carries no type). */
  type: string | undefined
  params: string[]
  tail: string
  /** Submitted values keyed by field name. */
  fields: {
    [F in TFields[number] as F["name"]]: F["required"] extends true
      ? string
      : string | undefined
  }
  client: unknown
  reply: (response: string | ReplyPayload) => Promise<void>
  defer: () => Promise<void>
}

export interface ModalDefinition<
  TFields extends readonly ModalFieldDefinition[] =
    readonly ModalFieldDefinition[],
> {
  group: string
  /** Declared fields — at most 5 (Discord limit) per modal. */
  fields: TFields
  execute: (context: ModalContext<TFields>) => Awaitable<void>
}

export interface Modal<
  TFields extends readonly ModalFieldDefinition[] =
    readonly ModalFieldDefinition[],
> extends ModalDefinition<TFields> {
  /**
   * Build a modal payload that can be sent via `context.showModal()`.
   * The framework auto-prepends `${group}:` to your `type` to form custom_id.
   */
  build(options?: { type?: string; title: string; suffix?: string }): {
    custom_id: string
    title: string
    components: ApiActionRow<ApiTextInput>[]
  }
}

export type { ButtonStyle, TextInputStyle } from "./constants.ts"

// ──────────────────────────── Events ────────────────────────────

export type EventName = `${GatewayDispatchEvents}` | (string & {})

export interface EventDefinition<T = unknown> {
  /** Gateway dispatch event name, e.g. "MESSAGE_CREATE". */
  event: EventName
  once?: boolean
  execute: (payload: T, context: { client: unknown }) => Awaitable<void>
}

// ──────────────────────────── Middleware ────────────────────────────

export interface MiddlewareContext {
  command: CommandDefinition
  client: unknown
  /** The actual command invocation context (slash or message). */
  invocation: SlashCommandContext | MessageCommandContext
  /** Resolved surface — same data as `invocation.kind` would imply. */
  kind: "slash" | "message"
  /** Discord user id of the invoker (best-effort). */
  userId: string | undefined
  /** Guild id when the command ran in a guild; undefined for DMs. */
  guildId: string | undefined
}

export interface MiddlewareDefinition {
  name: string
  /** Lower runs earlier. Default 100. */
  order?: number
  /**
   * Restrict which commands this middleware applies to. Matches by command
   * name. Omit / empty → applies to every command.
   */
  commands?: readonly string[]
  /**
   * Return false (or throw) to cancel command execution. Returning undefined /
   * true (or simply not returning) continues the chain.
   */
  execute: (context: MiddlewareContext) => Awaitable<boolean | void>
}

// ──────────────────────────── Module ────────────────────────────

/**
 * Context passed to every module's `setup()` function.
 * Modules use these methods to register commands, events, middleware,
 * and cron jobs alongside the file-based convention.
 */
export interface ModuleContext {
  /** Resolved project config (modules may read it but should not mutate). */
  readonly config: unknown
  /** Live client instance — not yet connected when setup() runs. */
  readonly client: unknown
  /** Register a command from within a module. */
  addCommand: (definition: CommandDefinition) => void
  /** Register a gateway event handler from within a module. */
  addEvent: <T = unknown>(definition: EventDefinition<T>) => void
  /** Register a middleware from within a module. */
  addMiddleware: (definition: MiddlewareDefinition) => void
  /** Register a cron job from within a module. */
  addCron: (definition: CronDefinition) => void
}

// ──────────────────────────── Cron ────────────────────────────

export interface CronDefinition {
  name: string
  /** Cron expression, e.g. "0 *\/5 * * * *". */
  schedule: string
  timezone?: string
  execute: (context: { client: unknown }) => Awaitable<void>
}

// ──────────────────────────── Api / Web ────────────────────────────

export interface ApiDefinition {
  port?: number
  host?: string
  /** Discord OAuth2 client used to verify bot author identity. */
  oauth: {
    clientId: string
    clientSecret: string
    redirectUri: string
  }
  /** Setup hook — receives the h3 app. */
  setup?: (app: unknown, context: { client: unknown }) => Awaitable<void>
}

export interface WebDefinition {
  /** Engine for the web layer. `nitro` is default; `elysia` is fallback. */
  engine?: "nitro" | "elysia"
  /** Where compiled pages/layouts live during dev. */
  dir?: string
  setup?: (context: { client: unknown }) => Awaitable<void>
}
