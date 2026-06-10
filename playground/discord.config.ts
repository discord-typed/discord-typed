import { defineConfig } from "@discord-typed/kit"

export default defineConfig({
  srcDir: "src",
  outDir: ".discord-typed",
  prefix: "!",

  application: {
    id: process.env.DISCORD_APPLICATION_ID,
    devGuildId: process.env.DISCORD_DEV_GUILD_ID,
  },

  builtIns: { help: true },

  runtimeConfig: {
    public: {
      appName: "Playground Bot",
    },
  },
})
