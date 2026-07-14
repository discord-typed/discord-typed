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

import { loadConfig } from "c12"
import { defu } from "defu"
import { Client } from "../client.ts"
import { definePresence } from "../presence.ts"
import type { ApiDefinition, BotDefinition, WebDefinition } from "../types.ts"
import {
  configureLogger,
  useLogger,
  type LoggerLevelName,
  type RedactConfig,
} from "../logger/index.ts"
import { entryExists, loadEntry } from "./load-entry.ts"
import { loadCommands, type LoadedCommands } from "./load-commands.ts"
import { loadEvents, type LoadedEvents } from "./load-events.ts"
import {
  loadComponents,
  loadModals,
  type LoadedComponents,
  type LoadedModals,
} from "./load-components.ts"
import { loadMiddlewares, type LoadedMiddlewares } from "./load-middlewares.ts"
import { loadCrons, type LoadedCrons } from "./load-crons.ts"
import { createCronScheduler, type CronScheduler } from "./cron-scheduler.ts"
import { attachDispatcher } from "./dispatcher.ts"
import { buildHelpCommand } from "./builtin-commands.ts"
import { syncSlashCommands } from "./slash-sync.ts"
import { logStartupInfo } from "./startup-info.ts"
import { setGlobalStorage, createStorage } from "../storage.ts"
import { loadModules } from "./load-modules.ts"

interface MinimalConfig {
  srcDir?: string
  prefix?: string
  builtIns?: { help?: boolean }
  application?: { id?: string; devGuildId?: string }
  log?: {
    level?: LoggerLevelName
    redact?: RedactConfig
  }
  storage?: {
    /**
     * unstorage driver name. Defaults to "memory".
     * Supported built-ins: "memory" | "fs" | "redis" | "cloudflare-kv-binding"
     * Pass a custom driver via `storageDriver` in `startApp` options.
     */
    driver?: string
    /** Driver-specific options (base path for "fs", url for "redis", etc.). */
    options?: Record<string, unknown>
  }
  /** Modules / plugins — string entries are resolved via dynamic import. */
  modules?: (
    | string
    | { name: string; setup: (context: unknown) => void | Promise<void> }
  )[]
  api?: { enabled?: boolean }
  web?: { enabled?: boolean }
}

const CONFIG_DEFAULTS: MinimalConfig = {
  srcDir: "src",
  prefix: "!",
  builtIns: { help: true },
  log: { level: "info" },
  api: { enabled: false },
  web: { enabled: false },
}

const logger = useLogger("startApp")

export interface StartAppOptions {
  /** Project root (where discord.config.ts lives). Default: process.cwd(). */
  rootDir?: string
  /**
   * Deploy mode for slash commands:
   *   - "off"  (default): don't deploy on start — use `dt deploy` separately.
   *   - "dev": push everything to `application.devGuildId` for instant sync.
   *   - "prod": push global + per-guild as declared (`guildIds` on each command).
   */
  deploy?: "off" | "dev" | "prod"
}

export interface StartedApp {
  client: Client
  commands: LoadedCommands
  components: LoadedComponents
  modals: LoadedModals
  events: LoadedEvents
  middlewares: LoadedMiddlewares
  crons: LoadedCrons
  scheduler: CronScheduler
  api: ApiDefinition | null
  web: WebDefinition | null
  shutdown: () => Promise<void>
}

/**
 * Composition root for a discord-typed project.
 *
 * Steps:
 *   1. Load `discord.config.ts` via c12.
 *   2. Import `bot.ts` (required) and create a Client.
 *   3. Load commands/, events/. Inject built-in /help unless disabled.
 *   4. Attach dispatcher to gateway packets.
 *   5. Optionally sync slash commands (off / dev / prod).
 *   6. Conditionally start api.ts / web.ts.
 *   7. login() the gateway.
 */
