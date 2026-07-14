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

import { WebSocket } from "ws"
import { consola } from "consola"
import { createHooks, type Hookable } from "hookable"
import {
  DISCORD_GATEWAY_VERSION,
  GATEWAY_OPCODES,
  type GatewayOpcode,
} from "./constants.ts"
import type { ClientHooks, GatewayPresenceUpdateData } from "./types.ts"

export interface GatewayClientOptions {
  token: string
  intents: number
  url?: string
  largeThreshold?: number
  presence?: GatewayPresenceUpdateData
  hooks?: Hookable<ClientHooks>
}

interface GatewayPayload {
  op: GatewayOpcode
  d: unknown
  s: number | null
  t: string | null
}

export class GatewayClient {
  readonly #options: Required<
    Omit<GatewayClientOptions, "presence" | "hooks">
  > & { presence?: GatewayPresenceUpdateData }
  readonly #hooks: Hookable<ClientHooks>
  readonly #logger = consola.withTag("gateway")

  #ws: WebSocket | null = null
  #heartbeatInterval: ReturnType<typeof setInterval> | null = null
  #sequence: number | null = null
  #sessionId: string | null = null
  #resumeUrl: string | null = null
  #lastHeartbeatAck = true
  #userId: string | null = null

  /**
   * Callbacks registered by Client.joinVoice() to capture the two gateway
   * events required to establish a voice connection.  Keyed by guildId so
   * concurrent joinVoice() calls for different guilds don't interfere.
   */
  readonly #voiceStateCallbacks = new Map<string, (sessionId: string) => void>()
  readonly #voiceServerCallbacks = new Map<
    string,
    (token: string, endpoint: string) => void
  >()

