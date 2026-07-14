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

export interface VoiceConnectionOptions {
  /**
   * How long (ms) of silence before auto-disconnect.
   *
   *   0 / undefined (default) — disconnect the moment audio stops
   *   N > 0                   — wait N ms after audio stops, then disconnect
   *   Infinity                — never auto-disconnect
   */
  idleTimeoutMs?: number
}

export interface VoiceConnectionEvents {
  ready: []
  /** Fired when the idle timeout expires and the bot auto-disconnects. */
  idleDisconnect: []
  disconnect: []
  error: [error: Error]
}

/**
 * Represents a live voice (or stage) channel connection.
 *
 * Returned by `client.joinVoice()` after the full handshake completes.
 *
 * Usage:
 *   const connection = await client.joinVoice(guildId, channelId)
 *   const resource   = createAudioResource(ffmpegSpawn.stdout)
 *   connection.play(resource)
 *   // bot auto-disconnects after idleTimeoutMs of silence (default 5 min)
 */
export class VoiceConnection extends EventEmitter<VoiceConnectionEvents> {
  readonly #logger = useLogger("voice:connection")
  readonly #gateway: VoiceGateway
  readonly #idleTimeoutMs: number

  #udp: VoiceUDP | null = null
  #player: AudioPlayer | null = null
  #status: VoiceConnectionStatus = "connecting"
  #ssrc = 0
  #idleTimer: ReturnType<typeof setTimeout> | null = null

  constructor(gateway: VoiceGateway, options: VoiceConnectionOptions = {}) {
    super()
    this.#gateway = gateway
    // undefined / 0 = immediate; N > 0 = grace period; Infinity = never
    this.#idleTimeoutMs = options.idleTimeoutMs ?? 0
  }

  /**
   * @internal — called by Client.joinVoice() immediately after construction.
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
        this.#player.on("idle", () => this.#onPlayerIdle())

        this.#status = "ready"
        this.#logger.success("Voice connection ready")
        resolve()
      }
    })

    // Start the idle countdown immediately — no audio has played yet.
    this.#startIdleTimer()
    this.emit("ready")
  }

  /**
   * Start playing an AudioResource.
   * Cancels any pending idle timer, sets Speaking=true, restarts the timer
   * when the player goes idle.
   */
  play(resource: AudioResource): void {
    if (this.#status !== "ready" || !this.#player) {
      throw new Error("VoiceConnection is not ready")
    }

    this.#cancelIdleTimer()
    this.#gateway.setSpeaking(this.#ssrc, true)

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

  /**
   * The configured idle timeout in ms.
   * 0 = immediate, Infinity = never, N = grace period in ms.
   */
  get idleTimeoutMs(): number {
    return this.#idleTimeoutMs
  }

  disconnect(): void {
    this.#cancelIdleTimer()
    this.#player?.stop()
    this.#gateway.disconnect()
    this.#udp?.destroy()
    this.#player = null
    this.#udp = null
    this.#status = "disconnected"
    this.emit("disconnect")
  }

  #onPlayerIdle(): void {
    this.#gateway.setSpeaking(this.#ssrc, false)
    this.#startIdleTimer()
  }

  #startIdleTimer(): void {
    if (this.#idleTimeoutMs === Infinity) return
    this.#cancelIdleTimer()
    // setTimeout clamps Infinity to 0 anyway, so we handle 0 and N the same way.
    // Using setTimeout(fn, 0) defers by one tick so "idle" listeners run first.
    this.#idleTimer = setTimeout(() => {
      this.#idleTimer = null
      this.#logger.info(
        this.#idleTimeoutMs === 0
          ? "Voice idle — auto-disconnecting immediately"
          : `Voice idle for ${this.#idleTimeoutMs}ms — auto-disconnecting`,
      )
      this.emit("idleDisconnect")
      this.disconnect()
    }, this.#idleTimeoutMs)
  }

  #cancelIdleTimer(): void {
    if (this.#idleTimer) {
      clearTimeout(this.#idleTimer)
      this.#idleTimer = null
    }
  }
}
