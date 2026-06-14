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

import { createHooks, type Hookable } from "hookable"
import { defu } from "defu"
import { useLogger } from "./logger/index.ts"
import { RestClient } from "./rest.ts"
import { GatewayClient } from "./gateway.ts"
import { GATEWAY_OPCODES } from "./constants.ts"
import {
  definePresence,
  PresenceThrottle,
  type PresenceInput,
} from "./presence.ts"
import { ChannelsApi, MessagesApi } from "./messages.ts"
import { ThreadsApi } from "./threads.ts"
import type { ClientHooks, ClientOptions } from "./types.ts"

const DEFAULTS = {
  apiVersion: 10,
  rest: { timeout: 15_000, retries: 3 },
  gateway: { largeThreshold: 50, shards: "auto" as const },
} satisfies Partial<ClientOptions>

export class Client {
  readonly options: ClientOptions
  readonly rest: RestClient
  readonly gateway: GatewayClient
  readonly hooks: Hookable<ClientHooks>
  readonly logger = useLogger("client")
  readonly channels: ChannelsApi
  readonly messages: MessagesApi
  readonly threads: ThreadsApi

  readonly #presenceThrottle = new PresenceThrottle()

  constructor(options: ClientOptions) {
    this.options = defu(options, DEFAULTS)
    this.hooks = createHooks<ClientHooks>()

    this.rest = new RestClient({
      token: this.options.token,
      timeout: this.options.rest?.timeout,
      retries: this.options.rest?.retries,
    })

    this.gateway = new GatewayClient({
      token: this.options.token,
      intents: this.options.intents,
      largeThreshold: this.options.gateway?.largeThreshold,
      presence: this.options.gateway?.presence,
      hooks: this.hooks,
    })

    this.channels = new ChannelsApi(this.rest)
    this.messages = new MessagesApi(this.rest)
    this.threads = new ThreadsApi(this.rest)
  }

  async login(): Promise<void> {
    this.logger.start("Logging in to Discord")
    await this.gateway.connect()
  }

  destroy(): void {
    this.gateway.disconnect()
    this.logger.info("Client destroyed")
  }

  /**
   * Update the bot's presence (status + activity) over the gateway.
   * Honors Discord's 5-per-60s rate limit; calls past the limit await a slot.
   *
   * @example
   *   await client.updatePresence({ status: "dnd", activity: { type: "watching", name: "logs" } })
   */
  async updatePresence(input: PresenceInput): Promise<void> {
    await this.#presenceThrottle.acquire()
    const payload = definePresence(input)
    this.gateway.send(GATEWAY_OPCODES.PresenceUpdate, payload)
  }
}

export function createClient(options: ClientOptions): Client {
  return new Client(options)
}