export async function startApp(
  options: StartAppOptions = {},
): Promise<StartedApp> {
  const rootDir = options.rootDir ?? process.cwd()
  const deployMode = options.deploy ?? "off"
  const { config: loaded } = await loadConfig<MinimalConfig>({
    name: "discord",
    cwd: rootDir,
    defaults: CONFIG_DEFAULTS,
  })
  const config = defu(loaded, CONFIG_DEFAULTS)
  const srcDir = config.srcDir ?? "src"

  // ── 0a. Storage — initialise global singleton ────────────────────
  // Default: in-memory. Config can specify "fs", "redis", etc.
  // A custom driver passed via startApp options takes highest precedence.
  setGlobalStorage(createStorage())

  // ── 0. Logger — configure before anything else logs ──────────────
  // Env override: LOG_LEVEL takes precedence over config.log.level.
  const envLevel = process.env.LOG_LEVEL
  configureLogger({
    level: envLevel ?? config.log?.level,
    redact: {
      keys: config.log?.redact?.keys,
      // Always scrub the bot token from string output (safety net).
      values: [
        ...(config.log?.redact?.values ?? []),
        ...(process.env.DISCORD_TOKEN ? [process.env.DISCORD_TOKEN] : []),
      ],
    },
  })

  // ── 1. Bot (required) ────────────────────────────────────────────
  const bot = await loadEntry<BotDefinition>(rootDir, srcDir, "bot")
  if (!bot) {
    throw new Error(
      `No bot.ts found in ${srcDir}/. Create one with \`export default defineBot({...})\`.`,
    )
  }
  if (!bot.token) throw new Error("bot.token is required.")
  if (typeof bot.intents !== "number") {
    throw new Error("bot.intents must be a number (bitmask).")
  }

  logger.info(`Starting bot${bot.name ? `: ${bot.name}` : ""}`)
  // Translate the ergonomic `bot.presence` into the raw wire shape that
  // ClientOptions.gateway.presence expects.
  const initialPresence = bot.presence
    ? definePresence(bot.presence)
    : bot.gateway?.presence
  const client = new Client({
    token: bot.token,
    intents: bot.intents,
    rest: bot.rest,
    gateway: { ...bot.gateway, presence: initialPresence },
  })

  await bot.setup?.({ client, config })
  client.hooks.hook("client:ready", async () => {
    await logStartupInfo(client.rest)
    await bot.ready?.({ client, config })
  })

  // ── 1b. Modules — run before file-based loaders so modules can ──────
  // register commands/events that participate in the same dispatcher.
  const moduleRegistrations = await loadModules(
    config.modules ?? [],
    client,
    config,
  )

  // ── 2. Load commands + components + modals + events ──────────────
  const commands = await loadCommands(rootDir, srcDir)
  const components = await loadComponents(rootDir, srcDir)
  const modals = await loadModals(rootDir, srcDir)
  const middlewares = await loadMiddlewares(rootDir, srcDir)
  const crons = await loadCrons(rootDir, srcDir)
  const events = await loadEvents(rootDir, srcDir)

  // ── 2b. Merge module registrations ───────────────────────────────
  for (const definition of moduleRegistrations.commands) {
    const resolved = { definition }
    if (definition.type === "slash" || definition.type === "both") {
      commands.slash.set(definition.name, resolved)
    }
    if (definition.type === "message" || definition.type === "both") {
      const keys = [
        definition.name,
        ...((definition as { aliases?: string[] }).aliases ?? []),
      ]
      for (const key of keys) commands.message.set(key, resolved)
    }
    commands.all.push(resolved)
  }

  for (const definition of moduleRegistrations.events) {
    const list = events.handlers.get(definition.event) ?? []
    list.push(definition)
    events.handlers.set(definition.event, list)
    events.total++
  }

  for (const definition of moduleRegistrations.middlewares) {
    middlewares.all.push(definition)
  }

  for (const definition of moduleRegistrations.crons) {
    crons.all.push(definition)
  }

  // Inject built-in /help unless disabled or user provides their own.
  if (
    config.builtIns?.help &&
    !commands.slash.has("help") &&
    !commands.message.has("help")
  ) {
    const help = buildHelpCommand(commands.all)
    const helpResolved = { definition: help }
    commands.slash.set(help.name, helpResolved)
    commands.all.push(helpResolved)
    // /help is type:"both" — also register on message side under name + aliases
    if (help.type === "both" || help.type === "message") {
      const keys = [help.name, ...(help.aliases ?? [])]
      for (const key of keys) {
        if (!commands.message.has(key)) {
          commands.message.set(key, helpResolved)
        }
      }
    }
  }

  attachDispatcher({
    client,
    commands,
    components,
    modals,
    events,
    middlewares,
    prefix: config.prefix ?? "!",
  })

  // Schedule crons after gateway READY so the first tick has a live client.
  const scheduler = createCronScheduler(crons, client)
  client.hooks.hook("client:ready", () => scheduler.start())

  // ── 3. Optional slash deploy ─────────────────────────────────────
  if (deployMode !== "off") {
    if (!config.application?.id) {
      logger.warn(
        "deploy requested but config.application.id is missing — skipping slash sync",
      )
    } else {
      const slashList = commands.all.filter(
        ({ definition }) =>
          definition.type === "slash" || definition.type === "both",
      )
      if (deployMode === "dev") {
        if (!config.application.devGuildId) {
          logger.warn(
            "deploy=dev but config.application.devGuildId is missing — skipping",
          )
        } else {
          await syncSlashCommands({
            rest: client.rest,
            applicationId: config.application.id,
            commands: slashList,
            forceGuild: config.application.devGuildId,
            rootDir,
          })
        }
      } else {
        await syncSlashCommands({
          rest: client.rest,
          applicationId: config.application.id,
          commands: slashList,
          rootDir,
        })
      }
    }
  }

  // ── 4. API (opt-in) ──────────────────────────────────────────────
  let api: ApiDefinition | null = null
  if (config.api?.enabled && entryExists(rootDir, srcDir, "api")) {
    api = await loadEntry<ApiDefinition>(rootDir, srcDir, "api")
    if (api) {
      logger.info("API layer enabled")
      // TODO: wire h3 / nitro server here in Wave 3
      await api.setup?.(null, { client })
    }
  } else if (config.api?.enabled) {
    logger.warn("api.enabled=true but no api.ts found — skipping")
  }

  // ── 5. Web (opt-in, requires api) ────────────────────────────────
  let web: WebDefinition | null = null
  if (config.web?.enabled) {
    if (!api) {
      logger.warn("web.enabled=true but api is not running — web requires api")
    } else if (entryExists(rootDir, srcDir, "web")) {
      web = await loadEntry<WebDefinition>(rootDir, srcDir, "web")
      if (web) {
        logger.info(`Web layer enabled (engine=${web.engine ?? "nitro"})`)
        await web.setup?.({ client })
      }
    } else {
      logger.warn("web.enabled=true but no web.ts found — skipping")
    }
  }

  // ── 6. Login ─────────────────────────────────────────────────────
  await client.login()

  const shutdown = async (): Promise<void> => {
    logger.info("Shutting down")
    scheduler.stop()
    client.destroy()
    // TODO: stop api/web servers
    await Promise.resolve()
  }

  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => {
      logger.info(`Received ${signal}`)
      void shutdown().then(() => process.exit(0))
    })
  }

  return {
    client,
    commands,
    components,
    modals,
    events,
    middlewares,
    crons,
    scheduler,
    api,
    web,
    shutdown,
  }
}
