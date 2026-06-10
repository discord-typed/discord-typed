import { defineBot } from "@discord-typed/kit"
import { GatewayIntentBits, type Client } from "discord-typed"

const token = process.env.DISCORD_TOKEN
if (!token) throw new Error("DISCORD_TOKEN is required")

export default defineBot({
  name: "playground",
  token,
  intents:
    GatewayIntentBits.Guilds |
    GatewayIntentBits.GuildMessages |
    GatewayIntentBits.MessageContent,
  // Wave 5: presence sent inside IDENTIFY → bot appears with this from t=0
  presence: {
    status: "dnd",
    activity: { type: "watching", name: "the framework boot up" },
  },
  ready: ({ client }) => {
    console.log("[bot.ts] ready hook fired")
    // After 5s, swap to a custom status to prove updatePresence() works.
    setTimeout(() => {
      void (client as Client).updatePresence({
        status: "online",
        activity: { type: "custom", state: "ready to ping 🏓" },
      })
    }, 5_000)
  },
})
