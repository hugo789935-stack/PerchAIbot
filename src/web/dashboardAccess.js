'use strict';

/**
 * Who may open the admin dashboard, and from where.
 *
 * - Hosts: the public one (DASHBOARD_PUBLIC_URL, reached through the Cloudflare Tunnel) and the local
 *   ones (an SSH tunnel to 127.0.0.1:3000). Any other Host is refused, so a rebinding DNS name never
 *   reaches the dashboard.
 * - Sign-in: with Discord, for the bot's owners only. The password works on local hosts, and on the
 *   public one only with DASHBOARD_PASSWORD_LOGIN=true.
 * - Sessions: random tokens kept in memory, 12 h at most and 2 h idle, 50 at a time, each valid only on
 *   the kind of host it was issued for.
 * - Every change (POST, PUT, PATCH, DELETE) must come from the dashboard's own page as JSON, and is
 *   recorded with who made it (never its body).
 */

const crypto = require('crypto');
const db = require('../db/sqlite');

const ABSOLUTE_MS = 12 * 3600e3;
const IDLE_MS = 2 * 3600e3;
const MAX_SESSIONS = 50;
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/i;
const WRITES = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function publicUrl() {
  const raw = String(process.env.DASHBOARD_PUBLIC_URL || '').trim().replace(/\/+$/, '');
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && !u.username && !u.password ? u : null;
  } catch (e) { return null; }
}

/** 'public', 'local' or null for the Host the request came to. */
function hostKind(req) {
  const host = String(req.headers?.host || '').toLowerCase();
  const pub = publicUrl();
  if (host && pub && host === pub.host.toLowerCase()) return 'public';
  if (LOCAL_HOST.test(host)) return 'local';
  return null;
}

/** First middleware: an unknown Host never gets past it. */
function hostCheck(req, res, next) {
  if (hostKind(req)) return next();
  res.status(421).type('text/plain').send('Misdirected request');
}

const ownOrigin = (req) => (hostKind(req) === 'public' ? publicUrl().origin : `http://${String(req.headers.host || '').toLowerCase()}`);

/** A change must come from the dashboard's own page, as JSON: a form or a page elsewhere can't make one. */
function guardWrites(req, res, next) {
  if (!WRITES.has(req.method)) return next();
  const origin = req.headers.origin;
  const same = origin ? origin.toLowerCase() === ownOrigin(req) : req.headers['sec-fetch-site'] === 'same-origin';
  const json = /^application\/json\b/i.test(String(req.headers['content-type'] || ''));
  if (same && json) return next();
  return res.status(403).json({ ok: false, error: 'This request did not come from the dashboard page.' });
}

// --- Sessions ----------------------------------------------------------------------------------

const sessions = new Map(); // token -> { userId, name, via, kind, created, lastSeen }
const cookieName = (kind) => (kind === 'public' ? '__Host-perch_session' : 'perch_session');
const cookieOptions = (kind, maxAge) => ({ httpOnly: true, sameSite: 'lax', path: '/', secure: kind === 'public', ...(maxAge ? { maxAge } : {}) });

function prune(now = Date.now()) {
  for (const [token, s] of sessions) if (now - s.created > ABSOLUTE_MS || now - s.lastSeen > IDLE_MS) sessions.delete(token);
  while (sessions.size > MAX_SESSIONS) sessions.delete(sessions.keys().next().value);
}

function startSession(req, res, { userId = '', name = '', via = 'password' } = {}) {
  const kind = hostKind(req) || 'local';
  const token = crypto.randomBytes(32).toString('base64url');
  const now = Date.now();
  sessions.set(token, { userId: String(userId), name: String(name || '').slice(0, 80), via, kind, created: now, lastSeen: now });
  prune(now);
  res.cookie(cookieName(kind), token, cookieOptions(kind, ABSOLUTE_MS));
  return token;
}

/** The session behind this request, or null. Touching it keeps it alive (2 h idle at most). */
function sessionOf(req) {
  const kind = hostKind(req);
  const token = kind ? req.cookies?.[cookieName(kind)] : '';
  if (!token) return null;
  const s = sessions.get(token);
  const now = Date.now();
  if (!s || s.kind !== kind) return null;
  if (now - s.created > ABSOLUTE_MS || now - s.lastSeen > IDLE_MS) { sessions.delete(token); return null; }
  s.lastSeen = now;
  return s;
}

function endSession(req, res) {
  const kind = hostKind(req) || 'local';
  const token = req.cookies?.[cookieName(kind)];
  if (token) sessions.delete(token);
  res.clearCookie(cookieName(kind), cookieOptions(kind));
}

/** After a password change: every other session ends, this one stays. */
function endOtherSessions(req) {
  const kind = hostKind(req) || 'local';
  const keep = req.cookies?.[cookieName(kind)];
  for (const token of [...sessions.keys()]) if (token !== keep) sessions.delete(token);
}

const passwordAllowed = (req) => hostKind(req) === 'local' || process.env.DASHBOARD_PASSWORD_LOGIN === 'true';

// --- Limits and the record of who did what ------------------------------------------------------

const hits = new Map(); // key -> timestamps
function limited(key, max, windowMs = 15 * 60e3) {
  const now = Date.now();
  const list = (hits.get(key) || []).filter(t => now - t < windowMs);
  const over = list.length >= max;
  if (!over) list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some(t => now - t < windowMs)) hits.delete(k);
  return over;
}

const clientIp = (req) => require('./reportsApi').clientIp(req);

