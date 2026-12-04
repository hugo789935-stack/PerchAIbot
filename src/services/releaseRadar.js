'use strict';

/**
 * Release radar: when Perch ships a new perchai-cli (npm) or a new Perch Terminal build, run a fixed
 * smoke suite in the sandbox (and on a real Windows machine for the CLI), compare it with the release
 * before, and tell staff what broke or got fixed, before members report it. No AI: every check is a
 * plain look at the terminal text or an exit code, so it costs nothing and never guesses.
 *
 * Results are kept per build (kv radar_<kind>_<build>) so the next release has something to compare
 * with. reproWatch calls onNewBuild() when it sees a new build; config.radar.enabled: false turns it off.
 */

const config = require('../config');
const db = require('../db/sqlite');

const cfg = () => config.radar || {};
// Recording a failing run: config.radar.video when it is set, else helpForum.repro.video (the key repro.js reads).
const videoOn = () => (cfg().video ?? config.helpForum?.repro?.video) !== false;
const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const key = (kind, build) => `radar_${kind}_${String(build).replace(/[^\w.-]/g, '_').slice(0, 80)}`;

/** The staff channel for alerts: helpForum.staffAlertsChannelId, else the (first) triage channel. */
function staffChannelId() {
  const h = config.helpForum || {};
  return h.staffAlertsChannelId || h.triageChannelId || Object.values(h.triageChannels || {})[0] || '';
}

const has = (screen, ...words) => words.every(w => String(screen || '').toLowerCase().includes(String(w).toLowerCase()));

