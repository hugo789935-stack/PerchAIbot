'use strict';

/**
 * Re-checks reproduced bugs when Perch ships a new build: a new perchai-cli on npm, or a new
 * Perch Terminal Linux download. Every open bug whose repro check reproduced it is tried again on
 * the new build (TUI replays press exactly the same keys as the first time), and its staff card
 * says "still happens in X" or "looks fixed in X". When every replay that showed the bug clearly
 * doesn't any more, twice in a row, the ticket is marked fixed and the member's post is tagged Fixed
 * and closed (helpForum.repro.autoCloseFixed / helpForum.closeOnFixed turn that off).
 */

const config = require('../config');
const db = require('../db/sqlite');

const DESKTOP_URL = 'https://download.perchai.app/desktop/latest/linux-x64.deb';
const CLOSED = new Set(['fixed', 'solved', 'not_planned', 'moved', 'shipped']);
const cfg = () => config.helpForum?.repro || {};
let timers = [];
let running = false;

async function latestCli(fetchImpl) {
  const r = await fetchImpl('https://registry.npmjs.org/perchai-cli/latest', { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`npm ${r.status}`);
  return String((await r.json()).version || '');
}

/** The Linux download's identity (it has no version in its URL): Last-Modified + size. */
async function desktopBuild(fetchImpl) {
  const r = await fetchImpl(DESKTOP_URL, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`download ${r.status}`);
  return `${r.headers.get('last-modified') || ''}|${r.headers.get('content-length') || ''}`;
}

/** A real member's report (not one of our [TEST] posts or the bot's own). */
const isReal = (r) => r && !/^\s*\[TEST\]/i.test(String(r.title || '')) && !(config.botUserId && r.author_id === config.botUserId);

/**
 * What to try on a new build, newest reports first, from the real bugs open in #help right now:
 *   - mode 'recheck': reproduced before, so this build says "still happens" or "fixed";
 *   - mode 'try': reported in the last 30 days but never reproduced, worth one try on the new build.
 * Closed tickets (fixed, solved…) and anything already tried on this build are skipped.
 */
function candidates(kind, build, now = Date.now()) {
  const areaOk = (r) => (kind === 'cli' ? r.area === 'cli' || r.analysis?.repro?.tui : r.area === 'desktop');
  return db.listForumReports({ limit: 200 })
    .map(r => db.getForumReport(r.id))
    .filter(r => isReal(r) && r.category === 'bug' && !CLOSED.has(r.status) && areaOk(r))
    .filter(r => ((r.analysis?.repro?.tried) || {})[kind] !== build)
    .map(r => ({ ...r, mode: r.analysis?.repro?.reproduced ? 'recheck' : 'try' }))
    .filter(r => r.mode === 'recheck' || now - Number(r.created_at || 0) < 30 * 86400e3)
    .sort((a, b) => (b.created_at || 0) - (a.created_at || 0))
    .slice(0, Math.max(1, cfg().watchMax ?? 8));
}

/** A bug that was never reproduced, tried on the new build: it never closes anything. */
async function tryNew(client, report, kind, build, label, deps) {
  const repro = deps.repro || require('./repro');
  const triage = deps.triage || require('./forumTriage');
  const first = await attempt(report, kind, build, deps);
  const fresh = db.getForumReport(report.id) || report;
  const prev = fresh.analysis?.repro || {};
  const name = kind === 'cli' ? label : `Perch Terminal ${first?.result?.desktopVersion || label}`;
  const reproduced = Boolean(first?.still);
  const repro2 = { ...prev, tried: { ...(prev.tried || {}), [kind]: build }, ...(reproduced ? { reproduced: true, reproducedOn: name } : {}) };
  db.updateForumReport(fresh.id, { analysis: { ...(fresh.analysis || {}), repro: repro2 } });
  if (reproduced && first) {
    const body = repro.format(first.result).split('\n').slice(1).join('\n');
    await triage.postUpdate(client, { ...fresh, analysis: { ...(fresh.analysis || {}), repro: repro2 } }, `🔁 **Reproduced on ${name}** for the first time · ${first.result.reproduced.join(' · ') || 'see below'}\n${body}`, { files: (first.result.files || []).slice(0, 10) });
  }
  console.log(`[REPRO-WATCH] #${report.id} on ${name}: ${reproduced ? 'reproduced for the first time' : 'still not reproduced'}`);
  return { id: report.id, mode: 'try', reproduced, name, title: report.title };
}

/** One staff line per new build: what happened to each #help bug. */
function summary(label, results) {
  if (!results.length) return '';
  const word = (r) => (r.mode === 'try' ? (r.reproduced ? '🔴 reproduced for the first time' : '⚪ still not reproduced')
    : r.still ? '🔁 still happens' : r.closed ? '✅ fixed, post closed' : '🟢 looks fixed');
  const lines = [`🐞 **Bugs from #help on ${label}** (open member reports, newest first)`];
  for (const r of results) lines.push(`- #${r.id} ${String(r.title || '').slice(0, 70)}: ${word(r)}`);
  return lines.join('\n').slice(0, 1990);
}

/** One run of the checks on the new build, waiting for the Windows/macOS part too. */
async function attempt(report, kind, build, deps) {
  const repro = deps.repro || require('./repro');
  const a = report.analysis || {};
  const result = await repro.runChecks({
    title: report.title,
    content: report.content,
    analysis: a,
    version: kind === 'cli' ? build : undefined,
    tuiPlan: a.repro?.tui || null,
    noBisect: true
  }, deps.checkDeps || {});
  if (!result?.ran) return null;
  const remote = result.remote ? await result.remote.catch(() => null) : null;
  const still = result.reproduced.length > 0 || Boolean(remote?.reproduced?.length);
  // Fixed only counts when every replay that showed the bug before ran again and clearly didn't.
  const prev = a.repro || {};
  const by = new Set(prev.by || (prev.tui ? ['tui'] : []));
  if (prev.windows) by.add('windows');
  if (prev.macos) by.add('macos');
  const v = result.verdicts || {};
  const unclear = [...by].filter(k => (k === 'windows' || k === 'macos'
    ? !(remote?.os === k && remote.verdict === 'not_reproduced')
    : v[k] !== 'not_reproduced'));
  return { result, remote, still, sure: !still && unclear.length === 0, unclear };
}

const LABEL = { tui: 'the terminal replay', agent: 'the app agent', windows: 'the Windows check', macos: 'the macOS check', windowsAgent: 'the app agent on Windows', macosAgent: 'the app agent on macOS' };

async function recheck(client, report, kind, build, label, deps) {
  const repro = deps.repro || require('./repro');
  const triage = deps.triage || require('./forumTriage');
  const first = await attempt(report, kind, build, deps);
  if (!first) return null;
  const { result, remote } = first;
  const name = kind === 'cli' ? label : `Perch Terminal ${result.desktopVersion || label}`;
  let still = first.still;
  let sure = first.sure;
  let runs = 1;
  // Before closing a member's post, run it all once more: a flaky replay must not close it.
  if (sure && cfg().autoCloseFixed !== false && config.helpForum?.closeOnFixed !== false) {
    const second = await attempt(report, kind, build, deps);
    if (second) {
      runs = 2;
      if (second.still) { still = true; sure = false; } else if (!second.sure) sure = false;
    } else sure = false;
  }
  const fresh = db.getForumReport(report.id) || report;
  const prev = fresh.analysis?.repro || {};
  const repro2 = {
    ...prev,
    tried: { ...(prev.tried || {}), [kind]: build },
    checks: [...(prev.checks || []), { kind, version: name, still, sure, at: Date.now() }].slice(-6),
    fixedIn: still ? null : name,
    stillIn: still ? name : null
  };
  const updated = db.updateForumReport(fresh.id, { analysis: { ...(fresh.analysis || {}), repro: repro2 } }) || fresh;
  updated.analysis = { ...(fresh.analysis || {}), repro: repro2 };
  const closed = !still && sure ? await triage.closeFixedByRecheck?.(client, updated, name) : false;
  let head;
  if (still) head = `🔁 **Re-check on ${name}: still happens**${first.still ? '' : ' (on the second run)'} · ${[...result.reproduced, ...(remote?.reproduced || [])].join(' · ') || 'see below'}`;
  else if (closed) head = `✅ **Re-check on ${name}: fixed.** ${runs} runs of the same replay no longer show the bug. The post was tagged Fixed and closed, and the member was told; a reply from them reopens it.`;
  else if (sure) head = `✅ **Re-check on ${name}: looks fixed.** The same replay no longer shows the bug.`;
  else head = `✅ **Re-check on ${name}: looks fixed.** The same replay no longer shows the bug, but ${first.unclear.map(k => LABEL[k] || k).join(' and ') || 'a second run'} wasn't clear, so the post stays open.`;
  const body = repro.format(result).split('\n').slice(1).join('\n');
  const remoteText = remote && repro.formatRemote ? `\n${repro.formatRemote(remote)}` : '';
  await triage.postUpdate(client, updated, `${head}\n${body}${remoteText}`, { files: [...(result.files || []), ...(remote?.files || [])].slice(0, 10) });
  if (!closed) await triage.refreshCard(client, updated);
  console.log(`[REPRO-WATCH] #${report.id} on ${name}: ${still ? 'still happens' : closed ? 'fixed, post closed' : 'looks fixed'}`);
  return { id: report.id, mode: 'recheck', title: report.title, still, name, closed: Boolean(closed) };
}

/**
 * One pass: compare the latest builds with the last ones seen (kv), re-check on a change.
 * The first pass after a deploy only records the builds.
 */
async function checkNow(client, deps = {}) {
  if (running) return [];
  running = true;
  const out = [];
  try {
    const fetchImpl = deps.fetch || fetch;
    const builds = [];
    try { const v = await latestCli(fetchImpl); if (v) builds.push({ kind: 'cli', build: v, label: `perchai-cli ${v}` }); } catch (e) { console.warn('[REPRO-WATCH] npm:', e.message); }
    try { builds.push({ kind: 'desktop', build: await desktopBuild(fetchImpl), label: 'the new Linux build' }); } catch (e) { console.warn('[REPRO-WATCH] desktop:', e.message); }
    for (const { kind, build, label } of builds) {
      const key = `repro_watch_${kind}`;
      const seen = db.kvGet(key);
      db.kvSet(key, build);
      if (!seen || seen === build) continue;
      console.log(`[REPRO-WATCH] new ${kind} build (${label}): release radar, then re-checking reproduced bugs`);
      // The release radar (smoke suite, compared with the build before) and the #changelog fallback.
      if (!deps.noRadar) {
        const radar = deps.radar || require('./releaseRadar');
        const changelog = deps.changelog || require('./changelogWatch');
        if (kind === 'cli') changelog.schedule({ kind, version: build, previous: seen });
        await radar.onNewBuild(client, { kind, build, previous: kind === 'cli' ? seen : null, label })
          .then(r => { const v = kind === 'desktop' && String(r?.name || '').match(/\d+\.\d+\.\d+/)?.[0]; if (v) changelog.schedule({ kind, version: v }); })
          .catch(e => console.warn('[RADAR]', e.message));
      }
      const done = [];
      for (const report of candidates(kind, build)) {
        try {
          const r = report.mode === 'try' ? await tryNew(client, report, kind, build, label, deps) : await recheck(client, report, kind, build, label, deps);
          if (r) { out.push(r); done.push(r); }
        } catch (e) { console.warn(`[REPRO-WATCH] #${report.id}:`, e.message); }
      }
      const text = summary(kind === 'cli' ? label : 'the new Perch Terminal build', done);
      if (text && client && !deps.noSummary) {
        const id = require('./releaseRadar').staffChannelId();
        const ch = id ? await client.channels.fetch(id).catch(() => null) : null;
        if (ch?.send) await ch.send({ content: text, allowedMentions: { parse: [] } }).catch(() => {});
      }
    }
  } finally {
    running = false;
  }
  return out;
}

function start(client) {
  if (process.env.PERCHBOT_LIVE_TEST === '1' || process.env.PERCHBOT_NO_REPRO === '1' || cfg().enabled === false || cfg().watch === false) return;
  const every = Math.max(10, cfg().watchMinutes ?? 30) * 60000;
  timers.push(setTimeout(() => checkNow(client).catch(e => console.warn('[REPRO-WATCH]', e.message)), 3 * 60000));
  timers.push(setInterval(() => checkNow(client).catch(e => console.warn('[REPRO-WATCH]', e.message)), every));
  for (const t of timers) t.unref?.();
}

function stop() { for (const t of timers) { clearTimeout(t); clearInterval(t); } timers = []; }

module.exports = { start, stop, checkNow, candidates, summary, isReal };
