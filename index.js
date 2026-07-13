require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client, GatewayIntentBits, Collection, Events } = require('discord.js');
const {
  loadGiveaways,
  saveGiveaways,
  buildGiveawayEmbed,
  buildEntryRow,
  rescheduleAll,
} = require('./utils/giveawayManager');

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

client.commands = new Collection();
const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter((file) => file.endsWith('.js'));
for (const file of commandFiles) {
  const command = require(path.join(commandsPath, file));
  client.commands.set(command.data.name, command);
}

client.once(Events.ClientReady, (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}`);
  rescheduleAll(client);
});

client.on(Events.InteractionCreate, async (interaction) => {
  // Slash commands
  if (interaction.isChatInputCommand()) {
    const command = client.commands.get(interaction.commandName);
    if (!command) return;
    try {
      await command.execute(interaction);
    } catch (error) {
      console.error(error);
      const errorMessage = { content: 'Something went wrong running that command.', ephemeral: true };
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(errorMessage);
      } else {
        await interaction.reply(errorMessage);
      }
    }
    return;
  }

  // Giveaway entry button
  if (interaction.isButton() && interaction.customId.startsWith('giveaway_enter_')) {
    const giveawayId = interaction.customId.replace('giveaway_enter_', '');
    const giveaways = loadGiveaways();
    const giveaway = giveaways[giveawayId];

    if (!giveaway || giveaway.ended) {
      await interaction.reply({ content: 'This giveaway has already ended.', ephemeral: true });
      return;
    }

    const userId = interaction.user.id;
    const alreadyEntered = giveaway.entries.includes(userId);

    if (alreadyEntered) {
      giveaway.entries = giveaway.entries.filter((id) => id !== userId);
      saveGiveaways(giveaways);
      await interaction.reply({ content: 'You left the giveaway. Click again to re-enter.', ephemeral: true });
    } else {
      giveaway.entries.push(userId);
      saveGiveaways(giveaways);
      await interaction.reply({ content: '🎉 You entered the giveaway! Good luck!', ephemeral: true });
    }

    // Update the embed's live entry count
    try {
      const embed = buildGiveawayEmbed({
        prize: giveaway.prize,
        endsAt: giveaway.endsAt,
        winnerCount: giveaway.winnerCount,
        entryCount: giveaway.entries.length,
        hostId: giveaway.hostId,
        ended: false,
      });
      await interaction.message.edit({ embeds: [embed], components: [buildEntryRow(giveawayId)] });
    } catch (err) {
      console.error('Failed to update giveaway embed:', err.message);
    }
  }
});

client.login(process.env.DISCORD_TOKEN);
