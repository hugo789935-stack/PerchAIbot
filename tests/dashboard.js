'use strict';

const { TMP } = require('./_isolate');

/**
 * The admin dashboard on the web: hosts, sign-in with Discord (owners only), the password on local hosts,
 * changes only from the dashboard page, validated settings, and the record of who changed what.
 * Real HTTP against the real app on a free port; Discord is a fake (no network).
 *
 * Run: node tests/dashboard.js (npm test runs it after tests/tools.js)
 */

const assert = require('assert');
const http = require('http');

process.env.DISCORD_TOKEN = '';
process.env.PERCHBOT_NO_REPRO = '1';
process.env.DASHBOARD_PUBLIC_URL = 'https://admin.example.test';
process.env.DISCORD_CLIENT_ID = '111111111111111111';
process.env.DISCORD_CLIENT_SECRET = 'test-client-secret';
process.env.DASHBOARD_PASSWORD = 'correct horse battery staple';
delete process.env.DASHBOARD_PASSWORD_LOGIN;

const config = require('../src/config');
config.owners = ['222222222222222222'];
const db = require('../src/db/sqlite');
const access = require('../src/web/dashboardAccess');
const { app } = require('../src/web/server');

const OWNER = '222222222222222222';
const STRANGER = '333333333333333333';
const PUBLIC = 'admin.example.test';
let pass = 0;
const failures = [];

async function test(name, fn) {
  try {
    await fn();
    pass += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failures.push(`${name}: ${err.message}`);
    console.log(`  FAIL  ${name} — ${err.message}`);
  }
}

let port = 0;
function request({ method = 'GET', path = '/', host = `127.0.0.1:${port}`, headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const data = body == null ? null : (typeof body === 'string' ? body : JSON.stringify(body));
    const req = http.request({ host: '127.0.0.1', port, method, path, headers: { host, ...(data != null ? { 'content-length': Buffer.byteLength(data) } : {}), ...headers } }, (res) => {
      let buf = '';
      res.setEncoding('utf8');
      res.on('data', (c) => { buf += c; });
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(buf); } catch (e) { /* html or text */ }
        resolve({ status: res.statusCode, headers: res.headers, body: buf, json });
      });
    });
    req.on('error', reject);
    if (data != null) req.write(data);
    req.end();
  });
}
const cookieOf = (res, name) => ((res.headers['set-cookie'] || []).find(c => c.startsWith(`${name}=`)) || '');
const local = () => `127.0.0.1:${port}`;
const jsonWrite = (origin) => ({ origin, 'content-type': 'application/json' });

/** A session as the sign-in would make it, without going through Discord. */
function session({ kind = 'local', userId = OWNER, name = 'Owner', via = 'discord' } = {}) {
  let cookie = '';
  access.startSession({ headers: { host: kind === 'public' ? PUBLIC : local() }, cookies: {} }, { cookie: (n, v) => { cookie = `${n}=${v}`; } }, { userId, name, via });
  return cookie;
}

function fakeDiscord(userId) {
  const calls = [];
  access._setDiscordFetch(async (url, opts = {}) => {
    calls.push(String(url));
    const ok = (body) => ({ ok: true, status: 200, json: async () => body });
    if (String(url).endsWith('/oauth2/token')) {
      const form = new URLSearchParams(opts.body);
      assert.equal(form.get('client_secret'), 'test-client-secret');
      assert.equal(form.get('redirect_uri'), `https://${PUBLIC}/auth/discord/callback`);
      return ok({ access_token: 'discord-access-token', token_type: 'Bearer' });
    }
    if (String(url).endsWith('/users/@me')) return ok({ id: userId, username: 'someone', global_name: userId === OWNER ? 'The Owner' : 'A Stranger' });
    return ok({});
  });
  return calls;
}

