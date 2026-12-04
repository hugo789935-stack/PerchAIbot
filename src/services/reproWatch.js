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
  return `${r.headers.get('last-modified') || ''}|${r.headers.get('content-length') || ''}|${r.headers.get('etag') || ''}`;
}

/** Same build? A stored two-part value (before the ETag was added) matches the first two parts of a three-part one. */
function sameBuild(seen, now) {
  if (seen === now) return true;
  if (!seen || !now) return false;
  const a = String(seen).split('|'), b = String(now).split('|');
  return a.length === 2 && b.length === 3 && a[0] === b[0] && a[1] === b[1];
}

/** A real member's report (not one of our [TEST] posts or the bot's own). */
const isReal = (r) => r && !/^\s*\[TEST\]/i.test(String(r.title || '')) && !(config.botUserId && r.author_id === config.botUserId);

/**
 * What to try on a new build, newest reports first, from the real bugs open in #help right now:
 *   - mode 'recheck': reproduced before, so this build says "still happens" or "fixed";
 *   - mode 'try': reported in the last 30 days but never reproduced, worth one try on the new build;
 *   - mode 'regression': fixed or shipped with a saved replay, after the open ones, so a bug that
 *     comes back is seen. Solved, not-planned and moved tickets stay closed business.
 * Anything already tried on this build is skipped.
 */
function candidates(kind, build, now = Date.now()) {
  const areaOk = (r) => (kind === 'cli' ? r.area === 'cli' || r.analysis?.repro?.tui : r.area === 'desktop');
  const all = db.listForumReports({ limit: 200 })
    .map(r => db.getForumReport(r.id))
    .filter(r => isReal(r) && r.category === 'bug' && areaOk(r))
    .filter(r => ((r.analysis?.repro?.tried) || {})[kind] !== build);
  const open = all.filter(r => !CLOSED.has(r.status))
    .map(r => ({ ...r, mode: r.analysis?.repro?.reproduced ? 'recheck' : 'try' }))
    .filter(r => r.mode === 'recheck' || now - Number(r.created_at || 0) < 30 * 86400e3)
    // A bug that lives inside a signed-in chat can't be tried signed out on the new build either.
    .filter(r => r.mode === 'recheck' || !require('./repro').plan({ title: r.title, content: r.content, analysis: r.analysis || {} }).inSession)
    .sort((a, b) => (b.created_at || 0) - (a.created_at || 0))
    .slice(0, Math.max(1, cfg().watchMax ?? 8));
  // Fixed bugs with a saved replay, watched for regressions on every new build (after the open ones,
  // with their own cap): a bug that comes back is seen instead of never looked at again.
  const regression = all.filter(r => ['fixed', 'shipped'].includes(r.status) && r.analysis?.repro?.reproduced === true)
    .filter(r => { const rp = r.analysis?.repro || {}; return Boolean(rp.tui?.steps?.length || rp.cliHit || (rp.by || []).length); })
    .filter(r => now - Number(r.updated_at || 0) < 365 * 86400e3)
    .map(r => ({ ...r, mode: 'regression' }))
    .sort((a, b) => (b.updated_at || 0) - (a.updated_at || 0))
    .slice(0, Math.max(1, cfg().regressionMax ?? 5));
  return [...open, ...regression];
}

/** The staff card link, when the report has the three ids. */
const cardOf = (r) => (r.guild_id && r.triage_channel_id && r.triage_message_id ? `https://discord.com/channels/${r.guild_id}/${r.triage_channel_id}/${r.triage_message_id}` : null);

/** The first .mp4 of the files an attempt posts, or null. */
const videoOf = (files) => {
  const f = (files || []).find(x => String(x.name || '').endsWith('.mp4'));
  return f ? { attachment: f.attachment, name: f.name } : null;
};

