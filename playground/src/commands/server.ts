import { COLOR, Embed, defineCommand } from "@discord-typed/kit"

export default defineCommand({
  type: "slash",
  name: "server",
  description: "Show info about this server (Wave 9 embed demo).",
  execute: async (context) => {
    const guildId = context.interaction.guild_id
    if (!guildId) {
      await context.reply({
        content: "Use this in a guild, not DMs.",
        ephemeral: true,
      })
      return
    }

    const embed = new Embed()
      .setTitle("📊 Server info")
      .setDescription("Built with `new Embed()` from `@discord-typed/kit`.")
      .setColor(COLOR.BLURPLE)
      .addField({ name: "Guild ID", value: `\`${guildId}\``, inline: true })
      .addField({
        name: "Member (you)",
        value: `<@${context.interaction.member?.user.id ?? "?"}>`,
        inline: true,
      })
      .addField({
        name: "Framework features used",
        value:
          "• Embed builder (Wave 9)\n" +
          "• Slash command (Wave 2)\n" +
          "• Logger with userId tag (Wave 2.5)",
      })
      .setFooter({ text: "discord-typed · Wave 10 reached" })
      .setTimestamp()

    await context.reply({ embeds: [embed] })
  },
})
