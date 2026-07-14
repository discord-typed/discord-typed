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
import { OpusEncoder } from "./opus-encoder.ts"
import { PCM_BYTES_PER_FRAME, OPUS_FRAME_DURATION_MS } from "./constants.ts"
import type { VoiceUDP } from "./voice-udp.ts"
import type { AudioResource } from "./audio-resource.ts"

/** Three-byte Opus silence — sent when the buffer underruns. */
const OPUS_SILENCE = Buffer.from([0xf8, 0xff, 0xfe])

export type AudioPlayerStatus = "idle" | "playing" | "paused"

export interface AudioPlayerEvents {
  playing: [resource: AudioResource]
  paused: []
  idle: []
  error: [error: Error]
}

/**
 * Drives 20 ms Opus frames at a fixed 50 fps cadence.
 *
 * The player reads raw PCM from an AudioResource stream into an internal
 * ring buffer, encodes each 3840-byte chunk to Opus, encrypts, and
 * dispatches via VoiceUDP.  If the buffer underruns mid-playback a silence
 * frame is sent to keep the RTP clock monotonic.
 *
 * Usage:
 *   player.play(resource)   — start / replace current resource
 *   player.pause()          — stop sending frames (clock drifts)
 *   player.resume()         — restart frame dispatch
 *   player.stop()           — tear down and go idle
 */
export class AudioPlayer extends EventEmitter<AudioPlayerEvents> {
  #status: AudioPlayerStatus = "idle"
  #resource: AudioResource | null = null
  #encoder: OpusEncoder | null = null
  #udp: VoiceUDP | null = null
  #frameTimer: ReturnType<typeof setInterval> | null = null
  #pcmBuffer = Buffer.alloc(0)
  #streamEnded = false

  /** @internal wired by VoiceConnection after UDP is ready */
  _attachUDP(udp: VoiceUDP): void {
    this.#udp = udp
  }

  play(resource: AudioResource): void {
    this.stop()

    this.#resource = resource
    this.#encoder = new OpusEncoder()
    this.#streamEnded = false
    this.#status = "playing"

    resource.stream.on("data", (chunk: Buffer) => {
      this.#pcmBuffer = Buffer.concat([this.#pcmBuffer, chunk])
    })

    resource.stream.on("end", () => {
      this.#streamEnded = true
    })

    resource.stream.on("error", (error: Error) => {
      this.stop()
      this.emit("error", error)
    })

    this.#startFrameTimer()
    this.emit("playing", resource)
  }

  pause(): void {
    if (this.#status !== "playing") return
    this.#stopFrameTimer()
    this.#status = "paused"
    this.emit("paused")
  }

  resume(): void {
    if (this.#status !== "paused") return
    this.#status = "playing"
    this.#startFrameTimer()
    this.emit("playing", this.#resource!)
  }

  stop(): void {
    this.#stopFrameTimer()
    this.#resource?.stream.destroy()
    this.#encoder?.destroy()
    this.#encoder = null
    this.#resource = null
    this.#pcmBuffer = Buffer.alloc(0)
    this.#streamEnded = false
    this.#status = "idle"
  }

  get status(): AudioPlayerStatus {
    return this.#status
  }

  #startFrameTimer(): void {
    this.#frameTimer = setInterval(() => {
      if (this.#status !== "playing" || !this.#udp || !this.#encoder) return

      if (this.#pcmBuffer.length >= PCM_BYTES_PER_FRAME) {
        const frame = this.#pcmBuffer.subarray(0, PCM_BYTES_PER_FRAME)
        this.#pcmBuffer = this.#pcmBuffer.subarray(PCM_BYTES_PER_FRAME)

        const opusPacket = this.#encoder.encode(frame)
        this.#udp.sendOpusFrame(opusPacket)
      } else if (this.#streamEnded) {
        // All PCM consumed — go idle.
        this.stop()
        this.emit("idle")
      } else {
        // Underrun: buffer hasn't arrived yet; send silence to keep clock alive.
        this.#udp.sendOpusFrame(OPUS_SILENCE)
      }
    }, OPUS_FRAME_DURATION_MS)
  }

  #stopFrameTimer(): void {
    if (this.#frameTimer) {
      clearInterval(this.#frameTimer)
      this.#frameTimer = null
    }
  }
}
