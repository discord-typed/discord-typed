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

import { EventEmitter } from "node:events"
import { useLogger } from "../logger/index.ts"
import { type VoiceGateway } from "./voice-gateway.ts"
import { VoiceUDP } from "./voice-udp.ts"
import { AudioPlayer } from "./audio-player.ts"
import type { AudioResource } from "./audio-resource.ts"

const VOICE_READY_TIMEOUT_MS = 15_000

export type VoiceConnectionStatus = "connecting" | "ready" | "disconnected"

export interface VoiceConnectionEvents {
  ready: []
  disconnect: []
  error: [error: Error]
}

/**
 * Represents a live voice channel connection.
 *
 * Returned by `client.joinVoice()` after the full handshake completes:
 *   Main WS → OP4 → VOICE_STATE_UPDATE + VOICE_SERVER_UPDATE
 *   → Voice WS → Identify → Ready → UDP IP Discovery → SelectProtocol
 *   → SessionDescription → ready to play
 *
 * Usage:
 *   const connection = await client.joinVoice(guildId, channelId)
 *   const resource   = createAudioResource(ffmpegSpawn.stdout)
 *   connection.play(resource)
 *   connection.player.once("idle", () => connection.disconnect())
 */
export class VoiceConnection extends EventEmitter<VoiceConnectionEvents> {
  readonly #logger = useLogger("voice:connection")
  readonly #gateway: VoiceGateway
  #udp: VoiceUDP | null = null
  #player: AudioPlayer | null = null
  #status: VoiceConnectionStatus = "connecting"
  #ssrc = 0

  constructor(gateway: VoiceGateway) {
    super()
    this.#gateway = gateway
  }

  /**
   * @internal — called by Client.joinVoice() immediately after construction.
   *
   * Opens the voice WebSocket, performs the Identify → Ready exchange,
   * runs UDP IP Discovery, sends SelectProtocol, and awaits SessionDescription
   * before resolving.  Throws if any step times out or errors.
   */
  async _handshake(): Promise<void> {
    await this.#gateway.connect()

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error("Voice handshake timed out"))
      }, VOICE_READY_TIMEOUT_MS)

      this.#gateway.onReady = (readyData) => {
        this.#ssrc = readyData.ssrc
        this.#udp = new VoiceUDP(readyData.ip, readyData.port, readyData.ssrc)

        this.#udp.discoverIP().then(
          ({ ip, port }) => {
            this.#gateway.selectProtocol(ip, port)
          },
          (error: unknown) => {
            clearTimeout(timeout)
            reject(error instanceof Error ? error : new Error(String(error)))
          },
        )
      }

      this.#gateway.onSessionDescription = (session) => {
        clearTimeout(timeout)
        this.#udp!.setSecretKey(session.secret_key)
        this.#udp!.sendSilence()

        this.#player = new AudioPlayer()
        this.#player._attachUDP(this.#udp!)

        this.#status = "ready"
        this.#logger.success("Voice connection ready")
        resolve()
      }
    })

    this.emit("ready")
  }

  /**
   * Start playing an AudioResource.
   * Automatically sets Speaking=true before the first frame
   * and Speaking=false when the player goes idle.
   */
  play(resource: AudioResource): void {
    if (this.#status !== "ready" || !this.#player) {
      throw new Error("VoiceConnection is not ready")
    }

    this.#gateway.setSpeaking(this.#ssrc, true)

    this.#player.once("idle", () => {
      this.#gateway.setSpeaking(this.#ssrc, false)
    })

    this.#player.play(resource)
  }

  /** The underlying AudioPlayer — use for pause/resume/stop. */
  get player(): AudioPlayer {
    if (!this.#player) throw new Error("VoiceConnection is not ready")
    return this.#player
  }

  get status(): VoiceConnectionStatus {
    return this.#status
  }

  disconnect(): void {
    this.#player?.stop()
    this.#gateway.disconnect()
    this.#udp?.destroy()
    this.#player = null
    this.#udp = null
    this.#status = "disconnected"
    this.emit("disconnect")
  }
}
