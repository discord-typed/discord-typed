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

import { OPTION_TYPE } from "../constants.ts"
import type {
  APIApplicationCommandInteractionDataOption,
  APIEmbed,
  BothCommandDefinition,
  SubcommandDefinition,
  SubcommandOption,
} from "../types.ts"
import type { ResolvedCommand } from "./load-commands.ts"

const UNCATEGORIZED = "General"
const BLURPLE = 0x58_65_f2

/**
 * Built-in /help slash command.
 *
 * Usage:
 *   /help              → embed listing every command grouped by category
 *   /help command:foo  → detail embed for /foo (description, subs, options)
 *
 * User-authored commands/help.ts overrides this entirely.
 */
export function buildHelpCommand(
  allCommands: ResolvedCommand[],
): BothCommandDefinition {
  return {
    type: "both",
    name: "help",
    description: "Show all available commands or details for a specific one.",
    aliases: ["h", "?"],
    category: "_builtin",
    options: [
      {
        type: OPTION_TYPE.STRING,
        name: "command",
        description: "Name of the command you want detail for.",
        required: false,
      },
    ],
    execute: async (context) => {
      // Read the requested command name from whichever surface invoked us.
      const requested =
        context.kind === "slash"
          ? readStringOption(context.interaction.data.options, "command")
          : context.args[0]?.trim()

      if (requested) {
        const found = allCommands.find(
          ({ definition }) => definition.name === requested,
        )
        if (!found) {
          await replyHelp(context, {
            content: `❓ No command named \`${requested}\`. Try \`${context.kind === "slash" ? "/help" : context.prefix + "help"}\` for the full list.`,
          })
          return
        }
        await replyHelp(context, { embeds: [renderDetail(found)] })
        return
      }

      // No argument: full grouped list
      const grouped = groupByCategory(allCommands)
      const fields = [...grouped.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([category, lines]) => ({
          name: category,
          value: lines.join("\n"),
        }))

      const detailHint =
        context.kind === "slash"
          ? "Use `/help command:<name>` for option details."
          : `Use \`${context.prefix}help <name>\` for option details.`

      await replyHelp(context, {
        embeds: [
          {
            title: "Available commands",
            description: detailHint,
            color: BLURPLE,
            fields,
          },
        ],
      })
    },
  }
}

/**
 * Unified reply that hides slash responses (ephemeral) but lets message
 * responses behave normally (Discord has no "ephemeral" for messages).
 */
async function replyHelp(
  context: Parameters<NonNullable<BothCommandDefinition["execute"]>>[0],
  payload: { content?: string; embeds?: APIEmbed[] },
): Promise<void> {
  if (context.kind === "slash") {
    await context.reply({ ...payload, ephemeral: true })
  } else {
    await context.reply(payload)
  }
}

function groupByCategory(commands: ResolvedCommand[]): Map<string, string[]> {
  const groups = new Map<string, string[]>()
  for (const { definition, subs } of commands) {
    const rawCategory = definition.category
    const key =
      rawCategory && rawCategory !== "_builtin" ? rawCategory : UNCATEGORIZED
    const list = groups.get(key) ?? []

    if (subs && subs.size > 0) {
      for (const sub of subs.values()) {
        list.push(`\`/${definition.name} ${sub.name}\` — ${sub.description}`)
      }
    } else {
      const description =
        "description" in definition && definition.description
          ? definition.description
          : "(no description)"
      list.push(`\`/${definition.name}\` — ${description}`)
    }

    groups.set(key, list)
  }
  return groups
}

function renderDetail(resolved: ResolvedCommand): APIEmbed {
  const { definition, subs } = resolved
  const category =
    definition.category && definition.category !== "_builtin"
      ? definition.category
      : UNCATEGORIZED

  const fields: APIEmbed["fields"] = [
    { name: "Category", value: category, inline: true },
    { name: "Type", value: definition.type, inline: true },
  ]

  if (subs && subs.size > 0) {
    for (const sub of subs.values()) {
      fields.push({
        name: `↳ /${definition.name} ${sub.name}`,
        value:
          sub.description +
          (sub.options && sub.options.length > 0
            ? "\n" + renderOptionsList(sub.options)
            : ""),
      })
    }
  } else if ("options" in definition && definition.options) {
    fields.push({
      name: "Options",
      value: renderRawOptionsList(definition.options) || "(none)",
    })
  }

  if (
    definition.type === "message" ||
    (definition.type === "both" && "aliases" in definition)
  ) {
    const aliases =
      "aliases" in definition && definition.aliases?.length
        ? definition.aliases.map((alias) => `\`${alias}\``).join(", ")
        : "(none)"
    fields.push({ name: "Message aliases", value: aliases, inline: true })
  }

  return {
    title: `/${definition.name}`,
    description:
      "description" in definition && definition.description
        ? definition.description
        : "(no description)",
    color: BLURPLE,
    fields,
  }
}

function renderOptionsList(options: readonly SubcommandOption[]): string {
  return options
    .map((option) => {
      const required = option.required ? "**required**" : "optional"
      return `• \`${option.name}\` (${typeName(option.type)}, ${required}) — ${option.description}`
    })
    .join("\n")
}

function renderRawOptionsList(options: readonly unknown[]): string {
  return options
    .map((rawOption) => {
      const option = rawOption as {
        name?: string
        description?: string
        type?: number
        required?: boolean
      }
      const required = option.required ? "**required**" : "optional"
      return `• \`${option.name ?? "?"}\` (${typeName(option.type ?? 0)}, ${required}) — ${option.description ?? "—"}`
    })
    .join("\n")
}

function typeName(type: number): string {
  switch (type) {
    case OPTION_TYPE.STRING:
      return "string"
    case OPTION_TYPE.INTEGER:
      return "integer"
    case OPTION_TYPE.BOOLEAN:
      return "boolean"
    case OPTION_TYPE.USER:
      return "user"
    case OPTION_TYPE.CHANNEL:
      return "channel"
    case OPTION_TYPE.ROLE:
      return "role"
    case OPTION_TYPE.MENTIONABLE:
      return "mentionable"
    case OPTION_TYPE.NUMBER:
      return "number"
    case OPTION_TYPE.ATTACHMENT:
      return "attachment"
    default:
      return `type=${type}`
  }
}

function readStringOption(
  options: readonly APIApplicationCommandInteractionDataOption[] | undefined,
  name: string,
): string | undefined {
  const found = options?.find((option) => option.name === name)
  if (!found || !("value" in found)) return undefined
  return typeof found.value === "string" ? found.value : undefined
}

// Silence "imported but only used as type" — re-export shape for downstream typing.
export type { SubcommandDefinition }
