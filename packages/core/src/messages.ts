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

import { isEmbed } from "./embed.ts"
import type { Embed } from "./embed.ts"
import type { RestClient } from "./rest.ts"
import type { APIEmbed, APIMessage, ReplyPayload } from "./types.ts"

/**
 * File payload accepted by send/edit. `data` can be:
 *   - Buffer / Uint8Array / ArrayBuffer  (binary)
 *   - Blob / File                         (passes through)
 *   - string                              (treated as utf-8 text)
 */
export interface AttachmentInput {
  /** Filename Discord shows. Extension matters for thumbnails. */
  name: string
  data: Buffer | Uint8Array | ArrayBuffer | Blob | string
  /** Optional alt-text (Discord "description"). */
  description?: string
  /** Mark as spoiler (filename prefixed SPOILER_). */
  spoiler?: boolean
}

/** Message payload extending ReplyPayload with file uploads. */
export interface MessagePayload extends ReplyPayload {
  files?: AttachmentInput[]
  /** Reply to another message by id. */
  reply?: { messageId: string; failIfNotExists?: boolean }
  /** Mentions allow-list. Defaults to Discord's permissive default. */
  allowedMentions?: {
    parse?: ("users" | "roles" | "everyone")[]
    users?: string[]
    roles?: string[]
    repliedUser?: boolean
  }
}

/**
 * Normalise `embeds` entries — accept Embed builder instances OR plain APIEmbed.
 */
export function normaliseEmbeds(
  embeds: (Embed | APIEmbed)[] | undefined,
): APIEmbed[] | undefined {
  if (!embeds) return undefined
  return embeds.map((entry) => (isEmbed(entry) ? entry.toJSON() : entry))
}

/**
 * Convert a MessagePayload into either a JSON body (no files) or FormData
 * (with files). Discord accepts both; multipart is required only when files
 * are attached.
 */
export function buildMessageBody(payload: string | MessagePayload): {
  body: unknown
  isMultipart: boolean
} {
  const message: MessagePayload =
    typeof payload === "string" ? { content: payload } : payload

  const json: Record<string, unknown> = {
    content: message.content,
    embeds: normaliseEmbeds(message.embeds as (Embed | APIEmbed)[] | undefined),
    components: message.components,
    allowed_mentions: message.allowedMentions
      ? {
          parse: message.allowedMentions.parse,
          users: message.allowedMentions.users,
          roles: message.allowedMentions.roles,
          replied_user: message.allowedMentions.repliedUser,
        }
      : undefined,
    message_reference: message.reply
      ? {
          message_id: message.reply.messageId,
          fail_if_not_exists: message.reply.failIfNotExists,
        }
      : undefined,
  }

  if (!message.files || message.files.length === 0) {
    return { body: json, isMultipart: false }
  }

  // Multipart: payload_json + files[N] + attachments[].id
  json.attachments = message.files.map((file, index) => ({
    id: index,
    filename: file.spoiler ? `SPOILER_${file.name}` : file.name,
    description: file.description,
  }))

  const form = new FormData()
  form.set("payload_json", JSON.stringify(json))
  for (let index = 0; index < message.files.length; index++) {
    const file = message.files[index]
    if (!file) continue
    const blob = toBlob(file)
    const filename = file.spoiler ? `SPOILER_${file.name}` : file.name
    form.set(`files[${index}]`, blob, filename)
  }

  return { body: form, isMultipart: true }
}

function toBlob(file: AttachmentInput): Blob {
  if (file.data instanceof Blob) return file.data
  if (typeof file.data === "string") {
    return new Blob([file.data], { type: "text/plain" })
  }
  // Buffer / Uint8Array / ArrayBuffer — all binary, all Blob-compatible.
  return new Blob([file.data])
}

// ──────────────────────────── Channel API ────────────────────────────

export class ChannelsApi {
  constructor(private readonly rest: RestClient) {}

  /**
   * Post a new message in `channelId`.
   *
   * @example
   *   await client.channels.send("123", "hello")
   *   await client.channels.send("123", {
   *     content: "with embed",
   *     embeds: [new Embed().setTitle("Hi").setColor("blurple")],
   *   })
   *   await client.channels.send("123", {
   *     content: "with file",
   *     files: [{ name: "log.txt", data: "line 1\nline 2" }],
   *   })
   */
  async send(
    channelId: string,
    payload: string | MessagePayload,
  ): Promise<APIMessage> {
    const { body } = buildMessageBody(payload)
    return this.rest.post<APIMessage>(`/channels/${channelId}/messages`, body)
  }