  constructor(options: GatewayClientOptions) {
    this.#options = {
      token: options.token,
      intents: options.intents,
      url: options.url ?? "wss://gateway.discord.gg",
      largeThreshold: options.largeThreshold ?? 50,
      presence: options.presence,
    }
    this.#hooks = options.hooks ?? createHooks<ClientHooks>()
  }

  get hooks(): Hookable<ClientHooks> {
    return this.#hooks
  }

  async connect(): Promise<void> {
    const url = `${this.#options.url}/?v=${DISCORD_GATEWAY_VERSION}&encoding=json`
    this.#logger.info(`Connecting to ${url}`)

    this.#ws = new WebSocket(url)
    this.#ws.on("open", () => {
      void this.#hooks.callHook("gateway:open")
    })
    this.#ws.on("message", (raw: Buffer | ArrayBuffer | Buffer[]) => {
      let text: string
      if (Array.isArray(raw)) text = Buffer.concat(raw).toString("utf8")
      else if (raw instanceof ArrayBuffer)
        text = Buffer.from(raw).toString("utf8")
      else text = raw.toString("utf8")
      const payload = JSON.parse(text) as GatewayPayload
      this.#handlePayload(payload)
    })
    this.#ws.on("close", (code, reason) => {
      this.#cleanup()
      void this.#hooks.callHook("gateway:close", code, reason.toString())
    })
    this.#ws.on("error", (error) => {
      this.#logger.error(error)
      void this.#hooks.callHook("client:error", error)
    })

    await new Promise<void>((resolve, reject) => {
      this.#ws?.once("open", () => resolve())
      this.#ws?.once("error", reject)
    })
  }

  disconnect(code = 1000): void {
    this.#ws?.close(code)
    this.#cleanup()
  }

  send(op: GatewayOpcode, d: unknown): void {
    if (this.#ws?.readyState !== WebSocket.OPEN) {
      throw new Error("Gateway is not open")
    }
    this.#ws.send(JSON.stringify({ op, d }))
  }

  #handlePayload(payload: GatewayPayload): void {
    if (payload.s !== null) this.#sequence = payload.s
    void this.#hooks.callHook(
      "gateway:packet",
      payload.op,
      payload.t,
      payload.d,
    )

    switch (payload.op) {
      case GATEWAY_OPCODES.Hello: {
        const { heartbeat_interval } = payload.d as {
          heartbeat_interval: number
        }
        this.#startHeartbeat(heartbeat_interval)
        this.#identify()
        break
      }
      case GATEWAY_OPCODES.HeartbeatAck: {
        this.#lastHeartbeatAck = true
        break
      }
      case GATEWAY_OPCODES.Heartbeat: {
        this.#sendHeartbeat()
        break
      }
      case GATEWAY_OPCODES.Dispatch: {
        if (payload.t === "READY") {
          const data = payload.d as {
            session_id: string
            resume_gateway_url: string
            user: { id: string }
          }
          this.#sessionId = data.session_id
          this.#resumeUrl = data.resume_gateway_url
          this.#userId = data.user.id
          void this.#hooks.callHook("client:ready")
        } else if (payload.t === "VOICE_STATE_UPDATE") {
          const data = payload.d as {
            guild_id: string
            user_id: string
            session_id: string
          }
          if (data.user_id === this.#userId && data.guild_id) {
            this.#voiceStateCallbacks.get(data.guild_id)?.(data.session_id)
            this.#voiceStateCallbacks.delete(data.guild_id)
          }
        } else if (payload.t === "VOICE_SERVER_UPDATE") {
          const data = payload.d as {
            guild_id: string
            token: string
            endpoint: string
          }
          this.#voiceServerCallbacks.get(data.guild_id)?.(
            data.token,
            data.endpoint,
          )
          this.#voiceServerCallbacks.delete(data.guild_id)
        }
        break
      }
      case GATEWAY_OPCODES.Reconnect:
      case GATEWAY_OPCODES.InvalidSession: {
        this.#logger.warn(`Reconnect requested (op=${payload.op})`)
        this.disconnect(4000)
        break
      }
    }
  }

  #startHeartbeat(interval: number): void {
    const jitter = Math.random()
    setTimeout(() => {
      this.#sendHeartbeat()
      this.#heartbeatInterval = setInterval(
        () => this.#sendHeartbeat(),
        interval,
      )
    }, interval * jitter)
  }

  #sendHeartbeat(): void {
    if (!this.#lastHeartbeatAck) {
      this.#logger.warn("Missed heartbeat ack — reconnecting")
      this.disconnect(4009)
      return
    }
    this.#lastHeartbeatAck = false
    this.send(GATEWAY_OPCODES.Heartbeat, this.#sequence)
  }

  #identify(): void {
    this.send(GATEWAY_OPCODES.Identify, {
      token: this.#options.token,
      intents: this.#options.intents,
      large_threshold: this.#options.largeThreshold,
      presence: this.#options.presence,
      properties: {
        os: process.platform,
        browser: "discord-typed",
        device: "discord-typed",
      },
    })
  }

  #cleanup(): void {
    if (this.#heartbeatInterval) {
      clearInterval(this.#heartbeatInterval)
      this.#heartbeatInterval = null
    }
  }

  get sessionId(): string | null {
    return this.#sessionId
  }

  get resumeUrl(): string | null {
    return this.#resumeUrl
  }

  get userId(): string | null {
    return this.#userId
  }

  /**
   * Register one-shot callbacks for the voice state + server events Discord
   * sends after an OP4 Voice State Update.  Both callbacks fire at most once
   * per guildId and are removed immediately after firing.
   */
  awaitVoiceEvents(
    guildId: string,
    onState: (sessionId: string) => void,
    onServer: (token: string, endpoint: string) => void,
  ): void {
    this.#voiceStateCallbacks.set(guildId, onState)
    this.#voiceServerCallbacks.set(guildId, onServer)
  }

  cancelVoiceEvents(guildId: string): void {
    this.#voiceStateCallbacks.delete(guildId)
    this.#voiceServerCallbacks.delete(guildId)
  }
}

export function createGatewayClient(
  options: GatewayClientOptions,
): GatewayClient {
  return new GatewayClient(options)
}
