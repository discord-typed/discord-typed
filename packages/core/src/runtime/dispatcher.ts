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

import { InteractionType } from "discord-api-types/v10"
import type { Client } from "../client.ts"
import type {
  APIApplicationCommandInteractionDataOption,
  APIChatInputApplicationCommandInteraction,
  APIInteraction,
  APIMessage,
  Component,
  ComponentContext,
  EventDefinition,
  MessageCommandContext,
  Modal,
  ModalContext,
  ReplyPayload,
  SlashCommandContext,
  SubcommandContext,
  SubcommandDefinition,
  SubcommandOption,
} from "../types.ts"
import { INTERACTION_CALLBACK_TYPE, OPTION_TYPE } from "../constants.ts"
import { parseCustomId } from "../components.ts"
import { buildMessageBody, normaliseEmbeds } from "../messages.ts"
import { runWithLogContext, useLogger } from "../logger/index.ts"
import type { MiddlewareContext, MiddlewareDefinition } from "../types.ts"
import type { LoadedCommands } from "./load-commands.ts"
import type { LoadedComponents, LoadedModals } from "./load-components.ts"
import type { LoadedEvents } from "./load-events.ts"
import type { LoadedMiddlewares } from "./load-middlewares.ts"

const logger = useLogger("dispatcher")

const MESSAGE_FLAG_EPHEMERAL = 1 << 6

export interface DispatcherOptions {
  client: Client
  commands: LoadedCommands
  components: LoadedComponents
  modals: LoadedModals
  events: LoadedEvents
  middlewares: LoadedMiddlewares
  prefix: string
}

export function attachDispatcher(options: DispatcherOptions): void {
  const { client, commands, components, modals, events, middlewares, prefix } =
    options

  client.hooks.hook("gateway:packet", (op, eventName, data) => {
    if (op !== 0 || !eventName) return

    const handlers = events.handlers.get(eventName)
    if (handlers) {
      const userId = extractUserId(eventName, data)
      for (const handler of handlers) {
        void runWithLogContext({ userId }, () =>
          runEventHandler(handler, data, client),
        )
      }
    }

    switch (eventName) {
      case "INTERACTION_CREATE": {
        const interaction = data as APIInteraction
        if (interaction.type === InteractionType.ApplicationCommand) {
          void handleSlashInteraction(
            interaction as APIChatInputApplicationCommandInteraction,
            commands,
            client,
            middlewares,
          )
        } else if (interaction.type === InteractionType.MessageComponent) {
          void handleComponentInteraction(interaction, components, client)
        } else if (interaction.type === InteractionType.ModalSubmit) {
          void handleModalInteraction(interaction, modals, client)
        }
        break
      }
      case "MESSAGE_CREATE": {
        const message = data as APIMessage
        if (message.author?.bot) return
        void handleMessage(message, commands, client, prefix, middlewares)
        break
      }
    }
  })
}

function extractUserId(eventName: string, data: unknown): string | undefined {
  if (!data || typeof data !== "object") return undefined
  const payload = data as Record<string, unknown>

  if (eventName === "MESSAGE_CREATE") {
    return (payload.author as { id?: string } | undefined)?.id
  }
  if (eventName === "INTERACTION_CREATE") {
    const member = payload.member as { user?: { id?: string } } | undefined
    const user = payload.user as { id?: string } | undefined
    return member?.user?.id ?? user?.id
  }
  const user = payload.user as { id?: string } | undefined
  if (user?.id) return user.id
  const userId = payload.user_id
  if (typeof userId === "string") return userId
  return undefined
}

async function runEventHandler(
  handler: EventDefinition,
  payload: unknown,
  client: Client,
): Promise<void> {
  try {
    await handler.execute(payload, { client })
  } catch (error) {
    logger.error(`event handler "${handler.event}" threw:`, error)
  }
}

// ──────────────────────────── slash ────────────────────────────

