import { defineCooldown } from "@discord-typed/kit"

// 5-second cooldown on /ping per user — second invocation within 5s
// gets blocked with an ephemeral warning. Wave 7 demo.
export default defineCooldown({
  seconds: 5,
  scope: "user",
  commands: ["ping"],
  blockedMessage: (remaining) => `🐢 chill — try /ping again in ${remaining}s`,
})
