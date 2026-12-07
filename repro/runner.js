'use strict';

/**
 * PerchBot repro runner. Tries help-forum bug reports against the real products, inside its own
 * container: the Perch CLI (clean npm install on several Node versions, `perch status`, an ACP
 * handshake, and a replay of the user's keystrokes in the interactive TUI), Perch Terminal (the Linux build, opened on a virtual screen, with screenshots) and
 * the website (headless Chromium, with console errors, failed requests and a screenshot).
 *
 * It holds no secrets and can't reach the bot. The bot drops <id>.job.json in JOBS_DIR and reads
 * back <id>.result.json plus <id>/*.png. One job at a time; every run starts from an empty HOME.
 * No dependencies: plain Node 22 (global fetch and WebSocket).
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const net = require('net');
const { spawn: rawSpawn } = require('child_process');
const { AsyncLocalStorage } = require('async_hooks');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');
const signedInGuard = require('./signedInGuard');

const JOBS = process.env.JOBS_DIR || '/jobs';
const CACHE = process.env.CACHE_DIR || '/cache';
const NODE_DIR = process.env.NODE_DIR || '/opt/node';
const RUNNER_VERSION = 1;
const DESKTOP_URL = 'https://download.perchai.app/desktop/latest/linux-x64.deb';
const WEB_HOST = /(^|\.)perchai\.app$/i;
const JOB_ID = /^[a-z0-9][a-z0-9-]{5,40}$/;
const SYS_PATH = '/usr/local/bin:/usr/bin:/bin';

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, Number(n) || lo));
const clip = (s, n = 300) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const NOISE = /^npm (warn|notice)|ExperimentalWarning|trace-warnings|^\s*$/i;
const firstLine = (s) => String(s || '').split('\n').map(l => l.trim()).find(l => !NOISE.test(l)) || '';

function nodeMajors() {
  try { return fs.readdirSync(NODE_DIR).filter(d => /^\d+$/.test(d)).map(Number).sort((a, b) => a - b); } catch (e) { return []; }
}

// Every process a job starts is remembered, so a job that runs out of time is stopped for real (its
// browser, Xvfb, tmux, npm…) instead of running on unseen and taking the sandbox's room.
const jobScope = new AsyncLocalStorage();
// Every process of a job also carries the job's id in its environment, which survives setsid and
// double forks: what daemonized out of the job's process groups is found by it when the job ends.
const JOB_TAG = 'PERCH_REPRO_JOB';
function spawn(cmd, args, opts = {}) {
  const tagged = jobScope.getStore();
  if (tagged?.id) opts = { ...opts, env: { ...(opts.env || process.env), [JOB_TAG]: tagged.id } };
  const child = rawSpawn(cmd, args, opts);
  const scope = jobScope.getStore();
  if (scope && child.pid) { scope.pids.add(child.pid); child.once('exit', () => scope.pids.delete(child.pid)); }
  return child;
}
const aborted = () => Boolean(jobScope.getStore()?.aborted);
/** Run fn if the job is stopped (for what lives outside its process groups, like a tmux server). */
const onAbort = (fn) => { const scope = jobScope.getStore(); if (scope) scope.cleanups.push(fn); };
function abortScope(scope) {
  scope.aborted = true;
  for (const fn of scope.cleanups.splice(0)) { try { fn(); } catch (e) { /* best effort */ } }
  for (const pid of scope.pids) {
    try { process.kill(-pid, 'SIGKILL'); } catch (e) { try { process.kill(pid, 'SIGKILL'); } catch (x) { /* gone */ } }
  }
}

/** Kill every process still tagged with this job (daemons that left its process groups). Linux only. */
function killTagged(id) {
  let pids = [];
  try { pids = fs.readdirSync('/proc').filter(d => /^\d+$/.test(d) && Number(d) !== process.pid); } catch (e) { return 0; }
  let n = 0;
  for (const d of pids) {
    let env = '';
    try { env = fs.readFileSync(`/proc/${d}/environ`, 'latin1'); } catch (e) { continue; }
    if (env.split('\0').includes(`${JOB_TAG}=${id}`)) { try { process.kill(Number(d), 'SIGKILL'); n += 1; } catch (e) { /* gone */ } }
  }
  return n;
}

/** Run a command in its own process group, kill the whole group on timeout. */
function sh(cmd, args, { env = { PATH: SYS_PATH }, cwd = '/tmp', ms = 60000, input = null } = {}) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    if (aborted()) { resolve({ code: 128, signal: 'SIGKILL', killed: true, ms: 0, out: 'the job was stopped' }); return; }
    let out = '';
    let killed = false;
    const child = spawn(cmd, args, { cwd, env, detached: true, stdio: ['pipe', 'pipe', 'pipe'] });
    const add = (d) => { if (out.length < 200000) out += d; };
    child.stdout.on('data', add);
    child.stderr.on('data', add);
    child.on('error', (e) => { out += e.message; });
    const timer = setTimeout(() => { killed = true; try { process.kill(-child.pid, 'SIGKILL'); } catch (e) { /* gone */ } }, ms);
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      resolve({ code: typeof code === 'number' ? code : 128, signal, killed, ms: Date.now() - t0, out });
    });
    child.stdin.on('error', () => {});
    if (input != null) child.stdin.end(input); else child.stdin.end();
  });
}

// Jobs run side by side; these keep two of them from installing the same CLI or unpacking the same
// app build at once (the second waits and then uses the cache).
const locks = new Map();
async function withLock(key, fn) {
  while (locks.has(key)) await locks.get(key).catch(() => {});
  const p = fn();
  locks.set(key, p);
  try { return await p; } finally { if (locks.get(key) === p) locks.delete(key); }
}
const active = new Map(); // job id -> type

function freshHome(prefix) {
  const home = fs.mkdtempSync(path.join('/tmp', `${prefix}-`));
  fs.mkdirSync(path.join(home, 'work'), { recursive: true });
  return home;
}

/** Keep the newest `keep` entries of a cache folder. */
function prune(dir, keep) {
  try {
    const items = fs.readdirSync(dir).map(n => ({ n, t: fs.statSync(path.join(dir, n)).mtimeMs })).sort((a, b) => b.t - a.t);
    for (const { n } of items.slice(keep)) fs.rmSync(path.join(dir, n), { recursive: true, force: true });
  } catch (e) { /* nothing cached yet */ }
}

// -----------------------------------------------------------------------------
// Perch CLI
// -----------------------------------------------------------------------------

const cliEnv = (major, home) => ({
  PATH: `${NODE_DIR}/${major}/bin:${SYS_PATH}`,
  HOME: home,
  NO_COLOR: '1',
  CI: '1',
  TERM: 'dumb',
  LANG: 'C.UTF-8',
  npm_config_cache: path.join(CACHE, 'npm'),
  npm_config_update_notifier: 'false'
});

async function latestCli() {
  const r = await fetch('https://registry.npmjs.org/perchai-cli/latest', { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`npm registry ${r.status}`);
  return (await r.json()).version;
}

/** npm install perchai-cli@version with this Node, install scripts on, exactly as a user would. Cached when it worked. */
function cliInstall(version, major) {
  return withLock(`cli:${version}:${major}`, () => cliInstallNow(version, major));
}

async function cliInstallNow(version, major) {
  const dir = path.join(CACHE, 'cli', version, `node${major}`);
  const bin = path.join(dir, 'node_modules', 'perchai-cli', 'bin', 'perch');
  if (fs.existsSync(path.join(dir, '.ok')) && fs.existsSync(bin)) return { bin, dir, install: { code: 0, cached: true } };
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const home = freshHome('npm');
  const r = await sh('npm', ['install', '--prefix', dir, `perchai-cli@${version}`, '--no-audit', '--no-fund', '--loglevel=error'], { env: cliEnv(major, home), cwd: dir, ms: 300000 });
  fs.rmSync(home, { recursive: true, force: true });
  const ok = r.code === 0 && fs.existsSync(bin);
  if (ok) fs.writeFileSync(path.join(dir, '.ok'), '');
  return {
    bin,
    dir,
    install: {
      code: r.code,
      ms: r.ms,
      killed: r.killed,
      err: ok ? '' : clip(String(r.out).split('\n').find(l => /ERR!|error/i.test(l)) || firstLine(r.out) || 'the perch command was not installed', 300),
      engineWarn: /EBADENGINE/.test(r.out)
    }
  };
}

/** Start `perch acp`, send initialize and session/new over stdio (JSON-RPC, one message per line). */
function acpHandshake(bin, env, cwd) {
  return new Promise((resolve) => {
    const res = { started: true };
    const t0 = Date.now();
    let buf = '';
    let err = '';
    let done = false;
    let child;
    const finish = (extra) => {
      if (done) return;
      done = true;
      Object.assign(res, extra, { ms: Date.now() - t0 });
      const e = String(err).split('\n').map(l => l.trim()).filter(l => l && !NOISE.test(l));
      if (e.length) res.stderr = clip(e.slice(0, 3).join(' | '), 240);
      try { process.kill(-child.pid, 'SIGKILL'); } catch (x) { /* gone */ }
      resolve(res);
    };
    try {
      child = spawn(bin, ['acp'], { cwd, env, detached: true, stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (e) {
      resolve({ started: false, error: e.message });
      return;
    }
    const send = (o) => { try { child.stdin.write(`${JSON.stringify(o)}\n`); } catch (e) { /* closed */ } };
    child.stdin.on('error', () => {});
    child.stdout.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line) continue;
        let msg;
        try { msg = JSON.parse(line); } catch (e) { res.nonJson = res.nonJson || clip(line, 160); continue; }
        if (msg.id === 1 && !msg.method) {
          if (msg.error) { finish({ initialize: { error: clip(`${msg.error.code} ${msg.error.message}`, 200) } }); return; }
          const r = msg.result || {};
          res.initialize = {
            protocolVersion: r.protocolVersion,
            agent: clip([r.agentInfo?.name, r.agentInfo?.version].filter(Boolean).join(' '), 60),
            authMethods: (r.authMethods || []).map(a => a.id || a.name).filter(Boolean).slice(0, 4),
            loadSession: Boolean(r.agentCapabilities?.loadSession)
          };
          send({ jsonrpc: '2.0', id: 2, method: 'session/new', params: { cwd, mcpServers: [] } });
        } else if (msg.id === 2 && !msg.method) {
          finish({ sessionNew: msg.error ? { error: clip(`${msg.error.code} ${msg.error.message}`, 200) } : { ok: true } });
          return;
        } else if (msg.method && msg.id != null) {
          // The agent asking the client for something (files, permissions): not available here.
          send({ jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: 'Not available in the repro sandbox' } });
        }
      }
    });
    child.stderr.on('data', (d) => { if (err.length < 20000) err += d; });
    child.on('error', (e) => finish({ started: false, error: e.message }));
    child.on('close', (code, signal) => finish({ exited: { code, signal } }));
    setTimeout(() => finish({ timeout: true }), 25000);
    send({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: 1, clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false }, clientInfo: { name: 'perchbot-repro', version: String(RUNNER_VERSION) } }
    });
  });
}

const CRASH = /\b(TypeError|ReferenceError|SyntaxError|RangeError|Cannot find module|ERR_[A-Z_]+|Unhandled|Segmentation fault|core dumped|Illegal instruction)\b/;
const CLI_VERSION = /^\d+\.\d+\.\d+(-[\w.]+)?$/;
// Never run, whatever a --help lists: they sign in, change the account or start the agent (the bot's CLI_DENY, enforced here too).
const CLI_DENY = /^(login|logout|auth|run|acp|upgrade|update|install|uninstall|delete|rm|reset|push|deploy|share|serve|agent|exec|chat|cloud|config|mcp|init)$/i;
// Read-only shapes only, whatever the words after the first one (the bot's readOnlyArgs, enforced here too): a
// version/help flag alone, `status [--json]`, `skills [name]`, `byok|byolm|sub list|status|catalog [--json]`, and any
// other subcommand with nothing but --json or --help after it.
const SKILL_ACTIONS = /^(new|eject|disable|enable|remove|install)$/i;
function readOnlyArgs(args) {
  const [first, ...rest] = (Array.isArray(args) ? args : []).map(String);
  if (!first || CLI_DENY.test(first)) return false;
  if (['--version', '-v', '--help', '-h'].includes(first)) return rest.length === 0;
  if (first.startsWith('-')) return false;
  if (first === 'status') return rest.length === 0 || (rest.length === 1 && rest[0] === '--json');
  if (first === 'skills') return rest.length === 0 || (rest.length === 1 && !rest[0].startsWith('-') && !SKILL_ACTIONS.test(rest[0]));
  if (['byok', 'byolm', 'sub'].includes(first)) return ['list', 'status', 'catalog'].includes(rest[0]) && (rest.length === 1 || (rest.length === 2 && rest[1] === '--json'));
  return rest.every(a => a === '--json' || a === '--help');
}

/**
 * May this command from a report run? Plain words only, never one on the deny list, and its first word
 * must be a subcommand or a flag that one of these `perch --help` outputs lists: the tested version's
 * or the newest release's (a command added later is still worth running on an old version, where
 * "unknown command" is the answer). "perch as an ACP agent" is a sentence, not a command.
 */
function commandListed(args, helps) {
  if (!Array.isArray(args) || !args.length || !args.every(a => /^(--?[a-z][\w-]{0,30}|[a-z][\w-]{0,30})$/i.test(String(a)))) return false;
  const first = String(args[0]);
  if (CLI_DENY.test(first)) return false;
  return (helps || []).filter(Boolean).some((help) => {
    const out = String(help);
    if (!first.startsWith('-')) return [...out.matchAll(/^\s+perch\s+([a-z][\w-]*)/gm), ...out.matchAll(/^\s{2}([a-z][\w-]*)\s{2,}/gm)].some(x => x[1] === first);
    return ['--version', '-v', '--help', '-h', ...(out.match(/(?<![\w-])--?[a-z][\w-]*/g) || [])].includes(first);
  });
}