async function runMiddlewareChain(
  middlewares: readonly MiddlewareDefinition[],
  commandName: string,
  context: MiddlewareContext,
): Promise<boolean> {
  for (const middleware of middlewares) {
    if (
      middleware.commands &&
      middleware.commands.length > 0 &&
      !middleware.commands.includes(commandName)
    ) {
      continue
    }
    try {
      const result = await middleware.execute(context)
      if (result === false) {
        useLogger(`mw.${middleware.name}`).info(`cancelled /${commandName}`)
        return false
      }
    } catch (error) {
      useLogger(`mw.${middleware.name}`).error(
        `threw on /${commandName} — treating as cancel:`,
        error,
      )
      return false
    }
  }
  return true
}

async function handleSlashInteraction(
  interaction: APIChatInputApplicationCommandInteraction,
  commands: LoadedCommands,
  client: Client,
  middlewares: LoadedMiddlewares,
): Promise<void> {
  const name = interaction.data.name
  const resolved = commands.slash.get(name)
  if (!resolved) {
    logger.warn(`No handler for slash command /${name}`)
    return
  }

  const userId = interaction.member?.user.id ?? interaction.user?.id
  const guildId = interaction.guild_id

  await runWithLogContext({ userId }, async () => {
    const slashContext: SlashCommandContext = {
      interaction,
      client,
      reply: (response) => respondToInteraction(client, interaction, response),
      showModal: (modal) => showModal(client, interaction, modal),
    }
    const middlewareContext: MiddlewareContext = {
      command: resolved.definition,
      client,
      invocation: slashContext,
      kind: "slash",
      userId,
      guildId,
    }
    const ok = await runMiddlewareChain(
      middlewares.all,
      resolved.definition.name,
      middlewareContext,
    )
    if (!ok) return

    // ── Subcommand routing ────────────────────────────────────────
    if (resolved.subs && resolved.subs.size > 0) {
      // Cast the option through a structural shape — discord-api-types splits
      // the union per type and TS can't narrow off our numeric constant
      // without an `as const` enum import we'd rather avoid here.
      const firstOption = interaction.data.options?.[0] as
        | {
            type: number
            name: string
            options?: APIApplicationCommandInteractionDataOption[]
          }
        | undefined
      if (firstOption?.type !== OPTION_TYPE.SUB_COMMAND) {
        useLogger(name).warn("parent invoked without sub selection")
        return
      }
      const sub = resolved.subs.get(firstOption.name)
      if (!sub) {
        useLogger(name).debug(`unknown sub "${firstOption.name}", skipping`)
        return
      }
      await runSubcommand(sub, {
        source: { kind: "slash", interaction },
        parent: name,
        client,
        options: parseSlashOptions(
          firstOption.options ?? [],
          sub.options ?? [],
        ),
        reply: (response) =>
          respondToInteraction(client, interaction, response),
      })
      return
    }

    // ── Top-level command (no subs) ───────────────────────────────
    const commandLogger = useLogger(name)
    commandLogger.info("invoked")

    if (!resolved.definition.execute) {
      commandLogger.error(
        "command has no execute() and no subs — misconfigured",
      )
      return
    }

    try {
      if (resolved.definition.type === "both") {
        await resolved.definition.execute({ kind: "slash", ...slashContext })
      } else if (resolved.definition.type === "slash") {
        await resolved.definition.execute(slashContext)
      }
    } catch (error) {
      commandLogger.error("threw:", error)
    }
  })
}

// ──────────────────────────── message ────────────────────────────

