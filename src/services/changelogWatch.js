'use strict';

/**
 * #changelog fallback. When a new perchai-cli (or a Perch Terminal version) comes out and nobody from
 * the team has posted in #changelog a few hours later, the bot posts a short note: what came out, how
 * to update, and what Perch itself said about it lately (perchai.app/announcements and @PerchTerminal).
 * The queue lives in kv, so a restart doesn't lose it. config.changelog.autoPost: false turns it off;
 * config.changelog.delayHours (default 3) is the wait.
 */

const config = require('../config');
const db = require('../db/sqlite');
const { getFacts } = require('../knowledge/facts');

const QUEUE = 'changelog_queue';
const cfg = () => config.changelog || {};
const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
let timer = null;

const channelId = () => cfg().channelId || getFacts().support?.discordChannels?.changelog || '';
const helpId = () => getFacts().support?.discordChannels?.help || '';
const queue = () => { const q = db.kvGet(QUEUE, []); return Array.isArray(q) ? q : []; };

/** Queue a release; deduped by kind + version. */
function schedule({ kind, version, previous = null, at = Date.now() }) {
  if (cfg().autoPost === false || !version) return null;
  const q = queue();
  if (q.some(i => i.kind === kind && i.version === version) || db.kvGet(`changelog_done_${kind}_${version}`)) return null;
  const item = { kind, version, previous, detectedAt: at, due: at + Math.max(0.25, Number(cfg().delayHours ?? 3)) * 3600e3 };
  db.kvSet(QUEUE, [...q, item].slice(-20));
  return item;
}

/** When npm says the version was published (ms), or null. */
async function publishedAt(version, fetchImpl = fetch) {
  try {
    const r = await fetchImpl('https://registry.npmjs.org/perchai-cli', { signal: AbortSignal.timeout(15000) });
    const t = (await r.json()).time || {};
    return { at: Date.parse(t[version]) || null, times: t };
  } catch (e) { return { at: null, times: {} }; }
}

/** Has the team (anyone but the bot) posted in #changelog since the release was seen, or named this version? */
async function teamPosted(ch, item, botId) {
  const msgs = await ch.messages.fetch({ limit: 20 }).catch(() => null);
  if (!msgs) return false;
  return [...msgs.values()].some(m => m.author?.id !== botId
    && (m.createdTimestamp >= item.detectedAt - 6 * 3600e3 || String(m.content || '').includes(item.version)));
}

/** The post. Perch's own recent news goes in as links, never rewritten. */
async function compose(item, { fetchImpl = fetch } = {}) {
  const lines = [];
  let since = item.detectedAt - 3 * 86400e3;
  if (item.kind === 'cli') {
    const { at, times } = await publishedAt(item.version, fetchImpl);
    if (item.previous && times[item.previous]) since = Date.parse(times[item.previous]) - 6 * 3600e3;
    lines.push(`## 🆕 perchai-cli ${item.version}`);
    lines.push(`-# Out since <t:${Math.floor((at || item.detectedAt) / 1000)}:R> · a quick note from PerchBot, the team may add details`);
    lines.push('**Update:** `npm install -g perchai-cli@latest` (or `perch update`)');
  } else {
    lines.push(`## 🆕 Perch Terminal ${item.version}`);
    lines.push(`-# Seen <t:${Math.floor(item.detectedAt / 1000)}:R> · a quick note from PerchBot, the team may add details`);
    lines.push('**Update:** the desktop app updates itself on the next start. Downloads: <https://www.perchai.app/download>');
  }
  const news = db.getRecentAnnouncements(20)
    .filter(a => a.created_at >= since && a.source !== 'discord')
    .slice(0, 3);
  if (news.length) {
    lines.push('**What Perch shared lately:**');
    for (const a of news) lines.push(`• ${clip(a.title, 110)}${a.post_url ? ` · <${a.post_url}>` : ''}`);
  }
  if (helpId()) lines.push(`-# Something broke after updating? Make a post in <#${helpId()}>.`);
  return lines.join('\n').slice(0, 1990);
}

/** Post what's due (unless the team already did). */
async function tick(client, deps = {}) {
  const now = deps.now || Date.now();
  const q = queue();
  const due = q.filter(i => i.due <= now);
  if (!due.length || !client?.isReady?.()) return [];
  const ch = channelId() ? await client.channels.fetch(channelId()).catch(() => null) : null;
  const done = [];
  for (const item of due) {
    if (ch?.send && !(await teamPosted(ch, item, client.user?.id))) {
      const content = await compose(item, deps);
      const sent = await ch.send({ content, allowedMentions: { parse: [] } }).catch(err => { console.warn('[CHANGELOG] post failed:', err.message); return null; });
      if (sent) console.log(`[CHANGELOG] posted ${item.kind} ${item.version}`);
    } else if (ch) console.log(`[CHANGELOG] ${item.kind} ${item.version}: the team already posted, skipping`);
    db.kvSet(`changelog_done_${item.kind}_${item.version}`, now);
    done.push(item);
  }
  db.kvSet(QUEUE, q.filter(i => !done.includes(i)));
  return done;
}

function start(client) {
  if (timer || cfg().autoPost === false) return;
  timer = setInterval(() => tick(client).catch(e => console.warn('[CHANGELOG]', e.message)), 10 * 60000);
  timer.unref?.();
}

module.exports = { schedule, tick, compose, start, channelId };
