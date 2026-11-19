'use strict';

/**
 * Windows and macOS repro checks on GitHub-hosted machines (repro/github: the "repro" workflow in
 * a public repo, helpForum.repro.github.repo). The bot starts the workflow through the API with a
 * job spec that holds versions and switches only, waits for the run, downloads its one artifact
 * and decrypts it with a private key that never leaves the bot's server
 * (data/repro-github.key, made by scripts/repro_github_keys.js). Off until both the repo and the
 * REPRO_GITHUB_TOKEN (fine-grained: Actions + Contents on that repo) are set.
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const config = require('../config');

const API = 'https://api.github.com';
const WORKFLOW = 'repro.yml';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const gcfg = () => config.helpForum?.repro?.github || {};
const keyPath = () => process.env.REPRO_GITHUB_KEY_FILE || path.join(config.DATA_DIR || path.resolve(__dirname, '..', '..', 'data'), 'repro-github.key');

function available() {
  const repo = gcfg().repo;
  return Boolean(gcfg().enabled !== false && repo && /^[\w.-]+\/[\w.-]+$/.test(repo) && process.env.REPRO_GITHUB_TOKEN && fs.existsSync(keyPath()));
}

/** The one file inside a GitHub artifact zip (stored or deflated), read from the central directory. */
function unzipFirst(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('not a zip file');
  const cd = buf.readUInt32LE(eocd + 16);
  if (buf.readUInt32LE(cd) !== 0x02014b50) throw new Error('bad zip directory');
  const method = buf.readUInt16LE(cd + 10);
  const size = buf.readUInt32LE(cd + 20);
  const nameLen = buf.readUInt16LE(cd + 28);
  const local = buf.readUInt32LE(cd + 42);
  const name = buf.subarray(cd + 46, cd + 46 + nameLen).toString('utf8');
  if (buf.readUInt32LE(local) !== 0x04034b50) throw new Error('bad zip entry');
  const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
  const data = buf.subarray(start, start + size);
  if (method === 0) return { name, data };
  if (method === 8) return { name, data: zlib.inflateRawSync(data, { maxOutputLength: 64 * 1024 * 1024 }) };
  throw new Error(`zip method ${method} not supported`);
}

/** Undo the runner's sealFor(): RSA-OAEP-SHA256 key, AES-256-GCM, gzip. */
function unseal(privateKeyPem, sealed) {
  const s = JSON.parse(Buffer.from(sealed).toString('utf8'));
  if (s.v !== 1) throw new Error('unknown result format');
  const key = crypto.privateDecrypt({ key: privateKeyPem, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, Buffer.from(s.key, 'base64'));
  const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(s.iv, 'base64'));
  d.setAuthTag(Buffer.from(s.tag, 'base64'));
  const gz = Buffer.concat([d.update(Buffer.from(s.data, 'base64')), d.final()]);
  return JSON.parse(zlib.gunzipSync(gz, { maxOutputLength: 64 * 1024 * 1024 }).toString('utf8'));
}