async function handleMessage(
  message: APIMessage,
  commands: LoadedCommands,
  client: Client,
  prefix: string,
  middlewares: LoadedMiddlewares,
): Promise<void> {
  if (!message.content.startsWith(prefix)) return
  const withoutPrefix = message.content.slice(prefix.length).trim()
  if (!withoutPrefix) return

  const [name = "", ...rest] = withoutPrefix.split(/\s+/)
  const resolved = commands.message.get(name)
  if (!resolved) return

  const userId = message.author?.id
  // `guild_id` is documented on MESSAGE_CREATE payloads but not on
  // discord-api-types' base APIMessage — read it structurally.
  const guildId = (message as { guild_id?: string }).guild_id

  await runWithLogContext({ userId }, async () => {
    const rawArgs = withoutPrefix.slice(name.length).trim()
    const messageContext: MessageCommandContext = {
      message,
      args: rest,
      rawArgs,
      prefix,
      client,
      reply: (response) => respondToMessage(client, message, response),
    }
    const middlewareContext: MiddlewareContext = {
      command: resolved.definition,
      client,
      invocation: messageContext,
      kind: "message",
      userId,
      guildId,
    }
    const ok = await runMiddlewareChain(
      middlewares.all,
      resolved.definition.name,
      middlewareContext,
    )
    if (!ok) return

    // ── Subcommand routing for message side ────────────────────────
    if (resolved.subs && resolved.subs.size > 0) {
      const [subName, ...subArgs] = rest
      if (!subName) return
      const sub = resolved.subs.get(subName)
      if (!sub) return
      await runSubcommand(sub, {
        source: { kind: "message", message, prefix },
        parent: name,
        client,
        options: parseMessageOptions(subArgs, sub.options ?? []),
        reply: messageContext.reply,
      })
      return
    }

    // ── Top-level message command (no subs) ────────────────────────
    const commandLogger = useLogger(name)
    commandLogger.info(`message invoked (prefix=${prefix})`)

    if (!resolved.definition.execute) {
      commandLogger.error(
        "command has no execute() and no subs — misconfigured",
      )
      return
    }

    try {
      if (resolved.definition.type === "both") {
        await resolved.definition.execute({
          kind: "message",
          ...messageContext,
        })
      } else if (resolved.definition.type === "message") {
        await resolved.definition.execute(messageContext)
      }
    } catch (error) {
      commandLogger.error("threw:", error)
    }
  })
}

async function runSubcommand(
  sub: SubcommandDefinition,
  context: SubcommandContext,
): Promise<void> {
  const log = useLogger(`${context.parent}.${sub.name}`)
  log.info("sub invoked")
  try {
    // sub.execute has narrower options type generic — cast at this boundary
    // because the dispatcher only knows the erased SubcommandContext shape.
    await (sub.execute as (context: SubcommandContext) => unknown)(context)
  } catch (error) {
    log.error("threw:", error)
  }
}

// ──────────────────────────── option parsing ────────────────────────────

/**
 * Parse Discord slash interaction options into a name→value map matching
 * the sub's declared options.
 */
function parseSlashOptions(
  rawOptions: readonly APIApplicationCommandInteractionDataOption[],
  declared: readonly SubcommandOption[],
): Record<string, unknown> {
  const lookup = new Map(
    rawOptions.map((option) => [option.name, option] as const),
  )
  const result: Record<string, unknown> = {}
  for (const decl of declared) {
    const found = lookup.get(decl.name)
    if (!found) continue
    if ("value" in found) result[decl.name] = found.value
  }
  return result
}

/**
 * Parse positional message tokens against declared option order.
 * Coercion is intentionally simple:
 *   USER/ROLE/CHANNEL/MENTIONABLE → strip <@>, <@&>, <#> wrappers, leave id
 *   INTEGER/NUMBER → parseInt / parseFloat
 *   BOOLEAN → "true"|"yes"|"1" vs "false"|"no"|"0"
 *   STRING/ATTACHMENT → raw
 * For the LAST option only, remaining tokens are joined with spaces.
 */
function parseMessageOptions(
  tokens: readonly string[],
  declared: readonly SubcommandOption[],
): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (let index = 0; index < declared.length; index++) {
    const decl = declared[index]
    if (!decl) continue
    const isLast = index === declared.length - 1
    const raw = isLast ? tokens.slice(index).join(" ") : (tokens[index] ?? "")
    if (!raw) continue
    result[decl.name] = coerce(raw, decl.type)
  }
  return result
}

