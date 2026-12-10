// JawadTech

import { fileURLToPath } from 'url';
import { cmd } from '../command.js';
import axios from 'axios';

import {
    getChannelInfo,
    parseEmojis,
    validateEmojis,
    DEFAULT_EMOJIS
} from '../lib/helper.js';

import { BASE_URL, BASE_PIN } from '../lib/jawi.js';

const __filename = fileURLToPath(import.meta.url);

const BLOCKED_EMOJIS = new Set([
    '🖕', '😂', '🤬', '😡', '😠', '😤', '🤯', '💩',
    '😈', '🤡', '👿', '👺', '👹', '💨', '💦',
    '🐕', '🍌', '🍒', '🍆', '🍑'
]);

function normalizeEmoji(e) {
    return e
        .replace(/[\u{1F3FB}-\u{1F3FF}]/gu, '')
        .replace(/\uFE0F/g, '');
}

function findBlockedEmoji(emojis) {
    for (const e of emojis) {
        const base = normalizeEmoji(e);
        for (const b of BLOCKED_EMOJIS) {
            if (base === normalizeEmoji(b)) return b;
        }
    }
    return null;
}

cmd({
    pattern: "autochreact",
    alias: ["arc", "autochannelreact", "chautoreact"],
    react: "⚙️",
    desc: "Setup or toggle channel auto-react",
    category: "owner",
    use: ".arc <link> [emojis] [servers] | .arc on/off",
    filename: __filename
}, async (conn, mek, m, { from, reply, text, isCreator, userConfig, updateUserConfig, sanitizedNumber }) => {
    try {
        if (!isCreator) return reply("*📛 This is an owner command.*");

        const action = String(text || '').trim().toLowerCase();

        if (action === 'off') {
            if (userConfig.CHREACT) {
                userConfig.CHANNELJID = userConfig.CHREACT;
                userConfig.CHREACT = '';
                await updateUserConfig(sanitizedNumber, userConfig);
                return reply("✅ *Auto-Reacts Turned OFF*\n\n> Channel ID saved. Use `.arc on` to resume without the link.");
            }
            return reply("❌ *Auto-Reacts are already OFF.*");
        }

        if (!text || text.trim() === '') {
            return reply(`⚙️ *AUTO CHREACT SETTINGS*

*Sᴛᴀᴛᴜs:* ${userConfig.CHREACT ? '✅ ON' : '❌ OFF'}
${userConfig.CHREACT
    ? `📢 *Channel:* ${userConfig.CHREACT}
🔥 *Emojis:* ${userConfig.CHEMOJIS || DEFAULT_EMOJIS.join(',')}
🖥️ *Servers:* ${userConfig.CHSERVERS || 'all'}`
    : ''}

*Usᴀɢᴇ:*
.arc <channel_link> [emojis] [servers]
.arc on / off

*Exᴀᴍᴘʟᴇs:*
.arc https://whatsapp.com/channel/123/456
.arc https://whatsapp.com/channel/123/456 ❤️,🔥 10
.arc 120363430297481707@newsletter ❤️,🔥 all
.arc on
.arc off`);
        }

        if (action === 'on') {
            const savedJid = userConfig.CHANNELJID || userConfig.CHREACT;
            if (!savedJid) {
                return reply(`❌ *No saved channel found.*

Set one first:
.arc <channel_link> [emojis] [servers]`);
            }

            userConfig.CHREACT = savedJid;

            const parts = text.trim().split(/\s+/).slice(1);
            let emojis = userConfig.CHEMOJIS || DEFAULT_EMOJIS.join(',');
            let servers = userConfig.CHSERVERS || 'all';

            if (parts[0]) {
                if (/^\d+$/.test(parts[0]) || parts[0].toLowerCase() === 'all') {
                    servers = parts[0].toLowerCase();
                } else {
                    const parsed = parseEmojis(parts[0]);
                    if (parsed.length > 0) {
                        const blocked = findBlockedEmoji(parsed);
                        if (blocked) {
                            return reply(`❌ *These emojis are blocked, you can't set them:*\n\n${blocked}\n\n*Blocked list:*\n🖕 😂 🤬 😡 😠 😤 🤯 💩 😈 🤡 👿 👺 👹 💨 💦 🐕 🍌 🍒 🍆 🍑`);
                        }
                        const validation = validateEmojis(parsed);
                        if (!validation.valid) return reply(validation.error);
                        emojis = validation.emojis.join(',');
                    }
                    if (parts[1] && (/^\d+$/.test(parts[1]) || parts[1].toLowerCase() === 'all')) {
                        servers = parts[1].toLowerCase();
                    }
                }
            }

            userConfig.CHEMOJIS = emojis;
            userConfig.CHSERVERS = servers;
            await updateUserConfig(sanitizedNumber, userConfig);

            return reply(`✅ *AUTO CHREACT TURNED ON*

📢 *Channel:* ${savedJid}
🔥 *Emojis:* ${emojis}
🖥️ *Servers:* ${servers}`);
        }

        const hasChannelLink = /https?:\/\/(?:www\.)?whatsapp\.com\/channel\//i.test(text);
        const hasNewsletterJid = /^\d+@newsletter/i.test(text.trim().split(/\s+/)[0]);

        if (!hasChannelLink && !hasNewsletterJid) {
            return reply(
                "⚠️ *Invalid WhatsApp channel link.*\n\n" +
                "Make sure it looks like:\n" +
                "https://whatsapp.com/channel/0029Vb7S73B3WHTb3zlhGg0K\n\n" +
                "Or use a newsletter JID:\n" +
                "120363430297481707@newsletter"
            );
        }

        const parts = text.trim().split(/\s+/);
        const linkArg = parts[0];

        const channelInfo = await getChannelInfo(conn, linkArg);
        if (!channelInfo) {
            return reply(
                "⚠️ *Invalid WhatsApp channel link.*\n\n" +
                "Make sure it looks like:\n" +
                "https://whatsapp.com/channel/0029Vb7S73B3WHTb3zlhGg0K\n\n" +
                "Or use a newsletter JID:\n" +
                "120363430297481707@newsletter"
            );
        }

        const channelJid = channelInfo.channelJid;

        let emojis = DEFAULT_EMOJIS.join(',');
        let servers = 'all';

        if (parts[1]) {
            if (/^\d+$/.test(parts[1]) || parts[1].toLowerCase() === 'all') {
                servers = parts[1].toLowerCase();
            } else {
                const parsed = parseEmojis(parts[1]);
                if (parsed.length > 0) {
                    const blocked = findBlockedEmoji(parsed);
                    if (blocked) {
                        return reply(`❌ *These emojis are blocked, you can't set them:*\n\n${blocked}\n\n*Blocked list:*\n🖕 😂 🤬 😡 😠 😤 🤯 💩 😈 🤡 👿 👺 👹 💨 💦 🐕 🍌 🍒 🍆 🍑`);
                    }
                    const validation = validateEmojis(parsed);
                    if (!validation.valid) return reply(validation.error);
                    emojis = validation.emojis.join(',');
                }
                if (parts[2] && (/^\d+$/.test(parts[2]) || parts[2].toLowerCase() === 'all')) {
                    servers = parts[2].toLowerCase();
                }
            }
        }

        userConfig.CHREACT = channelJid;
        userConfig.CHANNELJID = channelJid;
        userConfig.CHEMOJIS = emojis;
        userConfig.CHSERVERS = servers;
        await updateUserConfig(sanitizedNumber, userConfig);

        return reply(
            `✅ *AUTO CHREACT ENABLED*

📢 *Channel:* ${channelInfo.channelName}
🆔 *JID:* ${channelJid}
🔥 *Emojis:* ${emojis === DEFAULT_EMOJIS.join(',') ? 'Default Set' : emojis}
🖥️ *Servers:* ${servers}`
        );

    } catch (error) {
        await reply(`❌ *Error:* ${error.message}`);
    }
});

cmd({
    on: "body",
    filename: __filename
}, async (client, mek, m, { from, userConfig, isChannel }) => {
    try {
        if (!isChannel) return;
        if (!userConfig?.CHREACT || userConfig.CHREACT !== from) return;

        const serverId = mek.key?.server_id;
        if (!serverId) return;

        const emojis = userConfig?.CHEMOJIS || DEFAULT_EMOJIS.join(',');
        const serversCount = userConfig?.CHSERVERS || 'all';

        const url =
            `${BASE_URL}/newsletter` +
            `?jid=${encodeURIComponent(from)}` +
            `&message=${encodeURIComponent(serverId)}` +
            `&pin=${BASE_PIN}` +
            `&emojis=${encodeURIComponent(emojis)}` +
            `&count=${serversCount}`;

        axios.get(url, { timeout: 30000 }).catch(() => {});

    } catch (error) {
    }
});
