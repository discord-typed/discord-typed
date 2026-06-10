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

import {
  CHANNEL_TYPE,
  type ChannelTypeValue,
  type ThreadAutoArchiveDuration,
} from "./constants.ts"
import { buildMessageBody, type MessagePayload } from "./messages.ts"
import type { RestClient } from "./rest.ts"
import type { APIChannel } from "./types.ts"

export interface CreateThreadOptions {
  name: string
  /** Auto-archive after N minutes of inactivity. Use THREAD_AUTO_ARCHIVE.*. */
  autoArchiveDuration?: ThreadAutoArchiveDuration
  /** Per-user rate limit inside the thread, seconds. */
  rateLimitPerUser?: number
  /** PUBLIC_THREAD | PRIVATE_THREAD | ANNOUNCEMENT_THREAD. Default PUBLIC_THREAD. */
  type?: ChannelTypeValue
  /** Private threads: allow @here / @everyone invitations. */
  invitable?: boolean
}

export interface CreateForumPostOptions extends CreateThreadOptions {
  /** First message of the forum thread (required by Discord). */
  message: MessagePayload | string
  /** Optional tag ids (from forum's available_tags). */
  appliedTags?: string[]
}

/**
 * Thread / forum / announcement helpers grouped under `client.threads`.
 *
 * Coverage:
 *   - Create from message  (POST /channels/{cid}/messages/{mid}/threads)
 *   - Create standalone    (POST /channels/{cid}/threads)
 *   - Create forum post    (same endpoint on a GUILD_FORUM channel, with initial message)
 *   - Join / leave
 *   - Add / remove member
 *   - Archive / unarchive / lock / unlock  (PATCH the channel)
 */
export class ThreadsApi {
  constructor(private readonly rest: RestClient) {}

  /** Spawn a thread off an existing message. */
  async createFromMessage(
    channelId: string,
    messageId: string,
    options: CreateThreadOptions,
  ): Promise<APIChannel> {
    return this.rest.post<APIChannel>(
      `/channels/${channelId}/messages/${messageId}/threads`,
      {
        name: options.name,
        auto_archive_duration: options.autoArchiveDuration,
        rate_limit_per_user: options.rateLimitPerUser,
      },
    )
  }

  /** Spawn a standalone thread (no parent message). Defaults to PUBLIC_THREAD. */
  async create(
    channelId: string,
    options: CreateThreadOptions,
  ): Promise<APIChannel> {
    return this.rest.post<APIChannel>(`/channels/${channelId}/threads`, {
      name: options.name,
      type: options.type ?? CHANNEL_TYPE.PUBLIC_THREAD,
      auto_archive_duration: options.autoArchiveDuration,
      rate_limit_per_user: options.rateLimitPerUser,
      invitable: options.invitable,
    })
  }

  /**
   * Create a forum post (= a thread inside a GUILD_FORUM channel with an
   * initial message). Same endpoint as `create` but Discord requires the
   * `message` body — without it Discord returns 400.
   */
  async createForumPost(
    forumChannelId: string,
    options: CreateForumPostOptions,
  ): Promise<APIChannel> {
    const { body } = buildMessageBody(options.message)
    // When a forum post carries files we need multipart; payload_json then
    // wraps the entire body. For the JSON case we just merge inline.
    if (body instanceof FormData) {
      // Re-pack: replace payload_json with the forum-shaped body.
      const inner = JSON.parse(body.get("payload_json") as string) as Record<
        string,
        unknown
      >
      const forumBody = {
        name: options.name,
        auto_archive_duration: options.autoArchiveDuration,
        rate_limit_per_user: options.rateLimitPerUser,
        applied_tags: options.appliedTags,
        message: inner,
      }
      body.set("payload_json", JSON.stringify(forumBody))
      return this.rest.post<APIChannel>(
        `/channels/${forumChannelId}/threads`,
        body,
      )
    }
    return this.rest.post<APIChannel>(`/channels/${forumChannelId}/threads`, {
      name: options.name,
      auto_archive_duration: options.autoArchiveDuration,
      rate_limit_per_user: options.rateLimitPerUser,
      applied_tags: options.appliedTags,
      message: body,
    })
  }

  /** Add the bot itself to a thread. */
  async join(threadId: string): Promise<void> {
    await this.rest.put(`/channels/${threadId}/thread-members/@me`)
  }

  async leave(threadId: string): Promise<void> {
    await this.rest.delete(`/channels/${threadId}/thread-members/@me`)
  }

  async addMember(threadId: string, userId: string): Promise<void> {
    await this.rest.put(`/channels/${threadId}/thread-members/${userId}`)
  }

  async removeMember(threadId: string, userId: string): Promise<void> {
    await this.rest.delete(`/channels/${threadId}/thread-members/${userId}`)
  }

  /**
   * Toggle the `archived` flag via channel PATCH.
   * Discord lets archived/locked threads be modified by passing the new state.
   */
  async setArchived(threadId: string, archived: boolean): Promise<APIChannel> {
    return this.rest.patch<APIChannel>(`/channels/${threadId}`, { archived })
  }

  async archive(threadId: string): Promise<APIChannel> {
    return this.setArchived(threadId, true)
  }

  async unarchive(threadId: string): Promise<APIChannel> {
    return this.setArchived(threadId, false)
  }

  async setLocked(threadId: string, locked: boolean): Promise<APIChannel> {
    return this.rest.patch<APIChannel>(`/channels/${threadId}`, { locked })
  }

  async lock(threadId: string): Promise<APIChannel> {
    return this.setLocked(threadId, true)
  }

  async unlock(threadId: string): Promise<APIChannel> {
    return this.setLocked(threadId, false)
  }
}