/** A bug that was never reproduced, tried on the new build: it never closes anything. */
async function tryNew(client, report, kind, build, label, deps) {
  const repro = deps.repro || require('./repro');
  const triage = deps.triage || require('./forumTriage');
  const first = await attempt(report, kind, build, deps);
  if (!first) return null; // nothing ran: the build is not marked tried, so the next pass picks it up again
  const fresh = db.getForumReport(report.id) || report;
  const prev = fresh.analysis?.repro || {};
  const name = kind === 'cli' ? label : `Perch Terminal ${first?.result?.desktopVersion || label}`;
  const reproduced = Boolean(first?.still);
  // Which checks showed it (the same keys as a first run's, forumTriage.scheduleRepro): its re-checks clear only those.
  const by = reproduced ? [...new Set([...(prev.by || []), ...Object.entries(first.result.verdicts || {}).filter(([, v]) => v === 'reproduced').map(([k]) => (k === 'tuiAgent' ? 'tui' : k)),
    ...(first.remote?.reproduced?.length ? [first.remote.os] : []), ...(first.remoteAgent?.reproduced?.length ? [`${first.remoteAgent.os}Agent`] : [])])] : null;
  const updRepro = triage.updateRepro || ((id, fn) => { const r2 = db.getForumReport(id); const a2 = r2?.analysis || {}; const rr = fn(a2.repro || {}, a2); db.updateForumReport(id, { analysis: { ...a2, repro: rr } }); return db.getForumReport(id); });
  const repro2 = updRepro(fresh.id, (p2) => ({
    ...p2,
    tried: { ...(p2.tried || {}), [kind]: build },
    ...(reproduced ? {
      reproduced: true, reproducedOn: name, at: Date.now(), by,
      tui: first.result.tuiPlan || p2.tui || null,
      summary: first.result.reproduced.join(' · ').slice(0, 300) || p2.summary || '',
      version: first.result.version || p2.version || null,
      workaround: (first.result.workarounds || []).find(w => w.works)?.label || p2.workaround || null,
      cliHit: first.result.cliHit || p2.cliHit || null
    } : {})
  }))?.analysis?.repro || { ...prev, tried: { ...(prev.tried || {}), [kind]: build } };
  if (reproduced && first) {
    const body = repro.format(first.result).split('\n').slice(1).join('\n');
    // The app agent on the real machine may be the one that showed it: its lines go with the update.
    const ag = first.remoteAgent?.reproduced?.length ? first.remoteAgent : null;
    const withRemote = first.remote?.reproduced?.length ? ` · also on ${first.remote.os}` : '';
    await triage.postUpdate(client, { ...fresh, analysis: { ...(fresh.analysis || {}), repro: repro2 } }, `🔁 **Reproduced on ${name}** for the first time${withRemote} · ${[...first.result.reproduced, ...(ag?.reproduced || [])].join(' · ') || 'see below'}\n${body}${ag?.lines?.length ? `\n${ag.lines.join('\n')}` : ''}`, { files: [...(first.result.files || []), ...(ag?.files || [])].slice(0, 10) });
    await triage.refreshCard(client, { ...fresh, analysis: { ...(fresh.analysis || {}), repro: repro2 } }).catch(() => {});
  }
  console.log(`[REPRO-WATCH] #${report.id} on ${name}: ${reproduced ? 'reproduced for the first time' : 'still not reproduced'}`);
  const video = reproduced ? videoOf([...(first.result.files || []), ...(first.remote?.files || []), ...(first.remoteAgent?.files || [])]) : null;
  return { id: report.id, mode: 'try', reproduced, name, title: report.title, video, card: cardOf(fresh) };
}

/** One staff line per new build: what happened to each #help bug. */
function summary(label, results, attached = new Set()) {
  if (!results.length) return '';
  const word = (r) => (r.mode === 'try' ? (r.reproduced ? '🔴 reproduced for the first time' : '⚪ still not reproduced')
    : r.mode === 'regression' ? (r.regressed ? '🔴 shows again (it was fixed)' : r.sure && !r.still ? '✅ still fixed' : "⚠️ couldn't tell")
    : r.still ? '🔁 still happens' : r.closed === true ? '✅ fixed, post closed' : r.closed === 'marked' ? '✅ fixed (post still open)' : r.sure === false ? "⚠️ couldn't tell" : '🟢 looks fixed');
  const lines = [`🐞 **Bugs from #help on ${label}** (${results.some(r => r.mode === 'regression') ? 'open member reports first, then fixed ones watched for regressions' : 'open member reports, newest first'})`];
  for (const r of results) {
    const num = r.card ? `[#${r.id}](<${r.card}>)` : `#${r.id}`;
    lines.push(`- ${num} ${String(r.title || '').slice(0, 70)}: ${word(r)}${attached.has(r.id) ? ' · 🎬 recording attached' : ''}`);
  }
  return require('../bot/formatter').fitMessage(lines.join('\n'));
}

