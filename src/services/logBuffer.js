'use strict';

/**
 * Keeps the last N console lines in memory so the dashboard and the owners ("logs", read_bot_logs)
 * can see them. Secrets that might appear in error messages are redacted.
 *
 * The lines are also appended to data/logs/perchbot.log (one JSON object per line), so a restart or a
 * deploy doesn't wipe them: on start the file is read back, lines older than KEEP_DAYS are dropped and
 * the file is rewritten with what's left. Between restarts it rotates at FILE_MAX (one older file kept).
 */

const fs = require('fs');
const path = require('path');
const util = require('util');

const MAX_LINES = 2000;
const KEEP_DAYS = 30;
const FILE_MAX = 1024 * 1024;
const lines = [];
let installed = false;
let file = null;
let fileSize = 0;

const SECRET_PATTERNS = [
  /AIza[0-9A-Za-z_-]{20,}/g, // Google API keys
  /AQ\.[0-9A-Za-z_-]{20,}/g, // Google Cloud (Vertex express) API keys
  /ya29\.[0-9A-Za-z_.-]+/g, // OAuth tokens
  /nvapi-[0-9A-Za-z_-]{20,}/g, // NVIDIA API catalog keys
  /sk-or-(?:v1-)?[0-9A-Za-z_-]{20,}/g, // OpenRouter keys
  /\bsk-[0-9A-Za-z_-]{24,}/g, // other OpenAI-style keys
  /[MN][A-Za-z\d]{23,25}\.[\w-]{6}\.[\w-]{27,}/g, // Discord bot tokens
  /(x-goog-api-key|authorization)["']?\s*[:=]\s*["']?(?:(?:Bearer|Basic|Bot|Token)\s+)?[^\s"',}]+/gi,
  /\b(https?:\/\/)[^\s:@/]+:[^\s@/]+@/gi
];

// The same detector AutoMod uses (more key formats, passwords, cards, IBANs), once it can be loaded.
let fullRedact = null;
let redacting = false;
function redact(s) {
  let out = s;
  for (const re of SECRET_PATTERNS) out = out.replace(re, '[redacted]');
  if (redacting) return out;
  redacting = true;
  try {
    if (!fullRedact) fullRedact = require('./linkSafety').redactSecrets;
    out = fullRedact(out);
  } catch (e) { /* not loadable yet: the patterns above still ran */ } finally { redacting = false; }
  return out;
}

/** "2026-11-22 10:45:38" (UTC, the stored format) → ms. */
const tsMs = (ts) => Date.parse(`${String(ts).replace(' ', 'T')}Z`);

function writeLine(entry) {
  if (!file) return;
  try {
    const row = `${JSON.stringify(entry)}\n`;
    if (fileSize + row.length > FILE_MAX) {
      fs.renameSync(file, `${file}.1`);
      fileSize = 0;
    }
    fs.appendFileSync(file, row, { mode: 0o600 });
    fileSize += row.length;
  } catch (e) { /* logging must never break the bot */ }
}

function push(level, args) {
  const text = redact(util.format(...args));
  const ts = new Date().toISOString().replace('T', ' ').slice(0, 19);
  for (const l of text.split('\n').slice(0, 20)) {
    const entry = { ts, level, text: l.slice(0, 1000) };
    lines.push(entry);
    writeLine(entry);
  }
  if (lines.length > MAX_LINES) lines.splice(0, lines.length - MAX_LINES);
  return text;
}

/** The saved lines from earlier runs (newest last), at most MAX_LINES and KEEP_DAYS old. */
function load(target, now = Date.now()) {
  const cutoff = now - KEEP_DAYS * 86400e3;
  const out = [];
  for (const f of [`${target}.1`, target]) {
    let raw = '';
    try { raw = fs.readFileSync(f, 'utf8'); } catch (e) { continue; }
    for (const row of raw.split('\n')) {
      if (!row) continue;
      try {
        const e = JSON.parse(row);
        if (e && typeof e.text === 'string' && tsMs(e.ts) >= cutoff) out.push({ ts: String(e.ts), level: String(e.level || 'log'), text: e.text });
      } catch (err) { /* a half-written line */ }
    }
  }
  return out.slice(-MAX_LINES);
}

/**
 * Hook console.* (once). `dir` is where perchbot.log lives (default: <data dir>/logs);
 * `persist: false` keeps everything in memory only.
 */
function install({ dir = null, persist = true, now = Date.now() } = {}) {
  if (installed) return;
  installed = true;
  if (persist) {
    try {
      const dataDir = process.env.PERCH_DATA_DIR ? path.resolve(process.env.PERCH_DATA_DIR) : path.resolve(__dirname, '..', '..', 'data');
      const logDir = dir || path.join(dataDir, 'logs');
      fs.mkdirSync(logDir, { recursive: true });
      const target = path.join(logDir, 'perchbot.log');
      const kept = load(target, now);
      lines.push(...kept);
      // Rewrite with only what's kept: the file never holds more than MAX_LINES lines from before this start.
      const body = kept.map(e => JSON.stringify(e)).join('\n');
      fs.writeFileSync(target, body ? `${body}\n` : '', { mode: 0o600 });
      try { fs.unlinkSync(`${target}.1`); } catch (e) { /* none */ }
      file = target;
      fileSize = Buffer.byteLength(body ? `${body}\n` : '');
    } catch (e) { file = null; }
  }
  for (const level of ['log', 'info', 'warn', 'error']) {
    const orig = console[level].bind(console);
    // stdout (docker logs) gets the redacted text too, not the raw arguments.
    console[level] = (...args) => {
      orig(push(level, args));
    };
  }
}

function getLines(limit = 200, { level = null } = {}) {
  const list = level ? lines.filter(l => l.level === level) : lines;
  return list.slice(-Math.max(1, Math.min(limit, MAX_LINES)));
}

/**
 * Lines for an owner: `query` keeps lines with every word in it (case-insensitive), `level` "error"
 * or "warn" (warn includes errors), `hours` only the recent ones. Newest last.
 */
function search({ query = '', level = '', hours = 0, limit = 80, now = Date.now() } = {}) {
  const words = String(query || '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
  const lv = String(level || '').toLowerCase();
  const levels = lv.startsWith('err') ? ['error'] : lv.startsWith('warn') ? ['warn', 'error'] : null;
  const since = Number(hours) > 0 ? now - Number(hours) * 3600e3 : 0;
  const hits = lines.filter(l => (!levels || levels.includes(l.level))
    && (!since || tsMs(l.ts) >= since)
    && words.every(w => l.text.toLowerCase().includes(w)));
  const n = Math.max(1, Math.min(Number(limit) || 80, 200));
  return { total: hits.length, lines: hits.slice(-n), oldest: lines[0]?.ts || null };
}

/** One readable line: "11-22 10:45:38 WARN [X] …". */
const format = (l) => `${l.ts.slice(5)} ${l.level === 'log' || l.level === 'info' ? '' : `${l.level.toUpperCase()} `}${l.text}`;

/** Tests: start from nothing. */
function _reset() { lines.length = 0; installed = false; file = null; fileSize = 0; }

module.exports = { install, getLines, search, format, redact, load, _reset, push: (level, ...args) => push(level, args), MAX_LINES };
