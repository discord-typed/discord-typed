import { defineCommand } from "@discord-typed/kit"

export default defineCommand({
  type: "slash",
  name: "echo",
  description:
    "Echo back a message (slash only). Used to test category folder.",
  // category is auto-injected from the parent folder name = "admin"
  options: [
    {
      type: 3, // STRING
      name: "text",
      description: "What to echo back",
      required: true,
    },
  ],
  execute: async (context) => {
    const option = context.interaction.data.options?.[0]
    const text =
      option && "value" in option && typeof option.value === "string"
        ? option.value
        : "(no text)"
    await context.reply({ content: `🔁 ${text}` })
  },
})
