'use strict';

/**
 * Announcements: compose, preview, post now or schedule.
 *
 * Plain Discord text (no embeds): an optional ping line, a "## Title" heading and the body,
 * plus an optional native Discord poll. Used by /announce and the dashboard. Posted
 * announcements are stored in the announcements table, so PerchBot can answer "what's new?".
 * Scheduled ones live in the kv store and are posted by a 30-second timer.
 */

const db = require('../db/sqlite');

const QUEUE_KEY = 'announce_queue';
const PINGS = ['none', 'here', 'everyone', 'role'];
let timer = null;

function clean(s, max) {
  return String(s || '').replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
}

/**
 * Normalise and validate a draft. Throws with a readable message when it can't be posted.
 * draft: { channelId, title, body, ping: none|here|everyone|role, roleId, poll: { question, options[], hours, multi } }
 */
function normalize(draft = {}) {
  const d = {
    channelId: String(draft.channelId || '').trim(),
    title: clean(draft.title, 200),
    body: clean(draft.body, 3500),
    ping: PINGS.includes(draft.ping) ? draft.ping : 'none',
    roleId: String(draft.roleId || '').trim(),
    poll: null
  };
  const options = (Array.isArray(draft.poll?.options) ? draft.poll.options : String(draft.poll?.options || '').split('\n'))
    .map(o => clean(o, 55)).filter(Boolean).slice(0, 10);
  const question = clean(draft.poll?.question, 300);
  if (question || options.length) {
    if (!question) throw new Error('The poll needs a question.');
    if (options.length < 2) throw new Error('The poll needs at least two options (one per line).');
    const hours = Math.max(1, Math.min(768, Math.round(Number(draft.poll?.hours) || 24)));
    d.poll = { question, options, hours, multi: Boolean(draft.poll?.multi) };
  }
  if (!/^\d{15,22}$/.test(d.channelId)) throw new Error('Pick a channel.');
  if (d.ping === 'role' && !/^\d{15,22}$/.test(d.roleId)) throw new Error('Pick the role to ping.');
  if (!d.title && !d.body && !d.poll) throw new Error('Write a title, a message or a poll.');
  return d;
}

/** The Discord message payload for a draft. */
function compose(draft) {
  const d = normalize(draft);
  const ping = d.ping === 'everyone' ? '@everyone' : d.ping === 'here' ? '@here' : d.ping === 'role' ? `<@&${d.roleId}>` : '';
  const text = [ping, d.title ? `## ${d.title}` : '', d.body].filter(Boolean).join('\n');
  d.tooLong = text.length > 2000 ? text.length : 0;
  const payload = {
    content: require('../bot/formatter').fitMessage(text, 2000) || undefined,
    allowedMentions: d.ping === 'everyone' || d.ping === 'here' ? { parse: ['everyone'] } : d.ping === 'role' ? { parse: [], roles: [d.roleId] } : { parse: [] }
  };
  if (d.poll) {
    payload.poll = {
      question: { text: d.poll.question },
      answers: d.poll.options.map(text => ({ text })),
      duration: d.poll.hours,
      allowMultiselect: d.poll.multi
    };
  }
  return { draft: d, payload };
}

/** Human-readable preview (what the channel will show), for ephemeral replies and the dashboard. */
function preview(draft) {
  const { draft: d, payload } = compose(draft);
  const lines = [payload.content || ''];
  if (d.poll) {
    lines.push('', `**Poll:** ${d.poll.question}`, ...d.poll.options.map(o => `- ${o}`), `-# ${d.poll.hours} h · ${d.poll.multi ? 'several answers' : 'one answer'} per person`);
  }
  return lines.join('\n').trim();
}

/** Post now. Returns the sent message. */
async function post(client, draft, { by = '' } = {}) {
  const { draft: d, payload } = compose(draft);
  if (d.tooLong) throw new Error(`The announcement is ${d.tooLong} characters; Discord allows 2000. Shorten it or split it in two.`);
  const ch = await client.channels.fetch(d.channelId).catch(() => null);
  if (!ch || !ch.isTextBased?.()) throw new Error('That channel is not available to the bot.');
  const msg = await ch.send(payload);
  // Only public, real announcements become "news" the bot tells members about.
  const everyone = ch.guild?.roles?.everyone;
  let isPublic = true;
  try {
    if (ch.type === 12 || ch.isDMBased?.()) isPublic = false;
    else {
      // A thread answers permissions for its parent.
      const where = ch.isThread?.() && ch.parent ? ch.parent : ch;
      isPublic = !everyone || Boolean(where.permissionsFor?.(everyone)?.has('ViewChannel'));
    }
  } catch (e) { isPublic = false; }
  const isTest = /^\s*\[test\]/i.test(d.title || d.poll?.question || '');
  if (isPublic && !isTest) db.recordAnnouncement({
    id: `discord-${msg.id}`,
    source: 'discord',
    title: d.title || d.poll?.question || 'Announcement',
    content: [d.body, d.poll ? `Poll: ${d.poll.question} (${d.poll.options.join(' / ')})` : ''].filter(Boolean).join('\n\n') || d.title,
    author: by || 'Perch AI',
    postUrl: msg.url,
    createdAt: Date.now()
  });
  db.recordBotEvent?.({ type: 'announcement', channelId: d.channelId, title: (d.title || d.poll?.question || '').slice(0, 200), details: { by, ping: d.ping, poll: Boolean(d.poll), url: msg.url, news: isPublic && !isTest } });
  console.log(`[ANNOUNCE] posted in #${ch.name || d.channelId} by ${by || 'dashboard'}${d.ping !== 'none' ? ` (ping ${d.ping})` : ''}`);
  return msg;
}

