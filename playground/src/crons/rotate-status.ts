import { defineCron, useLogger } from "@discord-typed/kit"
import type { Client } from "discord-typed"

const log = useLogger("rotate-status")

const messages = [
  "watching the gateway",
  "listening to your bug reports",
  "Wave 8 cron showcase",
  "discord-typed v0.0.0",
] as const

let index = 0

export default defineCron({
  name: "rotate-status",
  schedule: "0 */1 * * * *", // every minute (croner supports 6-field cron with seconds)
  execute: async ({ client }) => {
    const text = messages[index % messages.length] ?? "discord-typed"
    index++
    log.info(`rotating to "${text}"`)
    await (client as Client).updatePresence({
      status: "online",
      activity: { type: "custom", state: text },
    })
  },
})