/** One run of the checks on the new build, waiting for the Windows/macOS parts too (the real-OS check and the app agent there). */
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
  const remoteAgent = result.remoteAgent ? await result.remoteAgent.catch(() => null) : null;
  const still = result.reproduced.length > 0 || Boolean(remote?.reproduced?.length) || Boolean(remoteAgent?.reproduced?.length);
  // Fixed only counts when every replay that showed the bug before ran again and clearly didn't.
  const prev = a.repro || {};
  const by = new Set(prev.by || (prev.tui ? ['tui'] : []));
  if (prev.windows) by.add('windows');
  if (prev.macos) by.add('macos');
  const v = result.verdicts || {};
  const clear = (k) => {
    if (k === 'windows' || k === 'macos') return remote?.os === k && remote.verdict === 'not_reproduced';
    // The app agent on the real machine showed it: only that agent's own run can clear it.
    if (k === 'windowsAgent' || k === 'macosAgent') return remoteAgent?.os === k.replace('Agent', '') && remoteAgent.verdict === 'not_reproduced';
    // The CLI check showed it without a report command to judge (an install or start failure): a clean
    // install and start on every supported Node clears it.
    // A bug shown by one of the report's commands is cleared only when that exact command ran again and did not fail.
    if (k === 'cli' && prev.cliHit) return v.cli === 'not_reproduced' && (result.cliCommandsRan || []).includes(prev.cliHit);
    if (k === 'cli' && v.cli === undefined) return result.cliClean === true;
    return v[k] === 'not_reproduced';
  };
  const unclear = [...by].filter(k => !clear(k));
  // Nothing recorded which check showed the bug: "fixed" then needs a check that clearly did not show it
  // (a skipped replay or a sandbox that was down tested nothing).
  const tested = by.size > 0 || Object.values(v).includes('not_reproduced') || result.cliClean === true;
  if (!tested && !unclear.length) unclear.push('nothing');
  return { result, remote, remoteAgent, still, sure: !still && unclear.length === 0, unclear };
}

const LABEL = { nothing: 'a check that could tell', tui: 'the terminal replay', cli: 'the CLI check', agent: 'the app agent', web: 'the browser check', desktop: 'the Perch Terminal launch', links: 'the link check', windows: 'the Windows check', macos: 'the macOS check', windowsAgent: 'the app agent on Windows', macosAgent: 'the app agent on macOS' };