/** The CLI suite: one terminal session at full size, one narrow, the plain commands, and Windows. */
async function cliSuite(version, { runner, remote, node = 22, windows = true, signedIn = cfg().signedIn !== false, narrow: narrowCheck = true } = {}) {
  const checks = [];
  // run: which part of the suite a check comes from ('tui' | 'narrow' | 'cli' | 'windows' | 'ask'), so a
  // failing check can be re-run on its own and its recording found.
  const add = (id, label, ok, detail = '', shot = null, run = null) => checks.push({ id, label, ok: Boolean(ok), detail: clip(detail, 160), shot, run: run || (id.startsWith('signed-') ? 'ask' : id.startsWith('cli') ? 'cli' : id === 'windows' ? 'windows' : id === 'narrow' ? 'narrow' : 'tui') });
  const steps = [
    // A slow first start isn't a missing welcome screen (2.4.142 took longer than the sandbox's first 6 s
    // look, and the radar called it broken): one more look 6 s later before the commands.
    { type: 'wait', value: '6000', capture: true },
    { type: 'text', value: '/help' }, { type: 'key', value: 'Enter' },
    { type: 'text', value: '/model' }, { type: 'key', value: 'Enter' },
    { type: 'key', value: 'Escape' }, { type: 'key', value: 'C-c' }, { type: 'key', value: 'C-c' }
  ];
  const [full, narrow, plain, win, ask] = await Promise.all([
    runner.submit('tui', { version, node, cols: 120, rows: 35, steps, record: videoOn() }, { ms: 10 * 60000 }).catch(e => ({ ok: false, error: e.message })),
    narrowCheck ? runner.submit('tui', { version, node, cols: 60, rows: 24, steps: [], record: false }, { ms: 8 * 60000 }).catch(e => ({ ok: false, error: e.message })) : Promise.resolve(null),
    runner.submit('cli', { version, nodes: [22, 24, 26] }, { ms: 12 * 60000 }).catch(e => ({ ok: false, error: e.message })),
    windows && remote?.available?.() ? remote.run('windows', { cli: { version } }).catch(e => ({ ok: false, error: e.message })) : Promise.resolve(null),
    // Signed in with the staff account: a chat answer, a file write and read (tool calls), a skill.
    signedIn ? runner.submit('ask', { version, tests: ['chat', 'write', 'read', 'skill'] }, { ms: 14 * 60000 }).catch(e => ({ ok: false, error: e.message })) : Promise.resolve(null)
  ]);
  const files = new Map();
  for (const f of full?.files || []) files.set(f.name, f.data);
  for (const f of narrow?.files || []) files.set(`narrow-${f.name}`, f.data);
  // Not signed in (nobody ran scripts/perch_login.sh): no signed-in checks rather than red ones.
  // Any other failure of the whole job is a red: the signed-in surface was never tested.
  if (ask?.ok) {
    for (const t of ask.result?.results || []) {
      const tools = Object.entries(t.tools || {}).map(([k, n]) => `${n} tool call${n === 1 ? '' : 's'} ${k}`).join(', ');
      add(`signed-${t.id}`, `signed in: ${t.label}`, t.ok, t.ok ? [`${Math.round((t.ms || 0) / 1000)} s`, tools].filter(Boolean).join(' · ') : (t.error || `${t.status || 'failed'}${t.text ? `: "${t.text}"` : ''}`));
    }
  } else if (signedIn && !/not signed in/.test(String(ask?.error || ask?.result?.error || ''))) {
    const why = `not run: ${clip(ask?.error || ask?.result?.error || 'the sandbox run failed', 120)}`;
    for (const [id, label] of [['signed-chat', 'signed in: a chat answer'], ['signed-write', 'signed in: writing a file'], ['signed-read', 'signed in: reading a file'], ['signed-skill', 'signed in: using a skill']]) add(id, label, false, why);
  }

  if (!full?.ok) add('tui', 'the terminal app starts', false, full?.error || full?.result?.error || 'the sandbox run failed');
  else {
    const fr = full.result.frames || [];
    // The extra look is frame 1 (when the sandbox ran it): the command frames come one later.
    const off = /^waited/.test(String(fr[1]?.label || '')) ? 1 : 0;
    const at = (i) => fr[i > 0 ? i + off : i] || {};
    const welcome = [fr[0], off ? fr[1] : null].find(f => f && has(f.screen, 'describe a task')) || at(0);
    const slow = off && welcome === fr[1];
    add('welcome', 'opens to the welcome screen', has(welcome.screen, 'describe a task') && String(welcome.screen).includes(version), has(welcome.screen, 'describe a task') ? `version shown: ${(String(welcome.screen).match(/v\d+\.\d+\.\d+/) || ['none'])[0]}${slow ? ' · slow start: it showed after about 12 s' : ''}` : `no welcome screen${off ? ' after 12 s' : ''}`, welcome.shot);
    // The list is long: part of it scrolls up, so look at the scrollback too.
    const helpText = `${at(2).scrollback || ''}\n${at(2).screen || ''}`;
    add('help', '`/help` lists the commands', has(helpText, '/exit') && /\/(model|help|settings|status)\b/.test(helpText), has(helpText, '/exit') ? '' : 'no command list after /help', at(2).shot);
    const modelChanged = String(at(4).screen || '') !== String(at(3).screen || '');
    add('model', '`/model` opens the model picker', modelChanged && /standard|roost|tier/i.test(at(4).screen || ''), modelChanged ? '' : 'the screen did not change after /model', at(4).shot);
    const exited = full.result.exited;
    add('exit', 'Ctrl+C twice quits cleanly', exited && exited.code === 0, exited ? `exit ${exited.code}` : 'still running after Ctrl+C twice', fr.at(-1)?.shot);
  }
  if (!narrowCheck) { /* no open #help report about narrow terminals: not checked */ } else if (!narrow?.ok) add('narrow', 'the welcome screen at 60 columns', false, narrow?.error || 'the sandbox run failed');
  else {
    const s = narrow.result.frames?.[0] || {};
    add('narrow', 'command names show in full at 60 columns', has(s.screen, '/settings', '/model'), has(s.screen, '/settings') ? '' : 'names are cut off', s.shot ? `narrow-${s.shot}` : undefined);
  }
  if (!plain?.ok) add('cli', '`perch --help` and `perch status`', false, plain?.error || 'the sandbox run failed');
  else {
    for (const run of plain.result.runs || []) {
      const ok = run.help?.code === 0 && !run.help.crash && !run.help.killed && !run.status?.crash && !run.status?.killed;
      add(`cli-node${run.node}`, `\`--help\` and \`status\` on Node ${run.node}`, ok, ok ? '' : (run.error || run.help?.out || run.status?.out || 'failed'));
    }
  }
  if (win) {
    const c = win.ok ? win.result?.cli : null;
    const ok = Boolean(c && c.install?.code === 0 && c.help?.code === 0 && !c.help.crash && (!c.shells || (c.shells.cmd?.code === 0 && c.shells.onPath)));
    add('windows', 'installs and starts on Windows', ok, ok ? '' : (win.error || c?.error || c?.install?.err || c?.help?.out || 'failed'));
  }
  return { checks, files, videoName: full?.result?.video || null, videoInfo: full?.result?.videoInfo || null,
    ran: { tui: Boolean(full?.ok), narrow: narrow ? Boolean(narrow.ok) : null, cli: Boolean(plain?.ok), windows: win ? Boolean(win.ok) : null, ask: ask ? Boolean(ask.ok) : null } };
}

