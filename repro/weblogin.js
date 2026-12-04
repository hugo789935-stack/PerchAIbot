'use strict';

/**
 * Sign the app agent in with the TEST account, once, without a screen on the server.
 * Driven by scripts/perch_web_login.sh from the owner's Mac:
 *
 *   node weblogin.js start    Chromium opens chat.perchai.app with DevTools on (only inside the sandbox's
 *                             private network). The owner reaches it through an SSH tunnel and signs in
 *                             from chrome://inspect on their Mac (the page is shown there and takes clicks).
 *   node weblogin.js finish   prints the signed-in session (the perchai.app cookies) as JSON on stdout, for
 *                             the bot's data/repro-session.json, then closes Chromium and deletes its profile.
 *   node weblogin.js stop     closes everything without saving.
 *
 * Nobody types a password into a script: the owner signs in on the real page. The cookies only go to
 * stdout of this command (the owner's SSH session writes them into the bot's data folder, mode 600).
 */

const fs = require('fs');
const net = require('net');
const os = require('os');
const { spawn } = require('child_process');

const DIR = '/tmp/web-login';
const CDP_PORT = 9333; // Chromium, 127.0.0.1 only
const TUNNEL_PORT = 9334; // the forwarder below, on the sandbox's private network for the SSH tunnel
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36';
const AUTH_COOKIE = /^sb-[a-z0-9]+-auth-token(\.\d+)?$/;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function privateIp() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) return a.address;
  }
  return '';
}

function killAll() {
  for (const f of ['chromium.pid', 'forward.pid']) {
    try { const pid = Number(fs.readFileSync(`${DIR}/${f}`, 'utf8')); if (Number.isInteger(pid) && pid > 1) process.kill(-pid, 'SIGKILL'); } catch (e) { /* not running */ }
  }
}

async function cdp(url, { commandMs = 30000 } = {}) {
  const ws = new WebSocket(url);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('DevTools connection failed')); });
  let seq = 0;
  const pending = new Map();
  // Chromium dying must not hang the sign-in: every pending command is rejected at once.
  const drop = (why) => { for (const [id, p] of pending) { clearTimeout(p.timer); p.rej(new Error(why)); pending.delete(id); } };
  ws.onerror = () => drop('the DevTools socket errored');
  ws.onclose = () => drop('the DevTools socket closed');
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); clearTimeout(p.timer); if (m.error) p.rej(new Error(m.error.message)); else p.res(m.result); }
  };
  return {
    send: (method, params = {}) => new Promise((res, rej) => {
      if (ws.readyState !== 1) { rej(new Error('the DevTools socket is not open')); return; }
      const id = ++seq;
      const timer = setTimeout(() => { if (pending.delete(id)) rej(new Error(`${method}: no answer in ${Math.round(commandMs / 1000)} s`)); }, commandMs);
      timer.unref?.();
      pending.set(id, { res, rej, timer });
      try { ws.send(JSON.stringify({ id, method, params })); } catch (e) { clearTimeout(timer); pending.delete(id); rej(e); }
    }),
    close: () => ws.close()
  };
}

async function start() {
  killAll();
  fs.rmSync(DIR, { recursive: true, force: true });
  fs.mkdirSync(`${DIR}/profile`, { recursive: true, mode: 0o700 });
  const chrome = spawn('chromium', ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-first-run',
    `--remote-debugging-port=${CDP_PORT}`, '--remote-allow-origins=devtools://devtools', `--user-data-dir=${DIR}/profile`, `--user-agent=${UA}`,
    '--window-size=1280,800', 'https://chat.perchai.app/'], { detached: true, stdio: 'ignore', env: { ...process.env, HOME: DIR } });
  chrome.unref();
  fs.writeFileSync(`${DIR}/chromium.pid`, String(chrome.pid));
  const fwd = spawn(process.execPath, [__filename, 'forward'], { detached: true, stdio: 'ignore' });
  fwd.unref();
  fs.writeFileSync(`${DIR}/forward.pid`, String(fwd.pid));
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    try { await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`)).json(); console.log(`ready ${privateIp()}:${TUNNEL_PORT}`); return; } catch (e) { /* not up yet */ }
  }
  killAll();
  console.error('Chromium did not start');
  process.exit(1);
}

/** 0.0.0.0:9334 → 127.0.0.1:9333, so the SSH tunnel can reach Chromium (it only listens on localhost). Gone after 1 hour. */
function forward() {
  setTimeout(() => { killAll(); fs.rmSync(`${DIR}/profile`, { recursive: true, force: true }); process.exit(0); }, 3600e3).unref();
  net.createServer((client) => {
    const up = net.connect(CDP_PORT, '127.0.0.1');
    client.pipe(up).pipe(client);
    const end = () => { client.destroy(); up.destroy(); };
    client.on('error', end); up.on('error', end);
  }).listen(TUNNEL_PORT, '0.0.0.0');
}

async function finish() {
  let version;
  try { version = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`)).json(); } catch (e) {
    console.error('Chromium is not running: run start first.');
    process.exit(1);
  }
  const c = await cdp(version.webSocketDebuggerUrl);
  const { cookies } = await c.send('Storage.getCookies');
  c.close();
  const mine = (cookies || []).filter(k => /(^|\.)perchai\.app$/i.test(String(k.domain || '').replace(/^\./, '')))
    .map(({ name, value, domain, path, secure, httpOnly, sameSite, expires }) => ({ name, value, domain, path, secure, httpOnly, ...(sameSite ? { sameSite } : {}), ...(expires > 0 ? { expires } : {}) }));
  const auth = mine.filter(k => AUTH_COOKIE.test(k.name));
  if (!auth.length) {
    console.error(`Not signed in yet: no Perch session cookie (${mine.length} other perchai.app cookies). Finish signing in, then run finish again.`);
    process.exit(3);
  }
  process.stdout.write(JSON.stringify({ cookies: mine, savedAt: new Date().toISOString() }));
  console.error(`Saved ${mine.length} cookies for ${[...new Set(mine.map(k => k.domain))].join(', ')} (session: ${auth.map(k => k.name).join(', ')}).`);
  killAll();
  fs.rmSync(DIR, { recursive: true, force: true });
}

if (require.main === module) {
  const cmd = process.argv[2];
  if (cmd === 'start') start();
  else if (cmd === 'forward') forward();
  else if (cmd === 'finish') finish();
  else if (cmd === 'stop') { killAll(); fs.rmSync(DIR, { recursive: true, force: true }); console.log('stopped'); }
  else { console.error('usage: node weblogin.js start|finish|stop'); process.exit(2); }
}