async function recheck(client, report, kind, build, label, deps) {
  const repro = deps.repro || require('./repro');
  const triage = deps.triage || require('./forumTriage');
  const first = await attempt(report, kind, build, deps);
  if (!first) return null;
  const { result, remote, remoteAgent } = first;
  const name = kind === 'cli' ? label : `Perch Terminal ${result.desktopVersion || label}`;
  let still = first.still;
  let sure = first.sure;
  let runs = 1;
  let unclear = first.unclear.map(k => LABEL[k] || k).join(' and ');
  let shownAttempt = first;
  let shownOnSecond = false;
  // Before closing a member's post, run it all once more: a flaky replay must not close it. With closing
  // off, one run only says "looks fixed".
  const canClose = cfg().autoCloseFixed !== false && config.helpForum?.closeOnFixed !== false;
  if (sure && canClose) {
    const second = await attempt(report, kind, build, deps);
    if (second) {
      runs = 2;
      shownAttempt = second.still ? second : first;
      if (second.still) { still = true; sure = false; shownOnSecond = true; } else if (!second.sure) { sure = false; unclear = second.unclear.length ? `${second.unclear.map(k => LABEL[k] || k).join(' and ')} (on the second run)` : ''; }
    } else sure = false;
  }
  const fresh = db.getForumReport(report.id) || report;
  const prev = fresh.analysis?.repro || {};
  // Only a clear answer changes what the card says: "still in X" when it showed again, "looks fixed in X"
  // when every check that showed it clearly didn't. A run that couldn't tell leaves both as they were.
  const told = still || sure;
  const updRepro2 = triage.updateRepro || null;
  let updated;
  if (updRepro2) {
    updated = updRepro2(fresh.id, (p2) => ({
      ...p2,
      tried: { ...(p2.tried || {}), [kind]: build },
      checks: [...(p2.checks || []), { kind, version: name, still, sure, at: Date.now() }].slice(-6),
      fixedIn: told ? (still ? null : name) : p2.fixedIn ?? null,
      stillIn: told ? (still ? name : null) : p2.stillIn ?? null
    })) || fresh;
  } else {
    const repro2 = {
      ...prev,
      tried: { ...(prev.tried || {}), [kind]: build },
      checks: [...(prev.checks || []), { kind, version: name, still, sure, at: Date.now() }].slice(-6),
      fixedIn: told ? (still ? null : name) : prev.fixedIn ?? null,
      stillIn: told ? (still ? name : null) : prev.stillIn ?? null
    };
    updated = db.updateForumReport(fresh.id, { analysis: { ...(fresh.analysis || {}), repro: repro2 } }) || fresh;
    updated.analysis = { ...(fresh.analysis || {}), repro: repro2 };
  }
  const closed = !still && sure && canClose && runs === 2 ? await triage.closeFixedByRecheck?.(client, updated, name) : false;
  let head;
  if (still) head = `🔁 **Re-check on ${name}: still happens**${first.still ? '' : ' (on the second run)'} · ${[...result.reproduced, ...(remote?.reproduced || []), ...(remoteAgent?.reproduced || [])].join(' · ') || 'see below'}`;
  else if (closed === true) head = `✅ **Re-check on ${name}: fixed.** ${runs} runs of the same replay no longer show the bug. The post was tagged Fixed and closed, and the member was told; a reply from them reopens it.`;
  else if (closed === 'marked') head = `✅ **Re-check on ${name}: fixed.** ${runs} runs of the same replay no longer show the bug. Marked Fixed, but Discord did not let me close the post.`;
  else if (sure) head = `✅ **Re-check on ${name}: looks fixed.** The same replay no longer shows the bug.`;
  else head = `⚠️ **Re-check on ${name}: couldn't tell.** ${(unclear || 'a second run').replace(/^./, c => c.toUpperCase())} wasn't clear, so nothing changes.`;
  const shown = shownAttempt;
  const body = repro.format(shown.result).split('\n').slice(1).join('\n');
  const remoteText = shown.remote && repro.formatRemote ? `\n${repro.formatRemote(shown.remote)}` : '';
  const agentText = shown.remoteAgent?.lines?.length ? `\n${shown.remoteAgent.lines.join('\n')}` : '';
  const which = shownOnSecond && still ? '\n-# The bug showed on the second of the two runs; the details below are from that run.' : '';
  await triage.postUpdate(client, updated, `${head}${which}\n${body}${remoteText}${agentText}`, { files: [...(shown.result.files || []), ...(shown.remote?.files || []), ...(shown.remoteAgent?.files || [])].slice(0, 10) });
  if (!closed) await triage.refreshCard(client, updated);
  console.log(`[REPRO-WATCH] #${report.id} on ${name}: ${still ? 'still happens' : closed ? 'fixed, post closed' : sure ? 'looks fixed' : "couldn't tell"}`);
  const video = still ? videoOf([...(shown.result.files || []), ...(shown.remote?.files || []), ...(shown.remoteAgent?.files || [])]) : null;
  return { id: report.id, mode: 'recheck', title: report.title, still, sure, name, closed, video, card: cardOf(fresh) };
}

/**
 * F4: a fixed bug with a saved replay, tried again on the new build. Never reopens, never changes the
 * status, never tells the member, never closes anything: when the bug shows in both runs the card says
 * so and staff decide. The staff-account rule is the one every re-check follows (inside runChecks).
 */
