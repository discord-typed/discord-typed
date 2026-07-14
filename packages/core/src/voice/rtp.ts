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

import { RTP_VERSION_FLAGS, RTP_PAYLOAD_TYPE } from "./constants.ts"

/**
 * Build a 12-byte RTP header (RFC 3550).
 *
 * Layout:
 *   [0]     V=2, P=0, X=0, CC=0
 *   [1]     M=0, PT=120
 *   [2-3]   sequence  (uint16 BE, wraps at 0xFFFF)
 *   [4-7]   timestamp (uint32 BE, advances by OPUS_FRAME_SIZE each frame)
 *   [8-11]  SSRC      (uint32 BE, assigned by Discord)
 */
export function buildRtpHeader(
  sequence: number,
  timestamp: number,
  ssrc: number,
): Buffer {
  const header = Buffer.allocUnsafe(12)
  header[0] = RTP_VERSION_FLAGS
  header[1] = RTP_PAYLOAD_TYPE
  header.writeUInt16BE(sequence, 2)
  header.writeUInt32BE(timestamp, 4)
  header.writeUInt32BE(ssrc, 8)
  return header
}
