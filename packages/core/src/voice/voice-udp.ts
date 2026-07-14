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

import { createSocket, type Socket } from "node:dgram"
import { encryptOpusFrame } from "./encryption.ts"
import { buildRtpHeader } from "./rtp.ts"
import { OPUS_FRAME_SIZE } from "./constants.ts"

/** Three-byte Opus silence packet — sent before real audio starts. */
const OPUS_SILENCE = Buffer.from([0xf8, 0xff, 0xfe])
const SILENCE_FRAMES = 5

/**
 * Manages the UDP socket used to send RTP audio packets to Discord.
 *
 * Lifecycle:
 *   1. new VoiceUDP(ip, port, ssrc)
 *   2. await discoverIP()           — learns our external IP/port
 *   3. setSecretKey(key)            — from SessionDescription
 *   4. sendSilence()                — 5 silence frames to prime the connection
 *   5. sendOpusFrame(buf) × N       — real audio, 20 ms per call
 *   6. destroy()
 */
export class VoiceUDP {
  readonly #socket: Socket
  readonly #remoteIp: string
  readonly #remotePort: number
  readonly #ssrc: number

  #secretKey: Uint8Array | null = null
  #sequence = 0
  #timestamp = 0
  #nonceCounter = 0

  constructor(remoteIp: string, remotePort: number, ssrc: number) {
    this.#remoteIp = remoteIp
    this.#remotePort = remotePort
    this.#ssrc = ssrc
    this.#socket = createSocket("udp4")
  }

  setSecretKey(key: number[]): void {
    this.#secretKey = new Uint8Array(key)
  }

  /**
   * Discord IP Discovery (protocol v2):
   *   Send a 74-byte request; receive a 74-byte response containing
   *   our external IP and port as seen by the Discord media server.
   */
  discoverIP(): Promise<{ ip: string; port: number }> {
    return new Promise((resolve, reject) => {
      const request = Buffer.alloc(74)
      request.writeUInt16BE(0x1, 0) // type: request
      request.writeUInt16BE(70, 2) // data length
      request.writeUInt32BE(this.#ssrc, 4) // SSRC

      const onMessage = (response: Buffer): void => {
        // type(2), length(2), ssrc(4), address(64 null-terminated), port(2)
        const nullIndex = response.indexOf(0, 8)
        const ip = response.subarray(8, nullIndex).toString("ascii")
        const port = response.readUInt16BE(72)
        resolve({ ip, port })
      }

      this.#socket.once("message", onMessage)
      this.#socket.send(request, this.#remotePort, this.#remoteIp, (error) => {
        if (error) {
          this.#socket.removeListener("message", onMessage)
          reject(error)
        }
      })
    })
  }

  /** Prime the media server connection before sending real audio. */
  sendSilence(): void {
    for (let index = 0; index < SILENCE_FRAMES; index++) {
      this.sendOpusFrame(OPUS_SILENCE)
    }
  }

  /**
   * Encrypt and dispatch one Opus frame as an RTP packet.
   * Must be called exactly every 20 ms to maintain correct RTP timestamps.
   */
  sendOpusFrame(opusFrame: Buffer): void {
    if (!this.#secretKey) return

    this.#sequence = (this.#sequence + 1) & 0xffff
    this.#timestamp = (this.#timestamp + OPUS_FRAME_SIZE) >>> 0
    this.#nonceCounter = (this.#nonceCounter + 1) >>> 0

    const header = buildRtpHeader(this.#sequence, this.#timestamp, this.#ssrc)
    const { encrypted, nonceSuffix } = encryptOpusFrame(
      opusFrame,
      this.#secretKey,
      this.#nonceCounter,
    )

    const packet = Buffer.concat([header, encrypted, nonceSuffix])
    this.#socket.send(packet, this.#remotePort, this.#remoteIp)
  }

  destroy(): void {
    try {
      this.#socket.close()
    } catch {
      // already closed
    }
  }
}
