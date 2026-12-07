'use strict';

/**
 * Checks that Perch actually works, beyond "the website loads":
 *
 * 1. Every hour (config.probe.everyMinutes, default 60) the sandbox, signed in with the staff
 *    account, sends Perch one chat message ("Reply with just the word: ok") through the real CLI.
 *    Two failures in a row count as an outage of "Perch's AI answers", with the same staff and
 *    public notices, help-post line and AI awareness as the website checks (statusWatch).
 *    Skipped when the sandbox isn't signed in.
 *
 * 2. Once a day the links in Perch's docs: every page link in llms.txt (and the site pages the bot
 *    knows) is fetched; pages that answer 404/410 or not at all twice are listed for staff, once per
 *    broken set. Members get sent to those links by the AI, so a broken one matters.
 *
 * config.probe: { enabled, everyMinutes, links (default true) }.
 */

const fs = require('fs');
const path = require('path');
const config = require('../config');
const db = require('../db/sqlite');

const cfg = () => config.probe || {};
const TARGET = { id: 'ai', name: "Perch's AI (a signed-in chat message through the CLI)" };
let timers = [];

/** One signed-in chat check. Returns { ok, ms, error } or null when it can't run (no sandbox / not signed in). */
async function chatCheck(client, deps = {}) {
  const runner = deps.runner || require('./reproRunner');
  if (!deps.runner && !runner.status?.()) return null;
  const r = await runner.submit('ask', { tests: ['chat'] }, { ms: 6 * 60000 }).catch(e => ({ ok: false, error: e.message }));
  if (/not signed in/i.test(r?.result?.error || r?.error || '')) return null;
  const t = r?.result?.results?.[0];
  // The sandbox itself failing isn't Perch being down.
  if (!t) { console.warn('[PROBE] chat check did not run:', r?.error || r?.result?.error || 'no result'); return null; }
  const res = { ok: Boolean(t.ok), ms: t.ms || null, error: t.ok ? '' : (t.error || t.status || 'no answer') };
  db.kvSet('probe_chat_last', { ...res, at: Date.now() });
  const down = await (deps.status || require('./statusWatch')).report(client, TARGET, { ok: res.ok, error: res.error, ms: res.ms });
  if (!res.ok) console.warn(`[PROBE] Perch's AI didn't answer: ${res.error}${down ? ' (outage)' : ''}`);
  return res;
}

/** Links in Perch's docs index (llms.txt) and the site pages: [{ url, title }]. */
function docLinks() {
  const dir = config.DATA_DIR;
  const out = new Map();
  for (const f of ['perch_pages.md', 'perch_llms.txt', 'llms.txt']) {
    const p = path.join(dir, f);
    if (!fs.existsSync(p)) continue;
    for (const m of fs.readFileSync(p, 'utf8').matchAll(/\[([^\]]{1,120})\]\((https:\/\/(?:www\.)?perchai\.app\/[^)\s]+)\)/g)) out.set(m[2], m[1]);
  }
  for (const f of ['perch_site.md', 'perch_site_all.md']) {
    const p = path.join(dir, f);
    if (!fs.existsSync(p)) continue;
    for (const m of fs.readFileSync(p, 'utf8').matchAll(/^URL: (https:\/\/(?:www\.)?perchai\.app\/\S*)/gm)) if (!out.has(m[1])) out.set(m[1], m[1].replace(/^https:\/\/(www\.)?perchai\.app/, '') || '/');
  }
  return [...out].map(([url, title]) => ({ url, title })).slice(0, 400);
}

async function head(url, fetchImpl = fetch) {
  try {
    let r = await fetchImpl(url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'PerchBot link check' } });
    if (r.status === 405 || r.status === 403) {
      await r.body?.cancel?.().catch(() => {});
      r = await fetchImpl(url, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'PerchBot link check' } });
    }
    // Only the status matters: the body is let go so its socket closes (hundreds of links a day).
    await r.body?.cancel?.().catch(() => {});
    return r.status;
  } catch (e) { return 0; }
}

/** Daily link check. Returns the broken links. deps: { fetch, client, links }. */
async function linkCheck(client, deps = {}) {
  const links = deps.links || docLinks();
  const broken = [];
  for (const l of links) {
    let st = await head(l.url, deps.fetch);
    if (st === 0 || st === 404 || st === 410 || st >= 500) {
      await new Promise(r => setTimeout(r, deps.fetch ? 0 : 3000));
      st = await head(l.url, deps.fetch);
      if (st === 0 || st === 404 || st === 410 || st >= 500) broken.push({ ...l, status: st });
    }
    if (!deps.fetch) await new Promise(r => setTimeout(r, 250));
  }
  const sig = broken.map(b => b.url).sort().join('\n');
  const last = db.kvGet('probe_links_last') || {};
  db.kvSet('probe_links_last', { at: Date.now(), checked: links.length, broken, sig });
  console.log(`[PROBE] docs links: ${links.length} checked, ${broken.length} broken`);
  if (broken.length && sig !== last.sig && client) {
    const ch = await client.channels.fetch(require('./releaseRadar').staffChannelId()).catch(() => null);
    if (ch?.send) {
      const lines = [`🔗 **Broken links in Perch's docs** · ${broken.length} of ${links.length}`, '-# The bot sends members to these pages, so they should work.'];
      for (const b of broken.slice(0, 15)) lines.push(`• ${b.title} · <${b.url}> · ${b.status ? `HTTP ${b.status}` : 'no answer'}`);
      if (broken.length > 15) lines.push(`-# …and ${broken.length - 15} more.`);
      await ch.send({ content: require('../bot/formatter').fitMessage(lines.join('\n')), allowedMentions: { parse: [] } }).catch(() => {});
    }
  }
  return broken;
}

function start(client) {
  if (timers.length || cfg().enabled === false || process.env.PERCHBOT_LIVE_TEST === '1') return;
  const every = Math.max(15, Number(cfg().everyMinutes ?? 60)) * 60000;
  const chat = () => chatCheck(client).catch(e => console.warn('[PROBE]', e.message));
  timers.push(setTimeout(chat, 5 * 60000), setInterval(chat, every));
  if (cfg().links !== false) {
    const links = () => {
      const last = db.kvGet('probe_links_last')?.at || 0;
      if (Date.now() - last > 23 * 3600e3) linkCheck(client).catch(e => console.warn('[PROBE] links:', e.message));
    };
    timers.push(setTimeout(links, 20 * 60000), setInterval(links, 3 * 3600e3));
  }
  for (const t of timers) t.unref?.();
}

module.exports = { start, chatCheck, linkCheck, docLinks, TARGET };