async function cliJob(job) {
  const available = nodeMajors();
  const version = job.version && job.version !== 'latest' ? job.version : await latestCli();
  if (!CLI_VERSION.test(version)) throw new Error('bad version');
  const wanted = [...new Set((job.nodes || []).map(Number))].filter(n => available.includes(n));
  const nodes = (wanted.length ? wanted : [22, available.at(-1)].filter(n => available.includes(n))).slice(0, 4);
  const runs = [];
  // The newest release's --help (job.latest), from the install cache like any version: asked for once,
  // and only when a command isn't in the tested version's own --help. '' when there is none to ask (no
  // newer release), null when it couldn't be read.
  let newest = null;
  const newestHelp = () => {
    newest = newest || (async () => {
      const latest = String(job.latest || '');
      const major = available.includes(22) ? 22 : available.at(-1);
      if (!CLI_VERSION.test(latest) || latest === version || !major) return '';
      const home = freshHome('cli');
      try {
        const { bin, install } = await cliInstall(latest, major);
        const out = install.code === 0 ? (await sh(bin, ['--help'], { env: cliEnv(major, home), cwd: path.join(home, 'work'), ms: 30000 })).out : '';
        return out.trim() ? out : null;
      } catch (e) {
        return null;
      } finally {
        fs.rmSync(home, { recursive: true, force: true });
      }
    })();
    return newest;
  };
  for (const major of nodes) {
    const home = freshHome('cli');
    const env = cliEnv(major, home);
    const cwd = path.join(home, 'work');
    const nodeVersion = (await sh('node', ['--version'], { env, ms: 10000 })).out.trim();
    const { bin, dir, install } = await cliInstall(version, major);
    const run = { node: major, nodeVersion, install };
    if (install.code === 0) {
      const help = await sh(bin, ['--help'], { env, cwd, ms: 30000 });
      const status = await sh(bin, ['status'], { env, cwd, ms: 30000 });
      run.help = { code: help.code, killed: help.killed, crash: CRASH.test(help.out), out: clip(firstLine(help.out), 160) };
      run.status = { code: status.code, killed: status.killed, crash: CRASH.test(status.out), out: clip(firstLine(status.out), 160) };
      // The CLI's search tool: @vscode/ripgrep ships its binary in a per-platform package.
      const rg = await sh('node', ['-e', 'try { require("fs").accessSync(require(process.argv[1]).rgPath, 1); console.log("ok"); } catch (e) { console.log("missing"); }', path.join(dir, 'node_modules', '@vscode', 'ripgrep')], { env, ms: 15000 });
      run.ripgrep = /ok/.test(rg.out);
      if (job.acp) run.acp = await acpHandshake(bin, env, cwd);
      // The commands the report names (plain words only; the bot already left out anything that signs in).
      run.commands = [];
      for (const args of (Array.isArray(job.commands) ? job.commands : []).slice(0, 4)) {
        if (!Array.isArray(args) || !args.length || !args.every(a => /^(--?[a-z][\w-]{0,30}|[a-z][\w-]{0,30})$/i.test(String(a)))) continue;
        if (!readOnlyArgs(args)) { run.commands.push({ args: args.map(String), skipped: 'not a read-only command' }); continue; }
        // Only what the CLI itself lists in --help: this version's, or the newest release's (commandListed).
        if (!commandListed(args, [help.out])) {
          const newer = await newestHelp();
          if (!commandListed(args, [newer])) { run.commands.push({ args: args.map(String), skipped: newer === null ? "couldn't read the newest release's --help" : 'not a command perch --help lists' }); continue; }
        }
        const c = await sh(bin, args.map(String), { env, cwd, ms: 30000 });
        // out: the first line, for the staff message. text: the first 1500 characters, for the bot's judge.
        run.commands.push({ args: args.map(String), code: c.code, killed: c.killed, crash: CRASH.test(c.out), out: clip(firstLine(c.out), 160), text: c.out.split('\n').filter(l => !NOISE.test(l)).join('\n').trim().slice(0, 1500) });
      }
    }
    runs.push(run);
    fs.rmSync(home, { recursive: true, force: true });
  }
  if (active.size <= 1) prune(path.join(CACHE, 'cli'), 12); // never under another job's feet
  return { version, runs };
}

// -----------------------------------------------------------------------------
// Signed-in checks: `perch run` with the staff account the sandbox saved (scripts/perch_login.sh).
// The tests are fixed here (the bot only picks which), all in an empty folder, one run at a time.
// -----------------------------------------------------------------------------

const ASK_TESTS = {
  chat: { label: 'answers a chat message', prompt: 'Reply with just the word: ok', check: (r) => /\bok\b/i.test(r.text) },
  write: { label: 'writes a file (tool call)', prompt: 'Create a file named hello.txt in the current folder containing exactly: hi from perch', perm: true,
    check: (r, cwd) => { try { return fs.readFileSync(path.join(cwd, 'hello.txt'), 'utf8').trim() === 'hi from perch'; } catch (e) { return false; } } },
  read: { label: 'reads a file (tool call)', setup: (cwd) => fs.writeFileSync(path.join(cwd, 'notes.txt'), 'The code word is pelican-42.\n'), prompt: 'What is the code word in notes.txt? Reply with just the code word.', check: (r) => /pelican-42/i.test(r.text) },
  skill: { label: 'runs a skill (spreadsheets)', prompt: 'Create a file named numbers.csv with the header a,b and the rows 1,2 and 3,4.', skill: 'spreadsheets', perm: true,
    check: (r, cwd) => { try { return /3\s*,\s*4/.test(fs.readFileSync(path.join(cwd, 'numbers.csv'), 'utf8')); } catch (e) { return false; } } }
};

/**
 * The JSON document a command printed (`perch run --json`), whatever came before it: the document can be
 * one line or pretty-printed over many, and stderr (npm warnings, the CLI's own notes) mixes into the
 * output in front of it. Tries every "{" that starts a line, up to the last "}". Null when none parses.
 */
function jsonDocument(out) {
  const s = String(out || '');
  const end = s.lastIndexOf('}');
  if (end < 0) return null;
  for (let i = s.indexOf('{'); i >= 0 && i < end; i = s.indexOf('{', i + 1)) {
    if (i !== 0 && s[i - 1] !== '\n') continue;
    try { return JSON.parse(s.slice(i, end + 1)); } catch (e) { /* not this one */ }
  }
  try { return JSON.parse(s.slice(s.indexOf('{'), end + 1)); } catch (e) { return null; }
}

async function askJob(job) {
  const authDir = path.join(CACHE, 'perch-auth');
  let saved = false;
  try { saved = fs.readdirSync(authDir).length > 0; } catch (e) { saved = false; }
  if (!saved) return { ok: false, error: 'the sandbox is not signed in to Perch (run scripts/perch_login.sh start)' };
  const version = job.version && job.version !== 'latest' ? job.version : await latestCli();
  if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version)) throw new Error('bad version');
  const { bin, install } = await cliInstall(version, 22);
  if (install.code !== 0) return { ok: false, error: `npm install perchai-cli@${version} failed: ${install.err}` };
  const hide = (t) => String(t || '').replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '<email hidden>');
  const results = [];
  for (const id of [...new Set(job.tests || ['chat'])].filter(t => ASK_TESTS[t]).slice(0, 4)) {
    const t = ASK_TESTS[id];
    const home = freshHome('ask');
    const cwd = path.join(home, 'work');
    const env = { ...cliEnv(22, home), PERCH_CLI_AUTH_DIR: authDir };
    try {
      if (t.setup) t.setup(cwd);
      const args = ['run', t.prompt, '--json', ...(t.perm ? ['--permission', 'take_the_wheel'] : []), ...(t.skill ? ['--skill', t.skill] : [])];
      const t0 = Date.now();
      const r = await sh(bin, args, { env, cwd, ms: 180000 });
      let j = null;
      j = jsonDocument(r.out);
      const tools = {};
      for (const e of j?.events || []) if (/^tool_call_(completed|failed)$/.test(e.type)) tools[e.type.replace('tool_call_', '')] = (tools[e.type.replace('tool_call_', '')] || 0) + 1;
      const res = { text: String(j?.assistantText || ''), status: j?.status || (r.killed ? 'timed out' : `exit ${r.code}`) };
      const pass = Boolean(j?.ok) && t.check(res, cwd);
      results.push({ id, label: t.label, ok: pass, ms: Date.now() - t0, status: res.status, tools, text: hide(clip(res.text, 240)), error: hide(clip(j?.error || (j ? '' : firstLine(r.out)), 200)) });
    } catch (e) {
      results.push({ id, label: t.label, ok: false, error: hide(clip(e.message, 200)) });
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  }
  return { version, results };
}

// -----------------------------------------------------------------------------
// Perch CLI interactive TUI: keystrokes through tmux, screenshots from xterm on a virtual screen
// -----------------------------------------------------------------------------

// tmux key names the bot may send. Text is always sent literally (send-keys -l).
// tmux key names as a person reads them, for every label a judge or a person sees: "DC" is the Delete key,
// not the letters D and C (a second look once read it that way). The same map is in src/services/repro.js.
const KEY_NAMES = { Enter: 'Enter', Tab: 'Tab', BTab: 'Shift+Tab', Escape: 'Esc', Up: 'Up', Down: 'Down', Left: 'Left', Right: 'Right', BSpace: 'Backspace', DC: 'Delete', Home: 'Home', End: 'End', PageUp: 'Page Up', PageDown: 'Page Down', Space: 'Space', 'M-Enter': 'Alt+Enter' };
const keyName = (v) => KEY_NAMES[v] || (/^C-[a-z]$/.test(String(v)) ? `Ctrl+${String(v).slice(2).toUpperCase()}` : String(v));
const TUI_KEYS = new Set(['Enter', 'Tab', 'BTab', 'Escape', 'Up', 'Down', 'Left', 'Right', 'BSpace', 'DC', 'Home', 'End',
  'PageUp', 'PageDown', 'Space', 'C-c', 'C-d', 'C-l', 'C-r', 'C-a', 'C-e', 'C-k', 'C-u', 'C-w', 'C-o', 'C-t', 'C-p', 'C-n', 'C-j', 'M-Enter']);

/** Start Xvfb on a free display; resolves with { display, proc }. */
function startXvfb(w, h) {
  return new Promise((resolve, reject) => {
    const proc = spawn('Xvfb', ['-displayfd', '3', '-screen', '0', `${w}x${h}x24`, '-br', '-nolisten', 'tcp'], { detached: true, stdio: ['ignore', 'ignore', 'ignore', 'pipe'], env: { PATH: SYS_PATH } });
    let buf = '';
    const t = setTimeout(() => reject(new Error('Xvfb did not start')), 15000);
    proc.stdio[3].on('data', (d) => {
      buf += d;
      if (buf.includes('\n')) { clearTimeout(t); resolve({ display: `:${buf.trim()}`, proc }); }
    });
    proc.on('error', (e) => { clearTimeout(t); reject(e); });
  });
}

/** The biggest top-level window whose name matches, as an X window id. */
async function biggestWindow(display, match) {
  const r = await sh('xwininfo', ['-root', '-tree'], { env: { PATH: SYS_PATH, DISPLAY: display }, ms: 10000 });
  let best = null;
  for (const m of r.out.matchAll(/(0x[0-9a-f]+) "([^"]*)":.*?\s(\d+)x(\d+)\+/g)) {
    const area = Number(m[3]) * Number(m[4]);
    if (match.test(m[2]) && area > 20000 && (!best || area > best.area)) best = { id: m[1], area };
  }
  return best?.id || 'root';
}

const killGroup = (p) => { try { process.kill(-p.pid, 'SIGKILL'); } catch (e) { /* gone */ } };

const FONT = ['/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'].find(f => fs.existsSync(f));
// H.264 MP4 that Discord plays inline: even sizes, yuv420p, index at the front.
const MP4_OUT = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
const caption = (labelFile) => (labelFile && FONT
  ? `drawtext=fontfile=${FONT}:textfile=${labelFile}:reload=1:expansion=none:fontcolor=white:fontsize=20:box=1:boxcolor=0x000000B0:boxborderw=8:x=w-tw-14:y=h-th-14,`
  : '');

/** Record an X display to MP4 until stop() (max `maxSeconds`). labelFile, when given, is drawn in a corner and re-read every frame. */
function startRecording(display, w, h, file, { labelFile = null, fps = 10, maxSeconds = 120 } = {}) {
  const args = ['-loglevel', 'error', '-y', '-f', 'x11grab', '-draw_mouse', '0', '-framerate', String(fps), '-video_size', `${w}x${h}`, '-i', `${display}+0,0`,
    '-t', String(maxSeconds), '-vf', `${caption(labelFile)}scale=trunc(iw/2)*2:trunc(ih/2)*2`, ...MP4_OUT, file];
  const proc = spawn('ffmpeg', args, { detached: true, stdio: ['pipe', 'ignore', 'ignore'], env: { PATH: SYS_PATH } });
  proc.stdin.on('error', () => {});
  const done = new Promise(r => proc.on('close', r));
  return {
    async stop() {
      try { proc.stdin.write('q'); proc.stdin.end(); } catch (e) { /* already gone */ }
      const t = setTimeout(() => killGroup(proc), 15000);
      await done;
      clearTimeout(t);
      return fs.existsSync(file) && fs.statSync(file).size > 1000;
    }
  };
}