async function regression(client, report, kind, build, label, deps) {
  const repro = deps.repro || require('./repro');
  const triage = deps.triage || require('./forumTriage');
  const first = await attempt(report, kind, build, deps);
  if (!first) return null;
  const name = kind === 'cli' ? label : `Perch Terminal ${first.result.desktopVersion || label}`;
  let regressed = false;
  let sure = first.sure;
  let shownAttempt = first;
  if (first.still) {
    // Once is not enough for a claim this strong: only a bug that shows in both runs is a regression.
    const second = await attempt(report, kind, build, deps);
    if (second?.still) { regressed = true; shownAttempt = second; }
    else { sure = false; }
  }
  const fresh = db.getForumReport(report.id) || report;
  const updRepro = triage.updateRepro || ((id, fn) => { const r2 = db.getForumReport(id); const a2 = r2?.analysis || {}; const rr = fn(a2.repro || {}, a2); db.updateForumReport(id, { analysis: { ...a2, repro: rr } }); return db.getForumReport(id); });
  const entry = { kind, version: name, still: regressed, at: Date.now(), regression: true, ...(regressed ? {} : { sure }) };
  const updated = updRepro(fresh.id, (p2) => ({
    ...p2,
    tried: { ...(p2.tried || {}), [kind]: build },
    checks: [...(p2.checks || []), entry].slice(-6),
    ...(regressed ? { regressedIn: name } : !first.still && sure ? { regressedIn: null } : {})
  })) || fresh;
  const video = regressed ? videoOf([...(shownAttempt.result.files || []), ...(shownAttempt.remote?.files || []), ...(shownAttempt.remoteAgent?.files || [])]) : null;
  if (regressed) {
    const prev = fresh.analysis?.repro || {};
    const fixedWhere = prev.fixedIn || prev.autoFixed || null;
    const head = `🔴 **Regression check on ${name}: the bug shows again** (in 2 runs). It was marked fixed${fixedWhere ? ` in ${fixedWhere}` : ''}. Nothing was reopened and the member was not told: reopen the post if this is right.`;
    const body = repro.format(shownAttempt.result).split('\n').slice(1).join('\n');
    const remoteText = shownAttempt.remote && repro.formatRemote ? `\n${repro.formatRemote(shownAttempt.remote)}` : '';
    const agentText = shownAttempt.remoteAgent?.lines?.length ? `\n${shownAttempt.remoteAgent.lines.join('\n')}` : '';
    await triage.postUpdate(client, updated, `${head}\n${body}${remoteText}${agentText}`, { files: [...(shownAttempt.result.files || []), ...(shownAttempt.remote?.files || []), ...(shownAttempt.remoteAgent?.files || [])].slice(0, 10) });
    await triage.refreshCard(client, updated);
  }
  console.log(`[REPRO-WATCH] #${report.id} regression on ${name}: ${regressed ? 'shows again' : sure && !first.still ? 'still fixed' : "couldn't tell"}`);
  return { id: report.id, mode: 'regression', title: report.title, still: regressed, regressed, sure: regressed ? false : sure, name, video, card: cardOf(fresh) };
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
      // A new build is "pending" until its radar, changelog and re-checks are done: a restart halfway
      // runs them again on the next pass (3 tries at most), instead of skipping that release for good.
      const pendKey = `${key}_pending`;
      const seen = db.kvGet(key);
      const pend = db.kvGet(pendKey);
      if (!seen) { db.kvSet(key, build); continue; }
      let previous = seen;
      if (sameBuild(seen, build)) {
        if (seen !== build) db.kvSet(key, build); // upgrade the stored identity to the three-part format
        if (!(pend && sameBuild(pend.build, build) && ((pend.tries || 0) < 3 || pend.more))) continue;
        previous = pend.previous ?? null;
      }
      db.kvSet(key, build);
      // A continuation pass (the build is pending with more batches waiting) is the same try still going:
      // only the first pass and restart retries count one.
      const continuing = Boolean(pend && sameBuild(pend.build, build) && pend.more);
      const samePend = Boolean(pend && sameBuild(pend.build, build));
      db.kvSet(pendKey, { build, previous, tries: continuing ? pend.tries || 1 : (samePend ? pend.tries || 0 : 0) + 1, doneIds: samePend ? pend.doneIds || [] : [], radarDone: samePend ? Boolean(pend?.radarDone) : false, more: false });
      console.log(`[REPRO-WATCH] new ${kind} build (${label}): release radar, then re-checking reproduced bugs`);
      // The release radar (smoke suite, compared with the build before) and the #changelog fallback: once per build,
      // not again on continuation passes or restart retries.
      if (!deps.noRadar && !(pend && sameBuild(pend.build, build) && pend?.radarDone)) {
        const radar = deps.radar || require('./releaseRadar');
        const changelog = deps.changelog || require('./changelogWatch');
        if (kind === 'cli') changelog.schedule({ kind, version: build, previous });
        await radar.onNewBuild(client, { kind, build, previous: kind === 'cli' ? previous : null, label })
          .then(r => { const v = kind === 'desktop' && String(r?.name || '').match(/\d+\.\d+\.\d+/)?.[0]; if (v) changelog.schedule({ kind, version: v }); })
          .catch(e => console.warn('[RADAR]', e.message));
        const cur = db.kvGet(pendKey) || {};
        if (sameBuild(cur.build, build)) db.kvSet(pendKey, { ...cur, radarDone: true });
      }
      const pendNow = db.kvGet(pendKey) || {};
      const doneIds = new Set(sameBuild(pendNow.build, build) ? pendNow.doneIds || [] : []);
      const allCandidates = candidates(kind, build);
      const batch = allCandidates.filter(r => !doneIds.has(r.id));
      const done = [];
      for (const report of batch) {
        try {
          const r = report.mode === 'try' ? await tryNew(client, report, kind, build, label, deps)
            : report.mode === 'regression' ? await regression(client, report, kind, build, label, deps)
            : await recheck(client, report, kind, build, label, deps);
          doneIds.add(report.id);
          if (r) { out.push(r); done.push(r); }
        } catch (e) { console.warn(`[REPRO-WATCH] #${report.id}:`, e.message); doneIds.add(report.id); }
      }
      const sumLabel = kind === 'cli' ? label : 'the new Perch Terminal build';
      const postStaff = async (content, files = [], fallback = null) => {
        const id = require('./releaseRadar').staffChannelId();
        const ch = id ? await client.channels.fetch(id).catch(() => null) : null;
        if (!ch?.send) return;
        try { await ch.send({ content, ...(files.length ? { files } : {}), allowedMentions: { parse: [] } }); }
        catch (e) { if (files.length) await ch.send({ content: fallback || content, allowedMentions: { parse: [] } }).catch(() => {}); }
      };
      if (!continuing && !allCandidates.length && client && !deps.noSummary) {
        // Staff should learn that nothing was checked, not silence: the list only grows when they can see it empty.
        const what = kind === 'cli' ? 'CLI' : 'Perch Terminal';
        await postStaff(`🐞 **Bugs from #help on ${sumLabel}**: nothing to re-check on this build (no open ${what} bug report, and no fixed one with a saved replay).`);
      }
      // The recordings of the bugs that still happen (at most 2 files, 16 MB in all, named after the ticket).
      const vids = [];
      const attachedIds = new Set();
      let vidTotal = 0;
      for (const r of done) {
        if (!r.video || vids.length >= 2) continue;
        const size = r.video.attachment?.length || 0;
        if (vidTotal + size > 16 * 1024 * 1024) continue;
        vidTotal += size;
        vids.push({ attachment: r.video.attachment, name: `bug-${r.id}-${r.video.name}` });
        attachedIds.add(r.id);
      }
      const text = summary(sumLabel, done, attachedIds);
      if (text && client && !deps.noSummary) await postStaff(text, vids, summary(sumLabel, done));
      // More open tickets than one batch covers: keep the build pending (no restart-try counting) so the
      // next pass continues with the next batch; when none are left, the build is done.
      const left = candidates(kind, build).filter(r => !doneIds.has(r.id));
      if (left.length) {
        const cur2 = db.kvGet(pendKey) || {};
        db.kvSet(pendKey, { ...(sameBuild(cur2.build, build) ? cur2 : { build, previous }), build, previous, tries: cur2.tries || 1, radarDone: true, more: true, doneIds: [...doneIds].slice(-400) });
      } else db.kvSet(pendKey, null);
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

module.exports = { start, stop, checkNow, candidates, summary, isReal, attempt };