function coerce(raw: string, type: number): unknown {
  switch (type) {
    case OPTION_TYPE.USER:
      return raw.replace(/^<@!?(\d+)>$/, "$1")
    case OPTION_TYPE.ROLE:
      return raw.replace(/^<@&(\d+)>$/, "$1")
    case OPTION_TYPE.CHANNEL:
      return raw.replace(/^<#(\d+)>$/, "$1")
    case OPTION_TYPE.MENTIONABLE:
      return raw.replace(/^<@[!&]?(\d+)>$/, "$1")
    case OPTION_TYPE.INTEGER:
      return Number.parseInt(raw, 10)
    case OPTION_TYPE.NUMBER:
      return Number.parseFloat(raw)
    case OPTION_TYPE.BOOLEAN:
      return ["true", "yes", "1", "on"].includes(raw.toLowerCase())
    default:
      return raw
  }
}

// ──────────────────────────── reply helpers ────────────────────────────

async function respondToInteraction(
  client: Client,
  interaction: { id: string; token: string },
  response: string | ReplyPayload,
): Promise<void> {
  const payload: ReplyPayload =
    typeof response === "string" ? { content: response } : response

  if (payload.files && payload.files.length > 0) {
    logger.warn(
      "Files in interaction reply aren't supported yet — use client.channels.send() after the reply.",
    )
  }

  // Interaction-callback shape differs from a plain message — we wrap the
  // user-facing body inside { type, data: ... }. Embed builders are flattened
  // here so users can pass `new Embed()` directly.
  await client.rest.post(
    `/interactions/${interaction.id}/${interaction.token}/callback`,
    {
      type: INTERACTION_CALLBACK_TYPE.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: payload.content,
        embeds: normaliseEmbeds(
          payload.embeds as Parameters<typeof normaliseEmbeds>[0],
        ),
        components: payload.components,
        flags: payload.ephemeral ? MESSAGE_FLAG_EPHEMERAL : undefined,
      },
    },
  )
}

async function updateInteraction(
  client: Client,
  interaction: { id: string; token: string },
  response: string | ReplyPayload,
): Promise<void> {
  const payload: ReplyPayload =
    typeof response === "string" ? { content: response } : response

  await client.rest.post(
    `/interactions/${interaction.id}/${interaction.token}/callback`,
    {
      type: INTERACTION_CALLBACK_TYPE.UPDATE_MESSAGE,
      data: {
        content: payload.content,
        embeds: normaliseEmbeds(
          payload.embeds as Parameters<typeof normaliseEmbeds>[0],
        ),
        components: payload.components,
      },
    },
  )
}

async function deferComponentInteraction(
  client: Client,
  interaction: { id: string; token: string },
): Promise<void> {
  await client.rest.post(
    `/interactions/${interaction.id}/${interaction.token}/callback`,
    { type: INTERACTION_CALLBACK_TYPE.DEFERRED_UPDATE_MESSAGE },
  )
}

async function showModal(
  client: Client,
  interaction: { id: string; token: string },
  modal: { custom_id: string; title: string; components: unknown[] },
): Promise<void> {
  await client.rest.post(
    `/interactions/${interaction.id}/${interaction.token}/callback`,
    { type: INTERACTION_CALLBACK_TYPE.MODAL, data: modal },
  )
}

// ──────────────────────────── Component routing ────────────────────────────

