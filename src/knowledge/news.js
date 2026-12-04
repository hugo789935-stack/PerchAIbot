'use strict';

/**
 * What changed lately, for the system prompt: the docs, the facts file and the model list lag behind
 * launches ("Gemini 4 Neon is live", "2x DeepSeek through December"), and the founder says things in
 * Discord ("try /tui on the newest CLI") long before they reach the docs.
 *   - latest(): announcements from the last days (perchai.app, @PerchTerminal on X, #announcements),
 *     one line each, duplicates of the same news dropped;
 *   - founderSaid(): the founder's own longer messages in public channels from the last days.
 */

const db = require('../db/sqlite');

const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const day = (ms) => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const STOP = new Set('the and for you your our now are with this that from have has all its get got gets more new was will can just here what when on in of to is it we'.split(' '));
const words = (s) => new Set((String(s || '').toLowerCase().replace(/https?:\/\/\S+/g, ' ').match(/[a-z0-9.$]{3,}/g) || []).filter(w => !STOP.has(w)));
const overlap = (a, b) => { const A = words(a), B = words(b); if (!A.size || !B.size) return 0; let n = 0; for (const w of A) if (B.has(w)) n += 1; return n / Math.min(A.size, B.size); };
const SOURCE = { perch_web: 'perchai.app', x_twitter: 'X', discord_channel: 'Discord' };
const RANK = { perch_web: 0, x_twitter: 1, discord_channel: 2 };

/** The latest announcements, newest first, one per piece of news: [{ at, source, title, text }]. */
function latestItems({ days = 10, max = 10, now = Date.now() } = {}) {
  let rows = [];
  try {
    rows = db.getDb().prepare('SELECT id, source, title, content, created_at FROM announcements WHERE created_at > ? ORDER BY created_at DESC LIMIT 80').all(now - days * 86400e3);
  } catch (e) { return []; }
  // A Discord post that only links an X post we have is the same news.
  const xIds = new Set(rows.filter(r => r.source === 'x_twitter').map(r => String(r.id).replace(/^x-/, '')));
  rows = rows.filter(r => !(r.source === 'discord_channel' && [...String(r.content || '').matchAll(/status\/(\d+)/g)].some(m => xIds.has(m[1]))));
  // Same day and mostly the same words: keep the website's version, then X's.
  const kept = [];
  for (const r of [...rows].sort((a, b) => (RANK[a.source] ?? 3) - (RANK[b.source] ?? 3) || b.created_at - a.created_at)) {
    const text = `${r.title} ${r.content}`;
    if (kept.some(k => Math.abs(k.created_at - r.created_at) < 36 * 3600e3 && overlap(`${k.title} ${k.content}`, text) >= 0.45)) continue;
    kept.push(r);
  }
  return kept.sort((a, b) => b.created_at - a.created_at).slice(0, max).map(r => ({
    at: r.created_at,
    source: SOURCE[r.source] || r.source,
    title: clip(r.title, 120),
    text: clip(String(r.content || '').replace(/@everyone|@here/g, '').replace(/https?:\/\/\S+/g, '').replace(/^\s*\S.*?\n/, (m) => (clip(m, 120) === clip(r.title, 120) ? '' : m)), 260)
  }));
}

/** Can @everyone read this channel (a private thread or staff channel never counts)? */
function isPublic(channel) {
  try {
    if (!channel?.guild) return false;
    if (channel.isThread?.() && (channel.type === 12 || channel.private)) return false; // private thread
    const everyone = channel.guild.roles?.everyone;
    const target = channel.isThread?.() ? channel.parent : channel;
    return Boolean(everyone && target?.permissionsFor?.(everyone)?.has('ViewChannel'));
  } catch (e) { return false; }
}

const founderId = () => require('./facts').getFacts()?.support?.founderDiscordId || '';
const keepable = (text) => text.length >= 60 && !/@everyone|@here|\bdm me\b|your email/i.test(text);

/** Called for every message: the founder's longer ones in public channels are kept for a week. */
function noteFounderMessage(message, now = Date.now()) {
  const id = founderId();
  if (!id || message?.author?.id !== id || !isPublic(message.channel)) return false;
  const text = clip(String(message.content || '').replace(/<@!?\d+>/g, '').replace(/https?:\/\/\S+/g, ''), 240);
  if (!keepable(text)) return false;
  if (require('../services/linkSafety').redactSecrets(String(message.content || '')) !== String(message.content || '')) return false;
  const list = (db.kvGet('founder_said', []) || []).filter(x => now - x.at < 7 * 86400e3 && x.id !== message.id);
  list.push({ id: message.id, at: message.createdTimestamp || now, text });
  db.kvSet('founder_said', list.slice(-40));
  return true;
}

/** After a restart: the founder's messages of the last week already archived, if their channel is public. */
async function backfillFounder(client, now = Date.now()) {
  const id = founderId();
  if (!id || !client?.channels) return 0;
  let rows = [];
  try { rows = db.getDb().prepare('SELECT id, channel_id, content, created_at FROM messages WHERE author_id = ? AND created_at > ? ORDER BY created_at').all(id, now - 7 * 86400e3); } catch (e) { return 0; }
  let n = 0;
  for (const r of rows) {
    const channel = await client.channels.fetch(r.channel_id).catch(() => null);
    if (noteFounderMessage({ id: r.id, author: { id }, channel, content: r.content, createdTimestamp: r.created_at }, now)) n += 1;
  }
  return n;
}

/** The founder's longer public messages from the last days, newest first: [{ at, text }]. */
function founderItems({ days = 7, max = 8, now = Date.now() } = {}) {
  return (db.kvGet('founder_said', []) || []).filter(x => now - x.at < days * 86400e3).sort((a, b) => b.at - a.at).slice(0, max);
}

/** The prompt section, or '' when nothing is recent. */
function promptSection(opts = {}) {
  const news = latestItems(opts);
  const said = founderItems(opts);
  if (!news.length && !said.length) return '';
  const out = ['# Latest news (newer than the docs, the facts above and tool results like list_models or get_pricing)',
    '- When these disagree with the docs, the facts or a tool, the newest one wins: answer from it and say when it changed. Never say a model or promotion below "isn\'t on Perch" or "ended" because an older list lacks it.'];
  for (const n of news) out.push(`- ${day(n.at)} (${n.source}): ${n.title}${n.text && !n.text.startsWith(n.title.replace(/…$/, '')) ? `: ${n.text}` : ''}`);
  if (said.length) {
    out.push('', '# What the founder said in Discord lately (not in the docs yet; quote it as "the founder said in the Discord")');
    for (const s of said) out.push(`- ${day(s.at)}: ${s.text}`);
  }
  return out.join('\n');
}

module.exports = { latestItems, founderItems, promptSection, noteFounderMessage, backfillFounder, isPublic };