/** How long a video is and how much of it is a still picture (ffmpeg freezedetect), or null. */
async function videoMotion(file) {
  if (!fs.existsSync(file)) return null;
  const r = await sh('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-vf', 'freezedetect=n=0.003:d=1', '-map', '0:v:0', '-f', 'null', '-'], { ms: 120000 });
  const d = r.out.match(/Duration: (\d+):(\d+):([\d.]+)/);
  if (!d) return null;
  const seconds = Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]);
  const starts = [...r.out.matchAll(/freeze_start: ([\d.]+)/g)].map(m => Number(m[1]));
  const ends = [...r.out.matchAll(/freeze_end: ([\d.]+)/g)].map(m => Number(m[1]));
  let still = 0;
  starts.forEach((st, i) => { still += (ends[i] ?? seconds) - st; });
  return { seconds, still: Math.min(seconds, still), segments: starts.length, freezes: starts.map((st, i) => [st, ends[i] ?? seconds]), firstStill: starts.length && starts[0] < 0.3 ? (ends[0] ?? seconds) : 0 };
}

/** Drops the first `seconds` of a video, in place (re-encoded, so it starts on a clean frame). */
async function trimStart(file, seconds) {
  const tmp = `${file}.trim.mp4`;
  const r = await sh('ffmpeg', ['-loglevel', 'error', '-y', '-ss', seconds.toFixed(2), '-i', file, ...MP4_OUT, tmp], { ms: 180000 });
  if (r.code === 0 && fs.existsSync(tmp) && fs.statSync(tmp).size > 1000) { fs.renameSync(tmp, file); return true; }
  fs.rmSync(tmp, { force: true });
  return false;
}

/** Every pause longer than `keep` seconds is cut down to `keep` (enough to read the screen); every change stays. */
async function squeezeStill(file, freezes, keep = 1.5) {
  const drop = (freezes || []).filter(([a, b]) => b - a > keep + 0.5).map(([a, b]) => `between(t,${(a + keep).toFixed(2)},${b.toFixed(2)})`);
  if (!drop.length) return false;
  const tmp = `${file}.sq.mp4`;
  const r = await sh('ffmpeg', ['-loglevel', 'error', '-y', '-i', file, '-vf', `select='not(${drop.join('+')})',setpts=N/FRAME_RATE/TB`, ...MP4_OUT, tmp], { ms: 180000 });
  if (r.code === 0 && fs.existsSync(tmp) && fs.statSync(tmp).size > 1000) { fs.renameSync(tmp, file); return true; }
  fs.rmSync(tmp, { force: true });
  return false;
}

/**
 * After a recording: cut the start that shows nothing (to `cutTo` seconds, or a still opening keeping
 * 0.7 s of it), optionally cut long pauses to 1.5 s (an AI agent thinks for seconds between steps), and say
 * whether anything happened at all: one unchanging picture is not worth sending.
 */
async function tidyVideo(file, { cutTo = null, squeeze = false } = {}) {
  let m = await videoMotion(file);
  if (!m) return { still: false, cut: 0 };
  const before = m.seconds;
  const cut = cutTo != null ? cutTo : (m.firstStill > 2 ? m.firstStill - 0.7 : 0);
  const done = cut > 1 && cut < m.seconds - 1 && await trimStart(file, cut);
  if (done) m = (await videoMotion(file)) || m;
  const squeezed = squeeze && await squeezeStill(file, m.freezes);
  if (squeezed) m = (await videoMotion(file)) || m;
  return { seconds: Math.round(m.seconds * 10) / 10, recorded: Math.round(before * 10) / 10, cut: done ? Math.round(cut * 10) / 10 : 0, squeezed: Boolean(squeezed), still: m.seconds > 0 && m.segments <= 1 && m.still / m.seconds > 0.9 };
}

/** Write the corner caption atomically (ffmpeg re-reads it every frame). */
function setLabel(file, text) {
  if (!file) return;
  fs.writeFileSync(`${file}.tmp`, String(text).replace(/[^\x20-\x7e]/g, '?').slice(0, 60));
  fs.renameSync(`${file}.tmp`, file);
}

/**
 * Plain text of a coloured tmux capture where every line with text on a background colour (a menu's
 * highlighted item) starts with "▸ ", so the AI reading the screen knows what is selected.
 */
