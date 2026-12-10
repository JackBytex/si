import { fileURLToPath } from 'url';
import { cmd } from '../command.js';
import axios from 'axios';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Pubg } from '../lib/jawi.js';

const __filename = fileURLToPath(import.meta.url);

const API_BASES = [
    "https://xjawadtech.vercel.app",
    "https://jawadtechhub.vercel.app"
];
const API_KEY = Pubg;

const jawadx = Buffer.from(
    "aHR0cHM6Ly9qYW51eHl0LnZlcmNlbC5hcHAvYXBp",
    "base64"
).toString("utf8");

const JAWADX_AUDIO_BASE = `${jawadx}/ytmp3`;
const JAWADX_VIDEO_BASE = `${jawadx}/ytmp4`;

const YTS_TIMEOUT = 15000;
const AUDIO_TIMEOUT = 30000;
const VIDEO_FETCH_TIMEOUT = 60000;
const VIDEO_DOWNLOAD_TIMEOUT = 300000;

const JAWADX_AUDIO_ATTEMPTS = 3;
const JAWADX_VIDEO_ATTEMPTS = 4;
const JAWADX_WAIT_MS = 5000;

const DOC_SIZE_LIMIT_MB = 150;
const MIN_VALID_SIZE_BYTES = 10000;

function getRandomBase() {
    const shuffled = [...API_BASES];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled[0];
}

function getBotName(userConfig) {
    return userConfig?.BOT_NAME || global?.config?.BOT_NAME || "JawadTechX";
}

function toSmallCaps(text) {
    const map = {
        'a': 'ᴀ', 'b': 'ʙ', 'c': 'ᴄ', 'd': 'ᴅ', 'e': 'ᴇ', 'f': 'ғ', 'g': 'ɢ', 'h': 'ʜ', 'i': 'ɪ', 'j': 'ᴊ',
        'k': 'ᴋ', 'l': 'ʟ', 'm': 'ᴍ', 'n': 'ɴ', 'o': 'ᴏ', 'p': 'ᴘ', 'q': 'ǫ', 'r': 'ʀ', 's': 's', 't': 'ᴛ',
        'u': 'ᴜ', 'v': 'ᴠ', 'w': 'ᴡ', 'x': 'x', 'y': 'ʏ', 'z': 'ᴢ'
    };
    return text.split('').map(c => map[c.toLowerCase()] || c).join('');
}

