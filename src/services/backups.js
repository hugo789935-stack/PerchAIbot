'use strict';

/**
 * Nightly copy of the bot's database (reports, solved-post memory, API keys, AMA votes, profiles...)
 * plus data/config.json, into data/backups/, gzip'd. The last 14 days are kept (config.backups.keepDays).
 * Each copy is a consistent snapshot (VACUUM INTO) checked with PRAGMA quick_check before it is kept.
 * scripts/pull_backup.sh copies the newest one to the Mac every day, so a dead server loses at most a day.
 * config.backups: { enabled (default true), hour (default 4, server time), keepDays (14) }.
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const config = require('../config');
const db = require('../db/sqlite');

const cfg = () => config.backups || {};
const dir = () => path.join(config.DATA_DIR, 'backups');
const KEY = 'backup_last';
let timer = null;

const stamp = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Make one backup now. Returns { file, bytes, ms } or throws. Compression runs off the main thread. */
async function backupNow({ now = new Date() } = {}) {
  const t0 = Date.now();
  fs.mkdirSync(dir(), { recursive: true });
  const day = stamp(now);
  const tmp = path.join(dir(), `.perch-${day}-${process.pid}.db`);
  const file = path.join(dir(), `perch-${day}.db.gz`);
  fs.rmSync(tmp, { force: true });
  try {
    db.getDb().exec(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
    const { DatabaseSync } = require('node:sqlite');
    const check = new DatabaseSync(tmp, { readOnly: true });
    const ok = check.prepare('PRAGMA quick_check').get();
    check.close();
    if (Object.values(ok || {})[0] !== 'ok') throw new Error(`integrity check: ${JSON.stringify(ok)}`);
    await require('stream/promises').pipeline(fs.createReadStream(tmp), zlib.createGzip({ level: 6 }), fs.createWriteStream(`${file}.part`));
    fs.renameSync(`${file}.part`, file);
    fs.chmodSync(file, 0o600);
    const conf = path.join(config.DATA_DIR, 'config.json');
    if (fs.existsSync(conf)) { const copy = path.join(dir(), `config-${day}.json`); fs.copyFileSync(conf, copy); fs.chmodSync(copy, 0o600); }
    const bytes = fs.statSync(file).size;
    prune(now);
    // `at` is the backup's own time (the `now` it was taken for), so due() reasons about the same clock.
    const res = { file: path.basename(file), bytes, ms: Date.now() - t0, at: now.getTime(), ok: true };
    db.kvSet(KEY, res);
    console.log(`[BACKUP] ${res.file} · ${(bytes / 1048576).toFixed(1)} MB · ${res.ms} ms`);
    return res;
  } finally {
    fs.rmSync(tmp, { force: true });
    fs.rmSync(`${file}.part`, { force: true });
  }
}

/** Remove copies older than keepDays (the newest is always kept), and old hand-made snapshots. */
function prune(now = new Date()) {
  const keep = Math.max(1, Number(cfg().keepDays ?? 14));
  const cut = now.getTime() - keep * 86400e3;
  const files = list();
  let removed = 0;
  // Leftovers of a run that died half-way (a full disk, a restart): temp copies and .part files.
  for (const n of fs.existsSync(dir()) ? fs.readdirSync(dir()) : []) {
    if (/^\.perch-.*\.db$|\.part$/.test(n) && fs.statSync(path.join(dir(), n)).mtimeMs < now.getTime() - 3600e3) fs.rmSync(path.join(dir(), n), { force: true });
  }
  // Snapshots taken by hand or by a deploy (perch_facts.<stamp>.json, perch_before_<what>.db): 30 days,
  // always keeping the newest 5 facts snapshots.
  const odd = (fs.existsSync(dir()) ? fs.readdirSync(dir()) : [])
    .filter(n => /^perch_facts\.\d{8}-\d{6}\.json$|^perch_before_.+\.db(\.gz)?$/.test(n))
    .map(n => ({ n, t: fs.statSync(path.join(dir(), n)).mtimeMs })).sort((a, b) => b.t - a.t);
  const facts = odd.filter(f => f.n.startsWith('perch_facts.'));
  for (const f of odd) {
    if (f.t < now.getTime() - 30 * 86400e3 && !facts.slice(0, 5).includes(f)) { fs.rmSync(path.join(dir(), f.n), { force: true }); removed += 1; }
  }
  for (const f of files.slice(1)) {
    if (f.day.getTime() < cut) {
      fs.rmSync(path.join(dir(), f.name), { force: true });
      fs.rmSync(path.join(dir(), `config-${f.name.slice(6, 16)}.json`), { force: true });
      removed += 1;
    }
  }
  return removed;
}

/** The backups on disk, newest first: [{ name, day, bytes }]. */
function list() {
  if (!fs.existsSync(dir())) return [];
  return fs.readdirSync(dir()).filter(n => /^perch-\d{4}-\d{2}-\d{2}\.db\.gz$/.test(n))
    .map(name => ({ name, day: new Date(`${name.slice(6, 16)}T00:00:00`), bytes: fs.statSync(path.join(dir(), name)).size }))
    .sort((a, b) => b.day - a.day);
}

const last = () => db.kvGet(KEY) || null;

/**
 * Due once a night: past today's backup hour with no backup since then. A gap over 30 hours (the bot
 * was down, the night's run failed) or no backup at all catches up at once.
 */
function due(now = new Date()) {
  const l = last();
  const lastOk = l?.ok !== false ? l?.at : (l.at || 0);
  if (!lastOk) return true;
  if (now.getTime() - lastOk > 30 * 3600e3) return true;
  const h = new Date(now);
  h.setHours(Number(cfg().hour ?? 4), 0, 0, 0);
  return now >= h && lastOk < h.getTime();
}

function start() {
  if (timer || cfg().enabled === false || process.env.PERCHBOT_LIVE_TEST === '1') return;
  let running = false;
  const tick = async () => {
    if (running || !due()) return;
    running = true;
    try { await backupNow(); } catch (e) {
      db.kvSet(KEY, { ...(last() || {}), ok: false, error: e.message, failedAt: Date.now() });
      console.warn('[BACKUP] failed:', e.message);
    } finally { running = false; }
  };
  setTimeout(tick, 2 * 60000).unref?.();
  timer = setInterval(tick, 30 * 60000);
  timer.unref?.();
}

module.exports = { start, backupNow, prune, list, last, due };
