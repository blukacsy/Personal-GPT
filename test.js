'use strict';

const assert = require('node:assert/strict');
const { createChat } = require('./discord_bot/chat');

function message(content, id = 'first') {
    return {
        content, guild: { id }, author: { bot: false }, client: { user: { id: 'bot' } },
        mentions: { users: new Set(['bot']) },
        channel: { sendTyping: async () => {} },
        replies: [], async reply(value) { this.replies.push(value); }
    };
}

async function test() {
    const requests = [];
    const chat = createChat({
        system: 'test', delay: 0,
        complete: async messages => {
            requests.push(messages.map(m => m.content));
            const text = messages[messages.length - 1].content;
            if (text === 'fail') throw Object.assign(new Error('private'), { code: 'insufficient_quota' });
            return { choices: [{ message: { content: text.toUpperCase() } }] };
        }
    });
    const first = message('<@bot> hello');
    await Promise.all([chat.handleMessage(first), chat.handleMessage(message('second'))]);
    assert.deepEqual(requests[1], ['test', 'hello', 'HELLO', 'second']);
    assert.equal(first.replies[0].content, 'HELLO');
    assert.deepEqual(first.replies[0].allowedMentions.parse, []);

    const failed = message('fail');
    const log = console.error;
    try {
        console.error = (...args) => assert(!args.join(' ').includes('private'));
        await chat.handleMessage(failed);
    } finally {
        console.error = log;
    }
    assert.match(failed.replies[0], /try again/i);
    await chat.handleMessage(message('next'));
    assert.deepEqual(requests[3], ['test', 'hello', 'HELLO', 'second', 'SECOND', 'next']);
    await chat.handleMessage(message('separate', 'other'));
    assert.deepEqual(requests[4], ['test', 'separate']);
    const pending = message('cancel');
    const sent = chat.handleMessage(pending);
    await chat.resetCommand({ isCommand: () => true, commandName: 'reset',
        guild: pending.guild, deferReply() {}, editReply() {} });
    await sent;
    assert.equal(pending.replies.length, 0);
    const long = message('a'.repeat(1999) + '😀' + 'b'.repeat(20));
    await chat.handleMessage(long);
    assert.equal(requests[requests.length - 1].length, 2);
    assert.equal(long.replies.length, 2);
    assert.equal(long.replies.map(r => r.content).join(''), long.content.toUpperCase());

    const untagged = message('ignored');
    untagged.mentions.users.clear();
    await chat.handleMessage(untagged);
    assert.equal(untagged.replies.length, 0);
    untagged.reference = { messageId: 'original' };
    untagged.channel.messages = { fetch: async () => ({ author: { id: 'bot' } }) };
    await chat.handleMessage(untagged);
    assert.equal(untagged.replies.length, 1);
}

test().then(() => console.log('Conversation tests passed.'))
    .catch(error => { console.error(error); process.exitCode = 1; });
