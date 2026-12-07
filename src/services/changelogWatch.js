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

/**
 * Release notes written before the release shipped (knowledge/preparedChangelog.js), unless already
 * consumed for that id. Lazy require so tests can swap the module.
 */
function prepared() {
  try {
    const p = require('../knowledge/preparedChangelog');
    return p && p.id && p.kind && p.content && !db.kvGet(`changelog_prepared_done_${p.id}`) ? p : null;
  } catch (e) { return null; }
}

/** The wait before posting: minutes when prepared notes exist for the kind, the usual hours otherwise. */
function delayMs(kind, prep = prepared()) {
  if (prep && prep.kind === kind) return Math.max(1, Number(cfg().preparedDelayMinutes ?? 30)) * 60000;
  return Math.max(0.25, Number(cfg().delayHours ?? 3)) * 3600e3;
}

/** Queue a release; deduped by kind + version. */
function schedule({ kind, version, previous = null, at = Date.now() }) {
  if (cfg().autoPost === false || !version) return null;
  const q = queue();
  if (q.some(i => i.kind === kind && i.version === version) || db.kvGet(`changelog_done_${kind}_${version}`)) return null;
  const item = { kind, version, previous, detectedAt: at, due: at + delayMs(kind) };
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

/** The post. Prepared notes win when they exist for the kind; otherwise Perch's own recent news goes in as links, never rewritten. */
async function compose(item, { fetchImpl = fetch, max = 1990 } = {}) {
  const lines = [];
  let since = item.detectedAt - 3 * 86400e3;
  const prep = prepared();
  const notes = prep && prep.kind === item.kind ? prep.content : null;
  if (item.kind === 'cli') {
    const { at, times } = await publishedAt(item.version, fetchImpl);
    if (item.previous && times[item.previous]) since = Date.parse(times[item.previous]) - 6 * 3600e3;
    lines.push(`## 🆕 perchai-cli ${item.version}`);
    lines.push(`-# Out since <t:${Math.floor((at || item.detectedAt) / 1000)}:R>${notes ? '' : ' · a quick note from PerchBot, the team may add details'}`);
    lines.push('**Update:** `npm install -g perchai-cli@latest` (or `perch update`)');
  } else {
    lines.push(`## 🆕 Perch Terminal ${item.version}`);
    lines.push(`-# Seen <t:${Math.floor(item.detectedAt / 1000)}:R>${notes ? '' : ' · a quick note from PerchBot, the team may add details'}`);
    lines.push('**Update:** the desktop app updates itself on the next start. Downloads: <https://www.perchai.app/download>');
  }
  if (notes) lines.push(notes);
  else {
    const news = db.getRecentAnnouncements(20)
      .filter(a => a.created_at >= since && a.source !== 'discord')
      .slice(0, 3);
    if (news.length) {
      lines.push('**What Perch shared lately:**');
      for (const a of news) lines.push(`• ${clip(a.title, 110)}${a.post_url ? ` · <${a.post_url}>` : ''}`);
    }
  }
  if (helpId()) lines.push(`-# Something broke after updating? Make a post in <#${helpId()}>.`);
  // Too long for one message: cut at a line end, never inside a bullet, link or mention.
  return require('../bot/formatter').fitMessage(lines.join('\n'), max);
}

/** Post what's due (unless the team already did). */
async function tick(client, deps = {}) {
  const now = deps.now || Date.now();
  const q = queue();
  const due = q.filter(i => i.due <= now);
  if (!due.length || !client?.isReady?.()) return [];
  const ch = channelId() ? await client.channels.fetch(channelId()).catch(() => null) : null;
  const done = [];
  const retry = [];
  for (const item of due) {
    let gaveUp = false; // the send failed every time: the prepared notes were never posted
    // No channel (Discord down, a permission, a wrong id) or a failed send: tried again in 15 minutes,
    // 6 times at most, rather than the release going unannounced.
    const again = (why) => {
      const tries = (item.tries || 0) + 1;
      if (tries < 6) { retry.push({ ...item, tries, due: now + 15 * 60000 }); console.warn(`[CHANGELOG] ${item.kind} ${item.version}: ${why}, trying again in 15 min`); return true; }
      console.warn(`[CHANGELOG] ${item.kind} ${item.version}: ${why}, giving up after ${tries} tries`);
      return false;
    };
    if (!ch?.send) {
      if (again(channelId() ? 'the #changelog channel could not be read' : 'no #changelog channel set')) { done.push(item); continue; }
      gaveUp = true;
    } else if (!(await teamPosted(ch, item, client.user?.id))) {
      // Members with the Releases role asked to be pinged for exactly this. The ping is part of the
      // 2000 characters Discord allows, so the post is fitted with it, not before it.
      const pingRole = require('../config').roles?.definitions?.releases?.roleId;
      const ping = pingRole ? `<@&${pingRole}>\n` : '';
      const pinged = ping + await compose(item, { ...deps, max: 2000 - ping.length });
      const sent = await ch.send({ content: pinged, allowedMentions: pingRole ? { parse: [], roles: [pingRole] } : { parse: [] } }).catch(err => { console.warn('[CHANGELOG] post failed:', err.message); return null; });
      if (sent) console.log(`[CHANGELOG] posted ${item.kind} ${item.version}`);
      else if (again('the post failed')) { done.push(item); continue; }
      else gaveUp = true;
    } else console.log(`[CHANGELOG] ${item.kind} ${item.version}: the team already posted, skipping`);
    // The prepared notes are for this one release: whether the bot posted them or the team beat it
    // to it, they are stale for whatever comes after. Never posted at all, they are kept.
    const prep = prepared();
    if (prep && prep.kind === item.kind && !gaveUp) db.kvSet(`changelog_prepared_done_${prep.id}`, now);
    db.kvSet(`changelog_done_${item.kind}_${item.version}`, now);
    done.push(item);
  }
  // Re-read: a release queued meanwhile (reproWatch) isn't lost; the retried ones go back with their new time.
  const doneKeys = new Set(done.map(i => `${i.kind}:${i.version}`));
  db.kvSet(QUEUE, [...queue().filter(i => !doneKeys.has(`${i.kind}:${i.version}`)), ...retry].slice(-20));
  return done.filter(i => !retry.some(r => r.kind === i.kind && r.version === i.version));
}

// One pass at a time: a slow Discord can't make two passes post the same release.
let ticking = null;
function safeTick(client, deps) {
  if (ticking) return ticking;
  ticking = tick(client, deps).finally(() => { ticking = null; });
  return ticking;
}

function start(client) {
  if (timer || cfg().autoPost === false) return;
  // A release detected before the prepared notes shipped sits in the queue with the long generic
  // wait: shorten it to the prepared wait, so the notes still land soon after the deploy.
  const prep = prepared();
  if (prep) {
    const q = queue();
    let changed = false;
    for (const i of q) {
      const fastDue = i.detectedAt + delayMs(prep.kind, prep);
      if (i.kind === prep.kind && i.due > fastDue) { i.due = fastDue; changed = true; }
    }
    if (changed) db.kvSet(QUEUE, q);
  }
  timer = setInterval(() => safeTick(client).catch(e => console.warn('[CHANGELOG]', e.message)), 10 * 60000);
  timer.unref?.();
}

module.exports = { schedule, tick, safeTick, compose, start, channelId, prepared };
