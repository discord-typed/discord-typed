import { defineSubcommand, OPTION_TYPE } from "@discord-typed/kit"

export default defineSubcommand({
  name: "ban",
  description: "Ban a user from the guild.",
  options: [
    {
      type: OPTION_TYPE.USER,
      name: "target",
      description: "User to ban",
      required: true,
    },
    {
      type: OPTION_TYPE.INTEGER,
      name: "days",
      description: "Delete messages from the last N days",
      required: false,
    },
  ] as const,
  execute: async (context) => {
    const target = context.options.target // string
    const days = context.options.days ?? 0 // number
    await context.reply({
      content: `🔨 (mock) Banned <@${target}> [delete ${days}d of messages] (source: ${context.source.kind})`,
    })
  },
})
