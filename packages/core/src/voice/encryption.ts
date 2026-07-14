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

import { xchacha20poly1305 } from "@noble/ciphers/chacha.js"

/**
 * Encrypt one Opus frame using aead_xchacha20_poly1305_rtpsize.
 *
 * The nonce is a monotonically incrementing uint32 (big-endian, 4 bytes)
 * stored as the last 4 bytes of the final packet, and expanded to the
 * 24-byte nonce the cipher expects by padding with 20 leading zero bytes.
 *
 * Returns:
 *   encrypted  — ciphertext + 16-byte Poly1305 MAC
 *   nonceSuffix — 4-byte nonce counter to append to the RTP packet
 */
export function encryptOpusFrame(
  opusFrame: Uint8Array,
  secretKey: Uint8Array,
  nonceCounter: number,
): { encrypted: Buffer; nonceSuffix: Buffer } {
  const nonceSuffix = Buffer.allocUnsafe(4)
  nonceSuffix.writeUInt32BE(nonceCounter, 0)

  // Expand 4-byte counter to 24-byte nonce: [counter(4)] + [zeros(20)]
  const nonce = new Uint8Array(24)
  nonce.set(nonceSuffix, 0)

  const cipher = xchacha20poly1305(secretKey, nonce)
  const encrypted = Buffer.from(cipher.encrypt(opusFrame))

  return { encrypted, nonceSuffix }
}
