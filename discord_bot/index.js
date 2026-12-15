'use strict';

const { Client, Intents } = require('discord.js');
const OpenAI = require('openai');
const { createChat, report } = require('./chat');
const { openai_api_key, personal_gpt, system_message_content, bot_token } = require('../keys.json');

const openai = new OpenAI({ apiKey: openai_api_key });
const chat = createChat({
    system: system_message_content,
    complete: messages => openai.chat.completions.create({
        model: personal_gpt, messages, temperature: 0.8
    })
});

let client;

function login() {
    const bot = new Client({
        intents: [Intents.FLAGS.GUILDS, Intents.FLAGS.GUILD_MESSAGES],
        partials: ['CHANNEL', 'MESSAGE']
    });
    client = bot;
    let stopped = false;
    const deadline = setTimeout(() => restart({ code: 'READY_TIMEOUT' }), 90000);

    function stop() {
        if (stopped) return false;
        stopped = true;
        clearTimeout(deadline);
        bot.destroy();
        return true;
    }

    function restart(error) {
        if (!stop()) return;
        report('Discord login', error);
        setTimeout(() => process.exit(1), 15000);
    }

    bot.once('ready', () => {
        clearTimeout(deadline);
        console.log(`Ready! Logged in as ${bot.user.tag}`);
    });
    bot.on('shardDisconnect', (event, id) => console.warn(`[shard ${id}] disconnect code=${event?.code}`));
    bot.on('shardReconnecting', id => console.warn(`[shard ${id}] reconnecting`));
    bot.on('shardResume', id => console.log(`[shard ${id}] resumed`));
    bot.on('error', error => report('Discord', error));
    bot.once('invalidated', () => {
        if (stop()) setTimeout(login, 3000);
    });
    bot.on('guildDelete', guild => chat.reset(guild.id));
    bot.on('interactionCreate', interaction => chat.resetCommand(interaction).catch(error => report('Reset', error)));
    bot.on('messageCreate', message => chat.handleMessage(message).catch(error => report('Message', error)));
    bot.login(bot_token).catch(restart);
}

for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
        client?.destroy();
        process.exit(0);
    });
}
process.on('unhandledRejection', error => report('Unhandled rejection', error));
process.on('uncaughtException', error => {
    report('Uncaught exception', error);
    process.exit(1);
});

login();
