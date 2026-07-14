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

export {
  VoiceConnection,
  type VoiceConnectionStatus,
  type VoiceConnectionEvents,
  type VoiceConnectionOptions,
} from "./voice-connection.ts"
export {
  AudioPlayer,
  type AudioPlayerStatus,
  type AudioPlayerEvents,
} from "./audio-player.ts"
export {
  AudioResource,
  createAudioResource,
  type AudioResourceOptions,
} from "./audio-resource.ts"
export {
  VOICE_OPCODES,
  VOICE_SPEAKING_FLAGS,
  OPUS_SAMPLE_RATE,
  OPUS_CHANNELS,
  OPUS_FRAME_SIZE,
  PCM_BYTES_PER_FRAME,
} from "./constants.ts"
