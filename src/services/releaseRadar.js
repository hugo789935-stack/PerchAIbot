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
  const add = (id, label, ok, detail = '', shot = null) => checks.push({ id, label, ok: Boolean(ok), detail: clip(detail, 160), shot });
  const steps = [
    { type: 'text', value: '/help' }, { type: 'key', value: 'Enter' },
    { type: 'text', value: '/model' }, { type: 'key', value: 'Enter' },
    { type: 'key', value: 'Escape' }, { type: 'key', value: 'C-c' }, { type: 'key', value: 'C-c' }
  ];
  const [full, narrow, plain, win, ask] = await Promise.all([
    runner.submit('tui', { version, node, cols: 120, rows: 35, steps, record: false }, { ms: 10 * 60000 }).catch(e => ({ ok: false, error: e.message })),
    narrowCheck ? runner.submit('tui', { version, node, cols: 60, rows: 24, steps: [], record: false }, { ms: 8 * 60000 }).catch(e => ({ ok: false, error: e.message })) : Promise.resolve(null),
    runner.submit('cli', { version, nodes: [22, 24, 26] }, { ms: 12 * 60000 }).catch(e => ({ ok: false, error: e.message })),
    windows && remote?.available?.() ? remote.run('windows', { cli: { version } }).catch(e => ({ ok: false, error: e.message })) : Promise.resolve(null),
    // Signed in with the staff account: a chat answer, a file write and read (tool calls), a skill.
    signedIn ? runner.submit('ask', { version, tests: ['chat', 'write', 'read', 'skill'] }, { ms: 14 * 60000 }).catch(e => ({ ok: false, error: e.message })) : Promise.resolve(null)
  ]);
  const files = new Map();
  for (const r of [full, narrow]) for (const f of r?.files || []) files.set(f.name, f.data);
  // Not signed in (nobody ran scripts/perch_login.sh): no signed-in checks rather than red ones.
  for (const t of ask?.ok ? ask.result?.results || [] : []) {
    const tools = Object.entries(t.tools || {}).map(([k, n]) => `${n} tool call${n === 1 ? '' : 's'} ${k}`).join(', ');
    add(`signed-${t.id}`, `signed in: ${t.label}`, t.ok, t.ok ? [`${Math.round((t.ms || 0) / 1000)} s`, tools].filter(Boolean).join(' · ') : (t.error || `${t.status || 'failed'}${t.text ? `: "${t.text}"` : ''}`));
  }

  if (!full?.ok) add('tui', 'the terminal app starts', false, full?.error || full?.result?.error || 'the sandbox run failed');
  else {
    const fr = full.result.frames || [];
    const at = (i) => fr[i] || {};
    add('welcome', 'opens to the welcome screen', has(at(0).screen, 'describe a task') && String(at(0).screen).includes(version), has(at(0).screen, 'describe a task') ? `version shown: ${(String(at(0).screen).match(/v\d+\.\d+\.\d+/) || ['none'])[0]}` : 'no welcome screen', at(0).shot);
    // The list is long: part of it scrolls up, so look at the scrollback too.
    const helpText = `${at(2).scrollback || ''}\n${at(2).screen || ''}`;
    add('help', '`/help` lists the commands', has(helpText, '/exit') && /\/(model|help|settings|status)\b/.test(helpText), has(helpText, '/exit') ? '' : 'no command list after /help', at(2).shot);
    add('model', '`/model` opens the model picker', /standard|roost|tier/i.test(at(4).screen || ''), '', at(4).shot);
    const exited = full.result.exited;
    add('exit', 'Ctrl+C twice quits cleanly', exited && exited.code === 0, exited ? `exit ${exited.code}` : 'still running after Ctrl+C twice', fr.at(-1)?.shot);
  }
  if (!narrowCheck) { /* no open #help report about narrow terminals: not checked */ } else if (!narrow?.ok) add('narrow', 'the welcome screen at 60 columns', false, narrow?.error || 'the sandbox run failed');
  else {
    const s = narrow.result.frames?.[0] || {};
    add('narrow', 'command names show in full at 60 columns', has(s.screen, '/settings', '/model'), has(s.screen, '/settings') ? '' : 'names are cut off', s.shot);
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
  return { checks, files };
}

