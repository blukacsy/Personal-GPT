# Personal-GPT

A Discord bot that responds to mentions and replies using the configured OpenAI model.
Conversation history is held in memory and shared across channels in each server.
Use `/reset` to clear the current server's history.

## Run

Keep `keys.json` in the repository root and out of Git. It supplies `bot_token`,
`personal_gpt` (the model ID), `system_message_content` and `openai_api_key`.
Command registration also uses `bot_id`.

Run `npm ci` and `npm test`, then start with `npm start` or run
`discord_bot/index.js` under PM2. Register the command with
`node discord_bot/deployCommands.js` only when setting up or changing commands.

Tests run offline. The bot keeps previous completed turns when an API request
fails. A process restart clears the in-memory history.

## Data preparation

The parser scripts work with [imessage-exporter](https://github.com/ReagentX/imessage-exporter)
and [DiscordChatExporter](https://github.com/Tyrrrz/DiscordChatExporter).
Keep private exports, training data and prompts out of Git.
