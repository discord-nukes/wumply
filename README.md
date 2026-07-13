# Giveaway Bot

A clean, legit Discord giveaway bot for YouTubers/streamers. No external
links, no impersonation of Discord — everything happens inside your own
server using slash commands and buttons.

## Features
- `/giveaway start prize:<text> duration:<e.g. 1h> winners:<number>` — posts an embed with an "Enter Giveaway" button
- Users click the button to enter (click again to leave)
- Automatically ends and picks winner(s) at random when the timer runs out
- `/giveaway end message_id:<id>` — end a giveaway early
- `/giveaway reroll message_id:<id>` — pick new winner(s) from the same entries
- Survives bot restarts (active giveaways are saved to `data/giveaways.json` and re-armed on startup)

## 1. Create your bot on the Discord Developer Portal
1. Go to https://discord.com/developers/applications
2. Click **New Application**, give it a name
3. Go to the **Bot** tab → click **Reset Token** / **Copy** to get your bot token (keep this secret!)
4. Under **Privileged Gateway Intents**, you do NOT need to enable any of them for this bot (it only uses slash commands + buttons)
5. Go to **OAuth2 → URL Generator**:
   - Scopes: `bot`, `applications.commands`
   - Bot Permissions: `Send Messages`, `Embed Links`, `Read Message History`, `Use Slash Commands`
   - Copy the generated URL, open it in your browser, and invite the bot to your server

## 2. Set up the project
```bash
npm install
cp .env.example .env
```

Open `.env` and fill in:
- `DISCORD_TOKEN` — the bot token from step 1
- `CLIENT_ID` — found on the **General Information** tab of your application (this is your Application ID)
- `GUILD_ID` — (optional but recommended while testing) your server's ID. Right-click your server icon in Discord with Developer Mode enabled → "Copy Server ID"

## 3. Register the slash commands
```bash
npm run deploy
```
If you set `GUILD_ID`, commands appear instantly in that server. Without it, commands are global and can take up to an hour to show up everywhere.

## 4. Start the bot
```bash
npm start
```

You should see `Logged in as YourBotName#0000` in the console.

## 5. Run a giveaway
In your server, type `/giveaway start prize:Discord Nitro duration:1h winners:1`

That's it — the bot posts the embed, people click the button to enter, and it announces the winner automatically when time's up.

## Notes
- Only users with the **Manage Server** permission can run `/giveaway` commands (change this in `commands/giveaway.js` via `setDefaultMemberPermissions` if you want it more open).
- `data/giveaways.json` is your local database — don't delete it while giveaways are running, or you'll lose entry data.
- Keep your bot token secret. If you ever leak it, reset it immediately from the Developer Portal.