/** The desktop suite: the Linux build opens a window, stays open and logs no crash. */
async function desktopSuite({ runner } = {}) {
  const checks = [];
  const r = await runner.submit('desktop', { seconds: 25, record: videoOn() }, { ms: 15 * 60000 }).catch(e => ({ ok: false, error: e.message }));
  const d = r?.ok ? r.result : null;
  const win = (d?.windows || [])[0];
  checks.push({ id: 'desktop-open', label: 'opens a window', ok: Boolean(d && win), detail: d ? (win ? `"${clip(win.title, 40)}"` : 'no window') : clip(r?.error || r?.result?.error, 140), run: 'desktop' });
  checks.push({ id: 'desktop-alive', label: 'is still running after 25 s', ok: Boolean(d?.alive), detail: d && !d.alive ? `quit with exit ${d.exit ?? '?'}` : '', run: 'desktop' });
  checks.push({ id: 'desktop-blank', label: 'shows content (not a blank window)', ok: Boolean(d && win && !d.blank), detail: d?.blank ? 'the window looks blank' : '', run: 'desktop' });
  const bad = (d?.runtime?.notable || []).filter(n => /window process died|failed to load|crash/i.test(n));
  if (Number(d?.runtime?.counts?.['render-process-gone']) > 0 && !bad.some(n => /window process died/.test(n))) bad.push(`the window process died (${d.runtime.counts['render-process-gone']}x)`);
  if (Number(d?.runtime?.counts?.['did-fail-load']) > 0 && !bad.some(n => /failed to load/.test(n))) bad.push(`the page failed to load (${d.runtime.counts['did-fail-load']}x)`);
  checks.push({ id: 'desktop-log', label: 'no crash or failed load in desktop-runtime.log', ok: Boolean(d) && !bad.length, detail: bad[0] || '', run: 'desktop' });
  return { checks, files: new Map((r?.files || []).map(f => [f.name, f.data])), version: d?.version || null, videoName: r?.result?.video || null, videoInfo: r?.result?.videoInfo || null };
}

/**
 * Merge two runs of the same suite (a first run and its confirmation run). A check stays failing only
 * when it failed in both; one that passed in either run is ok. Checks the second run did not produce
 * (narrowed out) keep their first result. For a check failing in both, the detail, shot and files are
 * the second run's: a run in which it failed.
 */
