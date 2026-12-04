'use strict';

/**
 * The bot checks itself every 30 minutes and tells staff (once) when one of its own parts stops
 * working, and again when it is back. Members never see these.
 *   - ai:        some model can answer right now (Gemini or a free provider that isn't cooling down)
 *   - sandbox:   the repro sandbox is up (its heartbeat is fresh)
 *   - embeddings: NVIDIA embeddings answer (checked every 3 hours: solved-post memory, duplicates, AMA)
 *   - x:         the X sync succeeded in the last 2 hours
 *   - docs:      the docs sync succeeded in the last 26 hours
 *   - discord:   the gateway is connected (ping under 10 s)
 *   - backup:    the nightly database backup ran in the last 30 hours
 * The dashboard shows the same list (snapshot()). config.selfCheck: { enabled }.
 *
 * Heartbeat: with HEALTHCHECK_URL set (e.g. a free healthchecks.io check), the bot pings it every
 * 5 minutes while Discord is connected, and pings <url>/fail when it isn't. If the whole server dies
 * the pings stop and the service emails whoever owns the check: the alarm that works from outside.
 */

const config = require('../config');
const db = require('../db/sqlite');

const cfg = () => config.selfCheck || {};
const state = new Map(); // id → { ok, detail, since, alerted }
let timer = null;
let lastEmbed = { at: 0, ok: true, detail: '' };
const started = Date.now();
let beat = null;
let downBeats = 0;

const NAMES = { models: 'configured AI models', ai: 'AI answers', sandbox: 'repro sandbox', embeddings: 'NVIDIA embeddings', x: 'X sync', docs: 'docs sync', discord: 'Discord connection', backup: 'nightly backup' };

