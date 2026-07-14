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

import { loadConfig, type LoadConfigOptions } from "c12"
import { defu } from "defu"
import type { ClientOptions, ModuleContext } from "discord-typed"

export interface DiscordTypedConfig extends Partial<ClientOptions> {
  /** Source root. Default: "src". Set to "." to use root-level main.ts/bot.ts. */
  srcDir?: string
  /** Output dir for build artefacts. Default: ".discord-typed". */
  outDir?: string

  /** Modules / plugins. */
  modules?: (string | DiscordTypedModule)[]

  /** Runtime config exposed to bot/api/web via useRuntimeConfig(). */
  runtimeConfig?: Record<string, unknown>

  /** Auto-import behaviour. */
  imports?: {
    enabled?: boolean
    /** Globs scanned for auto-importable symbols. Default: scoped utils dirs. */
    dirs?: string[]
  }

  /** Discord application settings used by `dt deploy`. */
  application?: {
    /** Bot application id (a.k.a. CLIENT_ID). */
    id?: string
    /** Guild id used by `dt dev` for instant slash command sync. */
    devGuildId?: string
  }

  /** Message command global prefix. Default: "!". */
  prefix?: string

  /** Framework logger configuration. */
  log?: {
    /** Minimum level. Env var `LOG_LEVEL` overrides this. Default: "info". */
    level?:
      | "silent"
      | "fatal"
      | "error"
      | "warn"
      | "log"
      | "info"
      | "success"
      | "debug"
      | "trace"
      | "verbose"
    /** Auto-redaction. Bot token from process.env is always scrubbed. */
    redact?: {
      /** Extra object key names to omit from log output (case-insensitive). */
      keys?: string[]
      /** Extra string values to scrub from log output. */
      values?: string[]
    }
  }

  /** Toggle framework built-in commands. */
  builtIns?: {
    /** Enable auto-generated /help (groups commands by category). Default: true. */
    help?: boolean
  }

  /** HTTP API layer (opt-in). */
  api?: {
    enabled?: boolean
    port?: number
    host?: string
  }

  /** Web UI layer (opt-in, requires api). */
  web?: {
    enabled?: boolean
    /** Underlying engine. `nitro` is default; `elysia` is fallback. */
    engine?: "nitro" | "elysia"
    port?: number
  }
}

export interface DiscordTypedModule {
  name: string
  /**
   * Called during `startApp()` after the Client is created but before
   * commands/events are loaded from disk. Use the context to register
   * commands, events, middleware, and cron jobs programmatically.
   */
  setup: (context: ModuleContext) => void | Promise<void>
  /**
   * Config defaults this module provides. Merged into the resolved config
   * with lower precedence than the user's `discord.config.ts`.
   */
  defaults?: Partial<DiscordTypedConfig>
}

export interface ResolvedConfig extends DiscordTypedConfig {
  rootDir: string
}

const CONFIG_DEFAULTS: DiscordTypedConfig = {
  srcDir: "src",
  outDir: ".discord-typed",
  modules: [],
  runtimeConfig: {},
  imports: { enabled: true, dirs: [] },
  prefix: "!",
  builtIns: { help: true },
  api: { enabled: false, port: 3000, host: "127.0.0.1" },
  web: { enabled: false, engine: "nitro", port: 3001 },
}

export function defineConfig(config: DiscordTypedConfig): DiscordTypedConfig {
  return config
}

export function defineModule(module: DiscordTypedModule): DiscordTypedModule {
  return module
}

export async function loadDiscordTypedConfig(
  options: LoadConfigOptions<DiscordTypedConfig> = {},
): Promise<{ config: ResolvedConfig; rootDir: string }> {
  const { config, cwd } = await loadConfig<DiscordTypedConfig>({
    name: "discord",
    defaults: CONFIG_DEFAULTS,
    ...options,
  })

  const rootDir = cwd ?? process.cwd()
  return {
    rootDir,
    config: defu({ rootDir }, config, CONFIG_DEFAULTS),
  }
}