function markSelected(raw) {
  return String(raw).split('\n').map((line) => {
    let bg = false, hit = '';
    const re = /\x1b\[([0-9;]*)m|(\x1b\[[0-9;?]*[A-Za-z])|([^\x1b]+)/g;
    let m;
    while ((m = re.exec(line))) {
      if (m[1] !== undefined) {
        const codes = m[1] === '' ? [0] : m[1].split(';').map(Number);
        for (let i = 0; i < codes.length; i++) {
          const c = codes[i];
          if (c === 0 || c === 49 || c === 27) bg = false;
          else if (c === 7 || (c >= 40 && c <= 47) || (c >= 100 && c <= 107)) bg = true;
          else if (c === 48) { bg = true; i += codes[i + 1] === 5 ? 2 : 4; }
          else if (c === 38 || c === 58) i += codes[i + 1] === 5 ? 2 : 4;
        }
      } else if (m[3] && bg) hit += m[3];
    }
    const plain = line.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/\x1b[()][A-Za-z0-9]/g, '');
    return /[A-Za-z]{2,}/.test(hit) ? `▸ ${plain.replace(/^ /, '')}` : plain;
  }).join('\n');
}

/**
 * A replay's steps, in order. Signed in, a step the guard refuses ends the replay and is reported
 * ({ step, why }): the keys after it were planned for a screen that never came, and the bot must not
 * read the result as if it had been pressed. Also notes the step perch ended after, if it did.
 * step(st) presses one (false when it didn't), refusal() says why the guard stopped the last one, exited() whether perch is gone.
 */
async function replaySteps(steps, { step, refusal, exited }) {
  const refused = [];
  let exitStep = null;
  for (const [i, st] of steps.entries()) {
    if (!(await step(st)) && refusal()) { refused.push({ step: i, why: clip(refusal(), 160) }); break; }
    if (exitStep === null && await exited()) exitStep = i;
  }
  return { refused, exitStep };
}

async function tuiJob(job, outDir) {
  const available = nodeMajors();
  const version = job.version && job.version !== 'latest' ? job.version : await latestCli();
  if (!CLI_VERSION.test(version)) throw new Error('bad version');
  const major = available.includes(Number(job.node)) ? Number(job.node) : 22;
  const cols = clamp(job.cols || 120, 40, 220);
  const rows = clamp(job.rows || 35, 12, 70);
  // A recording of the report's own command, typed into a shell the way a member runs it. The line is built
  // here from plain words only (no shell character can get in), and nothing else is typed into that shell.
  const command = Array.isArray(job.command) ? job.command.map(String) : null;
  if (command && (!command.length || command.length > 8 || !command.every(a => /^[\w@./:=+-]{1,80}$/.test(a)))) return { ok: false, error: 'the command must be plain words' };
  // After it, the runner's own fixed line shows how it ended ("exit code: 2" is often the bug itself).
  const steps = command
    ? [{ type: 'text', value: ['perch', ...command].join(' ') }, { type: 'key', value: 'Enter', settleMs: clamp(job.settleMs || 5000, 1000, 8000) },
      { type: 'text', value: 'echo "exit code: $?"' }, { type: 'key', value: 'Enter', settleMs: 900 }]
    : (Array.isArray(job.steps) ? job.steps : []).slice(0, 16);
  // The terminal window fits the biggest size the steps resize to.
  let maxC = cols, maxR = rows;
  for (const st of steps) if (st.type === 'resize') { const [c, r] = String(st.value).split('x').map(Number); maxC = Math.max(maxC, clamp(c, 40, 220)); maxR = Math.max(maxR, clamp(r, 12, 70)); }
  // The CLI agent may resize anywhere: room for a big terminal.
  if (job.interactive) { maxC = Math.max(maxC, 180); maxR = Math.max(maxR, 50); }

  // Signed-in runs use the staff account saved by scripts/perch_login.sh (one at a time: see HANDLERS).
  const authDir = path.join(CACHE, 'perch-auth');
  if (job.signedIn) {
    let saved = false;
    try { saved = fs.readdirSync(authDir).length > 0; } catch (e) { saved = false; }
    if (!saved) return { ok: false, error: 'the sandbox is not signed in to Perch (run scripts/perch_login.sh start)' };
  }
  const { bin, install } = await cliInstall(version, major);
  if (install.code !== 0) return { ok: false, error: `npm install perchai-cli@${version} failed: ${install.err}` };
  const home = freshHome('tui');
  const env = { ...cliEnv(major, home), TERM: 'xterm-256color', COLORTERM: 'truecolor', LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' };
  delete env.CI;
  delete env.NO_COLOR;
  if (job.signedIn) env.PERCH_CLI_AUTH_DIR = authDir;
  const sock = path.join(home, 'tmux.sock');
  const tmux = (...args) => sh('tmux', ['-S', sock, ...args], { env, cwd: path.join(home, 'work'), ms: 15000 });
  // The tmux server leaves its process group, so a stopped job kills it by its socket.
  onAbort(() => rawSpawn('tmux', ['-S', sock, 'kill-server'], { env, stdio: 'ignore', detached: true }).on('error', () => {}).unref());
  const screenW = maxC * 10 + 40, screenH = maxR * 20 + 40;
  const x = await startXvfb(screenW, screenH);
  let term = null;
  let rec = null;
  const labelFile = job.record ? path.join(home, 'label.txt') : null;
  const frames = [];
  let shotN = 0;
  let video = false;
  let videoInfo = null;
  let recAt = 0, firstStepAt = 0;
  try {
    // Optional arguments (perch skills, perch --help...): plain words only, so the shell tmux uses can't be steered.
    const args = (Array.isArray(job.args) ? job.args : []).map(String).filter(a => /^[\w@./:=+-]{1,80}$/.test(a)).slice(0, 8);
    if (command) {
      // "perch" on the shell's PATH, as after a global install; a plain prompt.
      fs.mkdirSync(path.join(home, 'bin'), { recursive: true });
      fs.symlinkSync(bin, path.join(home, 'bin', 'perch'));
      env.PATH = `${path.join(home, 'bin')}:${env.PATH}`;
      env.PS1 = '$ ';
      delete env.ENV;
    }
    await tmux('-f', '/dev/null', 'new-session', '-d', '-s', 'p', '-x', String(cols), '-y', String(rows), command ? 'sh' : [bin, ...args].join(' '));
    await tmux('set-option', '-g', 'status', 'off');
    await tmux('set-option', '-t', 'p', 'remain-on-exit', 'on');
    term = spawn('xterm', ['-display', x.display, '-T', 'perch-tui', '-geometry', `${cols}x${rows}+0+0`, '-fa', 'DejaVu Sans Mono', '-fs', '11',
      '-bg', '#1e1e1e', '-fg', '#e6e6e6', '-xrm', 'XTerm*cursorBlink: false', '-e', 'tmux', '-S', sock, 'attach', '-t', 'p'], { env: { ...env, DISPLAY: x.display }, detached: true, stdio: 'ignore' });
    if (job.record) {
      setLabel(labelFile, 'perch starting');
      rec = startRecording(x.display, screenW, screenH, path.join(outDir, 'tui-replay.mp4'), { labelFile, maxSeconds: 240 });
      recAt = Date.now();
    }
    await sleep(clamp(job.startMs || 6000, 2000, 20000));
    const xenv = { PATH: SYS_PATH, DISPLAY: x.display };
    const wid = await biggestWindow(x.display, /perch-tui/i);
    const paneSize = async () => (await tmux('display-message', '-p', '-t', 'p', '#{window_width}x#{window_height}')).out.trim();
    let resized = false;
    // Signed in, the screen can show the account's email: never in the text sent back.
    const hide = (t) => (job.signedIn ? t.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '<email hidden>') : t);
    const tidy = (t) => hide(t).split('\n').map(l => l.replace(/\s+$/, '')).join('\n').replace(/\n{3,}/g, '\n\n').trim();
    const capture = async (label) => {
      // With colours (-e): a menu's highlighted line is drawn on a background colour, which plain text loses.
      const pane = await tmux('capture-pane', '-p', '-e', '-t', 'p');
      const screen = tidy(markSelected(pane.out));
      // What scrolled off the top: resize bugs leave old copies of the screen up there.
      const above = await tmux('capture-pane', '-p', '-t', 'p', '-S', '-300', '-E', '-1');
      const scrollback = tidy(above.out);
      let shot = null;
      // The same screen as the last picture: reuse that file instead of sending the same image again.
      const prev = frames.findLast(f => f.shot);
      if (prev && prev.screen === screen.slice(0, 5000) && prev.scrollback === scrollback.slice(-4000)) shot = prev.shot;
      else if (shotN < (job.interactive ? 20 : 8)) {
        shotN += 1;
        shot = `tui-${shotN}.png`;
        await sh('import', ['-display', x.display, '-window', wid, path.join(outDir, shot)], { env: { PATH: SYS_PATH }, ms: 20000 });
        if (!fs.existsSync(path.join(outDir, shot))) shot = null;
      }
      frames.push({ label: clip(label, 80), screen: screen.slice(0, 5000), scrollback: scrollback.slice(-4000), shot });
    };
    await capture('start');
    firstStepAt = Date.now();
    // Signed in, the runner enforces what may reach the input line itself (repro/signedInGuard.js),
    // whatever the bot sends: replayed steps and the CLI agent's alike.
    const guard = job.signedIn ? signedInGuard.createGuard() : null;
    let refusal = ''; // why the guard stopped the last step ('' when it didn't)
    // One step (text, key, resize or wait); false when it isn't one the sandbox knows (or, signed in, may not send).
    const doStep = async (st) => {
      if (st.type === 'text') st = { ...st, value: String(st.value ?? '').replace(/[\x00-\x1f\x7f]/g, '').slice(0, 300).repeat(clamp(st.repeat || 1, 1, 10)).slice(0, 2000), repeat: 1 };
      const v = String(st.value ?? '');
      refusal = guard ? guard.check(st) : '';
      if (refusal) return false;
      if (guard) guard.commit(st);
      let label = '';
      if (st.type !== 'wait') setLabel(labelFile, st.type === 'text' ? `typing: ${v}` : st.type === 'key' ? `key: ${keyName(v)}${(st.repeat || 1) > 1 ? ` x${st.repeat}` : ''}` : `resize: ${v}`);
      if (st.type === 'text' && v) { const n = clamp(st.repeat || 1, 1, 10); await tmux('send-keys', '-t', 'p', '-l', '--', v); label = `typed "${v.slice(0, 60)}"${n > 1 ? ` ×${n}` : ''}`; }
      else if (st.type === 'key' && TUI_KEYS.has(v)) { const n = clamp(st.repeat || 1, 1, 10); for (let i = 0; i < n; i++) { await tmux('send-keys', '-t', 'p', v); await sleep(120); } label = n > 1 ? `${keyName(v)} ×${n}` : keyName(v); }
      else if (st.type === 'resize' && /^\d{2,3}x\d{2}$/.test(v)) {
        // Resize the terminal window itself, like a user dragging its edge: the app gets SIGWINCH and
        // tmux reflows its lines the way Windows Terminal or iTerm2 do.
        const c = clamp(v.split('x')[0], 40, 220), r = clamp(v.split('x')[1], 12, 70);
        if (wid !== 'root') await sh('xdotool', ['windowsize', '--usehints', wid, String(c), String(r)], { env: xenv, ms: 10000 });
        await sleep(400);
        if (await paneSize() !== `${c}x${r}`) await tmux('resize-window', '-t', 'p', '-x', String(c), '-y', String(r));
        resized = true;
        label = `resized to ${c}x${r}`;
      }
      else if (st.type === 'wait') { await sleep(clamp(v, 200, 15000)); if (st.capture) await capture(`waited ${clamp(v, 200, 15000)} ms`); return true; }
      else return false;
      await sleep(clamp(st.settleMs || 900, 300, 8000));
      if (st.capture !== false) await capture(label);
      return true;
    };
    const exitedNow = async () => {
      // pane_dead_signal too: a crash by signal has no exit status, and hiding it reads as a clean exit.
      const d = (await tmux('display-message', '-p', '-t', 'p', '#{pane_dead}|#{pane_dead_status}|#{pane_dead_signal}')).out.trim().split('|');
      return d[0] === '1' ? { code: /^\d+$/.test(d[1] || '') ? Number(d[1]) : null, signal: /^\d+$/.test(d[2] || '') ? Number(d[2]) : null } : null;
    };
    let refused = [];
    let exitStep = null; // the step perch ended after (its code is read at the end)
    if (job.interactive && /^[a-z0-9-]{6,40}$/.test(String(job.id || ''))) {
      // The CLI agent: one step per command file from the bot, the screen back after each one.
      const writeObs = async (n, note = '') => {
        const f = frames.at(-1) || {};
        writeAtomic(path.join(JOBS, `${job.id}.obs-${n}.json`), JSON.stringify({ n, label: f.label || '', screen: f.screen || '', scrollback: String(f.scrollback || '').slice(-1500), shot: f.shot || null, note, exited: await exitedNow(), size: await paneSize() }));
      };
      await writeObs(0);
      for (let n = 1; n <= 30 && !aborted(); n++) {
        const cmdFile = path.join(JOBS, `${job.id}.cmd-${n}.json`);
        let cmd = null;
        for (let w = 0; w < 600 && !cmd && !aborted(); w++) { // up to 3 minutes for the bot's next move
          try { const st = fs.lstatSync(cmdFile); if (st.isFile() && st.size < 4096) cmd = JSON.parse(fs.readFileSync(cmdFile, 'utf8')); } catch (e) { /* not yet */ }
          if (!cmd) await sleep(300);
        }
        fs.rmSync(cmdFile, { force: true });
        if (!cmd || cmd.action === 'end') break;
        const st = cmd.step && typeof cmd.step === 'object' ? { ...cmd.step, capture: true } : {};
        const ok = await doStep(st).catch(() => false);
        await writeObs(n, ok ? '' : 'that step was not understood: nothing was pressed');
      }
    } else {
      ({ refused, exitStep } = await replaySteps(steps, { step: doStep, refusal: () => refusal, exited: exitedNow }));
    }
    if (rec) {
      setLabel(labelFile, 'end of replay');
      await sleep(1500);
      video = await rec.stop();
      rec = null;
      // perch takes ~6 s to start (an empty terminal, then the welcome screen): the video starts 1 s before
      // the first step instead, unless perch never drew anything (then the start is the bug). When the steps
      // changed nothing on the screen, the start is kept: perch drawing it is what the video can show.
      const changed = new Set(frames.map(f => `${f.screen}\u0000${f.scrollback}`)).size > 1;
      if (video) videoInfo = await tidyVideo(path.join(outDir, 'tui-replay.mp4'), { cutTo: !frames[0]?.screen ? 0 : changed ? Math.max(0, (firstStepAt - recAt) / 1000 - 1) : null, squeeze: Boolean(job.interactive) });
      // Typing a few letters changes too few pixels for the motion check: a screen whose text changed moved.
      if (videoInfo?.still && changed) videoInfo.still = false;
    }
    if (resized) {
      // Resize bugs leave old copies above the screen: one more picture, scrolled up so the last
      // non-blank line above the screen sits mid-way (blank rows from a taller size are skipped).
      const raw = (await tmux('capture-pane', '-p', '-t', 'p', '-S', '-300', '-E', '-1')).out.replace(/\n$/, '').split('\n');
      let blank = 0;
      for (let i = raw.length - 1; i >= 0 && !raw[i].trim(); i--) blank += 1;
      const up = Math.min(raw.length, blank + Math.floor(rows / 2));
      await tmux('copy-mode', '-t', 'p');
      if (up > 0) await tmux('send-keys', '-t', 'p', '-X', '-N', String(up), 'scroll-up');
      await sleep(600);
      await capture('scrolled up after the resizes');
      await tmux('send-keys', '-t', 'p', '-X', 'cancel');
    }
    // perch closes its terminal (the pane is dead) a moment before the process itself ends, and only then
    // does tmux know the exit status: wait for it (5 s at most) instead of reading "no status" as a crash.
    const deadNow = async () => (await tmux('display-message', '-p', '-t', 'p', '#{pane_dead}|#{pane_dead_status}|#{pane_dead_signal}')).out.trim().split('|');
    let dead = await deadNow();
    for (let i = 0; i < 20 && dead[0] === '1' && !/^\d+$/.test(dead[1] || '') && !/^\d+$/.test(dead[2] || ''); i++) { await sleep(250); dead = await deadNow(); }
    const exitCode = /^\d+$/.test(dead[1] || '') ? Number(dead[1]) : null;
    const exitSignal = /^\d+$/.test(dead[2] || '') ? Number(dead[2]) : null;
    return { ok: true, version, node: major, size: `${cols}x${rows}`, frames, video: video ? 'tui-replay.mp4' : null, videoInfo, exited: dead[0] === '1' ? { code: exitCode, ...(exitSignal === null ? {} : { signal: exitSignal }), ...(exitStep === null ? {} : { step: exitStep }) } : null, ...(refused.length ? { refused } : {}) };
  } finally {
    if (rec) await rec.stop();
    await tmux('kill-server').catch(() => {});
    if (term) killGroup(term);
    killGroup(x.proc);
    await sleep(300);
    fs.rmSync(home, { recursive: true, force: true });
  }
}

// -----------------------------------------------------------------------------
// Perch Terminal (Linux build)
// -----------------------------------------------------------------------------

/** Download and unpack the current Linux .deb once per release. */
function desktopBuild() {
  return withLock('desktop', desktopBuildNow);
}

async function desktopBuildNow() {
  const head = await fetch(DESKTOP_URL, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(20000) });
  if (!head.ok) return { error: `the Linux download returns ${head.status}` };
  const sig = `${head.headers.get('etag') || ''}|${head.headers.get('last-modified') || ''}|${head.headers.get('content-length') || ''}`;
  const key = crypto.createHash('sha1').update(sig).digest('hex').slice(0, 12);
  const base = path.join(CACHE, 'desktop');
  const dir = path.join(base, key);
  const okFile = path.join(dir, '.ok');
  if (!fs.existsSync(okFile)) {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const deb = path.join(dir, 'app.deb');
    const t0 = Date.now();
    const r = await fetch(DESKTOP_URL, { redirect: 'follow', signal: AbortSignal.timeout(900000) });
    if (!r.ok || !r.body) return { error: `the Linux download returns ${r.status}` };
    await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(deb));
    const downloadMs = Date.now() - t0;
    const version = (await sh('dpkg-deb', ['-f', deb, 'Version'], { ms: 30000 })).out.trim();
    const x = await sh('dpkg-deb', ['-x', deb, path.join(dir, 'root')], { ms: 600000 });
    const size = fs.statSync(deb).size;
    fs.rmSync(deb, { force: true });
    if (x.code !== 0) return { error: `could not unpack the .deb: ${clip(firstLine(x.out), 120)}` };
    fs.writeFileSync(okFile, JSON.stringify({ version, size, modified: head.headers.get('last-modified') || '', downloadMs }));
    if ([...active.values()].filter(t => t === 'desktop' || t === 'app').length <= 1) prune(base, 2);
  }
  const meta = JSON.parse(fs.readFileSync(okFile, 'utf8'));
  const apps = path.join(dir, 'root', 'usr', 'share', 'applications');
  const entry = fs.readdirSync(apps).find(f => f.endsWith('.desktop'));
  const exec = (fs.readFileSync(path.join(apps, entry), 'utf8').match(/^Exec=(.+)$/m) || [])[1] || '';
  const m = exec.match(/^"([^"]+)"|^(\S+)/);
  const exe = m ? path.join(dir, 'root', m[1] || m[2]) : '';
  if (!exe || !fs.existsSync(exe)) return { error: 'no app executable in the .deb' };
  return { ...meta, exe };
}

async function imageSpread(file) {
  const r = await sh('convert', [file, '-colorspace', 'Gray', '-format', '%[fx:standard_deviation]', 'info:'], { ms: 30000 });
  const v = Number.parseFloat(r.out);
  return Number.isFinite(v) ? v : null;
}

const APP_NOISE = /dbus|bus\.cc|Failed to connect to the bus|gpu|viz|GLES|EGL|libva|vaapi|ALSA|pulse|Fontconfig|gtk|atk|xdg|libnotify|autofill|sandbox|DevTools|Electron Security Warning|NODE_TLS/i;

/**
 * Perch Terminal's own log: JSON lines in <userData>/desktop-runtime.log ("Perch AI Desktop" under the
 * app-data folder): renderer crashes, pages that failed to load, console errors, MCP server failures.
 */
function readRuntimeLog(file) {
  let text = '';
  try { text = fs.readFileSync(file, 'utf8').slice(-400000); } catch (e) { return null; }
  const events = text.split('\n').map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(e => e && typeof e.kind === 'string');
  const counts = {};
  for (const e of events) counts[e.kind] = (counts[e.kind] || 0) + 1;
  const notable = [];
  for (const e of events) {
    if (e.kind === 'render-process-gone') notable.push(`the app's window process died: ${e.reason} (exit ${e.exitCode})`);
    else if (e.kind === 'did-fail-load') notable.push(`the app's page failed to load: ${e.errorDescription || '?'} (${e.errorCode})${e.retried ? ', after a retry' : ''}`);
    else if (e.kind === 'perch-mcp-server-start-failed') notable.push(`Perch's MCP server failed to start: ${e.error}`);
    else if (e.kind === 'renderer-console' && Number(e.level) >= 3) notable.push(`console error: ${e.message}`);
  }
  return { counts, notable: [...new Set(notable.map(n => clip(n, 220)))].slice(0, 6) };
}

