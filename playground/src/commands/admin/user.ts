import { defineCommand } from "@discord-typed/kit"

/**
 * Parent meta for /user. Subs auto-load from commands/admin/user/.
 * No execute() — Discord forbids invoking a parent that has subcommands.
 */
export default defineCommand({
  type: "both",
  name: "user",
  description: "User moderation tools.",
})
