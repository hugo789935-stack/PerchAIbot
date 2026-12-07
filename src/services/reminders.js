'use strict';

/**
 * Reminders staff and owners ask for in words ("remind me in 2 hours to check #45", "remind me tomorrow
 * at 10:00 UTC to post the changelog"): the set_reminder tool saves one, and at that time the bot posts it
 * in the same channel with a ping for whoever asked. Kept in the kv table, so a restart doesn't lose them;
 * one that came due while the bot was down is posted as soon as it's back (marked late).
 */

const db = require('../db/sqlite');

const KEY = 'reminders';
const MAX_PER_USER = 20;
const MAX_AHEAD_MS = 60 * 86400e3;
let timer = null;
let seq = 0;

const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const all = () => (Array.isArray(db.kvGet(KEY, [])) ? db.kvGet(KEY, []) : []);
const save = (list) => db.kvSet(KEY, list);
const stamp = (ms) => `<t:${Math.floor(ms / 1000)}:F> (<t:${Math.floor(ms / 1000)}:R>)`;

/** "2h", "in 30 minutes", "1 day", "3d 4h" → ms, or 0. */
function parseIn(text) {
  let total = 0;
  for (const m of String(text || '').matchAll(/(\d+(?:\.\d+)?)\s*(s|secs?|seconds?|segundos?|m|mins?|minutes?|minutos?|h|hrs?|hours?|horas?|d|days?|d[ií]as?|w|weeks?|semanas?)\b/gi)) {
    const n = Number(m[1]);
    const u = m[2].toLowerCase();
    total += n * (/^(w|sem)/.test(u) ? 7 * 86400e3 : /^s/.test(u) ? 1000 : /^m/.test(u) ? 60000 : /^h/.test(u) ? 3600e3 : /^d/.test(u) ? 86400e3 : 7 * 86400e3);
  }
  return Math.round(total);
}

/** When it's due: args.in ("2h") or args.at (an ISO date/time; without a zone it's UTC). { at } or { error }. */
function dueAt(args = {}, now = Date.now()) {
  const ms = parseIn(args.in);
  let at = ms ? now + ms : 0;
  if (!at && args.at) {
    const s = String(args.at).trim();
    const t = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(s) || !/\d{1,2}:\d{2}/.test(s) ? s : `${s.replace(' ', 'T')}Z`);
    if (Number.isFinite(t)) at = t;
  }
  if (!at) return { error: 'When? Give "in" (e.g. "2h", "30 min", "1 day") or "at" (e.g. "2026-11-24T10:00Z").' };
  if (at < now + 30000) return { error: 'That time has already passed (or is under a minute away).' };
  if (at > now + MAX_AHEAD_MS) return { error: 'At most 60 days ahead.' };
  return { at };
}

function add({ userId, channelId, guildId = '', text, at }) {
  const list = all();
  if (list.filter(r => r.userId === String(userId)).length >= MAX_PER_USER) return { ok: false, error: `You already have ${MAX_PER_USER} reminders: cancel one first.` };
  const id = `${Date.now().toString(36)}${(++seq).toString(36)}`;
  const r = { id, userId: String(userId), channelId: String(channelId), guildId: String(guildId || ''), text: clip(require('./linkSafety').redactSecrets(String(text || '')), 500), at, created: Date.now() };
  save([...list, r]);
  return { ok: true, reminder: r };
}

function listFor(userId) {
  return all().filter(r => r.userId === String(userId)).sort((a, b) => a.at - b.at);
}

function cancel(userId, id) {
  const list = all();
  const mine = list.filter(r => r.userId === String(userId)).sort((a, b) => a.at - b.at);
  // "cancel 2" = the second of theirs, by time; or the id.
  const pick = mine.find(r => r.id === String(id)) || (/^\d{1,2}$/.test(String(id)) ? mine[Number(id) - 1] : null);
  if (!pick) return { ok: false, error: 'No reminder like that: list them first.' };
  save(list.filter(r => r.id !== pick.id));
  return { ok: true, cancelled: pick };
}

/** Posts the reminders that are due. deps.now for tests. */
async function tick(client, { now = Date.now() } = {}) {
  const list = all();
  const due = list.filter(r => r.at <= now);
  if (!due.length || !client?.channels) return 0;
  let sent = 0;
  const keep = new Set(list.filter(r => r.at > now).map(r => r.id));
  // Discord saying the channel is gone or off limits is final; anything else (a timeout, a 5xx) is tried again.
  const PERMANENT = new Set([10003, 50001, 50013]);
  for (const r of due) {
    let err = null;
    const ch = await client.channels.fetch(r.channelId).catch((e) => { err = e; return null; });
    const late = now - r.at > 5 * 60000 ? ` (late: due ${stamp(r.at)}, I was offline)` : '';
    const ok = ch?.send ? await ch.send({ content: `⏰ <@${r.userId}> reminder: ${r.text}${late}`, allowedMentions: { parse: [], users: [r.userId] } }).then(() => true).catch((e) => { err = e; return false; }) : false;
    // Kept until it is sent, Discord says it never can be, or a day has passed (one bad reminder can't loop forever).
    if (ok) sent += 1;
    else if (!(ch && !ch.send) && !PERMANENT.has(Number(err?.code)) && now - r.at < 86400e3) keep.add(r.id);
  }
  save(all().filter(r => keep.has(r.id) || r.at > now));
  return sent;
}

// One round at a time: a slow Discord can make a round take longer than 30 s, and two rounds reading the
// same due reminders would post them twice.
let ticking = null;
function safeTick(client) {
  if (ticking) return ticking;
  ticking = tick(client).catch(err => { console.warn('[REMIND] tick failed:', err.message); return 0; }).finally(() => { ticking = null; });
  return ticking;
}

function start(client) {
  if (timer) return;
  timer = setInterval(() => safeTick(client), 30000);
  if (timer.unref) timer.unref();
  safeTick(client);
}

function stop() { if (timer) clearInterval(timer); timer = null; }

module.exports = { add, listFor, cancel, tick, safeTick, start, stop, dueAt, parseIn, stamp };
