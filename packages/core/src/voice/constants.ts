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

export const VOICE_OPCODES = {
  Identify: 0,
  SelectProtocol: 1,
  Ready: 2,
  Heartbeat: 3,
  SessionDescription: 4,
  Speaking: 5,
  HeartbeatAck: 6,
  Resume: 7,
  Hello: 8,
  Resumed: 9,
  ClientConnect: 12,
  ClientDisconnect: 13,
} as const

export type VoiceOpcode = (typeof VOICE_OPCODES)[keyof typeof VOICE_OPCODES]

export const VOICE_SPEAKING_FLAGS = {
  Microphone: 1 << 0,
  Soundshare: 1 << 1,
  Priority: 1 << 2,
} as const

/**
 * Encryption mode used for all outbound audio.
 * aead_xchacha20_poly1305_rtpsize uses a 4-byte incrementing nonce appended
 * to the packet (padded to 24 bytes with leading zeros for the cipher).
 */
export const VOICE_ENCRYPTION_MODE = "aead_xchacha20_poly1305_rtpsize" as const

export const DISCORD_VOICE_GATEWAY_VERSION = 8

export const OPUS_SAMPLE_RATE = 48_000
export const OPUS_CHANNELS = 2
/** Each Opus frame covers 20 ms of audio. */
export const OPUS_FRAME_DURATION_MS = 20
/** Samples per channel per frame at 48 kHz / 50 fps. */
export const OPUS_FRAME_SIZE =
  (OPUS_SAMPLE_RATE * OPUS_FRAME_DURATION_MS) / 1000 // 960

/** Raw PCM bytes per 20 ms frame: 960 samples × 2 ch × 2 bytes (int16). */
export const PCM_BYTES_PER_FRAME = OPUS_FRAME_SIZE * OPUS_CHANNELS * 2 // 3840

export const RTP_VERSION_FLAGS = 0x80 // version=2, no padding, no extension, CC=0
export const RTP_PAYLOAD_TYPE = 0x78 // 120 — Discord's Opus payload type