async function desktopJob(job, outDir) {
  const b = await desktopBuild();
  if (b.error) return { ok: false, error: b.error };
  const seconds = clamp(job.seconds || 25, 12, 60);
  const home = freshHome('desk');
  const script = path.join(home, 'run.sh');
  fs.writeFileSync(script, [
    '#!/bin/sh',
    // Optional video of the whole launch; -t makes ffmpeg stop and finish the file on its own.
    job.record ? `ffmpeg -loglevel error -y -f x11grab -draw_mouse 0 -framerate 8 -video_size 1440x900 -i "$DISPLAY+0,0" -t ${seconds + 1} -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" ${MP4_OUT.join(' ')} "$OUT/desktop-launch.mp4" & rec=$!` : 'rec=',
    '"$APP" --no-sandbox --disable-gpu --disable-dev-shm-usage > "$HOME/app.log" 2>&1 &',
    'pid=$!',
    // Capture the app's own window when there is one, else the whole screen.
    String.raw`win() { xwininfo -root -tree 2>/dev/null | awk 'tolower($0) ~ /"perch/ && match($0, /[0-9]+x[0-9]+\+/) { split(substr($0, RSTART, RLENGTH - 1), d, "x"); if (d[1] * d[2] > best) { best = d[1] * d[2]; id = $1 } } END { if (best > 60000) print id }'; }`,
    'sleep 8',
    'w=$(win); import -window "${w:-root}" "$OUT/desktop-1.png" 2>/dev/null',
    `sleep ${seconds - 8}`,
    'xwininfo -root -tree > "$HOME/windows.txt" 2>/dev/null',
    'w=$(win); import -window "${w:-root}" "$OUT/desktop-2.png" 2>/dev/null',
    '[ -n "$rec" ] && wait $rec',
    'if kill -0 $pid 2>/dev/null; then echo PERCH_ALIVE; kill $pid; sleep 3; kill -9 $pid 2>/dev/null; else wait $pid; echo "PERCH_EXIT $?"; fi',
    ''
  ].join('\n'));
  const env = {
    PATH: SYS_PATH,
    HOME: home,
    APP: b.exe,
    OUT: outDir,
    LANG: 'en_US.UTF-8',
    XDG_CONFIG_HOME: path.join(home, '.config'),
    XDG_CACHE_HOME: path.join(home, '.cache'),
    XDG_DATA_HOME: path.join(home, '.local', 'share'),
    ELECTRON_ENABLE_LOGGING: '1',
    NO_AT_BRIDGE: '1'
  };
  // Its own virtual screen: Xvfb -displayfd picks a free display atomically, so parallel runs never collide.
  const x = await startXvfb(1440, 900);
  let r;
  try {
    r = await sh('sh', [script], { env: { ...env, DISPLAY: x.display }, cwd: home, ms: (seconds + 60) * 1000 });
  } finally {
    killGroup(x.proc);
  }
  const alive = /PERCH_ALIVE/.test(r.out);
  const exit = (r.out.match(/PERCH_EXIT (\d+)/) || [])[1];
  let log = '';
  try { log = fs.readFileSync(path.join(home, 'app.log'), 'utf8').slice(0, 400000); } catch (e) { /* no log */ }
  let windows = [];
  try {
    windows = [...fs.readFileSync(path.join(home, 'windows.txt'), 'utf8').matchAll(/0x[0-9a-f]+ "([^"]+)": \("([^"]*)" "([^"]*)"\)\s+(\d+)x(\d+)/g)]
      .filter(w => Number(w[4]) >= 300 && Number(w[5]) >= 200)
      .map(w => ({ title: clip(w[1], 80), size: `${w[4]}x${w[5]}` }));
  } catch (e) { /* no windows file */ }
  windows = windows.filter((w, i, a) => a.findIndex(x => x.title === w.title) === i).slice(0, 4);
  const errors = [...new Set(log.split('\n').map(l => l.trim())
    .filter(l => /\b(error|fatal|uncaught|exception|crash|cannot|failed)\b/i.test(l) && !APP_NOISE.test(l))
    .map(l => clip(l.replace(/^\[[^\]]*\]\s*/, ''), 200)))].slice(0, 5);
  const shot1 = path.join(outDir, 'desktop-1.png');
  const shot2 = path.join(outDir, 'desktop-2.png');
  // Nothing changed between the two captures: keep only the later one.
  if (fs.existsSync(shot1) && fs.existsSync(shot2) && fs.readFileSync(shot1).equals(fs.readFileSync(shot2))) fs.rmSync(shot1);
  const shots = ['desktop-1.png', 'desktop-2.png'].filter(f => fs.existsSync(path.join(outDir, f)));
  const spread = shots.includes('desktop-2.png') ? await imageSpread(path.join(outDir, 'desktop-2.png')) : null;
  const runtime = readRuntimeLog(path.join(home, '.config', 'Perch AI Desktop', 'desktop-runtime.log'));
  fs.rmSync(home, { recursive: true, force: true });
  // The launch video: cut the seconds before the window draws anything, and say if nothing ever moved.
  const dVideo = path.join(outDir, 'desktop-launch.mp4');
  const videoInfo = fs.existsSync(dVideo) && fs.statSync(dVideo).size > 1000 ? await tidyVideo(dVideo) : null;
  return {
    ok: true,
    version: b.version,
    size: b.size,
    seconds,
    alive,
    exit: exit != null ? Number(exit) : null,
    windows,
    blank: spread != null && spread < 0.01,
    errors,
    runtime,
    shots,
    video: videoInfo ? 'desktop-launch.mp4' : null,
    videoInfo,
    timedOut: r.killed
  };
}

// -----------------------------------------------------------------------------
// Website (headless Chromium over the DevTools protocol)
// -----------------------------------------------------------------------------

function cdpConnect(url, { commandMs = 30000 } = {}) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    let seq = 0;
    let opened = false;
    const pending = new Map();
    const listeners = [];
    // Chromium or the app dying must not hold the job's slot: every command still waiting is rejected at once.
    const drop = (why) => {
      for (const [id, p] of pending) { clearTimeout(p.timer); p.rej(new Error(why)); pending.delete(id); }
    };
    ws.onopen = () => {
      opened = true;
      resolve({
        send: (method, params = {}) => new Promise((res, rej) => {
          if (ws.readyState !== 1) { rej(new Error('the DevTools socket is not open')); return; }
          const id = ++seq;
          const timer = setTimeout(() => { if (pending.delete(id)) rej(new Error(`${method}: no answer in ${Math.round(commandMs / 1000)} s`)); }, commandMs);
          timer.unref?.();
          pending.set(id, { res, rej, timer });
          try { ws.send(JSON.stringify({ id, method, params })); } catch (e) { clearTimeout(timer); pending.delete(id); rej(e); }
        }),
        on: (fn) => listeners.push(fn),
        close: () => { try { ws.close(); } catch (e) { /* closed */ } drop('the DevTools socket closed')
        }
      });
    };
    ws.onerror = () => { if (!opened) reject(new Error('DevTools connection failed')); else drop('the DevTools socket errored'); };
    ws.onclose = () => drop('the DevTools socket closed');
    ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch (e) { return; }
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        clearTimeout(p.timer);
        if (msg.error) p.rej(new Error(msg.error.message)); else p.res(msg.result);
      } else if (msg.method) {
        for (const fn of listeners) fn(msg);
      }
    };
  });
}

const VIEWPORTS = {
  desktop: { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false },
  mobile: { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }
};

