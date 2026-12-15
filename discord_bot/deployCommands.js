const { SlashCommandBuilder } = require('@discordjs/builders');
const { REST } = require('@discordjs/rest');
const { Routes } = require('discord-api-types/v9');
const { bot_token, bot_id } = require('../keys.json');

const reset = new SlashCommandBuilder()
    .setName('reset')
    .setDescription('Resets conversation context')
    .setDMPermission(false);

const rest = new REST({ version: '9' }).setToken(bot_token);
rest.put(Routes.applicationCommands(bot_id), { body: [reset.toJSON()] })
    .then(() => console.log('Registered /reset.'))
    .catch(error => {
        console.error('Command registration failed', error.code || error.name);
        process.exitCode = 1;
    });
