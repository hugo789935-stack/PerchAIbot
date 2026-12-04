'use strict';

/**
 * Dashboard password.
 *
 * Staff can change the password from the dashboard (Configuration tab). The new password is
 * stored only as a scrypt hash in data/dashboard_auth.json, which then takes over from
 * DASHBOARD_PASSWORD in .env. Deleting that file (or `node scripts/dashboard_password.js --reset`)
 * goes back to the .env password.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('../config');

const SCRYPT = { N: 16384, r: 8, p: 1 };
const MAX_LENGTH = 512; // longer input is refused before any hashing
// Async scrypt: hashing a password never blocks the bot.
const scrypt = (password, salt, keylen, params) => new Promise((resolve, reject) => crypto.scrypt(password, salt, keylen, params, (err, key) => (err ? reject(err) : resolve(key))));
const KEYLEN = 64;
const WEAK = new Set(['perchadmin', 'password', 'password1', 'password123', '1234567890', '12345678910', 'qwertyuiop', 'perchbot123', 'perchai123']);

const authFile = () => process.env.DASHBOARD_AUTH_FILE || path.join(config.DATA_DIR, 'dashboard_auth.json');
const envPassword = () => {
  const p = process.env.DASHBOARD_PASSWORD || '';
  return p && p !== 'perchadmin' ? p : '';
};

function readStored() {
  try {
    const j = JSON.parse(fs.readFileSync(authFile(), 'utf8'));
    if (j && typeof j.hash === 'string' && typeof j.salt === 'string') return j;
  } catch { /* no stored password */ }
  return null;
}

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/** Where the active password comes from: 'dashboard' (changed in the UI), 'env' (.env) or 'none'. */
function source() {
  if (readStored()) return 'dashboard';
  return envPassword() ? 'env' : 'none';
}

const isConfigured = () => source() !== 'none';

async function verify(password) {
  if (typeof password !== 'string' || !password || password.length > MAX_LENGTH) return false;
  const stored = readStored();
  if (stored) {
    try {
      const params = { N: stored.N || SCRYPT.N, r: stored.r || SCRYPT.r, p: stored.p || SCRYPT.p };
      const want = Buffer.from(stored.hash, 'base64');
      const got = await scrypt(password, Buffer.from(stored.salt, 'base64'), want.length || KEYLEN, params);
      return got.length === want.length && crypto.timingSafeEqual(got, want);
    } catch {
      return false;
    }
  }
  const env = envPassword();
  return Boolean(env) && safeEqual(password, env);
}

/** Returns an error message, or null when the password is acceptable. */
function validateNew(password) {
  if (typeof password !== 'string') return 'Enter a new password.';
  if (password.length < 10) return 'Use at least 10 characters.';
  if (password.length > 200) return 'Use 200 characters or fewer.';
  if (/[\u0000-\u001f\u007f]/.test(password)) return 'The password has a control character (a pasted line break?). Type it again.';
  if (/^(.)\1+$/.test(password) || WEAK.has(password.toLowerCase())) return 'That password is too easy to guess.';
  return null;
}

async function setPassword(password) {
  const err = validateNew(password);
  if (err) throw new Error(err);
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, KEYLEN, SCRYPT);
  const record = { algo: 'scrypt', ...SCRYPT, salt: salt.toString('base64'), hash: hash.toString('base64'), updatedAt: new Date().toISOString() };
  const file = authFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(record, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmp, file);
  return { updatedAt: record.updatedAt };
}

/** Forget the dashboard-set password and go back to DASHBOARD_PASSWORD from .env. */
function reset() {
  try { fs.unlinkSync(authFile()); return true; } catch { return false; }
}

function info() {
  const stored = readStored();
  return { source: source(), updatedAt: stored?.updatedAt || null };
}

module.exports = { verify, validateNew, setPassword, reset, source, isConfigured, info, authFile };
