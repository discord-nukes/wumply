const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const {
  loadGiveaways,
  saveGiveaways,
  parseDuration,
  buildGiveawayEmbed,
  buildEntryRow,
  scheduleGiveaway,
  endGiveaway,
  pickWinners,
} = require('../utils/giveawayManager');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('giveaway')
    .setDescription('Manage giveaways')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((sub) =>
      sub
        .setName('start')
        .setDescription('Start a new giveaway')
        .addStringOption((opt) =>
          opt.setName('prize').setDescription('What are you giving away?').setRequired(true)
        )
        .addStringOption((opt) =>
          opt
            .setName('duration')
            .setDescription('How long it runs, e.g. 30s, 10m, 2h, 1d')
            .setRequired(true)
        )
        .addIntegerOption((opt) =>
          opt
            .setName('winners')
            .setDescription('How many winners to pick (default 1)')
            .setMinValue(1)
            .setMaxValue(20)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('end')
        .setDescription('End a giveaway early by its message ID')
        .addStringOption((opt) =>
          opt.setName('message_id').setDescription('The giveaway message ID').setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('reroll')
        .setDescription('Reroll winner(s) for an already-ended giveaway')
        .addStringOption((opt) =>
          opt.setName('message_id').setDescription('The giveaway message ID').setRequired(true)
        )
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === 'start') {
      const prize = interaction.options.getString('prize');
      const durationInput = interaction.options.getString('duration');
      const winnerCount = interaction.options.getInteger('winners') ?? 1;

      const durationMs = parseDuration(durationInput);
      if (!durationMs || durationMs < 5000) {
        await interaction.reply({
          content: 'Please give a valid duration like `30s`, `10m`, `2h`, or `1d` (minimum 5 seconds).',
          ephemeral: true,
        });
        return;
      }

      const endsAt = Date.now() + durationMs;

      const embed = buildGiveawayEmbed({
        prize,
        endsAt,
        winnerCount,
        entryCount: 0,
        hostId: interaction.user.id,
        ended: false,
      });

      await interaction.reply({ content: 'Starting giveaway...', ephemeral: true });
      const message = await interaction.channel.send({
        embeds: [embed],
        components: [buildEntryRow('pending')],
      });

      const giveaways = loadGiveaways();
      giveaways[message.id] = {
        prize,
        endsAt,
        winnerCount,
        hostId: interaction.user.id,
        channelId: interaction.channel.id,
        messageId: message.id,
        entries: [],
        ended: false,
      };
      saveGiveaways(giveaways);

      // Rebuild the button with the real giveaway ID now that we have the message ID
      await message.edit({ embeds: [embed], components: [buildEntryRow(message.id)] });

      scheduleGiveaway(interaction.client, message.id, endsAt);
      await interaction.editReply({ content: `Giveaway started in ${interaction.channel}!` });
    }

    if (sub === 'end') {
      const messageId = interaction.options.getString('message_id');
      const giveaways = loadGiveaways();
      const giveaway = giveaways[messageId];

      if (!giveaway) {
        await interaction.reply({ content: 'No giveaway found with that message ID.', ephemeral: true });
        return;
      }
      if (giveaway.ended) {
        await interaction.reply({ content: 'That giveaway has already ended.', ephemeral: true });
        return;
      }

      await interaction.reply({ content: 'Ending giveaway now...', ephemeral: true });
      await endGiveaway(interaction.client, messageId);
    }

    if (sub === 'reroll') {
      const messageId = interaction.options.getString('message_id');
      const giveaways = loadGiveaways();
      const giveaway = giveaways[messageId];

      if (!giveaway) {
        await interaction.reply({ content: 'No giveaway found with that message ID.', ephemeral: true });
        return;
      }
      if (!giveaway.ended) {
        await interaction.reply({ content: 'That giveaway has not ended yet.', ephemeral: true });
        return;
      }
      if (!giveaway.entries.length) {
        await interaction.reply({ content: 'There were no entries, so there is no one to reroll.', ephemeral: true });
        return;
      }

      const newWinners = pickWinners(giveaway.entries, giveaway.winnerCount);
      giveaway.winners = newWinners;
      saveGiveaways(giveaways);

      await interaction.reply(
        `🔁 New winner(s) for **${giveaway.prize}**: ${newWinners.map((id) => `<@${id}>`).join(', ')}`
      );
    }
  },
};
