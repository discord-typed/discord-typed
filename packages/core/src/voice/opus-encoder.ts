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

import type OpusScriptType from "opusscript"

// opusscript ships a self-contained WASM build of libopus — no native build step.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const OpusScript = require("opusscript") as typeof OpusScriptType

import {
  OPUS_SAMPLE_RATE,
  OPUS_CHANNELS,
  OPUS_FRAME_SIZE,
} from "./constants.ts"

/**
 * Thin wrapper around the WASM Opus encoder.
 *
 * Input:  interleaved int16 PCM, 48 kHz stereo, 960 samples/ch per call
 * Output: variable-length Opus packet (typically 10–100 bytes at 128 kbps)
 */
export class OpusEncoder {
  readonly #encoder: InstanceType<typeof OpusScript>

  constructor(bitrateKbps = 128) {
    // OpusScript.Application.AUDIO is best for music / general content.
    this.#encoder = new OpusScript(
      OPUS_SAMPLE_RATE,
      OPUS_CHANNELS,
      OpusScript.Application.AUDIO,
    )
    this.#encoder.setBitrate(bitrateKbps * 1000)
  }

  /**
   * Encode one 20 ms PCM frame into an Opus packet.
   * @param pcmFrame  Buffer of exactly PCM_BYTES_PER_FRAME bytes (3840)
   */
  encode(pcmFrame: Buffer): Buffer {
    return this.#encoder.encode(pcmFrame, OPUS_FRAME_SIZE)
  }

  destroy(): void {
    this.#encoder.delete()
  }
}
