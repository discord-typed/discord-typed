import { defineEvent } from "@discord-typed/kit"
import type { APIMessage } from "discord-typed"

/**
 * Demo event handler — logs every non-bot message.
 * Note: this fires INDEPENDENTLY of the command dispatcher,
 * so a "!ping" will trigger BOTH this log AND the message command.
 */
export default defineEvent<APIMessage>({
  event: "MESSAGE_CREATE",
  execute: (message) => {
    if (message.author?.bot) return
    console.log(
      `[event] ${message.author?.username ?? "?"} in #${message.channel_id}: ${message.content}`,
    )
  },
})