async function main() {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  port = server.address().port;

  await test('an unknown Host is refused before anything else; the local and public hosts are served', async () => {
    assert.equal((await request({ path: '/healthz', host: 'evil.example' })).status, 421);
    assert.equal((await request({ path: '/healthz', host: 'perchbot-admin.attacker.test:3000' })).status, 421);
    assert.notEqual((await request({ path: '/healthz' })).status, 421);
    const pub = await request({ path: '/api/auth/check', host: PUBLIC });
    assert.equal(pub.status, 200);
    assert.ok(/max-age=31536000/.test(pub.headers['strict-transport-security'] || ''), 'HSTS on the public host');
    assert.equal(pub.headers['cache-control'], 'no-store');
    assert.ok(!(await request({ path: '/api/auth/check' })).headers['strict-transport-security'], 'no HSTS on plain http locally');
  });

  await test('the sign-in page offers Discord everywhere and the password only on local hosts', async () => {
    const pub = (await request({ path: '/api/auth/check', host: PUBLIC })).json;
    assert.deepEqual(pub.methods, { discord: true, password: false });
    const loc = (await request({ path: '/api/auth/check' })).json;
    assert.deepEqual(loc.methods, { discord: true, password: true });
    const refused = await request({ method: 'POST', path: '/api/auth/login', host: PUBLIC, headers: jsonWrite(`https://${PUBLIC}`), body: { password: process.env.DASHBOARD_PASSWORD } });
    assert.equal(refused.status, 403, 'no password sign-in on the public host by default');
    assert.ok(!cookieOf(refused, '__Host-perch_session'));
    const wrong = await request({ method: 'POST', path: '/api/auth/login', headers: jsonWrite(`http://${local()}`), body: { password: 'not it' } });
    assert.equal(wrong.status, 401);
    const long = await request({ method: 'POST', path: '/api/auth/login', headers: jsonWrite(`http://${local()}`), body: { password: 'x'.repeat(600) } });
    assert.equal(long.status, 401, 'a 600-character password is refused without hashing it');
    const ok = await request({ method: 'POST', path: '/api/auth/login', headers: jsonWrite(`http://${local()}`), body: { password: process.env.DASHBOARD_PASSWORD } });
    assert.equal(ok.status, 200);
    const c = cookieOf(ok, 'perch_session');
    assert.ok(c && /HttpOnly/i.test(c) && /SameSite=Lax/i.test(c) && !/Secure/i.test(c), c);
    const check = (await request({ path: '/api/auth/check', headers: { cookie: c.split(';')[0] } })).json;
    assert.equal(check.authenticated, true);
    assert.equal(check.user.via, 'password');
  });

  await test('Sign in with Discord: a wrong state, a stranger and an owner', async () => {
    fakeDiscord(OWNER);
    const begin = await request({ path: '/auth/discord', host: PUBLIC });
    assert.equal(begin.status, 302);
    const to = new URL(begin.headers.location);
    assert.equal(to.origin, 'https://discord.com');
    assert.equal(to.searchParams.get('client_id'), '111111111111111111');
    assert.equal(to.searchParams.get('redirect_uri'), `https://${PUBLIC}/auth/discord/callback`);
    assert.equal(to.searchParams.get('scope'), 'identify');
    const stateCookie = cookieOf(begin, '__Host-perch_oauth');
    assert.ok(/Secure/i.test(stateCookie) && /HttpOnly/i.test(stateCookie), stateCookie);
    const state = to.searchParams.get('state');
    const jar = stateCookie.split(';')[0];
    const local2 = await request({ path: '/auth/discord' });
    assert.equal(local2.status, 302);
    assert.equal(local2.headers.location, `https://${PUBLIC}/auth/discord`, 'a local start goes to the public address first');

    const bad = await request({ path: `/auth/discord/callback?code=abc&state=${state}x`, host: PUBLIC, headers: { cookie: jar } });
    assert.equal(bad.status, 400);
    assert.ok(/didn&#39;t confirm|didn't confirm/.test(bad.body));
    assert.ok(!cookieOf(bad, '__Host-perch_session'), 'no session on a wrong state');

    const begin2 = await request({ path: '/auth/discord', host: PUBLIC });
    const state2 = new URL(begin2.headers.location).searchParams.get('state');
    fakeDiscord(STRANGER);
    const stranger = await request({ path: `/auth/discord/callback?code=abc&state=${state2}`, host: PUBLIC, headers: { cookie: cookieOf(begin2, '__Host-perch_oauth').split(';')[0] } });
    assert.equal(stranger.status, 403);
    assert.ok(/Only the bot&#39;s owners can|Only the bot's owners can/.test(stranger.body));
    assert.ok(!cookieOf(stranger, '__Host-perch_session'));
    const refused = db.getDb().prepare("SELECT user_id FROM bot_events WHERE type = 'dashboard_signin_refused'").all();
    assert.ok(refused.some(r => r.user_id === STRANGER), 'the refused sign-in is on the record');

    const begin3 = await request({ path: '/auth/discord', host: PUBLIC });
    const state3 = new URL(begin3.headers.location).searchParams.get('state');
    const calls = fakeDiscord(OWNER);
    const owner = await request({ path: `/auth/discord/callback?code=abc&state=${state3}`, host: PUBLIC, headers: { cookie: cookieOf(begin3, '__Host-perch_oauth').split(';')[0] } });
    assert.equal(owner.status, 303);
    assert.equal(owner.headers.location, '/');
    const sc = cookieOf(owner, '__Host-perch_session');
    assert.ok(sc && /Secure/i.test(sc) && /HttpOnly/i.test(sc) && /SameSite=Lax/i.test(sc) && /Path=\//.test(sc), sc);
    await new Promise(r => setTimeout(r, 20));
    assert.ok(calls.some(u => u.endsWith('/oauth2/token/revoke')), 'the Discord token is given back');
    const token = sc.split(';')[0].split('=')[1];
    const check = (await request({ path: '/api/auth/check', host: PUBLIC, headers: { cookie: `__Host-perch_session=${token}` } })).json;
    assert.equal(check.authenticated, true);
    assert.equal(check.user.name, 'The Owner');
    const elsewhere = (await request({ path: '/api/auth/check', headers: { cookie: `perch_session=${token}` } })).json;
    assert.equal(elsewhere.authenticated, false, 'a public-host session does not work on the local host');
    assert.ok(db.getDb().prepare("SELECT COUNT(*) n FROM bot_events WHERE type = 'dashboard_signin' AND user_id = ?").get(OWNER).n >= 1);
  });

  await test('a change needs the dashboard page as its origin and a JSON body', async () => {
    const c = session();
    const values = { values: { 'helpForum.repro.watchMax': 9 } };
    assert.equal((await request({ method: 'POST', path: '/api/settings', headers: { cookie: c, 'content-type': 'application/json' }, body: values })).status, 403, 'no Origin');
    assert.equal((await request({ method: 'POST', path: '/api/settings', headers: { cookie: c, origin: 'https://evil.example', 'content-type': 'application/json' }, body: values })).status, 403, 'another origin');
    assert.equal((await request({ method: 'POST', path: '/api/settings', headers: { cookie: c, origin: `http://${local()}`, 'content-type': 'text/plain' }, body: JSON.stringify(values) })).status, 403, 'not JSON');
    const same = await request({ method: 'POST', path: '/api/settings', headers: { cookie: c, 'sec-fetch-site': 'same-origin', 'content-type': 'application/json' }, body: values });
    assert.equal(same.status, 200, 'Sec-Fetch-Site: same-origin without Origin');
    assert.equal(config.helpForum.repro.watchMax, 9);
    assert.equal((await request({ method: 'POST', path: '/api/settings', headers: jsonWrite(`http://${local()}`), body: values })).status, 401, 'no session');
  });

  await test('settings: out of range and unknown keys are refused, valid ones stored and recorded without their values', async () => {
    const c = session();
    const post = (values) => request({ method: 'POST', path: '/api/settings', headers: { cookie: c, ...jsonWrite(`http://${local()}`) }, body: { values } });
    const before = JSON.stringify(config.helpForum.repro);
    assert.equal((await post({ 'helpForum.repro.watchMax': 0 })).status, 400);
    assert.equal((await post({ 'helpForum.repro.watchMax': 1.5 })).status, 400);
    assert.equal((await post({ 'helpForum.repro.nope': 1 })).status, 400);
    assert.equal((await post({ owners: [STRANGER] })).status, 400);
    assert.equal((await post({ 'reddit.mode': 'chaos' })).status, 400);
    assert.equal(JSON.stringify(config.helpForum.repro), before, 'nothing saved by a refused save');
    const ok = await post({ 'helpForum.repro.regressionMax': 7, 'status.everyMinutes': 10, 'reddit.mode': 'draft', 'answerCache.enabled': false });
    assert.equal(ok.status, 200);
    assert.equal(ok.json.restart, true, 'status.everyMinutes applies after a restart');
    assert.equal(config.helpForum.repro.regressionMax, 7);
    assert.equal(config.status.everyMinutes, 10);
    assert.equal(config.answerCache.enabled, false);
    const view = (await request({ path: '/api/settings', headers: { cookie: c } })).json;
    const item = view.groups.flatMap(g => g.items).find(i => i.path === 'helpForum.repro.regressionMax');
    assert.equal(item.value, 7);
    const rec = db.getDb().prepare("SELECT title, details FROM bot_events WHERE type = 'dashboard_change' ORDER BY created_at DESC LIMIT 1").get();
    assert.equal(rec.title, 'POST /api/settings');
    assert.ok(!/regressionMax|everyMinutes/.test(rec.details || ''), 'the record never holds the body');
  });

  await test('the config routes refuse broken values and keep the config as it was', async () => {
    const c = session();
    const post = (path, body) => request({ method: 'POST', path, headers: { cookie: c, ...jsonWrite(`http://${local()}`) }, body });
    assert.equal((await post('/api/config', { ai: null })).status, 400);
    assert.ok(config.ai && typeof config.ai === 'object', 'ai survives');
    assert.equal((await post('/api/config', { retention: { messagesDays: 0 } })).status, 400);
    assert.equal((await post('/api/config', { owners: [STRANGER] })).status, 400);
    assert.ok(!config.owners.includes(STRANGER));
    assert.equal((await post('/api/config', { ai: { temperature: 0 } })).status, 200, 'a temperature of 0 is valid');
    assert.equal(config.ai.temperature, 0);
    assert.equal((await post('/api/moderation', { automod: { antiSpam: { action: 'explode' } } })).status, 400);
    assert.equal((await post('/api/moderation', { automod: { antiSpam: { maxMessages: 7 } } })).status, 200);
    assert.equal(config.automod.antiSpam.maxMessages, 7);
  });

  await test('triggers refuse a pattern that can freeze the bot and keep the channels of a rule', async () => {
    const c = session();
    const post = (rule) => request({ method: 'POST', path: '/api/triggers', headers: { cookie: c, ...jsonWrite(`http://${local()}`) }, body: { rule } });
    assert.equal((await post({ trigger: '(a+)+$', matchType: 'regex' })).status, 400);
    assert.equal((await post({ trigger: '[unclosed', matchType: 'regex' })).status, 400);
    const ok = await post({ id: 'trig-test', trigger: 'pricing', matchType: 'contains', replyText: 'See perchai.app/pricing', channels: ['444444444444444444', 'nope'] });
    assert.equal(ok.status, 200);
    assert.deepEqual(ok.json.rule.channels, ['444444444444444444']);
    const edit = await post({ id: 'trig-test', trigger: 'pricing plans', matchType: 'contains', replyText: 'x' });
    assert.deepEqual(edit.json.rule.channels, ['444444444444444444'], 'an edit without channels keeps them');
    const del = await request({ method: 'DELETE', path: '/api/triggers/trig-test', headers: { cookie: c, ...jsonWrite(`http://${local()}`) } });
    assert.equal(del.status, 200);
  });

  await test('API access: the links handed out point at the public API, and a key can be made to expire', async () => {
    const c = session();
    const saved = process.env.PUBLIC_API_URL;
    process.env.PUBLIC_API_URL = 'https://api.example.test';
    try {
      const list = await request({ path: '/api/api-keys', headers: { cookie: c } });
      assert.equal(list.status, 200);
      assert.equal(list.json.base, 'https://api.example.test', 'not the dashboard host');
      const made = await request({ method: 'POST', path: '/api/api-keys', headers: { cookie: c, ...jsonWrite(`http://${local()}`) }, body: { name: 'expiring test key', expiresDays: 30 } });
      assert.equal(made.status, 200);
      assert.ok(made.json.key.expires > Date.now() + 29 * 86400e3 && made.json.key.expires < Date.now() + 31 * 86400e3);
      const del = await request({ method: 'DELETE', path: `/api/api-keys/${made.json.key.id}`, headers: { cookie: c, ...jsonWrite(`http://${local()}`) } });
      assert.equal(del.status, 200);
    } finally {
      if (saved === undefined) delete process.env.PUBLIC_API_URL; else process.env.PUBLIC_API_URL = saved;
    }
  });

  await test('an announcement with an invalid date is a 400, never a post', async () => {
    const c = session();
    const r = await request({ method: 'POST', path: '/api/announcements', headers: { cookie: c, ...jsonWrite(`http://${local()}`) }, body: { draft: { channelId: '555555555555555555', title: 'x', body: 'y' }, at: 'next tuesday' } });
    assert.equal(r.status, 400);
    const zero = await request({ method: 'POST', path: '/api/announcements', headers: { cookie: c, ...jsonWrite(`http://${local()}`) }, body: { draft: { channelId: '555555555555555555', title: 'x', body: 'y' }, at: 0 } });
    assert.equal(zero.status, 400);
  });

  await test('sessions end after 2 idle hours or 12 hours in all, and sign-out ends them', async () => {
    const c = session();
    const token = c.split('=')[1];
    const s = access._sessions.get(token);
    const req = { headers: { host: local() }, cookies: { perch_session: token } };
    assert.ok(access.sessionOf(req));
    s.lastSeen = Date.now() - 2 * 3600e3 - 1000;
    assert.equal(access.sessionOf(req), null, 'idle');
    const c2 = session();
    const t2 = c2.split('=')[1];
    access._sessions.get(t2).created = Date.now() - 12 * 3600e3 - 1000;
    assert.equal(access.sessionOf({ headers: { host: local() }, cookies: { perch_session: t2 } }), null, 'absolute');
    const c3 = session();
    const out = await request({ method: 'POST', path: '/api/auth/logout', headers: { cookie: c3, ...jsonWrite(`http://${local()}`) } });
    assert.equal(out.status, 200);
    assert.equal((await request({ path: '/api/auth/check', headers: { cookie: c3 } })).json.authenticated, false);
    for (let i = 0; i < 60; i++) session();
    assert.ok(access._sessions.size <= 50, `at most 50 sessions (${access._sessions.size})`);
  });

  server.close();
  console.log(`\n${pass} passed, ${failures.length} failed`);
  if (failures.length) {
    console.log('\nFailures:\n' + failures.map(f => `  - ${f}`).join('\n'));
    process.exit(1);
  }
  db.close();
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
