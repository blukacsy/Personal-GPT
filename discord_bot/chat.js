'use strict';

const { setTimeout: wait } = require('node:timers/promises');

function report(stage, error) {
    console.error(stage, error?.status || '', error?.code || error?.name || 'unknown');
}

function chunks(text) {
    const parts = [];
    while (text.length > 2000) {
        let end = 2000;
        if (/[\uD800-\uDBFF]/.test(text[end - 1])) end--;
        parts.push(text.slice(0, end));
        text = text.slice(end);
    }
    return [...parts, text];
}

function createChat({ complete, system, delay = 2500 }) {
    const conversations = new Map();

    function reset(id) {
        conversations.delete(id);
    }

    async function resetCommand(interaction) {
        if (!interaction.isCommand() || interaction.commandName !== 'reset' || !interaction.guild) return;
        await interaction.deferReply();
        reset(interaction.guild.id);
        await interaction.editReply('Memory has been reset. I will not remember anything before this.');
    }

    async function reply(message, session, content) {
        const current = () => conversations.get(message.guild.id) === session;
        if (!current()) return;
        const prompt = { role: 'user', content };
        let answer;
        try {
            const result = await complete([{ role: 'system', content: system }, ...session.history, prompt]);
            answer = result.choices[0]?.message?.content;
            if (typeof answer !== 'string' || !answer.trim()) throw new Error('Empty completion');
        } catch (error) {
            report('OpenAI', error);
            if (!current()) return;
            const text = error.code === 'context_length_exceeded'
                ? 'This conversation is full. Use /reset to start over.'
                : 'I could not respond right now. Please try again later.';
            await message.reply(text);
            return;
        }

        if (!current()) return;
        await message.channel.sendTyping().catch(error => report('Typing', error));
        await wait(delay);
        for (const part of chunks(answer)) {
            if (!current()) return;
            await message.reply({ content: part, allowedMentions: { parse: [], repliedUser: false } });
        }
        if (current()) session.history.push(prompt, { role: 'assistant', content: answer });
    }

    async function handleMessage(message) {
        if (!message.guild || !message.author || message.author.bot || message.mentions.everyone) return;
        const id = message.guild.id;
        const bot = message.client.user;
        const reference = message.reference?.messageId;
        const mentioned = message.mentions.users.has(bot.id);
        if (!mentioned && !reference) return;
        const content = message.content?.replaceAll(`<@${bot.id}>`, '').replaceAll(`<@!${bot.id}>`, '').trim();
        if (!content) return;

        if (!conversations.has(id)) conversations.set(id, { history: [], tail: Promise.resolve() });
        const session = conversations.get(id);
        if (!mentioned) {
            const original = await message.channel.messages.fetch(reference);
            if (original.author?.id !== bot.id) return;
        }
        // Queue turns per guild. A reset invalidates queued and in-flight turns.
        session.tail = session.tail.then(() => reply(message, session, content))
            .catch(error => report('Discord reply', error));
        await session.tail;
    }

    return { handleMessage, resetCommand, reset };
}

module.exports = { createChat, report };