  /** GET /channels/{id} — channel metadata. */
  async fetch(channelId: string): Promise<unknown> {
    return this.rest.get<unknown>(`/channels/${channelId}`)
  }

  /**
   * Follow an announcement channel — webhook-like subscription that mirrors
   * every published message into `targetChannelId`. Source must be type 5
   * (GUILD_ANNOUNCEMENT).
   */
  async follow(
    announcementChannelId: string,
    targetChannelId: string,
  ): Promise<unknown> {
    return this.rest.post(`/channels/${announcementChannelId}/followers`, {
      webhook_channel_id: targetChannelId,
    })
  }

  /** GET /channels/{id}/messages — recent messages, newest first. */
  async fetchMessages(
    channelId: string,
    options: {
      limit?: number // 1..100, default 50
      before?: string
      after?: string
      around?: string
    } = {},
  ): Promise<APIMessage[]> {
    const params = new URLSearchParams()
    if (options.limit) params.set("limit", String(options.limit))
    if (options.before) params.set("before", options.before)
    if (options.after) params.set("after", options.after)
    if (options.around) params.set("around", options.around)
    const query = params.toString()
    return this.rest.get<APIMessage[]>(
      `/channels/${channelId}/messages${query ? `?${query}` : ""}`,
    )
  }
}

// ──────────────────────────── Message API ────────────────────────────

export class MessagesApi {
  constructor(private readonly rest: RestClient) {}

  async fetch(channelId: string, messageId: string): Promise<APIMessage> {
    return this.rest.get<APIMessage>(
      `/channels/${channelId}/messages/${messageId}`,
    )
  }

  async edit(
    channelId: string,
    messageId: string,
    payload: string | MessagePayload,
  ): Promise<APIMessage> {
    const { body } = buildMessageBody(payload)
    return this.rest.patch<APIMessage>(
      `/channels/${channelId}/messages/${messageId}`,
      body,
    )
  }

  async delete(channelId: string, messageId: string): Promise<void> {
    await this.rest.delete(`/channels/${channelId}/messages/${messageId}`)
  }

  /**
   * Bulk-delete 2..100 messages at once. Discord forbids deleting messages
   * older than 2 weeks via this endpoint; do them one-by-one if needed.
   */
  async bulkDelete(channelId: string, messageIds: string[]): Promise<void> {
    if (messageIds.length < 2 || messageIds.length > 100) {
      throw new Error(
        `bulkDelete accepts 2..100 message ids (got ${messageIds.length})`,
      )
    }
    await this.rest.post(`/channels/${channelId}/messages/bulk-delete`, {
      messages: messageIds,
    })
  }

  /**
   * Add a reaction. `emoji` is either:
   *   - a unicode character (e.g. "👍")
   *   - a custom emoji as `name:id`
   */
  async react(
    channelId: string,
    messageId: string,
    emoji: string,
  ): Promise<void> {
    await this.rest.put(
      `/channels/${channelId}/messages/${messageId}/reactions/${encodeURIComponent(emoji)}/@me`,
    )
  }

  async unreact(
    channelId: string,
    messageId: string,
    emoji: string,
  ): Promise<void> {
    await this.rest.delete(
      `/channels/${channelId}/messages/${messageId}/reactions/${encodeURIComponent(emoji)}/@me`,
    )
  }

  /** Remove every reaction from a message (requires MANAGE_MESSAGES). */
  async clearReactions(channelId: string, messageId: string): Promise<void> {
    await this.rest.delete(
      `/channels/${channelId}/messages/${messageId}/reactions`,
    )
  }

  async pin(channelId: string, messageId: string): Promise<void> {
    await this.rest.put(`/channels/${channelId}/pins/${messageId}`)
  }

  async unpin(channelId: string, messageId: string): Promise<void> {
    await this.rest.delete(`/channels/${channelId}/pins/${messageId}`)
  }

  /**
   * Publish (a.k.a. "crosspost") a message from an announcement channel.
   * The source channel must be type 5 (GUILD_ANNOUNCEMENT). Once published,
   * the message is replicated to every channel that follows the announcement
   * channel — the staple operation for "公告頻道".
   */
  async publish(channelId: string, messageId: string): Promise<APIMessage> {
    return this.rest.post<APIMessage>(
      `/channels/${channelId}/messages/${messageId}/crosspost`,
    )
  }
}
