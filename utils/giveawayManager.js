const fs = require('fs');
const path = require('path');
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

const DATA_PATH = path.join(__dirname, '..', 'data', 'giveaways.json');

function loadGiveaways() {
  try {
    const raw = fs.readFileSync(DATA_PATH, 'utf8');
    return JSON.parse(raw || '{}');
  } catch (err) {
    return {};
  }
}

function saveGiveaways(giveaways) {
  fs.writeFileSync(DATA_PATH, JSON.stringify(giveaways, null, 2));
}

// Parses strings like "30s", "10m", "2h", "1d" into milliseconds
function parseDuration(input) {
  const match = /^(\d+)\s*(s|m|h|d)$/i.exec(input.trim());
  if (!match) return null;
  const value = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();
  const multipliers = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return value * multipliers[unit];
}

function buildGiveawayEmbed({ prize, endsAt, winnerCount, entryCount, hostId, ended, winners }) {
  const embed = new EmbedBuilder()
    .setColor(ended ? 0x2f3136 : 0x5865f2)
    .setTitle(ended ? '🎉 Giveaway Ended 🎉' : '🎉 Giveaway 🎉')
    .setDescription(`**Prize:** ${prize}`)
    .addFields(
      { name: 'Hosted by', value: `<@${hostId}>`, inline: true },
      { name: 'Winners', value: `${winnerCount}`, inline: true },
      { name: 'Entries', value: `${entryCount}`, inline: true },
      {
        name: ended ? 'Ended' : 'Ends',
        value: `<t:${Math.floor(endsAt / 1000)}:R>`,
        inline: true,
      }
    )
    .setTimestamp(endsAt);

  if (ended) {
    embed.addFields({
      name: 'Winner(s)',
      value: winners && winners.length ? winners.map((id) => `<@${id}>`).join(', ') : 'No valid entries — no winner could be selected.',
    });
  }

  return embed;
}

function buildEntryRow(giveawayId, disabled = false) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`giveaway_enter_${giveawayId}`)
      .setLabel('🎉 Enter Giveaway')
      .setStyle(ButtonStyle.Primary)
      .setDisabled(disabled)
  );
}

function pickWinners(entries, count) {
  const pool = [...entries];
  const winners = [];
  const winnerCount = Math.min(count, pool.length);
  for (let i = 0; i < winnerCount; i++) {
    const index = Math.floor(Math.random() * pool.length);
    winners.push(pool.splice(index, 1)[0]);
  }
  return winners;
}

async function endGiveaway(client, giveawayId) {
  const giveaways = loadGiveaways();
  const giveaway = giveaways[giveawayId];
  if (!giveaway || giveaway.ended) return;

  giveaway.ended = true;
  giveaway.winners = pickWinners(giveaway.entries, giveaway.winnerCount);
  saveGiveaways(giveaways);

  try {
    const channel = await client.channels.fetch(giveaway.channelId);
    const message = await channel.messages.fetch(giveaway.messageId);

    const embed = buildGiveawayEmbed({
      prize: giveaway.prize,
      endsAt: giveaway.endsAt,
      winnerCount: giveaway.winnerCount,
      entryCount: giveaway.entries.length,
      hostId: giveaway.hostId,
      ended: true,
      winners: giveaway.winners,
    });

    await message.edit({ embeds: [embed], components: [buildEntryRow(giveawayId, true)] });

    if (giveaway.winners.length) {
      await channel.send(
        `🎉 Congratulations ${giveaway.winners.map((id) => `<@${id}>`).join(', ')}! You won **${giveaway.prize}**!`
      );
    } else {
      await channel.send(`😢 No one entered the giveaway for **${giveaway.prize}**, so no winner was picked.`);
    }
  } catch (err) {
    console.error(`Failed to finalize giveaway ${giveawayId}:`, err.message);
  }
}

function scheduleGiveaway(client, giveawayId, endsAt) {
  const msLeft = endsAt - Date.now();
  const delay = Math.max(msLeft, 0);
  // setTimeout max delay is ~24.8 days; for longer giveaways this still
  // works fine for typical use (hours/days), but if you need multi-week
  // giveaways, consider a cron-based scheduler instead.
  setTimeout(() => {
    endGiveaway(client, giveawayId).catch(console.error);
  }, delay);
}

// Call this once on bot startup to re-arm timers for any giveaways
// that were still running when the bot last shut down.
function rescheduleAll(client) {
  const giveaways = loadGiveaways();
  for (const [id, giveaway] of Object.entries(giveaways)) {
    if (!giveaway.ended) {
      scheduleGiveaway(client, id, giveaway.endsAt);
    }
  }
}

module.exports = {
  loadGiveaways,
  saveGiveaways,
  parseDuration,
  buildGiveawayEmbed,
  buildEntryRow,
  pickWinners,
  endGiveaway,
  scheduleGiveaway,
  rescheduleAll,
};