function getVideoId(url) {
    if (!url || typeof url !== 'string') return null;
    const patterns = [
        /(?:youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/,
        /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
        /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
        /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
        /(?:youtube\.com\/live\/)([a-zA-Z0-9_-]{11})/,
        /(?:youtube\.com\/v\/)([a-zA-Z0-9_-]{11})/,
        /(?:m\.youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/,
        /(?:music\.youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/
    ];
    for (const pattern of patterns) {
        const match = url.match(pattern);
        if (match && match[1]) return match[1];
    }
    return null;
}

function sanitizeTitle(title) {
    return String(title || "video").replace(/[\\/:*?"<>|]/g, "_").slice(0, 180);
}

function apiToVid(data) {
    if (!data || data.status !== true || !data.results?.length) return null;
    const r = data.results[0];
    if (!r || !r.url) return null;
    return {
        title: r.title || null,
        url: r.url,
        thumbnail: r.thumbnail || null,
        timestamp: r.timestamp || null,
        views: r.views ?? null,
        author: r.author?.name ? { name: r.author.name } : null,
        videoId: r.videoId || null
    };
}

function mapApiResultToVid(r) {
    return {
        title: r.title,
        url: r.url,
        thumbnail: r.thumbnail,
        timestamp: r.timestamp || '-',
        seconds: r.seconds || 0,
        views: r.views || 0,
        viewsText: r.viewsText || (r.views ? r.views.toLocaleString() : 'N/A'),
        author: { name: r.author?.name || 'Unknown', url: r.author?.url || '' },
        description: r.description || '',
        ago: r.ago || ''
    };
}

function buildAudioInfoCaption(vid, BOT_NAME) {
    return `- *AUDIO DOWNLOADER 🎧*
╭━━❐━⪼
┇๏ *Title* - ${vid.title}
┇๏ *Duration* - ${vid.timestamp}
┇๏ *Views* - ${vid.views?.toLocaleString() || 'N/A'}
┇๏ *Author* - ${vid.author?.name || 'Unknown'}
┇๏ *Status* - Downloading...
╰━━❑━⪼
> Powered by ${BOT_NAME}`;
}

function buildVideoInfoCaption(vid, BOT_NAME) {
    return `*🎬 VIDEO DOWNLOADER*

🎞️ *Title:* ${vid.title}
📺 *Channel:* ${vid.author?.name || 'Unknown'}
🕒 *Duration:* ${vid.timestamp}
👀 *Views:* ${vid.views?.toLocaleString() || 'N/A'}

*Status:* Downloading Video...

> Powered by ${BOT_NAME}`;
}

function buildCartoonInfoCaption(vid, BOT_NAME) {
    return `*🧸 CARTOON DOWNLOADER*

🎞️ *Title:* ${vid.title}
📺 *Channel:* ${vid.author?.name || 'Unknown'}
🕒 *Duration:* ${vid.timestamp}

*Status:* Downloading Cartoon...

> Powered by ${BOT_NAME}`;
}

function buildBoxInfoCaption(headerTitle, emoji, vid, BOT_NAME, status) {
    return `*╭┈───〔 ${toSmallCaps(headerTitle)} 〕┈───⊷*
*├▢ ${emoji} Title:* ${vid.title}
*├▢ 📺 Channel:* ${vid.author?.name || 'Unknown'}
*├▢ ⏰ Duration:* ${vid.timestamp}
*├▢ 👀 Views:* ${vid.views?.toLocaleString() || 'N/A'}
*╰───────────────────⊷*
_⚡ ${status}_

> Powered by ${BOT_NAME}`;
}

function buildQualityCaption(vid, headerTitle, headerEmoji, BOT_NAME) {
    const viewsText = vid.views?.toLocaleString() || 'N/A';
    return `*╭┈───〔 ${toSmallCaps(headerTitle)} 〕┈───⊷*
*├▢ ${headerEmoji} Title:* ${vid.title}
*├▢ 📺 Channel:* ${vid.author?.name || 'Unknown'}
*├▢ ⏰ Duration:* ${vid.timestamp}
*├▢ 👀 Views:* ${viewsText}
*╰───────────────────⊷*

*╭───⬡ ${toSmallCaps('Select Quality')} ⬡───*
*┋ ⬡ 1* 360p
*┋ ⬡ 2* 480p
*┋ ⬡ 3* 720p
*┋ ⬡ 4* 1080p
*╰───────────────────⊷*

> Powered by ${BOT_NAME}`;
}

async function searchYouTubeByPackage(query) {
    try {
        const { default: yts } = await import('yt-search');
        const search = await yts(query);
        const v = search?.videos?.[0];
        if (!v) return null;
        return {
            title: v.title || null,
            url: v.url,
            thumbnail: v.thumbnail || null,
            timestamp: v.timestamp || null,
            views: v.views ?? null,
            author: v.author?.name ? { name: v.author.name } : null,
            videoId: v.videoId || null
        };
    } catch (_) {
        return null;
    }
}

async function searchYouTubeByJawad(query) {
    try {
        const base = getRandomBase();
        const apiUrl = `${base}/yts?q=${encodeURIComponent(query)}&key=${API_KEY}`;
        const { data } = await axios.get(apiUrl, { timeout: YTS_TIMEOUT });
        return apiToVid(data);
    } catch (_) {
        return null;
    }
}

async function searchYouTube(query) {
    const byPackage = await searchYouTubeByPackage(query);
    if (byPackage) return byPackage;
    return await searchYouTubeByJawad(query);
}

async function getVideoByUrl(url, videoId) {
    let vid = null;
    try {
        const { default: yts } = await import('yt-search');
        const v = await yts({ videoId });
        if (v) {
            return {
                title: v.title || null,
                url: v.url,
                thumbnail: v.thumbnail || null,
                timestamp: v.timestamp || null,
                views: v.views ?? null,
                author: v.author?.name ? { name: v.author.name } : null,
                videoId: v.videoId || null
            };
        }
    } catch (_) {}

    try {
        const base = getRandomBase();
        const apiUrl = `${base}/yts?url=${encodeURIComponent(url)}&key=${API_KEY}`;
        const { data } = await axios.get(apiUrl, { timeout: YTS_TIMEOUT });
        vid = apiToVid(data);
        if (vid && vid.title) return vid;
    } catch (_) {}

    return vid;
}

async function getVideoInfo(text) {
    const isUrl = text.startsWith('http://') || text.startsWith('https://');

    if (isUrl) {
        const videoId = getVideoId(text);
        if (!videoId) return { error: "❌ Invalid YouTube URL!" };
        const vid = await getVideoByUrl(text, videoId);
        if (vid) return { vid, url: vid.url };
        return { error: "❌ No results found!" };
    }

    const vid = await searchYouTube(text);
    if (vid) return { vid, url: vid.url };
    return { error: "❌ No results found!" };
}

async function getYtsApiSearch(query) {
    try {
        const apiUrl = `${getRandomBase()}/yts?q=${encodeURIComponent(query)}&key=${API_KEY}`;
        const { data } = await axios.get(apiUrl, { timeout: YTS_TIMEOUT });
        if (!data?.status || !data?.results?.length) return null;
        return data.results;
    } catch (_) {
        return null;
    }
}

async function getAudioUrlFromJawadx(url) {
    for (let attempt = 1; attempt <= JAWADX_AUDIO_ATTEMPTS; attempt++) {
        try {
            const apiUrl = `${JAWADX_AUDIO_BASE}?url=${encodeURIComponent(url)}`;
            const { data } = await axios.get(apiUrl, { timeout: AUDIO_TIMEOUT });
            if (data?.ok === true && data?.download) return data.download;
        } catch (_) {}
    }
    return null;
}

async function getAudioUrlFromJawad(url) {
    try {
        const base = getRandomBase();
        const apiUrl = `${base}/ytmp3?url=${encodeURIComponent(url)}&key=${API_KEY}`;
        const { data } = await axios.get(apiUrl, { timeout: AUDIO_TIMEOUT });
        if (data?.success && data?.downloadUrl) return data.downloadUrl;
    } catch (_) {}
    return null;
}

async function fetchJawadVideoLink(url, quality = '360') {
    try {
        const base = getRandomBase();
        const apiUrl = `${base}/ytmp4?url=${encodeURIComponent(url)}&quality=${quality}&key=${API_KEY}`;
        const { data } = await axios.get(apiUrl, { timeout: VIDEO_FETCH_TIMEOUT });
        if (data?.success && data?.downloadUrl) {
            return {
                downloadUrl: data.downloadUrl,
                format: data.format || 'mp4',
                quality: data.quality || `${quality}p`,
                title: data.title || null
            };
        }
    } catch (_) {}
    return null;
}

async function fetchJawadxVideoLink(url, quality = '360') {
    for (let attempt = 1; attempt <= JAWADX_VIDEO_ATTEMPTS; attempt++) {
        try {
            const apiUrl = `${JAWADX_VIDEO_BASE}?url=${encodeURIComponent(url)}&quality=${quality}p`;
            const { data } = await axios.get(apiUrl, { timeout: VIDEO_FETCH_TIMEOUT });
            if (data?.ok === true && data?.download) {
                return {
                    downloadUrl: data.download,
                    format: 'mp4',
                    quality: data.quality || `${quality}p`,
                    title: data.title || null
                };
            }
        } catch (_) {}
        if (attempt < JAWADX_VIDEO_ATTEMPTS) {
            await new Promise(r => setTimeout(r, JAWADX_WAIT_MS));
        }
    }
    return null;
}

async function downloadToDisk(url, ext) {
    const tempPath = path.join(os.tmpdir(), `dl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`);
    try {
        const response = await axios({
            method: 'GET',
            url,
            responseType: 'stream',
            timeout: VIDEO_DOWNLOAD_TIMEOUT,
            maxBodyLength: Infinity,
            maxContentLength: Infinity,
            validateStatus: (status) => status >= 200 && status < 400
        });

        const contentType = String(response.headers?.["content-type"] || "").toLowerCase();
        if (contentType.includes("text/html") || contentType.includes("application/json")) {
            try { response.data.destroy(); } catch (_) {}
            return null;
        }

        const writer = fs.createWriteStream(tempPath);
        response.data.pipe(writer);
        await new Promise((resolve, reject) => {
            writer.on('finish', resolve);
            writer.on('error', reject);
            response.data.on('error', reject);
        });

        const stats = fs.statSync(tempPath);
        if (stats.size < MIN_VALID_SIZE_BYTES) {
            try { fs.unlinkSync(tempPath); } catch (_) {}
            return null;
        }

        return { path: tempPath, sizeMB: stats.size / (1024 * 1024) };
    } catch (_) {
        if (tempPath && fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
        return null;
    }
}

async function tryDownloadFromSource(source, vid) {
    if (!source?.downloadUrl) return null;
    const downloaded = await downloadToDisk(source.downloadUrl, 'mp4');
    if (!downloaded) return null;
    return {
        ...downloaded,
        title: source.title || vid.title,
        quality: source.quality
    };
}

async function fetchAndDownloadVideo(url, vid, quality = '360') {
    const jawad = await fetchJawadVideoLink(url, quality);
    if (jawad) {
        const dl = await tryDownloadFromSource(jawad, vid);
        if (dl) return dl;
    }
    const jawadx = await fetchJawadxVideoLink(url, quality);
    if (jawadx) {
        const dl = await tryDownloadFromSource(jawadx, vid);
        if (dl) return dl;
    }
    return null;
}

async function sendVideoBySize(conn, from, mek, downloaded, BOT_NAME, asDocOnly = false) {
    const title = sanitizeTitle(downloaded.title);
    const fileName = `${title}.mp4`;
    const sizeMB = downloaded.sizeMB;
    const tempPath = downloaded.path;

    try {
        if (asDocOnly || sizeMB > DOC_SIZE_LIMIT_MB) {
            await conn.sendMessage(from, {
                document: { url: tempPath },
                mimetype: "video/mp4",
                fileName,
                caption: `🎬 *${title}*\n📄 Video Document (${sizeMB.toFixed(1)}MB)\n\n> Powered by ${BOT_NAME}`
            }, { quoted: mek });
        } else {
            await conn.sendMessage(from, {
                video: { url: tempPath },
                mimetype: "video/mp4",
                fileName,
                caption: `🎬 *${title}*\n🎞️ ${downloaded.quality || "MP4"}\n\n> Powered by ${BOT_NAME}`
            }, { quoted: mek });
        }
        if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
        return true;
    } catch (_) {
        if (fs.existsSync(tempPath)) {
            try { fs.unlinkSync(tempPath); } catch (_) {}
        }
        return false;
    }
}

async function sendAudioDirect(conn, from, mek, vid, titleOverride) {
    const title = titleOverride || vid.title;

    const jawadxUrl = await getAudioUrlFromJawadx(vid.url);
    if (jawadxUrl) {
        try {
            await conn.sendMessage(from, {
                audio: { url: jawadxUrl },
                mimetype: "audio/mpeg",
                fileName: `${title}.mp3`,
                ptt: false
            }, { quoted: mek });
            return true;
        } catch (_) {}
    }

    const jawadUrl = await getAudioUrlFromJawad(vid.url);
    if (jawadUrl) {
        try {
            await conn.sendMessage(from, {
                audio: { url: jawadUrl },
                mimetype: "audio/mpeg",
                fileName: `${title}.mp3`,
                ptt: false
            }, { quoted: mek });
            return true;
        } catch (_) {}
    }

    return false;
}

async function handleQualitySelect(conn, from, mek, vid, url, mode, BOT_NAME, asDocOnly = false) {
    const caption = buildQualityCaption(vid, mode.title, mode.emoji, BOT_NAME);
    const sent = await conn.sendMessage(from, { image: { url: vid.thumbnail }, caption }, { quoted: mek });
    const msgId = sent.key.id;

    const listener = async (msgData) => {
        const received = msgData.messages[0];
        if (!received.message) return;
        const selected = received.message.conversation || received.message.extendedTextMessage?.text;
        const replyToBot = received.message.extendedTextMessage?.contextInfo?.stanzaId === msgId;
        if (!replyToBot) return;

        const cleanSelect = selected?.trim();

        if (!['1', '2', '3', '4'].includes(cleanSelect)) {
            await conn.sendMessage(from, {
                text: "❌ *Invalid selection!*\n\nPlease reply with a number:\n*1* 360p\n*2* 480p\n*3* 720p\n*4* 1080p",
                quoted: received
            });
            return;
        }

        conn.ev.off("messages.upsert", listener);
        await conn.sendMessage(from, { react: { text: '⬇️', key: received.key } });

        const qMap = { '1': '360', '2': '480', '3': '720', '4': '1080' };
        const quality = qMap[cleanSelect];

        const downloaded = await fetchAndDownloadVideo(url, vid, quality);
        if (!downloaded) {
            await conn.sendMessage(from, { text: "❌ Download Failed!", quoted: received });
            return;
        }

        const ok = await sendVideoBySize(conn, from, received, downloaded, BOT_NAME, asDocOnly);
        if (ok) await conn.sendMessage(from, { react: { text: '✅', key: received.key } });
        else await conn.sendMessage(from, { text: "❌ Download Failed!", quoted: received });
    };
    conn.ev.on("messages.upsert", listener);
    setTimeout(() => conn.ev.off("messages.upsert", listener), 60000);
}

cmd({
    pattern: "play",
    alias: ["music", "audio"],
    desc: "Download YouTube audio",
    category: "download",
    react: "🎧",
    filename: __filename
}, async (conn, mek, m, { from, text, reply, userConfig }) => {
    try {
        const BOT_NAME = getBotName(userConfig);
        if (!text) return reply("❌ Please provide song name\nExample: .play Shape of You");

        const info = await getVideoInfo(text);
        if (info.error) return reply(info.error);
        const { vid, url } = info;

        await conn.sendMessage(from, {
            image: { url: vid.thumbnail },
            caption: buildAudioInfoCaption(vid, BOT_NAME)
        }, { quoted: mek });

        const ok = await sendAudioDirect(conn, from, mek, { ...vid, url });
        if (!ok) {
            await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
            return reply("❌ Audio download failed! Try again later.");
        }

        await conn.sendMessage(from, { react: { text: '✅', key: m.key } });
    } catch (err) {
        reply("❌ Error occurred! Please try again later.");
        await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
    }
});

cmd({
    pattern: "song",
    alias: ["music2"],
    desc: "Download YouTube audio directly",
    category: "download",
    react: "🎧",
    filename: __filename
}, async (conn, mek, m, { from, text, reply, userConfig }) => {
    try {
        const BOT_NAME = getBotName(userConfig);
        if (!text) return reply("🎶 Please provide a song name or link.\n\nExample: `.song Alone - Alan Walker`");

        const info = await getVideoInfo(text);
        if (info.error) return reply(info.error);
        const { vid, url } = info;

        await conn.sendMessage(from, {
            image: { url: vid.thumbnail },
            caption: buildAudioInfoCaption(vid, BOT_NAME)
        }, { quoted: mek });

        const ok = await sendAudioDirect(conn, from, mek, { ...vid, url });
        if (!ok) {
            await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
            return reply("❌ Audio download failed! Try again later.");
        }

        await conn.sendMessage(from, { react: { text: '✅', key: m.key } });
    } catch (err) {
        reply("❌ Error occurred! Please try again later.");
        await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
    }
});

cmd({
    pattern: "ytmp3",
    desc: "Download audio from direct link",
    category: "download",
    react: "🎧",
    filename: __filename
}, async (conn, mek, m, { from, text, reply, userConfig }) => {
    try {
        const BOT_NAME = getBotName(userConfig);
        if (!text) return reply("❌ Please provide a YouTube link!");

        const info = await getVideoInfo(text);
        if (info.error) return reply(info.error);
        const { vid, url } = info;

        await conn.sendMessage(from, {
            image: { url: vid.thumbnail },
            caption: buildAudioInfoCaption(vid, BOT_NAME)
        }, { quoted: mek });

        const ok = await sendAudioDirect(conn, from, mek, { ...vid, url });
        if (!ok) {
            await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
            return reply("❌ Audio download failed! Try again later.");
        }

        await conn.sendMessage(from, { react: { text: '✅', key: m.key } });
    } catch (e) {
        reply("❌ Audio download failed! Try again later.");
    }
});

cmd({
    pattern: "ytmp4",
    desc: "Download video from direct link",
    category: "download",
    react: "📹",
    filename: __filename
}, async (conn, mek, m, { from, text, reply, userConfig }) => {
    try {
        const BOT_NAME = getBotName(userConfig);
        if (!text) return reply("❌ Please provide a YouTube link!");

        const info = await getVideoInfo(text);
        if (info.error) return reply(info.error);
        const { vid, url } = info;

        await conn.sendMessage(from, {
            image: { url: vid.thumbnail },
            caption: buildVideoInfoCaption(vid, BOT_NAME)
        }, { quoted: mek });

        const downloaded = await fetchAndDownloadVideo(url, vid, '360');
        if (!downloaded) {
            await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
            return reply("❌ Video download failed! Try again later.");
        }

        const ok = await sendVideoBySize(conn, from, mek, downloaded, BOT_NAME);
        if (ok) await conn.sendMessage(from, { react: { text: '✅', key: m.key } });
        else {
            await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
            reply("❌ Video download failed! Try again later.");
        }
    } catch (e) {
        reply("❌ Video download failed! Try again later.");
    }
});

cmd({
    pattern: "ytdl",
    desc: "Download YouTube audio/video with options",
    category: "download",
    react: "📥",
    filename: __filename
}, async (conn, mek, m, { from, text, reply, userConfig }) => {
    try {
        const BOT_NAME = getBotName(userConfig);
        if (!text) return reply("🎶 Please provide a YouTube link or name.\n\nExample: `.ytdl https://youtu.be/...`");

        const info = await getVideoInfo(text);
        if (info.error) return reply(info.error);
        const { vid, url } = info;

        const caption = `*╭┈───〔 ${toSmallCaps('YT Downloader')} 〕┈───⊷*
*├▢ 🎬 Title:* ${vid.title}
*├▢ 📺 Channel:* ${vid.author?.name || 'Unknown'}
*├▢ ⏰ Duration:* ${vid.timestamp}
*├▢ 👀 Views:* ${vid.views?.toLocaleString() || 'N/A'}
*╰───────────────────⊷*

*╭───⬡ ${toSmallCaps('Select Format')} ⬡───*
*┋ ⬡ 1* 🎧 ${toSmallCaps('Audio (MP3)')}
*┋ ⬡ 2* 📹 ${toSmallCaps('Video (MP4)')}
*╰───────────────────⊷*

> Powered by ${BOT_NAME}`;

        const sent = await conn.sendMessage(from, { image: { url: vid.thumbnail }, caption }, { quoted: mek });
        const msgId = sent.key.id;

        const listener = async (msgData) => {
            const received = msgData.messages[0];
            if (!received.message) return;
            const selected = received.message.conversation || received.message.extendedTextMessage?.text;
            const replyToBot = received.message.extendedTextMessage?.contextInfo?.stanzaId === msgId;
            if (!replyToBot) return;

            const cleanSelect = selected?.trim();

            if (!['1', '2'].includes(cleanSelect)) {
                await conn.sendMessage(from, {
                    text: "❌ *Invalid selection!*\n\nPlease reply with *1* for Audio or *2* for Video.",
                    quoted: received
                });
                return;
            }

            conn.ev.off("messages.upsert", listener);
            await conn.sendMessage(from, { react: { text: '⬇️', key: received.key } });

            if (cleanSelect === "1") {
                const ok = await sendAudioDirect(conn, from, received, { ...vid, url });
                if (ok) await conn.sendMessage(from, { react: { text: '✅', key: received.key } });
                else await conn.sendMessage(from, { text: "❌ Audio download failed! Try again later.", quoted: received });
            } else {
                const downloaded = await fetchAndDownloadVideo(url, vid, '360');
                if (!downloaded) {
                    await conn.sendMessage(from, { text: "❌ Video download failed! Try again later.", quoted: received });
                    return;
                }
                const ok = await sendVideoBySize(conn, from, received, downloaded, BOT_NAME);
                if (ok) await conn.sendMessage(from, { react: { text: '✅', key: received.key } });
                else await conn.sendMessage(from, { text: "❌ Video download failed! Try again later.", quoted: received });
            }
        };
        conn.ev.on("messages.upsert", listener);
        setTimeout(() => conn.ev.off("messages.upsert", listener), 60000);
    } catch (e) {
        reply("❌ Error occurred! Please try again later.");
    }
});

cmd({
    pattern: "yts",
    desc: "Search YouTube videos",
    category: "download",
    react: "🔍",
    filename: __filename
}, async (conn, mek, m, { from, text, reply, userConfig }) => {
    try {
        const BOT_NAME = getBotName(userConfig);
        if (!text) return reply("🔍 Please provide a search query.\n\nExample: `.yts Alone Marshmello`");

        let results = null;

        try {
            const { default: yts } = await import('yt-search');
            const s = await yts(text);
            if (s?.videos?.length) results = s.videos.slice(0, 10);
        } catch (_) {}

        if (!results) {
            const apiRes = await getYtsApiSearch(text);
            if (apiRes?.length) {
                results = apiRes.slice(0, 10).map(mapApiResultToVid);
            }
        }

        if (!results?.length) return reply("❌ No results found!");

        let list = `*╭┈───〔 ${toSmallCaps('YouTube Search')} 〕┈───⊷*\n*┋ 🔍 Query:* ${text}\n*╰───────────────────⊷*\n\n`;

        results.forEach((v, i) => {
            list += `*${i + 1}.* ${v.title}\n`;
            list += `   ⏰ ${v.timestamp} | 👀 ${v.viewsText || v.views?.toLocaleString() || 'N/A'}\n`;
            list += `   🔗 ${v.url}\n\n`;
        });

        list += `> Powered by ${BOT_NAME}`;

        await conn.sendMessage(from, {
            image: { url: results[0].thumbnail },
            caption: list
        }, { quoted: mek });

        await conn.sendMessage(from, { react: { text: '✅', key: m.key } });
    } catch (e) {
        reply("❌ Search Failed!");
    }
});

cmd({
    pattern: "video",
    alias: ["vd"],
    desc: "Download YouTube video",
    category: "download",
    react: "📹",
    filename: __filename
}, async (conn, mek, m, { from, text, reply, userConfig }) => {
    try {
        const BOT_NAME = getBotName(userConfig);
        if (!text) return reply("🎥 Please provide a video name or link!\n\nExample: `.video Alone Marshmello`");

        const info = await getVideoInfo(text);
        if (info.error) return reply(info.error);
        const { vid, url } = info;

        await conn.sendMessage(from, {
            image: { url: vid.thumbnail },
            caption: buildVideoInfoCaption(vid, BOT_NAME)
        }, { quoted: mek });

        const downloaded = await fetchAndDownloadVideo(url, vid, '360');
        if (!downloaded) {
            await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
            return reply("❌ Video download failed! Try again later.");
        }

        const ok = await sendVideoBySize(conn, from, mek, downloaded, BOT_NAME);
        if (ok) await conn.sendMessage(from, { react: { text: '✅', key: m.key } });
        else {
            await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
            reply("❌ Video download failed! Try again later.");
        }
    } catch (e) {
        reply("❌ Video download failed! Try again later.");
    }
});

cmd({
    pattern: "video2",
    desc: "Download YouTube video with quality options",
    category: "download",
    react: "📹",
    filename: __filename
}, async (conn, mek, m, { from, text, reply, userConfig }) => {
    try {
        const BOT_NAME = getBotName(userConfig);
        if (!text) return reply("🎥 Please provide video name or link!\nExample: `.video2 Alone`");

        const info = await getVideoInfo(text);
        if (info.error) return reply(info.error);
        const { vid, url } = info;

        await handleQualitySelect(conn, from, mek, vid, url, { title: 'Video2 Quality', emoji: '🎬' }, BOT_NAME, false);
    } catch (e) { reply("❌ Error occurred! Please try again later."); }
});

cmd({
    pattern: "movie",
    alias: ["film", "mv"],
    desc: "Download full movie",
    category: "download",
    react: "🍿",
    filename: __filename
}, async (conn, mek, m, { from, text, reply, userConfig }) => {
    try {
        const BOT_NAME = getBotName(userConfig);
        if (!text) return reply("🎬 Please provide a movie name or link!\n\nExample: `.movie Interstellar`");

        const info = await getVideoInfo(`${text} full movie`);
        if (info.error) return reply(info.error);
        const { vid, url } = info;

        await conn.sendMessage(from, {
            image: { url: vid.thumbnail },
            caption: buildBoxInfoCaption('Movie Downloader', '🍿', vid, BOT_NAME, 'Downloading as document...')
        }, { quoted: mek });

        const downloaded = await fetchAndDownloadVideo(url, vid, '360');
        if (!downloaded) {
            await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
            return reply("❌ Video download failed! Try again later.");
        }

        const ok = await sendVideoBySize(conn, from, mek, downloaded, BOT_NAME, true);
        if (ok) await conn.sendMessage(from, { react: { text: '✅', key: m.key } });
        else {
            await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
            reply("❌ Video download failed! Try again later.");
        }
    } catch (e) { reply("❌ Video download failed! Try again later."); }
});

cmd({
    pattern: "movie2",
    desc: "Download full movie with quality",
    category: "download",
    react: "🍿",
    filename: __filename
}, async (conn, mek, m, { from, text, reply, userConfig }) => {
    try {
        const BOT_NAME = getBotName(userConfig);
        if (!text) return reply("🎬 Please provide a movie name or link!\nExample: `.movie2 Interstellar`");

        const info = await getVideoInfo(`${text} full movie`);
        if (info.error) return reply(info.error);
        const { vid, url } = info;

        await handleQualitySelect(conn, from, mek, vid, url, { title: 'Movie2 Quality', emoji: '🎬' }, BOT_NAME, true);
    } catch (e) { reply("❌ Error occurred! Please try again later."); }
});

cmd({
    pattern: "cartoon",
    desc: "Download cartoon video",
    category: "download",
    react: "🎨",
    filename: __filename
}, async (conn, mek, m, { from, text, reply, userConfig }) => {
    try {
        const BOT_NAME = getBotName(userConfig);
        if (!text) return reply("🎨 Please provide cartoon name!\n\nExample: `.cartoon Tom and Jerry`");

        const info = await getVideoInfo(`${text} cartoon`);
        if (info.error) return reply(info.error);
        const { vid, url } = info;

        await conn.sendMessage(from, {
            image: { url: vid.thumbnail },
            caption: buildCartoonInfoCaption(vid, BOT_NAME)
        }, { quoted: mek });

        const downloaded = await fetchAndDownloadVideo(url, vid, '360');
        if (!downloaded) {
            await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
            return reply("❌ Video download failed! Try again later.");
        }

        const ok = await sendVideoBySize(conn, from, mek, downloaded, BOT_NAME);
        if (ok) await conn.sendMessage(from, { react: { text: '✅', key: m.key } });
        else {
            await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
            reply("❌ Video download failed! Try again later.");
        }
    } catch (e) { reply("❌ Video download failed! Try again later."); }
});

cmd({
    pattern: "cartoon2",
    desc: "Download cartoon with quality",
    category: "download",
    react: "🎨",
    filename: __filename
}, async (conn, mek, m, { from, text, reply, userConfig }) => {
    try {
        const BOT_NAME = getBotName(userConfig);
        if (!text) return reply("🎨 Please provide cartoon name!\nExample: `.cartoon2 Tom and Jerry`");

        const info = await getVideoInfo(`${text} cartoon`);
        if (info.error) return reply(info.error);
        const { vid, url } = info;

        await handleQualitySelect(conn, from, mek, vid, url, { title: 'Cartoon2 Quality', emoji: '🎨' }, BOT_NAME, false);
    } catch (e) { reply("❌ Error occurred! Please try again later."); }
});

cmd({
    pattern: "drama",
    desc: "Download drama episode",
    category: "download",
    react: "🎭",
    filename: __filename
}, async (conn, mek, m, { from, text, reply, userConfig }) => {
    try {
        const BOT_NAME = getBotName(userConfig);
        if (!text) return reply("🎭 Please provide drama name!\n\nExample: `.drama Breaking Bad`");

        const info = await getVideoInfo(`${text} drama`);
        if (info.error) return reply(info.error);
        const { vid, url } = info;

        const caption = `*╭┈───〔 ${toSmallCaps('Drama Downloader')} 〕┈───⊷*
*├▢ 🎭 Title:* ${vid.title}
*├▢ 📺 Channel:* ${vid.author?.name || 'Unknown'}
*├▢ ⏰ Duration:* ${vid.timestamp}
*├▢ 👀 Views:* ${vid.views?.toLocaleString() || 'N/A'}
*╰───────────────────⊷*

*╭───⬡ ${toSmallCaps('Select Format')} ⬡───*
*┋ ⬡ 1* 📹 ${toSmallCaps('Video (MP4)')}
*┋ ⬡ 2* 📄 ${toSmallCaps('Video as Document')}
*╰───────────────────⊷*

> Powered by ${BOT_NAME}`;

        const sent = await conn.sendMessage(from, { image: { url: vid.thumbnail }, caption }, { quoted: mek });
        const msgId = sent.key.id;

        const listener = async (msgData) => {
            const received = msgData.messages[0];
            if (!received.message) return;
            const selected = received.message.conversation || received.message.extendedTextMessage?.text;
            const replyToBot = received.message.extendedTextMessage?.contextInfo?.stanzaId === msgId;
            if (!replyToBot) return;

            const cleanSelect = selected?.trim();

            if (!['1', '2'].includes(cleanSelect)) {
                await conn.sendMessage(from, {
                    text: "❌ *Invalid selection!*\n\nPlease reply with:\n*1* Video (MP4)\n*2* Video as Document",
                    quoted: received
                });
                return;
            }

            conn.ev.off("messages.upsert", listener);
            await conn.sendMessage(from, { react: { text: '⬇️', key: received.key } });

            const downloaded = await fetchAndDownloadVideo(url, vid, '360');
            if (!downloaded) {
                await conn.sendMessage(from, { text: "❌ Video download failed! Try again later.", quoted: received });
                return;
            }

            const ok = await sendVideoBySize(conn, from, received, downloaded, BOT_NAME, cleanSelect === "2");
            if (ok) await conn.sendMessage(from, { react: { text: '✅', key: received.key } });
            else await conn.sendMessage(from, { text: "❌ Video download failed! Try again later.", quoted: received });
        };
        conn.ev.on("messages.upsert", listener);
        setTimeout(() => conn.ev.off("messages.upsert", listener), 60000);
    } catch (e) { reply("❌ Error occurred! Please try again later."); }
});

cmd({
    pattern: "drama2",
    desc: "Download drama with quality",
    category: "download",
    react: "🎭",
    filename: __filename
}, async (conn, mek, m, { from, text, reply, userConfig }) => {
    try {
        const BOT_NAME = getBotName(userConfig);
        if (!text) return reply("🎭 Please provide drama name!\nExample: `.drama2 Breaking Bad`");

        const info = await getVideoInfo(`${text} drama`);
        if (info.error) return reply(info.error);
        const { vid, url } = info;

        await handleQualitySelect(conn, from, mek, vid, url, { title: 'Drama2 Quality', emoji: '🎭' }, BOT_NAME, false);
    } catch (e) { reply("❌ Error occurred! Please try again later."); }
});
