import { defineComponent, useLogger } from "@discord-typed/kit"

const log = useLogger("vote")

export default defineComponent({
  group: "vote",
  types: ["yes", "no"] as const,
  execute: async (context) => {
    // context.type is "yes" | "no" — TS narrowed from `types`
    log.info(`vote: ${context.type}`)
    await context.reply({
      content: `🗳️ You voted **${context.type === "yes" ? "Yes 👍" : "No 👎"}**`,
      ephemeral: true,
    })
  },
})
