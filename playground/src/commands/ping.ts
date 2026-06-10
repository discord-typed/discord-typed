import { defineCommand, useLogger } from "@discord-typed/kit"

const log = useLogger("ping")

export default defineCommand({
  type: "both",
  name: "ping",
  description: "Replies with pong.",
  execute: async (context) => {
    // Demonstrate logger features:
    //   - namespace "ping" + auto userId tag from AsyncLocalStorage
    //   - secret-key omission (token/secret/password keys vanish from output)
    log.info("hello from inside /ping")
    log.debug({
      // these two would normally leak — token & password keys are auto-omitted
      token: "sk-FAKE-SECRET-12345",
      password: "hunter2",
      // these survive
      visible: "yes",
      requestKind: context.kind,
    })

    const started = Date.now()
    if (context.kind === "slash") {
      await context.reply({
        content: `🏓 Pong! (slash) — ${Date.now() - started}ms`,
      })
    } else {
      await context.reply(`🏓 Pong! (message, prefix=${context.prefix})`)
    }
  },
})
