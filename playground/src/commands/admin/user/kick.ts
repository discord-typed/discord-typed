import { defineSubcommand, OPTION_TYPE, useLogger } from "@discord-typed/kit"

const log = useLogger("user.kick")

export default defineSubcommand({
  name: "kick",
  description: "Kick a user from the guild.",
  options: [
    {
      type: OPTION_TYPE.USER,
      name: "target",
      description: "User to kick",
      required: true,
    },
    {
      type: OPTION_TYPE.STRING,
      name: "reason",
      description: "Why",
      required: false,
    },
  ] as const,
  execute: async (context) => {
    // ↓ context.options.target is `string` (required), .reason is `string | undefined`
    const target = context.options.target
    const reason = context.options.reason ?? "(no reason)"
    log.info(`kicking ${target}: ${reason}`)
    await context.reply({
      content: `👢 (mock) Kicked <@${target}> — reason: ${reason} [source: ${context.source.kind}]`,
    })
  },
})