async function checks(client, deps = {}) {
  const out = {};
  // AI: is any model left to try?
  try {
    const gemini = deps.gemini || require('../ai/gemini');
    const models = [config.ai?.fastModel, ...(config.ai?.fallbackModels || [])].filter(Boolean);
    const chain = gemini.buildChain(models, { contents: [{ role: 'user', parts: [{ text: 'hi' }] }] });
    // Which providers are paused and why ("OpenRouter: out of free requests for today"), for the dashboard.
    const paused = require('../ai/openaiCompat').stats().providers.filter(p => p.cooling).map(p => `${p.label}: ${p.cooling}`);
    out.ai = chain.length
      ? { ok: true, detail: `${chain.length} model${chain.length === 1 ? '' : 's'} ready${paused.length ? ` · ${paused.join(' · ')}` : ''}` }
      : { ok: false, detail: `every model is cooling down or failing${paused.length ? ` (${paused.join(' · ')})` : ''}` };
  } catch (e) { out.ai = { ok: false, detail: e.message }; }
  // A model the provider retired (410) is still configured: it's skipped, but staff should drop it.
  const gone = require('../ai/openaiCompat').retiredModels();
  out.models = gone.length
    ? { ok: false, detail: `${gone.map(m => m.label).join(', ')} retired by the provider: remove ${gone.length === 1 ? 'it' : 'them'} from NVIDIA_MODELS / OPENROUTER_MODELS in .env` }
    : { ok: true, detail: 'no retired models configured' };
  // Sandbox heartbeat (only when this install has one).
  if (config.helpForum?.repro?.sandbox !== false) {
    const st = (deps.runner || require('./reproRunner')).status?.();
    out.sandbox = st ? { ok: true, detail: `${st.parallel || '?'} jobs at once` } : { ok: false, detail: 'no heartbeat from the sandbox for 2 min' };
  }
  // Embeddings, every 3 hours (each check is an API call).
  if (process.env.NVIDIA_API_KEY) {
    // A good answer is trusted for 3 hours; a failed one is checked again next round (30 min), so two
    // failures in a row are two real calls, not the same one counted twice.
    if (Date.now() - lastEmbed.at > 3 * 3600e3 || !lastEmbed.ok || deps.forceEmbed) {
      const sol = deps.solutions || require('./solutions');
      let v = await sol.embed(['health check'], 'query').catch(() => null);
      // A blip (a burst of chat answers at NVIDIA's per-minute limit): one more try a bit later.
      if (!v?.[0]?.length && !deps.forceEmbed) { await new Promise(r => setTimeout(r, deps.retryMs ?? 20000)); v = await sol.embed(['health check'], 'query').catch(() => null); }
      const main = process.env.NVIDIA_EMBED_MODEL || 'nvidia/nemotron-3.5-embed-1b';
      const name = (m) => String(m || '').replace(/^nvidia\//, '');
      lastEmbed = { at: Date.now(), ok: Boolean(v?.[0]?.length), detail: v?.[0]?.length ? `${v[0].length} dimensions${v.model && v.model !== main ? ` (using ${name(v.model)}: ${name(main)} is down)` : ''}` : `no model answers${sol.embedErrors?.().length ? ` (${sol.embedErrors().join(', ')})` : ' (all NVIDIA embedding models down)'}` };
    }
    out.embeddings = { ok: lastEmbed.ok, detail: lastEmbed.detail };
  }
  // X and docs: their last success.
  if (config.xSync?.enabled !== false) {
    const at = db.kvGet('x_sync_ok') || 0;
    out.x = Date.now() - at < 2 * 3600e3 ? { ok: true, detail: `last read <t:${Math.floor(at / 1000)}:R>` } : { ok: false, detail: at ? `no successful read since <t:${Math.floor(at / 1000)}:R> (FxTwitter failing?)` : 'no successful read yet' };
  }
  const docs = db.kvGet('docs_sync_last');
  out.docs = docs?.ok && Date.now() - docs.at < 26 * 3600e3 ? { ok: true, detail: `${docs.sections} sections, <t:${Math.floor(docs.at / 1000)}:R>` } : { ok: false, detail: docs ? `last good sync is old or failed (${(docs.errors || []).slice(0, 2).join('; ') || 'no sections'})` : 'never synced' };
  if ((config.backups || {}).enabled !== false) {
    const b = require('./backups').last();
    out.backup = b?.ok && Date.now() - b.at < 30 * 3600e3 ? { ok: true, detail: `${b.file}, ${(b.bytes / 1048576).toFixed(1)} MB, <t:${Math.floor(b.at / 1000)}:R>` }
      : (!b && Date.now() - started < 30 * 3600e3) ? { ok: true, detail: 'first backup tonight' }
        : { ok: false, detail: b?.error ? `failed: ${b.error}` : b ? `last one <t:${Math.floor(b.at / 1000)}:R>` : 'none yet' };
  }
  if (client?.ws) {
    const ping = client.ws.ping;
    out.discord = client.isReady?.() && ping >= 0 && ping < 10000 ? { ok: true, detail: `${ping} ms` } : { ok: false, detail: client.isReady?.() ? `ping ${ping} ms` : 'not connected' };
  }
  return out;
}

/** One round. Alerts staff when something turns bad (after 2 rounds) and when it recovers. */
async function run(client, deps = {}) {
  const now = await checks(client, deps);
  const changes = [];
  // selfcheck_alerted[id]: { at, recoveredAt } of the last posted alert and its recovery (a bare
  // number from before counts as an un-recovered alert). A flapping check produces at most one
  // pair of messages a day: the alert is held back when one went out in the last 24 h, and the
  // "works again" only goes out when staff actually heard about the outage.
  const readTold = () => db.kvGet('selfcheck_alerted', {}) || {};
  const asObj = (v) => typeof v === 'number' ? { at: v, recoveredAt: 0 } : (v || { at: 0, recoveredAt: 0 });
  for (const [id, r] of Object.entries(now)) {
    const s = state.get(id) || { ok: true, bad: 0 };
    if (r.ok) {
      const told = readTold();
      const t = asObj(told[id]);
      if (t.at && !t.recoveredAt && Date.now() - t.at < 24 * 3600e3) {
        changes.push(`✅ **${NAMES[id]}** works again.`);
        told[id] = { ...t, recoveredAt: Date.now() };
        db.kvSet('selfcheck_alerted', told);
      }
      state.set(id, { ok: true, bad: 0, detail: r.detail });
      continue;
    }
    s.bad = (s.bad || 0) + 1;
    s.ok = false; s.detail = r.detail; s.since = s.since || Date.now();
    // Two rounds in a row (an hour), so a blip doesn't page anyone.
    if (s.bad >= 2 && !s.alerted) {
      s.alerted = true;
      const told = readTold();
      const t = asObj(told[id]);
      // At most one alert a day per check, however often it flaps in between.
      if (!t.at || Date.now() - t.at >= 24 * 3600e3) {
        changes.push(`⚠️ **${NAMES[id]}** isn't working: ${r.detail}`);
        told[id] = { at: Date.now(), recoveredAt: 0 };
        db.kvSet('selfcheck_alerted', told);
      }
    }
    state.set(id, s);
  }
  if (changes.length && client) {
    const ch = await client.channels.fetch(deps.channelId || require('./releaseRadar').staffChannelId()).catch(() => null);
    if (ch?.send) await ch.send({ content: require('../bot/formatter').fitMessage(`🩺 **PerchBot self-check**\n${changes.join('\n')}`), allowedMentions: { parse: [] } }).catch(() => {});
    for (const c of changes) console.log(`[SELFCHECK] ${c.replace(/\*\*/g, '')}`);
  }
  return now;
}

function snapshot() {
  return [...state].map(([id, s]) => ({ id, name: NAMES[id] || id, ok: s.ok, detail: s.detail || '', since: s.since || null }));
}

/** One heartbeat ping (HEALTHCHECK_URL): success while Discord is connected, /fail when it isn't. */
async function heartbeat(client, fetchImpl = fetch) {
  const url = String(process.env.HEALTHCHECK_URL || '').trim().replace(/\/+$/, '');
  if (!/^https:\/\//.test(url)) return null;
  const up = Boolean(client?.isReady?.()) && client.ws?.ping >= 0 && client.ws.ping < 10000;
  // A gateway reconnect takes seconds: /fail only after two beats in a row (10 minutes) down.
  downBeats = up ? 0 : downBeats + 1;
  if (!up && downBeats < 2) return { up, sent: false, waiting: true };
  const res = await fetchImpl(up ? url : `${url}/fail`, { method: 'POST', body: up ? 'ok' : 'Discord not connected for 10 minutes', signal: AbortSignal.timeout(10000) }).catch(() => null);
  return { up, sent: Boolean(res?.ok) };
}

function start(client) {
  if (timer || cfg().enabled === false || process.env.PERCHBOT_LIVE_TEST === '1') return;
  if (process.env.HEALTHCHECK_URL && !beat) {
    beat = setInterval(() => heartbeat(client).catch(() => {}), 5 * 60000);
    beat.unref?.();
    setTimeout(() => heartbeat(client).catch(() => {}), 60000).unref?.();
  }
  setTimeout(() => run(client).catch(e => console.warn('[SELFCHECK]', e.message)), 3 * 60000).unref?.();
  timer = setInterval(() => run(client).catch(e => console.warn('[SELFCHECK]', e.message)), 30 * 60000);
  timer.unref?.();
}

/** Forgets everything (tests). keepAlerts: like a restart, the alerts already sent are remembered. */
function reset({ keepAlerts = false } = {}) {
  state.clear();
  lastEmbed = { at: 0, ok: true, detail: '' };
  if (!keepAlerts) db.kvSet('selfcheck_alerted', {});
}

module.exports = { start, run, checks, snapshot, reset, heartbeat };