// ----------------------------------------------------------------------------- scheduling

function queue() {
  const q = db.kvGet(QUEUE_KEY, []);
  return Array.isArray(q) ? q : [];
}

function saveQueue(q) {
  db.kvSet(QUEUE_KEY, q);
}

const POSTING_KEY = 'announce_posting';
function posting() {
  const q = db.kvGet(POSTING_KEY, []);
  return Array.isArray(q) ? q : [];
}

/** Schedule a draft for a time (ms epoch). Returns the queued item. */
function schedule(draft, at, { by = '', guildId = '', userId = '' } = {}) {
  const { draft: d } = compose(draft);
  if (d.tooLong) throw new Error(`The announcement is ${d.tooLong} characters; Discord allows 2000. Shorten it or split it in two.`);
  const when = Number(at);
  if (!Number.isFinite(when) || when < Date.now() + 30 * 1000) throw new Error('Pick a time at least a minute from now.');
  if (when > Date.now() + 60 * 86400000) throw new Error('Schedule at most 60 days ahead.');
  const item = { id: `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: when, draft: d, by, guildId, userId, createdAt: Date.now() };
  saveQueue([...queue(), item].sort((a, b) => a.at - b.at));
  return item;
}

function cancel(id) {
  const q = queue();
  const next = q.filter(i => i.id !== id);
  saveQueue(next);
  return next.length !== q.length;
}

function list() {
  return queue();
}

/** Post everything that is due. Failed items stay queued for up to 10 minutes, then are dropped. */
let running = false;
async function runDue(client, now = Date.now()) {
  if (running) return 0;
  const due = queue().filter(i => i.at <= now);
  if (!due.length) return 0;
  running = true;
  // Take the due items off the queue before posting, so a slow send can never post twice. They wait in
  // POSTING_KEY until they're sent: a restart halfway puts them back in the queue (start()).
  const dueIds = new Set(due.map(i => i.id));
  db.kvSet(POSTING_KEY, [...posting(), ...due]);
  saveQueue(queue().filter(i => !dueIds.has(i.id)));
  let posted = 0;
  const retry = [];
  try {
    for (const item of due) {
      try {
        await post(client, item.draft, { by: item.by ? `${item.by} (scheduled)` : 'scheduled' });
        posted++;
      } catch (err) {
        console.warn(`[ANNOUNCE] scheduled ${item.id} failed: ${err.message}`);
        if (now - item.at < 10 * 60 * 1000) retry.push(item);
      }
      db.kvSet(POSTING_KEY, posting().filter(i => i.id !== item.id));
    }
  } finally {
    if (retry.length) saveQueue([...queue(), ...retry].sort((a, b) => a.at - b.at));
    running = false;
  }
  return posted;
}

function start(client) {
  if (timer) return;
  // Taken off the queue to post when the bot stopped: back in line (at most an hour late, like a retry).
  const stuck = posting().filter(i => Date.now() - i.at < 3600e3 && !queue().some(q => q.id === i.id));
  if (stuck.length) { saveQueue([...queue(), ...stuck].sort((a, b) => a.at - b.at)); console.log(`[ANNOUNCE] ${stuck.length} scheduled post(s) interrupted by a restart: queued again`); }
  db.kvSet(POSTING_KEY, []);
  timer = setInterval(() => runDue(client).catch(err => console.warn('[ANNOUNCE] timer:', err.message)), 30 * 1000);
  timer.unref?.();
}

function stop() {
  if (timer) clearInterval(timer);
  timer = null;
}

// ----------------------------------------------------------------------------- /announce drafts

const drafts = new Map(); // id -> { draft, at, by, userId, ts }

function stash(entry) {
  const id = Math.random().toString(36).slice(2, 10);
  drafts.set(id, { ...entry, ts: Date.now() });
  for (const [k, v] of drafts) if (Date.now() - v.ts > 60 * 60 * 1000) drafts.delete(k);
  return id;
}

function take(id) {
  const d = drafts.get(id);
  drafts.delete(id);
  return d || null;
}

/** "30m", "2h", "1d", "18:30" (today/tomorrow, server time) or an ISO date → ms epoch; '' → null. */
function parseWhen(input, now = new Date()) {
  const s = String(input || '').trim().toLowerCase();
  if (!s || s === 'now') return null;
  const rel = s.match(/^(?:in\s*)?(\d+(?:\.\d+)?)\s*(m|min|mins|minutes?|h|hr|hrs|hours?|d|days?)$/);
  if (rel) {
    const n = Number(rel[1]);
    const unit = rel[2][0];
    return now.getTime() + n * (unit === 'm' ? 60000 : unit === 'h' ? 3600000 : 86400000);
  }
  const hm = s.match(/^(\d{1,2}):(\d{2})$/);
  if (hm) {
    if (Number(hm[1]) > 23 || Number(hm[2]) > 59) throw new Error('I could not read that time. Use "30m", "2h", "1d", "18:30" or a date like 2026-11-20 18:00.');
    const t = new Date(now);
    t.setHours(Number(hm[1]), Number(hm[2]), 0, 0);
    if (t.getTime() <= now.getTime()) t.setDate(t.getDate() + 1);
    return t.getTime();
  }
  const iso = Date.parse(input);
  if (Number.isFinite(iso)) return iso;
  throw new Error('I could not read that time. Use "30m", "2h", "1d", "18:30" or a date like 2026-11-20 18:00.');
}

module.exports = { normalize, compose, preview, post, schedule, cancel, list, runDue, start, stop, stash, take, parseWhen, PINGS };
