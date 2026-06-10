import { createClient, GatewayIntentBits } from "discord-typed"

const token = process.env.DISCORD_TOKEN
if (!token) throw new Error("DISCORD_TOKEN is required")

const client = createClient({
  token,
  intents:
    GatewayIntentBits.Guilds |
    GatewayIntentBits.GuildMessages |
    GatewayIntentBits.MessageContent,
})

client.hooks.hook("client:ready", () => {
  client.logger.success("Bot is ready!")
})

client.hooks.hook("gateway:packet", (op, t) => {
  client.logger.debug(`packet op=${op} t=${t ?? "-"}`)
})

await client.login()