function mergeRuns(a, b) {
  // The suite does not produce the same ids in every run: a failed full-size run means one 'tui'
  // check and no welcome/help/model/exit (same for 'cli' vs the cli-node ones). So a check that only
  // exists in one run is read through its `run` group: no group at all in the other run means that
  // part was narrowed out (kept as it is); a group with checks there means the part ran in both.
  const inBoth = (ca, cb) => (!ca.ok && !cb.ok ? cb : ca.ok ? ca : cb);
  const groups = (run) => {
    const m = new Map();
    for (const c of run.checks || []) {
      const g = c.run || 'tui';
      if (!m.has(g)) m.set(g, []);
      m.get(g).push(c);
    }
    return m;
  };
  const ga = groups(a), gb = groups(b);
  const ids = [...new Set([...(a.checks || []).map(c => c.id), ...(b.checks || []).map(c => c.id)])];
  const checks = [];
  for (const id of ids) {
    const ca = (a.checks || []).find(c => c.id === id);
    const cb = (b.checks || []).find(c => c.id === id);
    if (ca && cb) { checks.push(inBoth(ca, cb)); continue; }
    const only = ca || cb;
    const other = ca ? gb : ga;
    const g = only.run || 'tui';
    if (!other.has(g)) { checks.push(only); continue; } // the part was narrowed out of the other run
    if (only.ok) { checks.push(only); continue; }
    // A failing one counts only when the other run's same part also failed somewhere: otherwise the
    // part passed in one of the two runs, and a single run never reports a failure.
    if ((other.get(g) || []).some(c => !c.ok)) checks.push(only);
  }
  const files = new Map([...(a.files || []), ...(b.files || [])]);
  return { checks, files, videoName: b.videoName ?? a.videoName ?? null, videoInfo: b.videoInfo ?? a.videoInfo ?? null, runs: 2 };
}

/** What changed between two runs of the same suite. */
function diff(now, before) {
  const prev = new Map((before || []).map(c => [c.id, c]));
  const broke = now.filter(c => !c.ok && prev.get(c.id)?.ok);
  const fixed = now.filter(c => c.ok && prev.has(c.id) && !prev.get(c.id).ok);
  const still = now.filter(c => !c.ok && prev.has(c.id) && !prev.get(c.id).ok);
  const fresh = now.filter(c => !c.ok && !prev.has(c.id));
  return { broke, fixed, still, fresh };
}

