#!/usr/bin/env node
'use strict';

/**
 * One-time Reddit sign-in for PerchBot's Reddit account (works for accounts made with "Continue with
 * Google", which have no password). Run it on your own computer:
 *
 *   REDDIT_CLIENT_ID=… REDDIT_CLIENT_SECRET=… node scripts/reddit_auth.js
 *
 * 1. Create the app first at https://www.reddit.com/prefs/apps (signed in as the bot account):
 *    type "web app", redirect uri http://localhost:8787/reddit_callback.
 * 2. This script prints a reddit.com link: open it, sign in as the bot account and press "Allow".
 * 3. The refresh token is saved to ~/.perch_reddit_token (only you can read it); it is never printed.
 *    Put it on the server as REDDIT_REFRESH_TOKEN in ~/perchbot/.env (see README, "Reddit").
 */

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const id = String(process.env.REDDIT_CLIENT_ID || '').trim();
const secret = String(process.env.REDDIT_CLIENT_SECRET || '').trim();
if (!id) { console.error('Set REDDIT_CLIENT_ID (and REDDIT_CLIENT_SECRET for a "web app").'); process.exit(2); }
const PORT = 8787;
const REDIRECT = `http://localhost:${PORT}/reddit_callback`;
const state = crypto.randomBytes(12).toString('hex');
const scopes = 'identity read submit privatemessages history';
const url = `https://www.reddit.com/api/v1/authorize?client_id=${encodeURIComponent(id)}&response_type=code&state=${state}&redirect_uri=${encodeURIComponent(REDIRECT)}&duration=permanent&scope=${encodeURIComponent(scopes)}`;
const OUT = path.join(os.homedir(), '.perch_reddit_token');

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, REDIRECT);
  if (u.pathname !== '/reddit_callback') { res.writeHead(404).end(); return; }
  const done = (code, msg) => { res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8' }).end(msg); };
  if (u.searchParams.get('state') !== state) { done(400, 'Wrong state, start again.'); return; }
  if (u.searchParams.get('error')) { done(400, `Reddit said: ${u.searchParams.get('error')}`); console.error('Reddit said:', u.searchParams.get('error')); server.close(); process.exitCode = 1; return; }
  try {
    const r = await fetch('https://www.reddit.com/api/v1/access_token', {
      method: 'POST',
      headers: { authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`, 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'nodejs:perchbot-auth:1.0' },
      body: new URLSearchParams({ grant_type: 'authorization_code', code: u.searchParams.get('code') || '', redirect_uri: REDIRECT }).toString()
    });
    const d = await r.json().catch(() => ({}));
    if (!d.refresh_token) throw new Error(`no refresh token (${r.status}${d.error ? ` ${d.error}` : ''})`);
    fs.writeFileSync(OUT, `${d.refresh_token}\n`, { mode: 0o600 });
    fs.chmodSync(OUT, 0o600); // the mode above only applies to a new file
    done(200, 'Done. You can close this tab and go back to the terminal.');
    console.log(`Saved the refresh token to ${OUT}. Next: add it to the server's .env as REDDIT_REFRESH_TOKEN (README, "Reddit").`);
  } catch (e) {
    done(500, `Failed: ${e.message}`);
    console.error('Failed:', e.message);
    process.exitCode = 1;
  }
  server.close();
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('Open this link, sign in as the bot\'s Reddit account and press "Allow":\n');
  console.log(url, '\n');
  console.log(`Waiting on ${REDIRECT} …`);
});