/** Turn CDP screencast frames (JPEG + timestamp) into an MP4, each frame held until the next one. */
async function framesToMp4(frames, file) {
  if (frames.length < 2) return false;
  const dir = fs.mkdtempSync(path.join('/tmp', 'cast-'));
  try {
    const list = [];
    frames.forEach((f, i) => {
      const name = `f${String(i).padStart(4, '0')}.jpg`;
      fs.writeFileSync(path.join(dir, name), Buffer.from(f.data, 'base64'));
      const next = frames[i + 1] ? frames[i + 1].t : f.t + 1.5;
      list.push(`file '${name}'`, `duration ${Math.max(0.04, Math.min(10, next - f.t)).toFixed(3)}`);
    });
    list.push(`file 'f${String(frames.length - 1).padStart(4, '0')}.jpg'`);
    fs.writeFileSync(path.join(dir, 'list.txt'), list.join('\n'));
    const r = await sh('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'list.txt', '-vf', 'fps=10,scale=trunc(iw/2)*2:trunc(ih/2)*2', ...MP4_OUT, file], { cwd: dir, ms: 120000 });
    return r.code === 0 && fs.existsSync(file);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function webPage(cdp, url, viewport, file, { record = false } = {}) {
  const cast = [];
  const errors = [];
  const failed = [];
  let doc = null;
  let loaded = false;
  const types = new Set(['Document', 'XHR', 'Fetch', 'Script', 'Stylesheet']);
  const reqs = new Map();
  cdp.on((m) => {
    const p = m.params || {};
    if (m.method === 'Runtime.exceptionThrown') errors.push(clip(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text, 200));
    else if (m.method === 'Runtime.consoleAPICalled' && (p.type === 'error' || p.type === 'assert')) errors.push(clip((p.args || []).map(a => a.value ?? a.description ?? '').join(' '), 200));
    else if (m.method === 'Network.requestWillBeSent') reqs.set(p.requestId, { url: p.request?.url, type: p.type });
    else if (m.method === 'Network.responseReceived') {
      if (p.type === 'Document' && !doc) doc = { status: p.response.status, url: p.response.url };
      if (p.response.status >= 400 && types.has(p.type)) failed.push(`${p.response.status} ${clip(p.response.url, 120)}`);
    } else if (m.method === 'Network.loadingFailed' && !p.canceled) {
      const r = reqs.get(p.requestId);
      if (!r || types.has(r.type)) failed.push(`${p.errorText} ${clip(r?.url || '', 120)}`);
    } else if (m.method === 'Page.loadEventFired') loaded = true;
    else if (m.method === 'Page.screencastFrame') {
      if (cast.length < 600) cast.push({ data: p.data, t: p.metadata?.timestamp || Date.now() / 1000 });
      cdp.send('Page.screencastFrameAck', { sessionId: p.sessionId }).catch(() => {});
    }
  });
  const vp = VIEWPORTS[viewport] || VIEWPORTS.desktop;
  await cdp.send('Emulation.setDeviceMetricsOverride', vp);
  if (vp.mobile) await cdp.send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  if (record) await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 70, maxWidth: vp.width, maxHeight: vp.height }).catch(() => {});
  const t0 = Date.now();
  const nav = await cdp.send('Page.navigate', { url });
  if (nav.errorText) return { url, error: nav.errorText, ms: Date.now() - t0 };
  for (let i = 0; i < 300 && !loaded; i++) await sleep(100);
  const loadMs = Date.now() - t0;
  await sleep(4000); // single-page apps keep rendering after load
  const info = await cdp.send('Runtime.evaluate', {
    expression: 'JSON.stringify({ title: document.title, url: location.href, text: (document.body && document.body.innerText || "").replace(/\\s+/g, " ").slice(0, 300) })',
    returnByValue: true
  }).catch(() => null);
  let page = {};
  try { page = JSON.parse(info?.result?.value || '{}'); } catch (e) { /* page gone */ }
  const shot = await cdp.send('Page.captureScreenshot', { format: 'png' }).catch(() => null);
  if (shot?.data) fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
  let video = null;
  if (record) {
    await cdp.send('Page.stopScreencast').catch(() => {});
    const mp4 = file.replace(/\.png$/, '.mp4');
    if (await framesToMp4(cast, mp4)) video = path.basename(mp4);
  }
  // The page loading: a recording where it never changed is flagged (the bot then leaves it out).
  const videoInfo = video ? await tidyVideo(file.replace(/\.png$/, '.mp4')) : null;
  return {
    url,
    finalUrl: page.url || doc?.url || url,
    status: doc?.status || 0,
    loaded,
    loadMs,
    title: clip(page.title, 100),
    text: clip(page.text, 200),
    errors: [...new Set(errors.filter(Boolean))].slice(0, 6),
    failed: [...new Set(failed)].slice(0, 6),
    shot: shot?.data ? path.basename(file) : null,
    video,
    videoInfo
  };
}

/** The DevTools port Chromium picked for --remote-debugging-port=0, from DevToolsActivePort in its profile ('' if it never shows up). */
async function devToolsPort(prof, { tries = 100, waitMs = 150 } = {}) {
  for (let i = 0; i < tries && !aborted(); i++) {
    await sleep(waitMs);
    try { const port = fs.readFileSync(path.join(prof, 'DevToolsActivePort'), 'utf8').split('\n')[0].trim(); if (/^\d+$/.test(port)) return port; } catch (e) { /* not yet */ }
  }
  return '';
}

async function webJob(job, outDir) {
  const urls = (job.urls || []).filter((u) => {
    try { const p = new URL(u); return p.protocol === 'https:' && WEB_HOST.test(p.hostname); } catch (e) { return false; }
  }).slice(0, 3);
  if (!urls.length) urls.push('https://chat.perchai.app/');
  const viewport = job.viewport === 'mobile' ? 'mobile' : 'desktop';
  const prof = fs.mkdtempSync(path.join('/tmp', 'chrome-'));
  const chrome = spawn('chromium', [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-first-run',
    '--no-default-browser-check', '--disable-extensions', '--hide-scrollbars', '--mute-audio',
    '--remote-debugging-port=0', `--user-data-dir=${prof}`, '--window-size=1280,800', 'about:blank'
  ], { env: { PATH: SYS_PATH, HOME: prof }, detached: true, stdio: 'ignore' });
  const pages = [];
  let version = '';
  try {
    const port = await devToolsPort(prof);
    if (!port) throw new Error('Chromium did not start');
    version = (await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).Browser || '';
    for (const [i, url] of urls.entries()) {
      const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
      const cdp = await cdpConnect(target.webSocketDebuggerUrl);
      try {
        for (const d of ['Page', 'Runtime', 'Network', 'Log']) await cdp.send(`${d}.enable`);
        pages.push(await webPage(cdp, url, viewport, path.join(outDir, `web-${i + 1}.png`), { record: Boolean(job.record) && i === 0 }));
      } catch (e) {
        pages.push({ url, error: clip(e.message, 160) });
      } finally {
        cdp.close();
      }
    }
  } finally {
    try { process.kill(-chrome.pid, 'SIGKILL'); } catch (e) { /* gone */ }
    await sleep(300);
    fs.rmSync(prof, { recursive: true, force: true });
  }
  return { ok: true, browser: version, viewport, pages };
}

// -----------------------------------------------------------------------------
// Job loop
// -----------------------------------------------------------------------------

// -----------------------------------------------------------------------------
// App session: Perch Terminal (or Perch AI Web) driven step by step through the DevTools protocol.
// The bot's AI decides each action; this side only executes it and reports the screen as text
// (title, url, visible text, numbered interactive elements) plus a screenshot. No AI keys here.
// The bot writes <id>.cmd-<n>.json, this answers <id>.obs-<n>.json and <id>/app-<n>.png.
// -----------------------------------------------------------------------------

// Pages an automated test never goes to (money, account deletion, signing out).
const APP_BLOCKED = /billing|checkout|payment|stripe|paypal|alipay|subscribe|upgrade|pricing|\bpass=|delete.?account|logout|sign.?out|\/share\b|[?&/]share[=/]|export|api.?keys?|\/tokens?\b|\/security\b|settings\/account|(^|[./-])(pay|buy)([./-]|$)/i;
// Signed out, the public pricing page may be read and scrolled (reports about it are common): its plan
// buttons lead to sign-in or checkout, which stay blocked. Signed in, it stays off limits.
const PUBLIC_PRICING = /^https:\/\/(www\.)?perchai\.app\/pricing\/?([?#]|$)/i;
function appBlocked(url, signedIn, target) {
  // A web test never leaves the product: any http(s) page outside *.perchai.app is blocked (a sign-in
  // redirect to Google, a payment host, a lookalike). Unparseable or non-http(s) URLs are not blocked.
  if (target === 'web') {
    try {
      const u = new URL(url);
      if ((u.protocol === 'http:' || u.protocol === 'https:') && !/(^|\.)perchai\.app$/i.test(u.hostname)) return true;
    } catch (e) { /* not a URL: not blocked */ }
  }
  if (!url) return false;
  // Percent-encoding hides nothing: /%62illing is /billing.
  let decoded = url;
  try { decoded = decodeURIComponent(url); } catch (e) { /* malformed encoding: test the raw one */ }
  if (!APP_BLOCKED.test(url) && !APP_BLOCKED.test(decoded)) return false;
  return signedIn || !(PUBLIC_PRICING.test(url) || PUBLIC_PRICING.test(decoded));
}
// Signed in, a click on one of these (by the element's label) is refused before it happens: sharing,
// exporting, keys, the account and money stay out of a test whatever the agent was told.
const APP_RISKY_CLICK = /\b(share|sharing|export|download (all|my|your) (data|chats)|api.?keys?|tokens?|delete|remove|billing|upgrade|subscribe|pricing|pay|purchase|buy|log ?out|sign ?out|invite|publish|make public|transfer|password|security|account)\b/i;
// Purchase buttons are refused in every session, signed in or not: nothing a test does may spend money.
const APP_PURCHASE_CLICK = /\b(get (pro|ultra|max|plus|starter|team|enterprise)|start free|upgrade|subscribe|buy|purchase|pay|checkout|contact sales)\b/i;
function clickBlocked(label, signedIn) {
  if (!label) return '';
  if (APP_PURCHASE_CLICK.test(label)) return `blocked: tests never use "${clip(label, 60)}"`;
  if (signedIn && APP_RISKY_CLICK.test(label)) return `blocked: signed-in tests never use "${clip(label, 60)}"`;
  return '';
}

// Runs in the page: numbers what can be clicked or typed into, and reads what's on screen.
const SNAPSHOT_JS = `(() => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const st = getComputedStyle(el); return r.width > 2 && r.height > 2 && st.visibility !== 'hidden' && st.display !== 'none' && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth; };
  const sel = 'button, a[href], input:not([type=hidden]), textarea, select, [role=button], [role=link], [role=menuitem], [role=option], [role=tab], [role=checkbox], [role=switch], [role=combobox], [role=textbox], [contenteditable=true], [contenteditable=""]';
  const els = [...document.querySelectorAll(sel)].filter(vis).slice(0, 80);
  window.__perchEls = els;
  const clean = (t, n) => String(t || '').replace(/\\s+/g, ' ').trim().slice(0, n);
  // Text fields: their name and, separately, what is written in them (innerText never shows that).
  const isField = (el) => el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || /^(textbox|combobox)$/.test(el.getAttribute('role') || '');
  const label = (el) => clean(isField(el) ? (el.getAttribute('aria-label') || el.placeholder || el.getAttribute('data-placeholder') || el.title || el.name) : (el.getAttribute('aria-label') || el.innerText || el.value || el.title || el.getAttribute('alt') || el.name), 70);
  const value = (el) => (el.tagName === 'SELECT' ? (el.selectedOptions[0] || {}).text : el.isContentEditable ? el.innerText : el.value);
  const elements = els.map((el, i) => {
    const role = el.getAttribute('role') || (el.isContentEditable ? 'textbox' : el.tagName.toLowerCase()) + (el.type && el.tagName !== 'BUTTON' ? ':' + el.type : '');
    const state = [el.disabled || el.getAttribute('aria-disabled') === 'true' ? 'disabled' : '', el.checked || el.getAttribute('aria-checked') === 'true' ? 'checked' : '', el.getAttribute('aria-expanded') === 'true' ? 'expanded' : '', el.getAttribute('aria-selected') === 'true' ? 'selected' : '', document.activeElement === el ? 'focused' : ''].filter(Boolean).join(',');
    const v = isField(el) && el.type !== 'password' ? clean(value(el), 160) : '';
    return (i + 1) + '. ' + role + ': ' + (label(el) || '(no label)') + (state ? ' [' + state + ']' : '') + (isField(el) ? (v ? ' = "' + v + '"' : ' = (empty)') : '');
  });
  const overlay = [...document.querySelectorAll('[role=dialog], [role=alertdialog], [role=menu], [role=listbox], [aria-modal=true]')].filter(vis).map(e => e.innerText.replace(/\\s+/g, ' ').trim()).join(' | ').slice(0, 800);
  return JSON.stringify({ title: document.title, url: location.href, overlay, text: (document.body ? document.body.innerText : '').replace(/[ \\t]+/g, ' ').replace(/\\n{2,}/g, '\\n').trim().slice(0, 3000), elements });
})()`;

/**
 * One paused document request of a web test (CDP Fetch): a page appBlocked refuses fails before it loads
 * (BlockedByClient), anything else goes on. Every request gets one answer (an unanswered one hangs the page).
 * Returns the note for the agent ('' when it went on).
 */
async function answerPaused(cdp, params, signedIn) {
  const p = params || {};
  let blocked = true; // a URL that can't be checked is not opened
  try { blocked = appBlocked(String(p.request?.url || ''), signedIn, 'web'); } catch (e) { /* stays blocked */ }
  await cdp.send(blocked ? 'Fetch.failRequest' : 'Fetch.continueRequest', blocked ? { requestId: p.requestId, errorReason: 'BlockedByClient' } : { requestId: p.requestId }).catch(() => {});
  return blocked ? `blocked: tests never open ${clip(p.request?.url, 80)}` : '';
}

/**
 * What the agent sees of the page: never a blocked page's text or elements. On one, it goes back (or to the
 * start page when there is nowhere to go back to), and the page it is back on is read again; still blocked
 * after that, the observation is empty (blank: no screenshot either).
 */
async function safeSnapshot(cdp, { signedIn, target, startUrl, settleMs = 1500 }) {
  const read = async () => {
    const v = await cdp.send('Runtime.evaluate', { expression: SNAPSHOT_JS, returnByValue: true }).catch(() => null);
    try { return JSON.parse(v?.result?.value || '{}'); } catch (e) { return {}; } // page gone
  };
  let snap = await read();
  if (!appBlocked(snap.url, signedIn, target)) return { snap, note: '' };
  const note = `blocked: tests never open ${clip(snap.url, 80)}; went back`;
  const h = await cdp.send('Page.getNavigationHistory').catch(() => null);
  const prev = h && h.currentIndex > 0 ? (h.entries || [])[h.currentIndex - 1] : null;
  if (prev && /^https?:/i.test(prev.url || '') && !appBlocked(prev.url, signedIn, target)) await cdp.send('Page.navigateToHistoryEntry', { entryId: prev.id }).catch(() => {});
  else await cdp.send('Page.navigate', { url: startUrl }).catch(() => {});
  await sleep(settleMs);
  snap = await read();
  if (appBlocked(snap.url, signedIn, target)) {
    await cdp.send('Page.navigate', { url: startUrl }).catch(() => {});
    await sleep(settleMs);
    snap = await read();
  }
  return appBlocked(snap.url, signedIn, target) ? { snap: {}, note, blank: true } : { snap, note };
}

// Keys that press the focused element like a click (Enter, Space): its label goes through clickBlocked
// first. A text field's label is its name, not what was typed in it.
const ACTIVATING_KEY = /^(Enter|Space|Return)$/i;
const FOCUSED_LABEL_JS = `(() => {
  const el = document.activeElement;
  if (!el || el === document.body || el === document.documentElement) return '';
  const field = el.isContentEditable || el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(button|submit|reset|image|checkbox|radio)$/i.test(el.type || ''));
  const label = field ? (el.getAttribute('aria-label') || el.title || el.placeholder) : (el.getAttribute('aria-label') || el.innerText || el.value || el.title);
  return String(label || '').replace(/\\s+/g, ' ').trim().slice(0, 80);
})()`;
async function keyRefusal(cdp, combo, signedIn) {
  const name = String(combo || '').split('+').map(x => x.trim()).filter(Boolean).pop() || '';
  if (!ACTIVATING_KEY.test(name)) return '';
  const v = await cdp.send('Runtime.evaluate', { expression: FOCUSED_LABEL_JS, returnByValue: true }).catch(() => null);
  return clickBlocked(String(v?.result?.value || ''), signedIn);
}

const KEYS = { Enter: 13, Escape: 27, Tab: 9, Backspace: 8, Delete: 46, Space: 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, PageUp: 33, PageDown: 34, Home: 36, End: 35 };

async function pressKey(cdp, combo) {
  const parts = String(combo).split('+').map(x => x.trim()).filter(Boolean);
  const name = parts.pop();
  const mods = { Alt: 1, Control: 2, Ctrl: 2, Meta: 4, Cmd: 4, Shift: 8 };
  const modifiers = parts.reduce((m, p) => m | (mods[p] || 0), 0);
  const single = name.length === 1;
  const vk = KEYS[name] || (single ? name.toUpperCase().charCodeAt(0) : 0);
  if (!vk) throw new Error(`unknown key ${name}`);
  const key = name === 'Space' ? ' ' : name;
  const code = single ? (/[a-z]/i.test(name) ? `Key${name.toUpperCase()}` : `Digit${name}`) : name;
  const text = single && !modifiers ? name : name === 'Enter' ? '\r' : name === 'Space' ? ' ' : undefined;
  await cdp.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key, code, windowsVirtualKeyCode: vk, modifiers, ...(text ? { text } : {}) });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, modifiers });
}

/**
 * What one scroll attempt did, from the scroll position before and after: moved, or unmoved because
 * the page was already at its end (at_bottom/at_top), or unmoved in the middle (stuck).
 */
function scrollOutcome({ before, after, innerHeight, scrollHeight, direction }) {
  if (after !== before) return 'moved';
  if (direction === 'down' && Number.isFinite(before) && before + innerHeight >= scrollHeight - 2) return 'at_bottom';
  if (direction === 'up' && before === 0) return 'at_top';
  return 'stuck';
}

async function clickAt(cdp, x, y) {
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
  }
}

/** Center of element n from the last snapshot (scrolled into view), or null. */
async function elementCenter(cdp, n) {
  const r = await cdp.send('Runtime.evaluate', { returnByValue: true, expression: `(() => { const el = (window.__perchEls || [])[${Number(n) - 1}]; if (!el) return null; el.scrollIntoView({ block: 'center', inline: 'center' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()` });
  return r?.result?.value || null;
}

/**
 * The test account's Perch Terminal / Web session, made from the CLI's own sign-in (the CLI is signed in
 * with the test account in /cache/perch-auth). Only the access token goes in: the refresh token is a dummy,
 * so the app can never rotate it and sign the CLI out; the cookie simply ends when the token does (~1 h).
 * Returns { cookies } or null (no CLI sign-in, or a token about to end).
 */
