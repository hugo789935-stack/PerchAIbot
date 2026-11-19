'use strict';

/**
 * Client for the repro sandbox (repro/runner.js, the `repro` service in docker-compose.yml).
 * The only link between the two is a folder of job files: the bot writes <id>.job.json, the
 * sandbox answers with <id>.result.json and <id>/*.png. The sandbox runs untrusted installs, so
 * everything read back is treated as hostile: regular files only (no symlinks), size caps, PNGs
 * and MP4s checked by their signature, and nothing outside the job's own names.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('../config');

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const SHOT = /^[a-z0-9-]{1,40}\.(png|mp4)$/;
// A real file of that type: PNG signature, or an MP4 'ftyp' box right at the start.
const looksRight = (name, buf) => (name.endsWith('.png') ? buf.subarray(0, 8).equals(PNG) : buf.length > 12 && buf.subarray(4, 8).toString('latin1') === 'ftyp');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const jobsDir = () => process.env.REPRO_JOBS_DIR || config.helpForum?.repro?.runnerDir || '/app/repro-jobs';

/** Read a regular file without following symlinks; null if it's anything else or too big. */
function readSafe(file, max) {
  let fd;
  try {
    fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
    const st = fs.fstatSync(fd);
    if (!st.isFile() || st.size > max) return null;
    return fs.readFileSync(fd);
  } catch (e) {
    return null;
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

/** The sandbox's heartbeat, or null when it isn't running (no folder, stale or broken file). */
function status({ dir = jobsDir(), maxAgeMs = 120000 } = {}) {
  if (config.helpForum?.repro?.sandbox === false) return null;
  const buf = readSafe(path.join(dir, 'runner.json'), 64 * 1024);
  if (!buf) return null;
  try {
    const s = JSON.parse(buf.toString('utf8'));
    return Number(s.ts) > Date.now() - maxAgeMs ? s : null;
  } catch (e) {
    return null;
  }
}

function cleanup(dir, id) {
  for (const n of [`${id}.job.json`, `${id}.result.json`]) fs.rmSync(path.join(dir, n), { force: true });
  // rmSync never follows symlinks inside the folder, it unlinks them.
  fs.rmSync(path.join(dir, id), { recursive: true, force: true });
}

/**
 * Queue a job and wait for its result. Returns { ok, ms, result, error, files: [{ name, data }] }.
 * The sandbox runs one job at a time, so `ms` covers waiting in line too.
 */
async function submit(type, payload = {}, { dir = jobsDir(), ms = 300000, pollMs = 1000 } = {}) {
  const id = `${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
  const tmp = path.join(dir, `.${id}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify({ ...payload, id, type, at: Date.now() }), { mode: 0o600 });
  fs.renameSync(tmp, path.join(dir, `${id}.job.json`));
  const deadline = Date.now() + ms;
  try {
    while (Date.now() < deadline) {
      await sleep(pollMs);
      const buf = readSafe(path.join(dir, `${id}.result.json`), 1024 * 1024);
      if (!buf) continue;
      let res;
      try { res = JSON.parse(buf.toString('utf8')); } catch (e) { return { ok: false, error: 'unreadable result', files: [] }; }
      const files = [];
      const out = path.join(dir, id);
      let names = [];
      try { if (fs.lstatSync(out).isDirectory()) names = fs.readdirSync(out); } catch (e) { /* no screenshots */ }
      for (const name of names.filter(n => SHOT.test(n)).sort().slice(0, 10)) {
        const data = readSafe(path.join(out, name), name.endsWith('.mp4') ? 9 * 1024 * 1024 : 8 * 1024 * 1024);
        if (data && looksRight(name, data)) files.push({ name, data });
      }
      return { ok: Boolean(res.ok), ms: Number(res.ms) || 0, result: res.result && typeof res.result === 'object' ? res.result : {}, error: res.error ? String(res.error).slice(0, 300) : '', files };
    }
    return { ok: false, error: 'the sandbox did not answer in time', files: [] };
  } finally {
    try { cleanup(dir, id); } catch (e) { /* already gone */ }
  }
}

/**
 * An interactive job (the "app" session): start it, send one command at a time, read back each
 * observation (JSON + optional screenshot), end it. Returns null when the sandbox doesn't answer.
 */
async function session(type, payload = {}, { dir = jobsDir(), startMs = 180000, pollMs = 300 } = {}) {
  const id = `${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
  const tmp = path.join(dir, `.${id}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify({ ...payload, id, type, at: Date.now() }), { mode: 0o600 });
  fs.renameSync(tmp, path.join(dir, `${id}.job.json`));
  const readShot = (name) => {
    if (!name || !SHOT.test(name)) return null;
    const data = readSafe(path.join(dir, id, name), 8 * 1024 * 1024);
    return data && looksRight(name, data) ? { name, data } : null;
  };
  const readObs = async (n, ms) => {
    const deadline = Date.now() + ms;
    while (Date.now() < deadline) {
      const buf = readSafe(path.join(dir, `${id}.obs-${n}.json`), 512 * 1024);
      if (buf) {
        fs.rmSync(path.join(dir, `${id}.obs-${n}.json`), { force: true });
        try { const obs = JSON.parse(buf.toString('utf8')); return { obs, shot: readShot(obs.shot) }; } catch (e) { return null; }
      }
      // The session ended early (failed to start, crashed): stop waiting.
      if (fs.existsSync(path.join(dir, `${id}.result.json`))) return null;
      await sleep(pollMs);
    }
    return null;
  };
  const finish = async (ms) => {
    const deadline = Date.now() + ms;
    let res = null;
    while (Date.now() < deadline && !res) {
      const buf = readSafe(path.join(dir, `${id}.result.json`), 1024 * 1024);
      if (buf) { try { res = JSON.parse(buf.toString('utf8')); } catch (e) { res = { ok: false, error: 'unreadable result' }; } }
      else await sleep(pollMs);
    }
    const files = [];
    let names = [];
    try { if (fs.lstatSync(path.join(dir, id)).isDirectory()) names = fs.readdirSync(path.join(dir, id)); } catch (e) { /* none */ }
    for (const name of names.filter(n => /\.mp4$/.test(n))) { const f = readShot(name); if (f) files.push(f); }
    try {
      for (const n of fs.readdirSync(dir).filter(x => x.startsWith(`${id}.`))) fs.rmSync(path.join(dir, n), { force: true });
      fs.rmSync(path.join(dir, id), { recursive: true, force: true });
    } catch (e) { /* already gone */ }
    return { ok: Boolean(res?.ok), result: res?.result || {}, error: res?.error || (res ? '' : 'the sandbox did not answer in time'), files };
  };
  const first = await readObs(0, startMs);
  if (!first) {
    const r = await finish(5000);
    return { id, ok: false, error: r.error || 'the app session did not start', result: r.result };
  }
  let n = 0;
  return {
    id,
    ok: true,
    first,
    async step(cmd, ms = 90000) {
      n += 1;
      const t = path.join(dir, `.${id}.cmd-${n}.tmp`);
      fs.writeFileSync(t, JSON.stringify(cmd), { mode: 0o600 });
      fs.renameSync(t, path.join(dir, `${id}.cmd-${n}.json`));
      return readObs(n, ms);
    },
    async end(ms = 60000) {
      n += 1;
      const t = path.join(dir, `.${id}.cmd-${n}.tmp`);
      fs.writeFileSync(t, JSON.stringify({ action: 'end' }), { mode: 0o600 });
      fs.renameSync(t, path.join(dir, `${id}.cmd-${n}.json`));
      return finish(ms);
    }
  };
}

module.exports = { status, submit, session, readSafe, jobsDir };
