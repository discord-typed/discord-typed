import { defineModal, useLogger } from "@discord-typed/kit"

const log = useLogger("feedback")

export default defineModal({
  group: "feedback",
  fields: [
    {
      name: "subject",
      label: "Subject",
      style: "short",
      required: true,
      maxLength: 80,
    },
    {
      name: "body",
      label: "Tell us more",
      style: "paragraph",
      required: true,
      maxLength: 1000,
    },
  ] as const,
  execute: async (context) => {
    // context.fields.subject is string (required)
    // context.fields.body is string (required)
    log.info(`feedback: ${context.fields.subject}`)
    await context.reply({
      content: `📮 Thanks! We got "${context.fields.subject}".`,
      ephemeral: true,
    })
  },
})
