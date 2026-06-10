import { defineCommand, row } from "@discord-typed/kit"
import vote from "../components/vote.ts"

export default defineCommand({
  type: "slash",
  name: "poll",
  description: "Drop a yes/no poll with buttons.",
  execute: async (context) => {
    await context.reply({
      content: "🗳️ **Vote!**",
      components: [
        row(
          vote.button({ type: "yes", style: "success", label: "Yes 👍" }),
          vote.button({ type: "no", style: "danger", label: "No 👎" }),
          // vote.button({ type: "maybe", ... })  // ❌ TS error
        ),
      ],
    })
  },
})
