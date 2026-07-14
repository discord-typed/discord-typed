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

import type { RestClient } from "../rest.ts"
import { useLogger } from "../logger/index.ts"

const logger = useLogger("startup")

interface ApplicationInfo {
  id: string
  name: string
  icon: string | null
  description: string
  bot_public: boolean
  bot_require_code_grant: boolean
  owner?: {
    id: string
    username: string
    discriminator: string
    global_name: string | null
  }
  team: {
    id: string
    name: string
    owner_user_id: string
    members: {
      user: {
        id: string
        username: string
      }
    }[]
  } | null
}

const DEFAULT_PERMISSIONS = "0"

const DEFAULT_SCOPES = ["bot", "applications.commands"]

function buildInviteUrl(
  applicationId: string,
  permissions: string = DEFAULT_PERMISSIONS,
  scopes: string[] = DEFAULT_SCOPES,
): string {
  const parameters = new URLSearchParams({
    client_id: applicationId,
    permissions,
    scope: scopes.join(" "),
  })
  return `https://discord.com/oauth2/authorize?${parameters.toString()}`
}

export async function logStartupInfo(rest: RestClient): Promise<void> {
  try {
    const application = await rest.get<ApplicationInfo>(
      "/oauth2/applications/@me",
    )

    const ownerName = application.team
      ? `Team: ${application.team.name}`
      : application.owner
        ? `@${application.owner.username}`
        : "unknown"

    const inviteUrl = buildInviteUrl(application.id)

    logger.info(`Application: ${application.name} (${application.id})`)
    logger.info(`Owner: ${ownerName}`)
    logger.info(`Invite URL: ${inviteUrl}`)

    // ──────────────────────────────────────────────────────────────────
    // [OFFLINE] DM owner on startup
    //
    // Discord API does not allow bots to DM users without sharing a
    // mutual server, even when that user is the bot's owner. This is a
    // platform limitation — bots cannot bypass DM privacy settings.
    //
    // Tracking: https://github.com/discord/discord-api-docs/issues/XXXX
    // (replace with actual issue number once filed)
    //
    // Uncomment the block below once Discord provides a way to DM the
    // application owner without requiring a mutual server.
    // ──────────────────────────────────────────────────────────────────
    //
    // const ownerId = application.team
    //   ? application.team.owner_user_id
    //   : application.owner?.id
    //
    // if (ownerId) {
    //   try {
    //     const dmChannel = await rest.post<{ id: string }>(
    //       "/users/@me/channels",
    //       { recipient_id: ownerId },
    //     )
    //     await rest.post(`/channels/${dmChannel.id}/messages`, {
    //       content:
    //         `✅ **${application.name}** is now online.\n` +
    //         `Invite: ${inviteUrl}`,
    //     })
    //     logger.info(`Startup notification sent to owner (${ownerName})`)
    //   } catch {
    //     logger.warn(
    //       `Could not DM owner (${ownerName}) — no mutual server or DMs disabled`,
    //     )
    //   }
    // }
  } catch (error) {
    logger.warn("Could not fetch application info", error)
  }
}
