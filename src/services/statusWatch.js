'use strict';

/**
 * Perch outage detector. Every few minutes it checks Perch's public endpoints. Three failures in a
 * row make an outage: staff hear about it, an optional public status channel gets a short notice
 * (edited when it's back), new help posts get a "known issue" line and the AI knows about it.
 * config.status: { enabled, channelId (public notices, empty = staff only), everyMinutes, failures }.
 */

const config = require('../config');
const db = require('../db/sqlite');

const cfg = () => config.status || {};
const TARGETS = [
  { id: 'site', name: 'the Perch website (perchai.app)', url: 'https://www.perchai.app/' },
  { id: 'chat', name: 'Perch AI Web (chat.perchai.app)', url: 'https://chat.perchai.app/' },
  { id: 'api', name: 'the Perch API (app.perchai.app)', url: 'https://app.perchai.app/api/health', strict: true },
  { id: 'download', name: 'the desktop downloads', url: 'https://download.perchai.app/desktop/latest/linux-x64.deb', method: 'HEAD', okStatus: '2xx' }
];
const state = new Map(); // id → { fails, last, downSince, msgs: [{channelId, messageId}] }
// Checks other services run and report here (e.g. the signed-in "does Perch's AI answer" probe).
const extra = new Map(); // id → { id, name }
const targets = () => [...TARGETS, ...extra.values()];
let timer = null;

async function probe(t, fetchImpl = fetch) {
  const t0 = Date.now();
  try {
    const r = await fetchImpl(t.url, { method: t.method || 'GET', redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'PerchBot status check' } });
    // A login wall or a redirect is fine; only server errors and no answer count as down.
    const ok = t.strict ? r.status === 200 : t.okStatus === '2xx' ? r.status >= 200 && r.status < 300 : r.status > 0 && r.status < 500;
    // Only the status is read: the body is let go, or its socket stays open (every 5 minutes, for every site).
    await r.body?.cancel?.().catch(() => {});
    return { ok, status: r.status, ms: Date.now() - t0 };
  } catch (e) {
    return { ok: false, status: 0, ms: Date.now() - t0, error: e.name === 'TimeoutError' ? 'no answer in 15 s' : e.message };
  }
}

const describe = (p) => (p.status ? `HTTP ${p.status}` : p.error || 'no answer');

/** What's down right now: [{ id, name, since }]. */
function outages() {
  return targets().filter(t => state.get(t.id)?.downSince).map(t => ({ id: t.id, name: t.name, since: state.get(t.id).downSince }));
}

/** One line for members / the AI, or ''. */
function summary() {
  const o = outages();
  if (!o.length) return '';
  return o.map(x => `${x.name} looks down since <t:${Math.floor(x.since / 1000)}:R>`).join('; ');
}

async function send(client, channelId, content) {
  if (!channelId) return null;
  const ch = await client.channels.fetch(channelId).catch(() => null);
  if (!ch?.send) return null;
  return ch.send({ content, allowedMentions: { parse: [] } }).catch(err => { console.warn('[STATUS] send failed:', err.message); return null; });
}

async function notifyDown(client, t, s, p) {
  const staff = require('./releaseRadar').staffChannelId();
  const mins = Math.round((Date.now() - s.firstFail) / 60000);
  const msgs = [];
  const m1 = await send(client, staff, `🚨 **Perch outage?** ${t.name} hasn't answered properly for ${mins} min (${s.fails} checks in a row, last: ${describe(p)}). Members who post in help are told it's a known issue until it's back.`);
  if (m1) msgs.push({ channelId: m1.channelId, messageId: m1.id });
  if (cfg().channelId) {
    const m2 = await send(client, cfg().channelId, `⚠️ **${t.name} looks down** since <t:${Math.floor(s.firstFail / 1000)}:R>. The Perch team has been told. This message updates when it's back.`);
    if (m2) msgs.push({ channelId: m2.channelId, messageId: m2.id, public: true });
  }
  s.msgs = msgs;
  db.recordBotEvent?.({ type: 'perch_outage', title: `${t.name} down`, details: { target: t.id, last: describe(p) } });
  console.warn(`[STATUS] ${t.id} down (${describe(p)})`);
}

async function notifyUp(client, t, s) {
  const mins = Math.max(1, Math.round((Date.now() - s.downSince) / 60000));
  for (const m of s.msgs || []) {
    const ch = await client.channels.fetch(m.channelId).catch(() => null);
    const msg = ch ? await ch.messages.fetch(m.messageId).catch(() => null) : null;
    const text = m.public
      ? `✅ **${t.name} is back** after about ${mins} min. Thanks for your patience.`
      : `✅ **Back:** ${t.name} answers again after about ${mins} min.`;
    if (msg?.edit) await msg.edit({ content: text, allowedMentions: { parse: [] } }).catch(() => {});
  }
  db.recordBotEvent?.({ type: 'perch_recovered', title: `${t.name} back after ${mins} min`, details: { target: t.id } });
  console.log(`[STATUS] ${t.id} back after ${mins} min`);
}