async function handleComponentInteraction(
  interaction: APIInteraction,
  components: LoadedComponents,
  client: Client,
): Promise<void> {
  // discord-api-types splits MessageComponent into per-variant types — we
  // cast through a structural shape to access custom_id without union madness.
  const data = (interaction as { data?: { custom_id?: string } }).data
  const customId = data?.custom_id
  if (!customId) {
    logger.warn("MessageComponent interaction missing data.custom_id")
    return
  }

  // Find the component whose group matches.
  let matched: {
    component: Component
    parsed: ReturnType<typeof parseCustomId>
  } | null = null
  for (const [group, component] of components.byGroup) {
    const parsed = parseCustomId(customId, group)
    if (parsed) {
      matched = { component, parsed: parsed }
      break
    }
  }

  if (!matched?.parsed) {
    logger.debug(`No component handler for custom_id "${customId}"`)
    return
  }

  const { component, parsed } = matched
  // Defense-in-depth: if component declared types, reject unknown silently.
  if (
    component.types &&
    parsed.type &&
    !component.types.includes(parsed.type)
  ) {
    useLogger(component.group).debug(
      `received unknown type "${parsed.type}", skipping`,
    )
    return
  }

  const userId = extractUserId("INTERACTION_CREATE", interaction)

  await runWithLogContext({ userId }, async () => {
    const log = useLogger(component.group)
    log.info(`component invoked (type=${parsed.type ?? "<none>"})`)

    const stub = interaction as unknown as { id: string; token: string }
    const context: ComponentContext = {
      interaction,
      customId,
      type: parsed.type ?? "",
      params: parsed.params,
      tail: parsed.tail,
      client,
      reply: (response) => respondToInteraction(client, stub, response),
      update: (response) => updateInteraction(client, stub, response),
      defer: () => deferComponentInteraction(client, stub),
      showModal: (modal) => showModal(client, stub, modal),
    }

    try {
      await (component.execute as (context: ComponentContext) => unknown)(
        context,
      )
    } catch (error) {
      log.error("threw:", error)
    }
  })
}

// ──────────────────────────── Modal routing ────────────────────────────

async function handleModalInteraction(
  interaction: APIInteraction,
  modals: LoadedModals,
  client: Client,
): Promise<void> {
  const data = (
    interaction as {
      data?: { custom_id?: string; components?: unknown[] }
    }
  ).data
  const customId = data?.custom_id
  if (!customId) {
    logger.warn("ModalSubmit interaction missing data.custom_id")
    return
  }

  let matched: {
    modal: Modal
    parsed: ReturnType<typeof parseCustomId>
  } | null = null
  for (const [group, modal] of modals.byGroup) {
    const parsed = parseCustomId(customId, group)
    if (parsed) {
      matched = { modal, parsed }
      break
    }
  }

  if (!matched?.parsed) {
    logger.debug(`No modal handler for custom_id "${customId}"`)
    return
  }

  // Pull submitted text input values out of the nested action-row → input shape.
  const submittedFields: Record<string, string> = {}
  const rawRows = Array.isArray(data?.components) ? data?.components : []
  for (const rawRow of rawRows ?? []) {
    const row = rawRow as {
      components?: { custom_id?: string; value?: string }[]
    }
    for (const input of row.components ?? []) {
      if (input.custom_id && typeof input.value === "string") {
        submittedFields[input.custom_id] = input.value
      }
    }
  }

  const userId = extractUserId("INTERACTION_CREATE", interaction)
  const { modal, parsed } = matched

  await runWithLogContext({ userId }, async () => {
    const log = useLogger(`modal.${modal.group}`)
    log.info(`modal submitted (type=${parsed.type ?? "<none>"})`)

    const stub = interaction as unknown as { id: string; token: string }
    const context: ModalContext = {
      interaction,
      customId,
      type: parsed.type,
      params: parsed.params,
      tail: parsed.tail,
      fields: submittedFields,
      client,
      reply: (response) => respondToInteraction(client, stub, response),
      defer: () =>
        client.rest.post(`/interactions/${stub.id}/${stub.token}/callback`, {
          type: INTERACTION_CALLBACK_TYPE.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
        }),
    }

    try {
      await (modal.execute as (context: ModalContext) => unknown)(context)
    } catch (error) {
      log.error("threw:", error)
    }
  })
}

async function respondToMessage(
  client: Client,
  message: APIMessage,
  response: string | Omit<ReplyPayload, "ephemeral">,
): Promise<void> {
  const payload =
    typeof response === "string"
      ? { content: response }
      : { ...response, reply: { messageId: message.id } }
  const { body } = buildMessageBody(payload)
  await client.rest.post(`/channels/${message.channel_id}/messages`, body)
}
