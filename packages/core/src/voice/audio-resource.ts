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

import type { Readable } from "node:stream"

export interface AudioResourceOptions {
  /**
   * Metadata label for logging / debugging.
   * Has no effect on playback.
   */
  label?: string
}

/**
 * Wraps a Node.js Readable that produces interleaved int16 PCM:
 *   • Sample rate : 48 000 Hz
 *   • Channels    : 2 (stereo, interleaved L/R)
 *   • Bit depth   : 16-bit signed little-endian
 *
 * Typical source: `ffmpeg -i <input> -f s16le -ar 48000 -ac 2 pipe:1`
 */
export class AudioResource {
  readonly stream: Readable
  readonly label: string

  constructor(stream: Readable, options: AudioResourceOptions = {}) {
    this.stream = stream
    this.label = options.label ?? "audio"
  }
}

export function createAudioResource(
  stream: Readable,
  options?: AudioResourceOptions,
): AudioResource {
  return new AudioResource(stream, options)
}
