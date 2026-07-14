/*
 * discord-typed playground — music bot demo (Wave 19 Voice)
 *
 * Requires:
 *   - yt-dlp in PATH
 *   - ffmpeg in PATH
 *   - GUILD_VOICE_CHANNEL_ID env var (for demo purposes)
 *
 * Usage:
 *   /play url:<YouTube URL>
 *
 * Pipeline:
 *   yt-dlp → stdout (best audio) → ffmpeg → s16le PCM → AudioResource → VoiceConnection
 */

import { spawn } from "node:child_process"
import { defineCommand } from "@discord-typed/kit"
import { createAudioResource, type Client } from "discord-typed"

export default defineCommand({
  name: "play",
  description: "Play audio from a URL in your voice channel",
  type: "slash",
  options: [
    {
      type: 3, // STRING
      name: "url",
      description: "YouTube (or any yt-dlp-supported) URL",
      required: true,
    },
  ],

  async execute(context) {
    const { interaction, reply } = context
    const voiceClient = context.client as Client

    const rawOption = interaction.data.options?.[0]
    const url =
      rawOption && "value" in rawOption && typeof rawOption.value === "string"
        ? rawOption.value
        : undefined

    if (!url) {
      await reply({ content: "❌ URL is required.", ephemeral: true })
      return
    }

    const guildId = interaction.guild_id
    if (!guildId) {
      await reply({
        content: "❌ This command only works in a server.",
        ephemeral: true,
      })
      return
    }

    // The member's voice channel id comes from the guild voice state cache.
    // For this demo we read it from an env var; a real bot would cache VOICE_STATE_UPDATE.
    const channelId = process.env.GUILD_VOICE_CHANNEL_ID
    if (!channelId) {
      await reply({
        content: "❌ Set GUILD_VOICE_CHANNEL_ID env var to a voice channel id.",
        ephemeral: true,
      })
      return
    }

    await reply({ content: `🎵 Joining voice and queuing…` })

    try {
      const connection = await voiceClient.joinVoice(guildId, channelId)

      // yt-dlp pipes the best audio format to stdout
      const ytdlp = spawn(
        "yt-dlp",
        ["-f", "bestaudio", "-o", "-", "--quiet", url],
        {
          stdio: ["ignore", "pipe", "pipe"],
        },
      )

      ytdlp.stderr?.on("data", (chunk: Buffer) => {
        process.stderr.write(chunk)
      })

      // ffmpeg transcodes whatever yt-dlp outputs to raw PCM that AudioPlayer expects
      const ffmpeg = spawn(
        "ffmpeg",
        [
          "-i",
          "pipe:0",
          "-f",
          "s16le",
          "-ar",
          "48000",
          "-ac",
          "2",
          "-loglevel",
          "error",
          "pipe:1",
        ],
        { stdio: ["pipe", "pipe", "pipe"] },
      )

      ffmpeg.stderr?.on("data", (chunk: Buffer) => {
        process.stderr.write(chunk)
      })

      ytdlp.stdout.pipe(ffmpeg.stdin)

      const resource = createAudioResource(ffmpeg.stdout, { label: url })
      connection.play(resource)

      connection.player.once("idle", () => {
        connection.disconnect()
      })

      connection.player.once("error", (error: Error) => {
        process.stderr.write(`[play] playback error: ${error.message}\n`)
        connection.disconnect()
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      process.stderr.write(`[play] voice error: ${message}\n`)
    }
  },
})
