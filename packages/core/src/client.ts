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
import { VoiceGateway } from "./voice/voice-gateway.ts"
import { VoiceConnection } from "./voice/voice-connection.ts"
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
   * Join a voice channel and return a ready VoiceConnection.
   *
   * Sends OP4 to the main gateway, awaits VOICE_STATE_UPDATE + VOICE_SERVER_UPDATE,
   * opens the voice WebSocket, performs UDP IP discovery, and completes the
   * SelectProtocol → SessionDescription handshake before resolving.
   *
   * @param guildId   The guild that owns the channel.
   * @param channelId The voice channel to join (null = leave current channel).
   * @param selfMute  Mute the bot's own microphone. Default: false.
   * @param selfDeaf  Deafen the bot (no incoming audio). Default: true.
   *
   * @example
   *   const connection = await client.joinVoice(guildId, channelId)
   *   connection.play(createAudioResource(ffmpegStream))
   */
  async joinVoice(
    guildId: string,
    channelId: string,
    { selfMute = false, selfDeaf = true } = {},
  ): Promise<VoiceConnection> {
    const HANDSHAKE_TIMEOUT_MS = 10_000

    const { sessionId, token, endpoint } = await new Promise<{
      sessionId: string
      token: string
      endpoint: string
    }>((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.gateway.cancelVoiceEvents(guildId)
        reject(new Error("joinVoice: timed out waiting for voice events"))
      }, HANDSHAKE_TIMEOUT_MS)

      let capturedSessionId: string | null = null
      let capturedToken: string | null = null
      let capturedEndpoint: string | null = null

      const tryResolve = (): void => {
        if (capturedSessionId && capturedToken && capturedEndpoint) {
          clearTimeout(timeout)
          resolve({
            sessionId: capturedSessionId,
            token: capturedToken,
            endpoint: capturedEndpoint,
          })
        }
      }

      this.gateway.awaitVoiceEvents(
        guildId,
        (voiceSessionId) => {
          capturedSessionId = voiceSessionId
          tryResolve()
        },
        (voiceToken, voiceEndpoint) => {
          capturedToken = voiceToken
          capturedEndpoint = voiceEndpoint
          tryResolve()
        },
      )

      this.gateway.send(GATEWAY_OPCODES.VoiceStateUpdate, {
        guild_id: guildId,
        channel_id: channelId,
        self_mute: selfMute,
        self_deaf: selfDeaf,
      })
    })

    const userId = this.gateway.userId
    if (!userId) throw new Error("joinVoice: bot userId not yet available")

    const voiceGateway = new VoiceGateway({
      guildId,
      userId,
      sessionId,
      token,
      endpoint,
    })

    const connection = new VoiceConnection(voiceGateway)
    await connection._handshake()
    return connection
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
