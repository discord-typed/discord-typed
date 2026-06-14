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

import { defineCommand } from "citty"
import { resolve } from "pathe"
import { loadDiscordTypedConfig } from "@discord-typed/kit"
import { useLogger } from "discord-typed/logger"
import {
  buildHelpCommand,
  loadCommands,
  syncSlashCommands,
} from "discord-typed/runtime"
import { createRestClient } from "discord-typed"
import { loadEnv as loadEnvironment } from "../utils/env.ts"

const logger = useLogger("deploy")

export const deployCommand = defineCommand({
  meta: {
    name: "deploy",
    description:
      "Sync application (slash) commands to Discord. By default, commands deploy according to their `guildIds` (global if unset).",
  },
  args: {
    cwd: { type: "string", description: "Working directory.", default: "." },
    envFile: {
      type: "string",
      description: "Env file to load via dotenvx.",
      default: ".env",
      alias: ["env-file"],
    },
    guild: {
      type: "string",
      description:
        "Force every command to this guild id (overrides per-command guildIds). Useful for staging.",
      required: false,
    },
    global: {
      type: "boolean",
      description:
        "Force every command to global scope (ignore per-command guildIds).",
      default: false,
    },
    dryRun: {
      type: "boolean",
      description: "Show what would be pushed, don't call Discord.",
      default: false,
      alias: ["dry-run"],
    },
    clean: {
      type: "boolean",
      description:
        "Delete all commands instead of syncing — pushes an empty array to every target.",
      default: false,
    },
    force: {
      type: "boolean",
      description:
        "Skip the local payload hash cache and push every target even if unchanged.",
      default: false,
    },
  },
  async run({ args }) {
    const cwd = resolve(process.cwd(), args.cwd)
    loadEnvironment({ cwd, file: args.envFile })

    const { config, rootDir } = await loadDiscordTypedConfig({ cwd })

    const token = process.env.DISCORD_TOKEN
    if (!token) {
      logger.error("DISCORD_TOKEN is required (set it in .env)")
      process.exit(1)
    }

    const applicationId = config.application?.id
    if (!applicationId) {
      logger.error(
        "config.application.id is required — set it in discord.config.ts",
      )
      process.exit(1)
    }

    if (args.guild && args.global) {
      logger.error("--guild and --global are mutually exclusive")
      process.exit(1)
    }

    // Load command map without attaching dispatcher.
    const commands = await loadCommands(rootDir, config.srcDir ?? "src")

    // Append built-in /help to the deployable set (matches startApp behaviour).
    if (config.builtIns?.help && !commands.slash.has("help")) {
      const help = buildHelpCommand(commands.all)
      const helpResolved = { definition: help }
      commands.slash.set(help.name, helpResolved)
      commands.all.push(helpResolved)
    }

    const slashList = args.clean
      ? []
      : commands.all.filter(
          ({ definition }) =>
            definition.type === "slash" || definition.type === "both",
        )

    if (args.clean) {
      logger.warn("--clean: pushing empty command list to all targets")
    }

    const rest = createRestClient({ token })

    const forceGuild = args.guild
      ? args.guild
      : args.global
        ? undefined // explicit global = no override, but ignore guildIds below
        : undefined

    // Note: --global implies "ignore guildIds" — we handle by stripping guildIds before sync.
    const finalList = args.global
      ? slashList.map(({ definition, subs }) => ({
          definition: { ...definition, guildIds: undefined },
          subs,
        }))
      : slashList

    const result = await syncSlashCommands({
      rest,
      applicationId,
      commands: finalList,
      forceGuild,
      dryRun: args.dryRun,
      force: args.force,
      rootDir,
    })

    logger.success(
      `Done — global: ${result.global}, per-guild: ${JSON.stringify(result.perGuild)}`,
    )
  },
})