/** The desktop suite: the Linux build opens a window, stays open and logs no crash. */
async function desktopSuite({ runner } = {}) {
  const checks = [];
  const r = await runner.submit('desktop', { seconds: 25, record: false }, { ms: 15 * 60000 }).catch(e => ({ ok: false, error: e.message }));
  const d = r?.ok ? r.result : null;
  const win = (d?.windows || [])[0];
  checks.push({ id: 'desktop-open', label: 'opens a window', ok: Boolean(d && win), detail: d ? (win ? `"${clip(win.title, 40)}"` : 'no window') : clip(r?.error || r?.result?.error, 140) });
  checks.push({ id: 'desktop-alive', label: 'is still running after 25 s', ok: Boolean(d?.alive), detail: d && !d.alive ? `quit with exit ${d.exit ?? '?'}` : '' });
  checks.push({ id: 'desktop-blank', label: 'shows content (not a blank window)', ok: Boolean(d && win && !d.blank), detail: d?.blank ? 'the window looks blank' : '' });
  const bad = (d?.runtime?.notable || []).filter(n => /render-process-gone|did-fail-load|crash/i.test(n));
  checks.push({ id: 'desktop-log', label: 'no crash or failed load in desktop-runtime.log', ok: Boolean(d) && !bad.length, detail: bad[0] || '' });
  return { checks, files: new Map((r?.files || []).map(f => [f.name, f.data])), version: d?.version || null };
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
function format({ name, prevName, checks, d }) {
  const pass = checks.filter(c => c.ok).length;
  const lines = [`📡 **Release radar · ${name}**${prevName ? ` (compared with ${prevName})` : ''}`];
  const news = d.broke.length + d.fresh.length;
  lines.push(`${news ? '⚠️' : '✅'} ${pass}/${checks.length} checks pass${d.broke.length ? ` · **${d.broke.length} new problem${d.broke.length > 1 ? 's' : ''}**` : ''}${d.fixed.length ? ` · ${d.fixed.length} fixed` : ''}`);
  for (const c of d.broke) lines.push(`🔴 **New:** ${c.label} stopped working${prevName ? ` (it worked in ${prevName})` : ''}${c.detail ? ` · ${c.detail}` : ''}`);
  for (const c of d.fresh) lines.push(`🟠 ${c.label}: fails${c.detail ? ` · ${c.detail}` : ''}`);
  for (const c of d.fixed) lines.push(`🟢 **Fixed:** ${c.label} works again`);
  for (const c of d.still) lines.push(`➖ Still broken: ${c.label}${c.detail ? ` · ${c.detail}` : ''}`);
  lines.push(`-# ${checks.map(c => `${c.ok ? '✅' : '❌'} ${c.label.replace(/`/g, '')}`).join(' · ')}`);
  lines.push('-# Signed out, Linux sandbox and a GitHub Windows machine · plain checks, no AI');
  const text = lines.join('\n');
  return text.length > 1990 ? `${text.slice(0, 1985)}…` : text;
}

async function post(client, content, files = []) {
  const id = staffChannelId();
  if (!client || !id) return null;
  const ch = await client.channels.fetch(id).catch(() => null);
  if (!ch?.send) return null;
  return ch.send({ content, files: files.slice(0, 4), allowedMentions: { parse: [] } }).catch(err => { console.warn('[RADAR] post failed:', err.message); return null; });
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
    let checks, files, name, prevName = null, before = null, version = null;
    if (kind === 'cli') {
      name = `perchai-cli ${build}`;
      const narrow = deps.narrow ?? narrowReported();
      ({ checks, files } = await cliSuite(build, { runner, remote, windows: cfg().windows !== false, narrow }));
      if (previous) {
        prevName = `perchai-cli ${previous}`;
        before = db.kvGet(key('cli', previous))?.checks || null;
        if (!before) before = (await cliSuite(previous, { runner, remote, windows: false, signedIn: false, narrow })).checks;
      }
    } else {
      ({ checks, files, version } = await desktopSuite({ runner }));
      name = `Perch Terminal ${version || label || 'new build'}`;
      const last = db.kvGet('radar_desktop_last');
      if (last) { before = last.checks; prevName = last.name; }
      db.kvSet('radar_desktop_last', { name, checks, at: Date.now() });
    }
    db.kvSet(key(kind, build), { checks, at: Date.now() });
    const d = diff(checks, before);
    const shots = [...d.broke, ...d.fresh].map(c => c.shot).filter(s => s && files.has(s)).slice(0, 4)
      .map(s => ({ attachment: files.get(s), name: `radar-${s}` }));
    await post(client, format({ name, prevName, checks, d }), shots);
    console.log(`[RADAR] ${name}: ${checks.filter(c => c.ok).length}/${checks.length} ok, ${d.broke.length} new problem(s), ${d.fixed.length} fixed`);
    return { checks, d, name };
  } catch (err) {
    console.warn('[RADAR] failed:', err.message);
    return null;
  }
}

module.exports = { onNewBuild, cliSuite, desktopSuite, diff, format, staffChannelId, narrowReported };
