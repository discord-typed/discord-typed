import { defineCommand } from "@discord-typed/kit"
import feedback from "../modals/feedback.ts"

export default defineCommand({
  type: "slash",
  name: "feedback",
  description: "Open the feedback modal.",
  execute: async (context) => {
    await context.showModal(feedback.build({ title: "Send feedback" }))
  },
})