function audit(type, { userId = null, title = '', details = {} } = {}) {
  try { db.recordBotEvent({ type, userId, title, details }); } catch (e) { /* the record is best effort */ }
}

/** For requireAuth: a change by a signed-in person goes on the record (method and path, never the body). */
function recordChange(req, session) {
  if (!WRITES.has(req.method) || req.originalUrl.startsWith('/api/auth/')) return;
  audit('dashboard_change', { userId: session.userId || null, title: `${req.method} ${req.originalUrl.split('?')[0]}`.slice(0, 200), details: { via: session.via } });
}

// --- Sign in with Discord -------------------------------------------------------------------------

let discordFetch = (...args) => fetch(...args);
const clientId = () => String(process.env.DISCORD_CLIENT_ID || '').trim();
const clientSecret = () => String(process.env.DISCORD_CLIENT_SECRET || '').trim();
const discordReady = () => Boolean(clientId() && clientSecret() && publicUrl());
const stateCookie = (kind) => (kind === 'public' ? '__Host-perch_oauth' : 'perch_oauth');

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function page(res, status, title, text) {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  res.status(status).set('Cache-Control', 'no-store').type('html').send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(title)}</title><link rel="stylesheet" href="/styles.css"></head>
<body class="auth-page"><main class="auth-card"><h1>${esc(title)}</h1><p>${esc(text)}</p><p><a class="btn btn-primary" href="/">Back to the sign-in page</a></p></main></body></html>`);
}

function beginDiscord(req, res) {
  if (!discordReady()) return page(res, 503, 'Sign-in is not ready', "Sign in with Discord isn't set up on the server yet.");
  // The answer comes back to the public address: the state cookie must be set there too.
  if (hostKind(req) !== 'public') return res.redirect(302, `${publicUrl().origin}/auth/discord`);
  if (limited(`discord:${clientIp(req)}`, 20)) return page(res, 429, 'Too many tries', 'Wait 15 minutes and try again.');
  const state = crypto.randomBytes(32).toString('base64url');
  res.cookie(stateCookie('public'), state, { ...cookieOptions('public', 10 * 60e3) });
  const u = new URL('https://discord.com/oauth2/authorize');
  u.search = new URLSearchParams({ response_type: 'code', client_id: clientId(), scope: 'identify', redirect_uri: `${publicUrl().origin}/auth/discord/callback`, state }).toString();
  res.set('Cache-Control', 'no-store');
  return res.redirect(302, u.toString());
}

const FAILED = "Discord didn't confirm the sign-in. Try again.";

async function finishDiscord(req, res) {
  const kind = hostKind(req);
  if (kind !== 'public' || !discordReady()) return page(res, 400, 'Sign-in failed', FAILED);
  if (limited(`discord:${clientIp(req)}`, 20)) return page(res, 429, 'Too many tries', 'Wait 15 minutes and try again.');
  const code = String(req.query.code || '');
  const state = String(req.query.state || '');
  const want = String(req.cookies?.[stateCookie(kind)] || '');
  res.clearCookie(stateCookie(kind), cookieOptions(kind));
  if (!code || !state || !want || !safeEqual(state, want)) return page(res, 400, 'Sign-in failed', FAILED);
  const form = (fields) => ({ method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(fields).toString(), signal: AbortSignal.timeout(10000) });
  let user = null;
  try {
    const t = await discordFetch('https://discord.com/api/oauth2/token', form({ client_id: clientId(), client_secret: clientSecret(), grant_type: 'authorization_code', code, redirect_uri: `${publicUrl().origin}/auth/discord/callback` }));
    if (!t.ok) throw new Error(`token exchange answered ${t.status}`);
    const token = (await t.json())?.access_token;
    if (!token) throw new Error('no access token');
    const me = await discordFetch('https://discord.com/api/users/@me', { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10000) });
    if (!me.ok) throw new Error(`users/@me answered ${me.status}`);
    user = await me.json();
    // Only the id was needed: the token goes back at once.
    discordFetch('https://discord.com/api/oauth2/token/revoke', form({ client_id: clientId(), client_secret: clientSecret(), token, token_type_hint: 'access_token' })).catch(() => {});
  } catch (err) {
    console.warn('[DASHBOARD] Discord sign-in failed:', err.message);
    return page(res, 502, 'Sign-in failed', FAILED);
  }
  const id = String(user?.id || '');
  const ip = clientIp(req);
  if (!/^\d{15,22}$/.test(id) || !require('../bot/adminCommands').isOwner(id)) {
    audit('dashboard_signin_refused', { userId: /^\d{15,22}$/.test(id) ? id : null, title: 'Dashboard sign-in refused: not an owner', details: { ip } });
    return page(res, 403, 'Not allowed', "This Discord account can't open the PerchBot admin. Only the bot's owners can.");
  }
  const name = String(user.global_name || user.username || 'owner');
  startSession(req, res, { userId: id, name, via: 'discord' });
  audit('dashboard_signin', { userId: id, title: 'Dashboard sign-in', details: { via: 'discord', ip } });
  return res.redirect(303, '/');
}

module.exports = {
  hostKind, hostCheck, guardWrites, publicUrl,
  startSession, sessionOf, endSession, endOtherSessions, passwordAllowed,
  limited, clientIp, audit, recordChange,
  discordReady, beginDiscord, finishDiscord,
  _sessions: sessions,
  _setDiscordFetch: (fn) => { discordFetch = fn; }
};