/** The staff message. */
function format({ name, prevName, checks, d, kind = 'cli' }) {
  const pass = checks.filter(c => c.ok).length;
  const lines = [`📡 **Release radar · ${name}**${prevName ? ` (compared with ${prevName})` : ''}`];
  const news = d.broke.length + d.fresh.length;
  lines.push(`${news ? '⚠️' : '✅'} ${pass}/${checks.length} checks pass${d.broke.length ? ` · **${d.broke.length} new problem${d.broke.length > 1 ? 's' : ''}**` : ''}${d.fixed.length ? ` · ${d.fixed.length} fixed` : ''}`);
  for (const c of d.broke) lines.push(`🔴 **New:** ${c.label} stopped working${prevName ? ` (it worked in ${prevName})` : ''}${c.detail ? ` · ${c.detail}` : ''}`);
  for (const c of d.fresh) lines.push(`🟠 ${c.label}: fails${c.detail ? ` · ${c.detail}` : ''}`);
  // "Fixed" is claimed only when the previous version was seen failing it just now (cliSuite re-run).
  // The desktop build cannot be re-run, and a comparison that could not run only gets "passes now".
  for (const c of d.fixed) {
    if (kind === 'desktop') lines.push(`🟢 ${c.label} passes now (it failed on the last build that was checked)`);
    else if (c.unverified) lines.push(`🟢 ${c.label} passes now (it failed when ${prevName || 'the previous version'} was checked; that could not be re-checked)`);
    else lines.push(`🟢 **Fixed:** ${c.label} works again`);
  }
  for (const c of d.still) lines.push(`➖ Still broken: ${c.label}${c.detail ? ` · ${c.detail}` : ''}`);
  lines.push(`-# ${checks.map(c => `${c.ok ? '✅' : '❌'} ${c.label.replace(/`/g, '')}`).join(' · ')}`);
  lines.push('-# Signed out, Linux sandbox and a GitHub Windows machine · plain checks, no AI · a failing check is run twice before it is reported');
  const text = lines.join('\n');
  return require('../bot/formatter').fitMessage(text);
}

async function post(client, content, files = [], { fallback = null } = {}) {
  const id = staffChannelId();
  if (!client || !id) return null;
  const ch = await client.channels.fetch(id).catch(() => null);
  if (!ch?.send) return null;
  try {
    return await ch.send({ content, files: files.slice(0, 4), allowedMentions: { parse: [] } });
  } catch (err) {
    // The post itself matters more than its attachments: when they cannot be sent, the text goes alone
    // (the fallback text drops the line that claims a recording is attached, because it is not).
    console.warn('[RADAR] post with files failed, sending the text alone:', err.message);
    return ch.send({ content: fallback || content, allowedMentions: { parse: [] } }).catch(e => { console.warn('[RADAR] post failed:', e.message); return null; });
  }
}

/** Is an open member report in #help about narrow terminals (cut-off names, small windows)? */
function narrowReported() {
  try {
    const watch = require('./reproWatch');
    return db.listForumReports({ limit: 200 }).map(r => db.getForumReport(r.id))
      .some(r => watch.isReal(r) && r.category === 'bug' && !['fixed', 'solved', 'not_planned', 'moved', 'shipped'].includes(r.status)
        && /\b(narrow|small (window|terminal)|columns?|cut off|cut-off|truncat|width)\b/i.test(`${r.title} ${r.content}`));
  } catch (e) { return false; }
}

/**
 * A new build was seen. For the CLI: run the suite on it (and on the previous version when there's
 * no stored result to compare with), store, diff and post. For the desktop build: the same with the
 * desktop suite. Returns { checks, d } or null.
 */
async function onNewBuild(client, { kind, build, previous, label }, deps = {}) {
  if (cfg().enabled === false || (process.env.PERCHBOT_NO_REPRO === '1' && !deps.runner)) return null;
  const runner = deps.runner || require('./reproRunner');
  const remote = deps.remote || require('./reproRemote');
  if (!deps.runner && !runner.status?.()) return null; // no sandbox here
  try {
    let checks, files, name, prevName = null, before = null, version = null, suite = null;
    // A failing check is only reported when it failed twice: anything the first run flags is re-run once
    // (for the CLI, only the parts that failed), and the two runs are merged.
    const confirm = async (first, again) => {
      if (!first.checks.some(c => !c.ok)) return first;
      let second;
      try { second = await again(); } catch (e) { return first; }
      return second?.checks?.length ? mergeRuns(first, second) : first;
    };
    if (kind === 'cli') {
      name = `perchai-cli ${build}`;
      const narrow = deps.narrow ?? narrowReported();
      const first = await cliSuite(build, { runner, remote, windows: cfg().windows !== false, narrow });
      suite = await confirm(first, () => {
        const fail = first.checks.filter(c => !c.ok).map(c => c.id);
        return cliSuite(build, { runner, remote, windows: fail.includes('windows'), signedIn: fail.some(id => id.startsWith('signed-')), narrow: fail.includes('narrow') });
      });
      ({ checks, files } = suite);
      if (previous) {
        prevName = `perchai-cli ${previous}`;
        before = db.kvGet(key('cli', previous))?.checks || null;
        if (!before) before = (await cliSuite(previous, { runner, remote, windows: false, signedIn: false, narrow })).checks;
      }
    } else {
      const first = await desktopSuite({ runner });
      suite = await confirm(first, () => desktopSuite({ runner }));
      ({ checks, files, version } = suite);
      name = `Perch Terminal ${version || label || 'new build'}`;
      const last = db.kvGet('radar_desktop_last');
      if (last) { before = last.checks; prevName = last.name; }
      db.kvSet('radar_desktop_last', { name, checks, at: Date.now() });
    }
    db.kvSet(key(kind, build), { checks, at: Date.now() });
    let d = diff(checks, before);
    // "Fixed" must be real: the check is run on the previous version right now. One that passes there was
    // never broken (the stored failure was wrong: correct it and diff again). One that cannot be re-checked
    // is only "passes now". Desktop has no previous build to run: its line never claims "Fixed" (in format).
    if (kind === 'cli' && previous && d.fixed.length) {
      let comp = null;
      try {
        comp = await cliSuite(previous, {
          runner, remote,
          windows: d.fixed.some(c => c.id === 'windows'),
          signedIn: d.fixed.some(c => c.id.startsWith('signed-')),
          narrow: d.fixed.some(c => c.id === 'narrow')
        });
      } catch (e) { comp = null; }
      if (comp?.checks?.length) {
        const compBy = new Map(comp.checks.map(c => [c.id, c]));
        // Only the ids the diff called "fixed" are re-read on the previous version: anything else the
        // comparison run flags (a flaky failure there) is not evidence, and the stored result keeps
        // what it had. A failing comparison check only counts when its part of the suite really ran.
        const fixedIds = new Set(d.fixed.map(c => c.id));
        const corrected = (before || []).map((c) => (fixedIds.has(c.id) && compBy.has(c.id) && (compBy.get(c.id).ok || comp.ran?.[c.run] === true) ? compBy.get(c.id) : c));
        const missing = new Set();
        for (const c of d.fixed) {
          const cc = compBy.get(c.id);
          if (!cc || (!cc.ok && comp.ran?.[c.run] !== true)) missing.add(c.id);
        }
        db.kvSet(key('cli', previous), { checks: corrected, at: Date.now() });
        before = corrected;
        d = diff(checks, before);
        for (const c of d.fixed) if (missing.has(c.id)) c.unverified = true;
      } else for (const c of d.fixed) c.unverified = true;
    }
    // The recording of a failing run: the video first (never a still picture, never over 9 MB), then up to
    // 3 screenshots of failing checks. Everything passes: nothing is attached.
    const failing = checks.filter(c => !c.ok);
    const attach = [];
    let videoLine = '';
    let noteLine = '';
    const videoRun = kind === 'cli' ? 'tui' : 'desktop';
    const videoName = kind === 'cli' ? 'radar-tui-replay.mp4' : 'desktop-launch.mp4';
    if (failing.some(c => c.run === videoRun) && suite?.videoName && files.has(suite.videoName) && suite.videoInfo?.still !== true) {
      const data = files.get(suite.videoName);
      if (data.length <= 9 * 1024 * 1024) { attach.push({ attachment: data, name: videoName }); videoLine = '🎬 recording of the failing run attached'; }
      else noteLine = '-# the recording is too large to attach';
    }
    const seenShots = new Set();
    for (const c of failing) {
      if (seenShots.size >= 3) break;
      if (c.shot && files.has(c.shot) && !seenShots.has(c.shot)) { seenShots.add(c.shot); attach.push({ attachment: files.get(c.shot), name: `radar-${c.shot}` }); }
    }
    const filesToSend = attach.slice(0, 4);
    const base = format({ name, prevName, checks, d, kind });
    const text = [base, videoLine, noteLine].filter(Boolean).join('\n');
    await post(client, text, filesToSend, { fallback: [base, noteLine].filter(Boolean).join('\n') });
    console.log(`[RADAR] ${name}: ${checks.filter(c => c.ok).length}/${checks.length} ok, ${d.broke.length} new problem(s), ${d.fixed.length} fixed`);
    return { checks, d, name };
  } catch (err) {
    console.warn('[RADAR] failed:', err.message);
    return null;
  }
}

module.exports = { onNewBuild, cliSuite, desktopSuite, diff, format, mergeRuns, staffChannelId, narrowReported, storeKey: key };