async function refreshCliSession(file, read) {
  const s = read();
  const t = Number(s?.expiresAt || 0);
  if (!s?.refreshToken || (t > 1e12 ? t : t * 1000) - Date.now() > 10 * 60000) return s;
  const appUrl = String(s.appUrl || 'https://app.perchai.app').replace(/\/+$/, '');
  const cfg = await (await fetch(`${appUrl}/api/perch-terminal/cli-auth/config`, { signal: AbortSignal.timeout(15000) })).json();
  // The CLI talks to its Supabase through the app's own proxy (supabaseUrl); the publishable key only works there.
  const base = String(cfg.supabaseUrl || '').replace(/\/+$/, '');
  if (!base || !cfg.supabaseAnonKey) return s;
  const r = await fetch(`${base}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST', headers: { apikey: cfg.supabaseAnonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: s.refreshToken }), signal: AbortSignal.timeout(15000)
  });
  if (!r.ok) return s;
  const d = await r.json();
  if (!d.access_token || !d.refresh_token) return s;
  const next = { ...s, accessToken: d.access_token, refreshToken: d.refresh_token, expiresAt: d.expires_at || Math.floor(Date.now() / 1000) + Number(d.expires_in || 3600), updatedAt: new Date().toISOString() };
  const tmp = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, file);
  return next;
}

async function cliSessionCookies() {
  const file = path.join(CACHE, 'perch-auth', 'cli-auth-session.json');
  const read = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return null; } };
  const left = (s) => { const t = Number(s?.expiresAt || 0); return (t > 1e12 ? t : t * 1000) - Date.now(); };
  let s = read();
  if (!s?.accessToken) return null;
  if (left(s) < 10 * 60000) {
    // Renewed the way the CLI renews itself (Supabase refresh with the public auth config of the app), and written
    // back to the CLI's own file, so the CLI keeps working with the new token.
    s = await withLock('perch-auth', () => refreshCliSession(file, read)).catch(() => read());
    if (!s?.accessToken || left(s) < 5 * 60000) return null;
  }
  let p;
  try { p = JSON.parse(Buffer.from(String(s.accessToken).split('.')[1], 'base64url').toString()); } catch (e) { return null; }
  const ref = new URL(p.iss).hostname.split('.')[0];
  const session = { access_token: s.accessToken, token_type: 'bearer', expires_in: p.exp - Math.floor(Date.now() / 1000), expires_at: p.exp, refresh_token: 'cli-session-no-refresh',
    user: { id: p.sub, aud: p.aud, role: p.role, email: p.email, phone: p.phone || '', app_metadata: p.app_metadata || {}, user_metadata: p.user_metadata || {}, is_anonymous: false } };
  const value = `base64-${Buffer.from(JSON.stringify(session)).toString('base64url')}`;
  const name = `sb-${ref}-auth-token`;
  const parts = []; for (let i = 0; i < value.length; i += 3180) parts.push(value.slice(i, i + 3180));
  const cookies = [];
  for (const domain of ['app.perchai.app', 'chat.perchai.app']) parts.forEach((v, i) => cookies.push({ name: parts.length > 1 ? `${name}.${i}` : name, value: v, domain, path: '/', secure: true, httpOnly: false, sameSite: 'Lax', expires: p.exp }));
  return { cookies };
}

/** A small sample project the app agent can open as its workspace (~/work). */
function seedWorkspace(home) {
  const dir = path.join(home, 'work');
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  const files = {
    'README.md': '# demo-app\n\nA tiny sample project for testing Perch.\n',
    'package.json': JSON.stringify({ name: 'demo-app', version: '1.0.0', scripts: { start: 'node src/app.js' } }, null, 2) + '\n',
    'src/app.js': "const greet = (name) => `Hello, ${name}!`;\nconsole.log(greet('Perch'));\nmodule.exports = { greet };\n",
    'src/utils.js': 'exports.sum = (a, b) => a + b;\n',
    'notes.txt': 'Things to try: open a file, edit it, go back to the file list.\n'
  };
  for (const [f, body] of Object.entries(files)) { try { fs.writeFileSync(path.join(dir, f), body); } catch (e) { /* best effort */ } }
  return dir;
}

/**
 * The system's file or folder picker (GTK) opened by the app ("Add a project folder", "Upload file"): the agent
 * can't see it over DevTools, so it's answered here with the sample project (a folder) or its README (a file).
 * Returns a note for the agent, or '' when no picker is open.
 */
/** Visible top-level X windows: id → name. */
async function xWindows(display) {
  const env = { PATH: SYS_PATH, DISPLAY: display };
  const list = await sh('xdotool', ['search', '--onlyvisible', '--name', ''], { env, ms: 8000 }).catch(() => null);
  const out = new Map();
  for (const id of String(list?.out || '').split(/\s+/).filter(Boolean)) {
    const name = String((await sh('xdotool', ['getwindowname', id], { env, ms: 5000 }).catch(() => null))?.out || '').trim();
    const geo = String((await sh('xdotool', ['getwindowgeometry', id], { env, ms: 5000 }).catch(() => null))?.out || '');
    const m = geo.match(/Geometry:\s*(\d+)x(\d+)/);
    if (m && Number(m[1]) * Number(m[2]) > 40000) out.set(id, name);
  }
  return out;
}

/**
 * The system's file or folder picker (GTK) opened by the app ("Add a project folder", "Upload file"): the agent
 * can't see it over DevTools, so it's answered here with the sample project (a folder) or its README (a file).
 * `before` is the window list from just before the click: a new big window after it is the picker.
 * Returns a note for the agent, or '' when no picker opened.
 */
async function answerNativePicker(display, home, before, { label = '' } = {}) {
  const env = { PATH: SYS_PATH, DISPLAY: display };
  let picker = null;
  // Buttons that open pickers get a few seconds for the window to show; any other click is checked once.
  const tries = /folder|file|upload|attach|workspace|choose|browse|import|open/i.test(label) ? 6 : 1;
  for (let i = 0; i < tries && !picker; i++) {
    const now = await xWindows(display);
    for (const [id, name] of now) if (!before.has(id)) { picker = { id, name }; break; }
    if (!picker) await sleep(500);
  }
  if (!picker) return '';
  const folder = /folder|directory|project|workspace/i.test(`${picker.name} ${label}`) || !/\b(file|upload|attach|image)\b/i.test(`${picker.name} ${label}`);
  // No trailing slash: with one, GTK goes into the folder and autocompletes a subfolder ("work/src") instead of choosing it.
  // A folder: go into it (path with a trailing slash), then accept with the location empty, which selects the
  // current folder. Typing the bare path and Enter closed GTK's picker without the app getting the folder.
  const target = folder ? `${path.join(home, 'work')}/` : path.join(home, 'work', 'README.md');
  await sh('xdotool', ['windowactivate', '--sync', picker.id], { env, ms: 5000 }).catch(() => {});
  await sh('xdotool', ['windowfocus', '--sync', picker.id], { env, ms: 5000 }).catch(() => {});
  await sh('xdotool', ['key', '--clearmodifiers', 'ctrl+l'], { env, ms: 5000 }).catch(() => {});
  await sleep(400);
  await sh('xdotool', ['type', '--delay', '20', target], { env, ms: 15000 }).catch(() => {});
  await sleep(500);
  // Drop GTK's autocompleted tail (the selected suggestion after the cursor), then accept.
  await sh('xdotool', ['key', 'Delete'], { env, ms: 5000 }).catch(() => {});
  await sleep(200);
  await sh('xdotool', ['key', 'Return'], { env, ms: 5000 }).catch(() => {});
  // A folder picker is now inside the folder: clear the location and accept ("Open" selects the current folder).
  for (let i = 0; i < 3; i++) {
    await sleep(900);
    const still = (await xWindows(display)).has(picker.id);
    if (!still) break;
    if (folder) {
      await sh('xdotool', ['key', '--clearmodifiers', 'ctrl+l'], { env, ms: 5000 }).catch(() => {});
      await sh('xdotool', ['key', 'ctrl+a', 'BackSpace'], { env, ms: 5000 }).catch(() => {});
    }
    await sh('xdotool', ['key', 'Return'], { env, ms: 5000 }).catch(() => {});
  }
  await sleep(800);
  const gone = !(await xWindows(display)).has(picker.id);
  if (!gone) { await sh('xdotool', ['key', 'Escape'], { env, ms: 5000 }).catch(() => {}); return 'a system picker opened and could not be answered; it was closed'; }
  return folder ? 'the system folder picker opened; the test computer chose its sample project folder ~/work' : 'the system file picker opened; the test computer chose ~/work/README.md';
}

// DevTools ports of the app sessions running now. Two sessions never share one (each would drive the
// other's browser): a port is taken here before anything else can pick it, and given back when the session ends.
const appPorts = new Set();
const portFree = (port) => new Promise((resolve) => {
  const s = net.createServer();
  s.once('error', () => resolve(false));
  s.listen(port, '127.0.0.1', () => s.close(() => resolve(true)));
});
/** The first port from 9300 up that no session holds and nothing listens on (below the range the system hands out by itself). */
async function takeAppPort() {
  for (let port = 9300; port < 9800; port++) {
    if (appPorts.has(port)) continue;
    appPorts.add(port);
    if (await portFree(port)) return port;
    appPorts.delete(port);
  }
  throw new Error('no free DevTools port');
}

async function appJob(job, outDir) {
  const id = job.id;
  const target = job.target === 'web' ? 'web' : 'desktop';
  const home = freshHome('app');
  seedWorkspace(home);
  let port = 0, held = 0;
  let x = null, app = null, rec = null, cdp = null;
  const errors = [], failed = [];
  try {
    if (target === 'desktop') {
      port = held = await takeAppPort();
      const b = await desktopBuild();
      if (b.error) return { ok: false, error: b.error };
      x = await startXvfb(1440, 900);
      app = spawn(b.exe, ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', `--remote-debugging-port=${port}`], {
        env: { PATH: SYS_PATH, HOME: home, DISPLAY: x.display, LANG: 'en_US.UTF-8', XDG_CONFIG_HOME: path.join(home, '.config'), XDG_CACHE_HOME: path.join(home, '.cache'), NO_AT_BRIDGE: '1' },
        cwd: home, detached: true, stdio: 'ignore'
      });
      if (job.record) rec = startRecording(x.display, 1440, 900, path.join(outDir, 'app-session.mp4'), { maxSeconds: 900, fps: 6 });
    } else {
      // Chromium picks its own DevTools port and writes it in its profile (as in webJob): no port to share.
      app = spawn('chromium', ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-first-run', '--hide-scrollbars',
        '--remote-debugging-port=0', `--user-data-dir=${path.join(home, 'chrome')}`, '--window-size=1280,800', 'about:blank'], { env: { PATH: SYS_PATH, HOME: home }, detached: true, stdio: 'ignore' });
      port = Number(await devToolsPort(path.join(home, 'chrome')));
      if (!port) return { ok: false, error: 'Chromium did not start' };
    }
    // Wait for the app's page to show up on the DevTools port.
    let page = null;
    for (let i = 0; i < 60 && !page && !aborted(); i++) {
      await sleep(500);
      try {
        const list = await (await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(2000) })).json();
        page = list.find(t => t.type === 'page' && (target === 'web' || /^https?:/.test(t.url))) || null;
      } catch (e) { /* not up yet */ }
    }
    if (!page) return { ok: false, error: `${target === 'web' ? 'Chromium' : 'Perch Terminal'} did not open a page for DevTools` };
    cdp = await cdpConnect(page.webSocketDebuggerUrl);
    for (const d of ['Page', 'Runtime', 'Network', 'Log']) await cdp.send(`${d}.enable`);
    cdp.on((m) => {
      const p = m.params || {};
      if (m.method === 'Runtime.exceptionThrown') errors.push(clip(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text, 200));
      else if (m.method === 'Runtime.consoleAPICalled' && p.type === 'error') errors.push(clip((p.args || []).map(a => a.value ?? a.description ?? '').join(' '), 200));
      else if (m.method === 'Network.responseReceived' && p.response?.status >= 400 && /XHR|Fetch|Document/.test(p.type)) failed.push(`${p.response.status} ${clip(p.response.url, 120)}`);
    });
    // A signed-in test session (cookies for the Perch domains), when the bot has one.
    // Signed in through the CLI's sign-in (the bot has no saved web session): cookies made here, never saved back.
    const fromCli = Boolean(job.session?.fromCli);
    if (fromCli) job = { ...job, session: await cliSessionCookies() };
    if (Array.isArray(job.session?.cookies) && job.session.cookies.length) {
      await cdp.send('Network.setCookies', { cookies: job.session.cookies.slice(0, 50) });
    }
    const signedIn = Array.isArray(job.session?.cookies) && job.session.cookies.length > 0;
    // The start page goes through the same money/account check as every navigation: a report's link
    // to a blocked page is not opened either, the test starts on the default page instead.
    const wanted = /^https:\/\/([a-z0-9-]+\.)?perchai\.app\//i.test(job.url || '') ? job.url : '';
    const startUrl = target === 'web' ? (wanted && !appBlocked(wanted, signedIn, 'web') ? wanted : 'https://chat.perchai.app/') : 'https://app.perchai.app/';
    // A web test stops a blocked page before it loads: every page request is paused and answered (answerPaused).
    let blockNote = '';
    if (target === 'web') {
      cdp.on((m) => { if (m.method === 'Fetch.requestPaused') answerPaused(cdp, m.params, signedIn).then((n) => { if (n) blockNote = n; }); });
      await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*', resourceType: 'Document', requestStage: 'Request' }] });
    }
    // A report from a phone is a phone before the very first request: the viewport, touch and the
    // mobile user agent are set before any navigation, so the site never sees a desktop visit.
    if (target === 'web' && job.mobile) {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }).catch(() => {});
      await cdp.send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' }).catch(() => {});
    } else if (target === 'web') await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    if (target === 'web') await cdp.send('Page.navigate', { url: startUrl });
    else if (job.session?.cookies?.length) await cdp.send('Page.reload', {});
    await sleep(target === 'web' ? 4000 : 3000);

    let lastEls = [];
    // "12. button: Share chat" → "Share chat" (the label the agent saw for that number).
    // "12. button: Share chat" → "Share chat" (the label the agent saw for that number). A field's own
    // text and its [state] are not part of the label: what the member typed into a chat box ("delete my
    // account please") must never make the box itself look like a money/account control.
    const labelOf = (target) => {
      const row = lastEls.find(r => r.startsWith(`${Number(target)}. `)) || '';
      return row.replace(/^\d+\.\s*[^:]+:\s*/, '').replace(/\s+=\s+(".*"|\(empty\))$/, '').replace(/\s+\[[^\]]*\]$/, '');
    };
    const observe = async (n, note = '') => {
      // A blocked page is never read: safeSnapshot goes back and reads the page it is back on.
      const got = await safeSnapshot(cdp, { signedIn, target, startUrl });
      const snap = got.snap;
      note = [note, got.note, blockNote].filter(Boolean).join(' · ');
      blockNote = '';
      const shot = got.blank ? null : await cdp.send('Page.captureScreenshot', { format: 'png' }).catch(() => null);
      let shotName = null;
      if (shot?.data && n <= 40) { shotName = `app-${n}.png`; fs.writeFileSync(path.join(outDir, shotName), Buffer.from(shot.data, 'base64')); }
      lastEls = (snap.elements || []).slice(0, 80);
      const obs = { n, title: clip(snap.title, 100), url: clip(snap.url, 200), overlay: snap.overlay || '', text: snap.text || '', elements: lastEls, errors: errors.splice(0).slice(0, 5), failed: failed.splice(0).slice(0, 5), note, shot: shotName };
      writeAtomic(path.join(JOBS, `${id}.obs-${n}.json`), JSON.stringify(obs));
    };
    await observe(0);
    let steps = 0;
    for (let n = 1; n <= 60 && !aborted(); n++) {
      const cmdFile = path.join(JOBS, `${id}.cmd-${n}.json`);
      let cmd = null;
      for (let w = 0; w < 600 && !cmd && !aborted(); w++) { // up to 3 minutes for the bot's next move
        try { const st = fs.lstatSync(cmdFile); if (st.isFile() && st.size < 8192) cmd = JSON.parse(fs.readFileSync(cmdFile, 'utf8')); } catch (e) { /* not yet */ }
        if (!cmd) await sleep(300);
      }
      fs.rmSync(cmdFile, { force: true });
      if (!cmd || cmd.action === 'end') break;
      steps += 1;
      let note = '';
      try {
        const refused = (cmd.action === 'click' || cmd.action === 'type') && cmd.target ? clickBlocked(labelOf(cmd.target), signedIn) : '';
        if (refused) {
          note = refused;
        } else if (cmd.action === 'click') {
          const c = await elementCenter(cdp, cmd.target);
          if (!c) note = `no element ${cmd.target}`;
          else {
            const before = target === 'desktop' && x ? await xWindows(x.display).catch(() => new Map()) : null;
            await clickAt(cdp, c.x, c.y);
            if (before) note = await answerNativePicker(x.display, home, before, { label: labelOf(cmd.target) }).catch(() => '') || note;
          }
        } else if (cmd.action === 'type') {
          if (cmd.target) { const c = await elementCenter(cdp, cmd.target); if (c) await clickAt(cdp, c.x, c.y); else note = `no element ${cmd.target}`; }
          if (!note) await cdp.send('Input.insertText', { text: String(cmd.text || '').slice(0, 500) });
        } else if (cmd.action === 'key') {
          // Enter or Space on a focused button is a click on it: the same refusal as a click.
          note = await keyRefusal(cdp, cmd.key || 'Enter', signedIn);
          if (!note) await pressKey(cdp, cmd.key || 'Enter');
        }
        else if (cmd.action === 'scroll') {
          // Measure the position around the scroll: a phone page ignores some ways of scrolling, so a
          // touch gesture and a direct scrollBy are the fallbacks, and the note tells the truth when
          // nothing moved because the page was already at its end.
          const dir = /up/i.test(cmd.text || '') ? -1 : 1;
          const pos = async () => {
            const v = await cdp.send('Runtime.evaluate', { returnByValue: true, expression: 'JSON.stringify({ y: window.scrollY, ih: window.innerHeight, sh: document.documentElement ? document.documentElement.scrollHeight : 0, iw: window.innerWidth })' }).catch(() => null);
            try { return JSON.parse(v?.result?.value || '{}'); } catch (e) { return {}; }
          };
          const pre = await pos();
          // behavior 'instant': a page with CSS smooth scrolling (perchai.app/pricing) has not moved yet
          // when the position is read right after a plain scrollBy, and looked stuck.
          const settle = () => new Promise(r => setTimeout(r, 150));
          await cdp.send('Runtime.evaluate', { expression: `window.scrollBy({ top: ${dir * 600}, left: 0, behavior: 'instant' })` });
          await settle();
          let post = await pos();
          let innerMoved = false;
          if (post.y === pre.y && job.mobile && post.iw) {
            await cdp.send('Input.synthesizeScrollGesture', { x: Math.round(post.iw / 2), y: Math.round((post.ih || 600) / 2), xDistance: 0, yDistance: dir * -600, gestureSourceType: 'touch', speed: 1200 }).catch(() => {});
            await settle();
            post = await pos();
          }
          if (post.y === pre.y) {
            // Last resort: the scroller under the middle of the screen, when the page scrolls a box and not the window.
            const inner = await cdp.send('Runtime.evaluate', { returnByValue: true, expression: `(() => { let e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); while (e && e !== document.documentElement) { if (e.scrollHeight > e.clientHeight + 2 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)) { const t = e.scrollTop; e.scrollBy({ top: ${dir * 600}, behavior: 'instant' }); if (e.scrollTop !== t) return true; } e = e.parentElement; } return false; })()` }).catch(() => null);
            innerMoved = inner?.result?.value === true;
            await settle();
            post = await pos();
          }
          const outcome = scrollOutcome({ before: pre.y, after: post.y, innerHeight: post.ih, scrollHeight: post.sh, direction: dir > 0 ? 'down' : 'up' });
          if (outcome === 'at_bottom') note = 'already at the bottom of the page';
          else if (outcome === 'at_top') note = 'already at the top';
          else if (outcome === 'stuck') note = 'the page did not scroll';
          else note = `scrolled to ${Math.round(post.y || 0)}px of ${Math.round((post.sh || 0) - (post.ih || 0))}px`;
          if (innerMoved && outcome !== 'moved') note = 'scrolled to the next part of the page (an inner scroll area)';
        }
        else if (cmd.action === 'wait') await sleep(clamp(cmd.ms || 2000, 300, 15000));
        else if (cmd.action === 'drop_folder' && target === 'desktop') {
          // Drag the sample project (~/work) onto the app ("Drop a folder…"), like a person dragging it from the file manager.
          const c = cmd.target ? await elementCenter(cdp, cmd.target) : null;
          const at = c || { x: 720, y: 400 };
          const data = { items: [], files: [path.join(home, 'work')], dragOperationsMask: 1 };
          for (const type of ['dragEnter', 'dragOver', 'drop']) await cdp.send('Input.dispatchDragEvent', { type, x: at.x, y: at.y, data, modifiers: 0 });
          note = 'dropped the sample project folder ~/work onto the app';
        }
      } catch (e) { note = clip(e.message, 120); }
      await sleep(1200);
      await observe(n, note);
    }
    if (rec) { await sleep(800); await rec.stop(); rec = null; }
    const video = fs.existsSync(path.join(outDir, 'app-session.mp4')) && fs.statSync(path.join(outDir, 'app-session.mp4')).size > 1000;
    // The app's start (an empty window while it loads) is cut; a session where nothing moved is flagged.
    const videoInfo = video ? await tidyVideo(path.join(outDir, 'app-session.mp4'), { squeeze: true }) : null;
    // Signed in: the app may have refreshed its sign-in token during the run; the bot saves the new one.
    let refreshed = null;
    if (job.session?.cookies?.length && !fromCli) {
      const all = await cdp.send('Network.getAllCookies').catch(() => null);
      refreshed = (all?.cookies || []).filter(c => /(^|\.)perchai\.app$/i.test(String(c.domain || '').replace(/^\./, '')))
        .map(({ name, value, domain, path: p, secure, httpOnly, sameSite, expires }) => ({ name, value, domain, path: p, secure, httpOnly, sameSite, expires }));
    }
    return { ok: true, target, steps, video: video ? 'app-session.mp4' : null, videoInfo, ...(refreshed ? { session: { cookies: refreshed } } : {}) };
  } finally {
    if (rec) await rec.stop();
    // Owner debugging (job.debugLog): keep the app's runtime log on the cache volume.
    if (job.debugLog && target === 'desktop') { try { fs.mkdirSync(path.join(CACHE, 'debug'), { recursive: true }); fs.copyFileSync(path.join(home, '.config', 'Perch AI Desktop', 'desktop-runtime.log'), path.join(CACHE, 'debug', `${id}.log`)); } catch (e) { /* none */ } }
    if (cdp) cdp.close();
    if (app) killGroup(app);
    if (x) killGroup(x.proc);
    await sleep(300);
    if (held) appPorts.delete(held);
    fs.rmSync(home, { recursive: true, force: true });
  }
}

// Only one run at a time uses the saved sign-in, so two can't refresh its token against each other.
const HANDLERS = { cli: cliJob, tui: (job, out) => (job.signedIn ? withLock('perch-auth', () => tuiJob(job, out)) : tuiJob(job, out)), ask: (job) => withLock('perch-auth', () => askJob(job)), desktop: desktopJob, web: webJob, app: appJob };
const LIMITS = { cli: 15 * 60000, ask: 15 * 60000, tui: 15 * 60000, desktop: 20 * 60000, web: 5 * 60000, app: 20 * 60000 };
const PARALLEL = clamp(process.env.REPRO_PARALLEL || 3, 1, 6);
let info = {};

function writeAtomic(file, data) {
  const tmp = path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}.tmp`);
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, file);
}