/** Count one result for a target: `need` failures in a row make an outage, one success ends it. */
async function apply(client, t, p, need) {
  // An outage noticed before a restart is still the same outage: no second notice, and its messages
  // are the ones edited when it's back (kv status_down keeps them across restarts).
  const saved = !state.has(t.id) ? (db.kvGet(DOWN_KEY, {}) || {})[t.id] : null;
  const s = state.get(t.id) || (saved?.downSince ? { fails: need, firstFail: saved.firstFail || saved.downSince, downSince: saved.downSince, msgs: saved.msgs || [] } : { fails: 0 });
  if (p && !p.at) p.at = Date.now();
  s.last = p;
  if (p.ok) {
    if (s.downSince && client) await notifyUp(client, t, s).catch(() => {});
    if (s.downSince) saveDown(t.id, null);
    state.set(t.id, { fails: 0, last: p });
    return;
  }
  s.fails += 1;
  if (s.fails === 1) s.firstFail = Date.now();
  if (s.fails >= need && !s.downSince) {
    s.downSince = s.firstFail;
    if (client) await notifyDown(client, t, s, p).catch(() => {});
    saveDown(t.id, { downSince: s.downSince, firstFail: s.firstFail, msgs: s.msgs || [] });
  }
  state.set(t.id, s);
}

const DOWN_KEY = 'status_down';
function saveDown(id, v) {
  const all = { ...(db.kvGet(DOWN_KEY, {}) || {}) };
  if (v) all[id] = v; else delete all[id];
  db.kvSet(DOWN_KEY, all);
}

/** One round of checks. */
async function checkNow(client, deps = {}) {
  const need = Math.max(2, Number(cfg().failures ?? 3));
  const results = await Promise.all(TARGETS.map(async t => ({ t, p: await probe(t, deps.fetch || fetch) })));
  for (const { t, p } of results) await apply(client, t, p, need);
  return results.map(({ t, p }) => ({ id: t.id, ...p, down: Boolean(state.get(t.id)?.downSince) }));
}

/**
 * A check run elsewhere: { id, name } and its result { ok, status?, error?, ms? }. `need` failures in
 * a row (default 2: these run less often) make an outage, with the same staff/public notices.
 */
async function report(client, target, result, { need = 2 } = {}) {
  extra.set(target.id, { id: target.id, name: target.name });
  await apply(client, extra.get(target.id), { status: 0, ...result }, need);
  return Boolean(state.get(target.id)?.downSince);
}

/** For the dashboard. */
/**
 * One line for the AI when nothing is down: what the last checks saw, so "is Perch down?" gets a real
 * answer instead of "I have no live status". Empty until the first round of checks has run.
 */
function healthyLine(now = Date.now()) {
  if (outages().length) return '';
  const seen = targets().map(t => ({ t, s: state.get(t.id) })).filter(x => x.s?.last);
  if (!seen.length) return '';
  const at = Math.max(...seen.map(x => x.s.last.at || 0));
  const mins = at ? Math.max(1, Math.round((now - at) / 60000)) : null;
  const bad = seen.filter(x => !x.s.last.ok);
  const names = seen.filter(x => x.s.last.ok).map(x => x.t.name);
  return `${names.join(', ')} answered normally${mins ? ` at the last check (${mins} min ago)` : ''}${bad.length ? `; ${bad.map(x => x.t.name).join(', ')} failed once (not an outage yet)` : ''}`;
}

function snapshot() {
  return targets().map(t => { const s = state.get(t.id) || {}; return { id: t.id, name: t.name, ok: s.last ? s.last.ok : null, status: s.last?.status ?? null, ms: s.last?.ms ?? null, fails: s.fails || 0, downSince: s.downSince || null }; });
}

function start(client) {
  if (timer || cfg().enabled === false || process.env.PERCHBOT_LIVE_TEST === '1') return;
  const every = Math.max(2, Number(cfg().everyMinutes ?? 5)) * 60000;
  setTimeout(() => checkNow(client).catch(() => {}), 30000).unref?.();
  timer = setInterval(() => checkNow(client).catch(e => console.warn('[STATUS]', e.message)), every);
  timer.unref?.();
}

/** Tests. */
function reset() { state.clear(); extra.clear(); db.kvSet(DOWN_KEY, {}); }

module.exports = {
  report, start, checkNow, outages, summary, healthyLine, snapshot, reset, probe, TARGETS };
