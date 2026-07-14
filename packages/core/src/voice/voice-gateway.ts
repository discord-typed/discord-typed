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
import { useLogger } from "../logger/index.ts"
import {
  VOICE_OPCODES,
  DISCORD_VOICE_GATEWAY_VERSION,
  VOICE_ENCRYPTION_MODE,
} from "./constants.ts"

export interface VoiceReadyData {
  ssrc: number
  ip: string
  port: number
  modes: string[]
}

export interface VoiceSessionDescriptionData {
  mode: string
  secret_key: number[]
}

interface VoiceGatewayOptions {
  guildId: string
  userId: string
  sessionId: string
  token: string
  endpoint: string
}

interface VoicePayload {
  op: number
  d: unknown
}

/**
 * Voice-specific WebSocket gateway (separate from the main Discord gateway).
 *
 * Protocol:
 *   ← Hello (8)           — heartbeat_interval
 *   → Identify (0)        — server_id, user_id, session_id, token
 *   ← Ready (2)           — ssrc, ip, port, modes
 *   [IP Discovery via UDP]
 *   → SelectProtocol (1)  — udp address/port/mode
 *   ← SessionDescription (4) — secret_key
 *   → Speaking (5)        — before each audio burst
 */
export class VoiceGateway {
  readonly #logger = useLogger("voice:gateway")
  readonly #options: VoiceGatewayOptions
  #ws: WebSocket | null = null
  #heartbeatTimer: ReturnType<typeof setInterval> | null = null

  onReady: ((data: VoiceReadyData) => void) | null = null
  onSessionDescription: ((data: VoiceSessionDescriptionData) => void) | null =
    null

  constructor(options: VoiceGatewayOptions) {
    this.#options = options
  }

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const url = `wss://${this.#options.endpoint}/?v=${DISCORD_VOICE_GATEWAY_VERSION}`
      this.#logger.debug(`Connecting voice WS: ${url}`)
      this.#ws = new WebSocket(url)

      this.#ws.once("open", () => {
        this.#logger.debug("Voice WS open")
        resolve()
      })
      this.#ws.once("error", reject)

      this.#ws.on("message", (raw: Buffer) => {
        const payload = JSON.parse(raw.toString("utf8")) as VoicePayload
        this.#handlePayload(payload)
      })

      this.#ws.on("close", (code) => {
        this.#stopHeartbeat()
        this.#logger.warn(`Voice WS closed (code=${code})`)
      })
    })
  }

  send(op: number, data: unknown): void {
    this.#ws?.send(JSON.stringify({ op, d: data }))
  }

  selectProtocol(externalIp: string, externalPort: number): void {
    this.send(VOICE_OPCODES.SelectProtocol, {
      protocol: "udp",
      data: {
        address: externalIp,
        port: externalPort,
        mode: VOICE_ENCRYPTION_MODE,
      },
    })
  }

  setSpeaking(ssrc: number, speaking: boolean): void {
    this.send(VOICE_OPCODES.Speaking, {
      speaking: speaking ? 1 : 0,
      delay: 0,
      ssrc,
    })
  }

  disconnect(): void {
    this.#stopHeartbeat()
    this.#ws?.close()
    this.#ws = null
  }

  #handlePayload(payload: VoicePayload): void {
    switch (payload.op) {
      case VOICE_OPCODES.Hello: {
        const { heartbeat_interval } = payload.d as {
          heartbeat_interval: number
        }
        this.#startHeartbeat(heartbeat_interval)
        this.#identify()
        break
      }
      case VOICE_OPCODES.Ready: {
        this.onReady?.(payload.d as VoiceReadyData)
        break
      }
      case VOICE_OPCODES.SessionDescription: {
        this.onSessionDescription?.(payload.d as VoiceSessionDescriptionData)
        break
      }
      case VOICE_OPCODES.HeartbeatAck:
        break
      default:
        this.#logger.debug(`Unhandled voice op ${payload.op}`)
    }
  }

  #identify(): void {
    this.send(VOICE_OPCODES.Identify, {
      server_id: this.#options.guildId,
      user_id: this.#options.userId,
      session_id: this.#options.sessionId,
      token: this.#options.token,
    })
  }

  #startHeartbeat(interval: number): void {
    this.#heartbeatTimer = setInterval(() => {
      this.send(VOICE_OPCODES.Heartbeat, Date.now())
    }, interval)
  }

  #stopHeartbeat(): void {
    if (this.#heartbeatTimer) {
      clearInterval(this.#heartbeatTimer)
      this.#heartbeatTimer = null
    }
  }
}