function heartbeat() {
  let desktop = null;
  try {
    const dirs = fs.readdirSync(path.join(CACHE, 'desktop')).filter(d => fs.existsSync(path.join(CACHE, 'desktop', d, '.ok')));
    if (dirs.length) desktop = JSON.parse(fs.readFileSync(path.join(CACHE, 'desktop', dirs[0], '.ok'), 'utf8')).version;
  } catch (e) { /* none cached */ }
  try { writeAtomic(path.join(JOBS, 'runner.json'), JSON.stringify({ v: RUNNER_VERSION, ts: Date.now(), busy: [...active.values()], parallel: PARALLEL, jobs: Object.keys(HANDLERS), ...info, desktop })); } catch (e) { console.warn('[repro] heartbeat failed:', e.message); }
}

/** Old leftovers (the bot gave up waiting, or a restart mid-job). */
function sweep(maxAgeMs) {
  const now = Date.now();
  for (const n of fs.readdirSync(JOBS)) {
    if (n === 'runner.json') continue;
    const p = path.join(JOBS, n);
    try {
      const st = fs.lstatSync(p);
      const id = n.replace(/\.(running|result\.json|job\.json)$/, '');
      if (active.has(id)) continue;
      if (n.endsWith('.running') || now - st.mtimeMs > maxAgeMs) fs.rmSync(p, { recursive: true, force: true });
    } catch (e) { /* gone */ }
  }
}

async function runJob(name) {
  const id = name.slice(0, -'.job.json'.length);
  const running = path.join(JOBS, `${id}.running`);
  try { fs.renameSync(path.join(JOBS, name), running); } catch (e) { return; } // the bot cancelled it
  const t0 = Date.now();
  let job;
  let out;
  let work = null;
  const scope = { id, pids: new Set(), cleanups: [], aborted: false };
  try {
    const st = fs.lstatSync(running);
    if (!st.isFile() || st.size > 64 * 1024) throw new Error('bad job file');
    job = JSON.parse(fs.readFileSync(running, 'utf8'));
    if (job.session) fs.writeFileSync(running, JSON.stringify({ ...job, session: undefined }), { mode: 0o600 });
    const handler = HANDLERS[job.type];
    if (!handler) throw new Error(`unknown job type ${job.type}`);
    active.set(id, job.type);
    heartbeat();
    const outDir = path.join(JOBS, id);
    fs.mkdirSync(outDir, { recursive: true });
    job.id = id;
    let timer = null;
    work = jobScope.run(scope, () => handler(job, outDir));
    const result = await Promise.race([
      work,
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('the job took too long')), LIMITS[job.type]); })
    ]).finally(() => clearTimeout(timer));
    out = { id, type: job.type, ok: result.ok !== false, ms: Date.now() - t0, result };
  } catch (e) {
    out = { id, type: job?.type || '?', ok: false, ms: Date.now() - t0, error: clip(e.message, 300) };
  }
  try { writeAtomic(path.join(JOBS, `${id}.result.json`), JSON.stringify(out)); } catch (e) { console.warn('[repro] result write failed:', e.message); }
  // Out of time: stop what it started, and keep its place taken until its own cleanup has run.
  if (work && !out.result) {
    abortScope(scope);
    await Promise.race([work.catch(() => {}), sleep(60000)]);
    abortScope(scope);
  }
  // Finished or stopped: nothing it started may live on (an install script that daemonized, say).
  const stray = killTagged(id);
  if (stray) console.log(`[repro] ${id}: stopped ${stray} process${stray === 1 ? '' : 'es'} left running after the job`);
  fs.rmSync(running, { force: true });
  active.delete(id);
  heartbeat();
  console.log(`[repro] ${id} ${out.type} ${out.ok ? 'done' : `failed: ${out.error || out.result?.error || ''}`} in ${Math.round(out.ms / 1000)} s`);
}

async function main() {
  fs.mkdirSync(path.join(CACHE, 'npm'), { recursive: true });
  const nodes = {};
  for (const m of nodeMajors()) nodes[m] = (await sh(`${NODE_DIR}/${m}/bin/node`, ['--version'], { ms: 10000 })).out.trim();
  const chromium = (await sh('chromium', ['--version'], { ms: 15000 })).out.trim();
  info = { nodes, chromium: clip(chromium, 60) };
  sweep(60 * 60000);
  heartbeat();
  setInterval(heartbeat, 30000).unref();
  setInterval(() => sweep(60 * 60000), 10 * 60000).unref();
  console.log(`[repro] runner v${RUNNER_VERSION} ready · up to ${PARALLEL} jobs at once · Node ${Object.values(nodes).join(', ')} · ${chromium}`);
  // Up to PARALLEL jobs side by side, oldest first; the rest wait in the folder.
  for (;;) {
    let next = [];
    if (active.size < PARALLEL) {
      try {
        next = fs.readdirSync(JOBS).filter(n => n.endsWith('.job.json') && JOB_ID.test(n.slice(0, -'.job.json'.length))).sort();
      } catch (e) { /* folder missing for a moment */ }
    }
    for (const n of next.slice(0, PARALLEL - active.size)) {
      const id = n.slice(0, -'.job.json'.length);
      active.set(id, 'starting');
      runJob(n).catch((e) => console.warn('[repro] job crashed:', e.message)).finally(() => { if (active.get(id) === 'starting') active.delete(id); });
    }
    await sleep(next.length ? 300 : 1200);
  }
}

if (require.main === module) {
  main().catch((e) => { console.error('[repro] runner crashed:', e); process.exit(1); });
}

module.exports = { keyName, jsonDocument, readRuntimeLog, acpHandshake, sh, clip, firstLine, spawn, jobScope, abortScope, aborted, scrollOutcome, appBlocked, clickBlocked, commandListed, readOnlyArgs, replaySteps, takeAppPort, appPorts, answerPaused, safeSnapshot, keyRefusal, devToolsPort };
