'use strict';
/**
 * Uploads repro/github/* to the runners repo (helpForum.repro.github.repo) through the GitHub
 * Contents API, one commit per changed file; unchanged files are skipped (same git blob sha).
 * Run it where REPRO_GITHUB_TOKEN is set, i.e. inside the bot's container:
 *   docker exec perchbot node scripts/push_repro_runners.js /tmp/repro-github
 * (copy repro/github there first; the bot image doesn't ship it).
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('../src/config');

const root = process.argv[2] || path.join(__dirname, '..', 'repro', 'github');
const repo = process.argv[3] || config.helpForum?.repro?.github?.repo;
const token = process.env.REPRO_GITHUB_TOKEN;
const FILES = ['README.md', 'bot-public.pem', 'runner.mjs', '.github/workflows/repro.yml'];
const h = { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'PerchBot setup' };
const blobSha = (buf) => crypto.createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${buf.length}\0`), buf])).digest('hex');

(async () => {
  if (!repo || !token) throw new Error('needs helpForum.repro.github.repo and REPRO_GITHUB_TOKEN');
  let failed = 0;
  for (const f of FILES) {
    const buf = fs.readFileSync(path.join(root, f));
    const url = `https://api.github.com/repos/${repo}/contents/${f}`;
    const cur = await fetch(url, { headers: h, signal: AbortSignal.timeout(30000) });
    // Only a 404 means "not there yet": any other error (401, 403, 5xx) must not be taken as a new file.
    if (!cur.ok && cur.status !== 404) { console.log(`${f}: failed to read it (${cur.status})`); failed += 1; continue; }
    const sha = cur.ok ? (await cur.json()).sha : undefined;
    if (sha === blobSha(buf)) { console.log(`${f}: unchanged`); continue; }
    const r = await fetch(url, { method: 'PUT', headers: { ...h, 'content-type': 'application/json' }, body: JSON.stringify({ message: `${sha ? 'Update' : 'Add'} ${f}`, content: buf.toString('base64'), ...(sha ? { sha } : {}) }), signal: AbortSignal.timeout(30000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) failed += 1;
    console.log(`${f}: ${r.ok ? `pushed ${String(j.commit?.sha || '').slice(0, 7)}` : `failed ${r.status} ${j.message || ''}`}`);
  }
  if (failed) process.exitCode = 1;
})().catch((e) => { console.error(e.message); process.exitCode = 1; });