async function gh(fetchImpl, method, url, body) {
  const r = await fetchImpl(url.startsWith('http') ? url : `${API}${url}`, {
    method,
    redirect: 'follow',
    signal: AbortSignal.timeout(60000),
    headers: {
      authorization: `Bearer ${process.env.REPRO_GITHUB_TOKEN}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'PerchBot repro',
      ...(body ? { 'content-type': 'application/json' } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  if (!r.ok && r.status !== 204) throw new Error(`GitHub ${method} ${url.replace(API, '')} ${r.status}`);
  return r;
}

/**
 * Run one job on 'windows' or 'macos'. Returns { ok, os, result, files: [{ name, data }], runUrl, error }.
 * job: { cli?: { version, acp }, desktop?: { seconds } }
 */
async function run(osName, job, { fetchImpl = fetch, ms = 25 * 60000, pollMs = 10000 } = {}) {
  if (!available()) return { ok: false, os: osName, error: 'Windows/macOS checks are not set up', files: [] };
  if (!['windows', 'macos'].includes(osName)) return { ok: false, os: osName, error: 'unknown OS', files: [] };
  const repo = gcfg().repo;
  const id = `${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
  const deadline = Date.now() + ms;
  try {
    await gh(fetchImpl, 'POST', `/repos/${repo}/actions/workflows/${WORKFLOW}/dispatches`, { ref: gcfg().ref || 'main', inputs: { id, os: osName, job: JSON.stringify(job) } });
    // The run shows up a few seconds later, named "repro <id>" by the workflow's run-name.
    let runInfo = null;
    while (!runInfo && Date.now() < deadline) {
      await sleep(Math.min(pollMs, 5000));
      const list = await (await gh(fetchImpl, 'GET', `/repos/${repo}/actions/workflows/${WORKFLOW}/runs?event=workflow_dispatch&per_page=30`)).json();
      runInfo = (list.workflow_runs || []).find(r => r.display_title === `repro ${id}`) || null;
    }
    if (!runInfo) return { ok: false, os: osName, error: 'the GitHub run did not start', files: [] };
    while (runInfo.status !== 'completed' && Date.now() < deadline) {
      await sleep(pollMs);
      runInfo = await (await gh(fetchImpl, 'GET', `/repos/${repo}/actions/runs/${runInfo.id}`)).json();
    }
    if (runInfo.status !== 'completed') return { ok: false, os: osName, error: 'the GitHub run took too long', runUrl: runInfo.html_url, files: [] };
    const arts = await (await gh(fetchImpl, 'GET', `/repos/${repo}/actions/runs/${runInfo.id}/artifacts`)).json();
    const art = (arts.artifacts || []).find(a => a.name === `result-${id}`);
    if (!art) return { ok: false, os: osName, error: `the run ended (${runInfo.conclusion}) without a result`, runUrl: runInfo.html_url, files: [] };
    const zip = Buffer.from(await (await gh(fetchImpl, 'GET', art.archive_download_url)).arrayBuffer());
    if (zip.length > 40 * 1024 * 1024) throw new Error('result too big');
    const payload = unseal(fs.readFileSync(keyPath(), 'utf8'), unzipFirst(zip).data);
    if (payload.id !== id) throw new Error('the result belongs to another job');
    const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const files = (payload.files || []).filter(f => /^[a-z0-9-]{1,40}\.png$/.test(f.name)).slice(0, 10)
      .map(f => ({ name: f.name, data: Buffer.from(f.b64, 'base64') })).filter(f => f.data.subarray(0, 8).equals(PNG));
    return { ok: true, os: osName, result: payload.result || {}, files, runUrl: runInfo.html_url, conclusion: runInfo.conclusion };
  } catch (e) {
    return { ok: false, os: osName, error: String(e.message).slice(0, 200), files: [] };
  }
}

// ----------------------------------------------------------------------------- live app session

const JPEG = Buffer.from([0xff, 0xd8, 0xff]);

function openBox(key, b) {
  const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(b.iv, 'base64'));
  d.setAuthTag(Buffer.from(b.tag, 'base64'));
  return JSON.parse(zlib.gunzipSync(Buffer.concat([d.update(Buffer.from(b.data, 'base64')), d.final()]), { maxOutputLength: 32 * 1024 * 1024 }).toString('utf8'));
}
function sealBox(key, obj) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([c.update(zlib.gzipSync(Buffer.from(JSON.stringify(obj)))), c.final()]);
  return { iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') };
}
/** The runner's screen (a JPEG screenshot inside) as reproRunner.session returns it: { obs, shot }. */
function toObs(o, prefix) {
  const obs = { ...(o || {}) };
  let shot = null;
  if (obs.shot && /^[a-z0-9-]{1,40}\.jpg$/.test(obs.shot.name || '')) {
    const data = Buffer.from(String(obs.shot.b64 || ''), 'base64');
    if (data.length < 4 * 1024 * 1024 && data.subarray(0, 3).equals(JPEG)) shot = { name: `${prefix}-${obs.shot.name}`, data };
  }
  obs.shot = shot ? shot.name : null;
  return { obs, shot };
}

/**
 * A live app session on a GitHub machine, for the app agent (same shape as reproRunner.session:
 * { ok, first, step(cmd), end() }). The bot makes a throwaway branch s-<id>, the workflow opens
 * Perch Terminal with remote debugging and posts hello.json there with a session key wrapped for the
 * bot; then commands (cmd-N.json) and screens (obs-N.json) go back and forth on that branch,
 * AES-GCM encrypted. The branch is deleted at the end. No report text goes into the workflow inputs.
 */
async function session(osName, { fetchImpl = fetch, startMs = 15 * 60000, pollMs = 2000 } = {}) {
  if (!available()) return { ok: false, error: 'Windows/macOS checks are not set up' };
  if (!['windows', 'macos'].includes(osName)) return { ok: false, error: 'unknown OS' };
  const repo = gcfg().repo;
  const id = `${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
  const branch = `s-${id}`;
  const prefix = osName === 'windows' ? 'win' : 'mac';
  const read = async (name) => {
    const r = await fetchImpl(`${API}/repos/${repo}/contents/${name}?ref=${branch}&t=${Date.now()}`, {
      headers: { authorization: `Bearer ${process.env.REPRO_GITHUB_TOKEN}`, accept: 'application/vnd.github.raw+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'PerchBot repro', 'cache-control': 'no-cache' },
      signal: AbortSignal.timeout(30000)
    }).catch(() => null);
    if (!r || !r.ok) return null;
    try { return JSON.parse(await r.text()); } catch (e) { return null; }
  };
  const write = (name, obj) => gh(fetchImpl, 'PUT', `/repos/${repo}/contents/${name}`, { message: `session ${name}`, branch, content: Buffer.from(JSON.stringify(obj)).toString('base64') });
  const dropBranch = () => gh(fetchImpl, 'DELETE', `/repos/${repo}/git/refs/heads/${branch}`).catch(() => {});
  let runId = null;
  const runDone = async () => {
    try {
      if (!runId) {
        const list = await (await gh(fetchImpl, 'GET', `/repos/${repo}/actions/workflows/${WORKFLOW}/runs?event=workflow_dispatch&per_page=30`)).json();
        runId = (list.workflow_runs || []).find(r => r.display_title === `repro ${id}`)?.id || null;
        return false;
      }
      const run = await (await gh(fetchImpl, 'GET', `/repos/${repo}/actions/runs/${runId}`)).json();
      return run.status === 'completed';
    } catch (e) { return false; }
  };
  try {
    const head = await (await gh(fetchImpl, 'GET', `/repos/${repo}/git/ref/heads/${gcfg().ref || 'main'}`)).json();
    await gh(fetchImpl, 'POST', `/repos/${repo}/git/refs`, { ref: `refs/heads/${branch}`, sha: head.object.sha });
    await gh(fetchImpl, 'POST', `/repos/${repo}/actions/workflows/${WORKFLOW}/dispatches`, { ref: gcfg().ref || 'main', inputs: { id, os: osName, job: JSON.stringify({ app: { session: true } }) } });
  } catch (e) {
    await dropBranch();
    return { ok: false, error: String(e.message).slice(0, 200) };
  }
  // Wait for the runner to install the app and say hello (a few minutes on a fresh machine).
  let key = null, first = null, version = '';
  const deadline = Date.now() + startMs;
  let checks = 0;
  while (!key && Date.now() < deadline) {
    await sleep(pollMs * 2);
    const hello = await read('hello.json');
    if (hello?.key && hello.box && hello.id === id) {
      try {
        key = crypto.privateDecrypt({ key: fs.readFileSync(keyPath(), 'utf8'), padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, Buffer.from(hello.key, 'base64'));
        const h = openBox(key, hello.box);
        first = toObs(h.obs, prefix);
        version = String(h.version || '');
      } catch (e) { key = null; break; }
    } else if (++checks % 10 === 0 && await runDone()) break;
  }
  if (!key) {
    await dropBranch();
    return { ok: false, error: `the ${osName === 'windows' ? 'Windows' : 'macOS'} machine didn't open the app in time` };
  }
  let n = 0;
  const awaitObs = async (name, ms) => {
    const until = Date.now() + ms;
    while (Date.now() < until) {
      const m = await read(name);
      if (m) { try { return toObs(openBox(key, m).obs, prefix); } catch (e) { return null; } }
      await sleep(pollMs);
    }
    return null;
  };
  return {
    id,
    ok: true,
    first,
    version,
    async step(cmd, ms = 120000) {
      n += 1;
      try { await write(`cmd-${n}.json`, sealBox(key, cmd)); } catch (e) { return null; }
      return awaitObs(`obs-${n}.json`, ms);
    },
    async end() {
      n += 1;
      await write(`cmd-${n}.json`, sealBox(key, { action: 'end' })).catch(() => {});
      await sleep(3000);
      await dropBranch();
      return { ok: true, files: [] };
    }
  };
}

module.exports = { available, run, session, unzipFirst, unseal, keyPath };
