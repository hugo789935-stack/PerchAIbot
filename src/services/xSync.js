'use strict';

/**
 * Keeps learning from @PerchTerminal on X. Every 5 minutes it reads the public profile through
 * FxTwitter's API (the open-source embed service, no X account needed), joins Perch's own reply
 * threads into one post, and saves new posts to data/x_posts.json and the announcements table, where
 * the AI and the #changelog notes find them. New posts also go to eventsSync, which turns time-bound
 * ones (a free weekend, a livestream) into Discord events.
 * config.xSync: { enabled, handle (default PerchTerminal), everyMinutes (default 5) }.
 */

const fs = require('fs');
const path = require('path');
const config = require('../config');

const cfg = () => config.xSync || {};
const handle = () => String(cfg().handle || 'PerchTerminal').replace(/^@/, '');
const X_POSTS_PATH = () => path.join(config.DATA_DIR, 'x_posts.json');
const clip = (s, n) => { const t = String(s ?? '').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
let timer = null;

/** A post's text with t.co links expanded (FxTwitter's facets), the picture links dropped, and a quoted post noted. */
function textOf(t) {
  const raw = t.raw_text || {};
  let text = String(raw.text ?? t.text ?? '');
  for (const f of raw.facets || []) {
    if (!f?.original) continue;
    if (f.type === 'media') text = text.split(f.original).join('');
    else if (f.type === 'url' && /^https?:\/\//.test(f.replacement || '')) text = text.split(f.original).join(f.replacement);
  }
  text = text.replace(/[ \t]+\n/g, '\n').replace(/[ \t]{2,}/g, ' ').trim();
  const q = t.quote;
  if (q && (q.text || q.raw_text?.text)) text += `\n\n(Quoting @${q.author?.screen_name || 'someone'}: ${clip(String(q.raw_text?.text || q.text).replace(/https:\/\/t\.co\/\w+/g, '').trim(), 280)})`;
  return text;
}

/** The newest posts (a page of ~20), oldest first. */
async function fetchPosts(fetchImpl = fetch, { tries = 3, waitMs = 10000 } = {}) {
  // FxTwitter answers 404 with no results now and then (X limits it): try a few times.
  let data = null;
  for (let i = 0; i < tries && !data; i++) {
    if (i) await new Promise(r => setTimeout(r, waitMs));
    const r = await fetchImpl(`https://api.fxtwitter.com/2/profile/${encodeURIComponent(handle())}/statuses`, {
      headers: { 'user-agent': 'PerchBot (Discord community bot)' }, signal: AbortSignal.timeout(20000)
    }).catch(() => null);
    const d = r ? await r.json().catch(() => null) : null;
    if (d && Array.isArray(d.results) && d.results.length) data = d;
  }
  if (!data) throw new Error('FxTwitter returned no posts (it does that now and then; next try later)');
  const me = handle().toLowerCase();
  const seen = new Set();
  const own = (data.results || []).filter((t) => {
    if (!t?.id || seen.has(t.id) || String(t.author?.screen_name || '').toLowerCase() !== me) return false;
    seen.add(t.id);
    return true;
  });
  // Perch's own follow-ups in a thread ("How it works: …") join the post they continue.
  const byId = new Map(own.map(t => [t.id, { ...t, parts: [textOf(t)] }]));
  const roots = [];
  const parentOf = (t) => {
    const rt = t.replying_to;
    const toWho = String(typeof rt === 'string' ? rt : rt?.screen_name || '').toLowerCase();
    const id = String(t.replying_to_status || rt?.status || rt?.post || rt?.id || '');
    return id && (!toWho || toWho.includes(me)) ? id : '';
  };
  for (const t of [...own].sort((a, b) => (a.created_timestamp || 0) - (b.created_timestamp || 0))) {
    const parentId = parentOf(t);
    // The root of the thread (a reply to a reply joins the first post).
    let parent = parentId ? byId.get(parentId) : null;
    while (parent && parent.joinedTo) parent = byId.get(parent.joinedTo);
    if (parent && parent.id !== t.id) { parent.parts.push(textOf(t)); byId.get(t.id).joinedTo = parent.id; continue; }
    const root = byId.get(t.id);
    // A follow-up to an older post that isn't on this page: saved onto that post by save().
    if (parentId) root.continues = `x-${parentId}`;
    roots.push(root);
  }
  return roots.filter(Boolean).map((t) => {
    const text = t.parts.filter(Boolean).join('\n\n').trim();
    return {
      ...(t.continues ? { continues: t.continues } : {}),
      id: `x-${t.id}`,
      date: new Date((t.created_timestamp || 0) * 1000 || Date.parse(t.created_at) || Date.now()).toISOString(),
      title: clip(text.split('\n').find(l => l.trim()) || 'Perch on X', 110),
      content: clip(text, 2000),
      url: t.url || `https://x.com/${handle()}/status/${t.id}`,
      image: t.media?.all?.find(m => m.type === 'photo')?.url || t.media?.all?.[0]?.thumbnail_url || null
    };
  });
}

/**
 * Merge posts into data/x_posts.json (newest first, 80 kept). A saved post whose thread grew (Perch
 * added "check your emails" hours later) gets the new parts, and a follow-up to an older saved post
 * joins it instead of becoming a post of its own. Returns { fresh, updated } (also iterable as fresh).
 */
function save(posts) {
  let file = {};
  try { file = JSON.parse(fs.readFileSync(X_POSTS_PATH(), 'utf8')); } catch (e) { /* first run */ }
  const old = Array.isArray(file.posts) ? file.posts.map(p => ({ ...p })) : [];
  const byId = new Map(old.map(p => [p.id, p]));
  const fresh = [], updated = [];
  for (const { continues, ...p } of posts) {
    const host = byId.get(p.id) || (continues && byId.get(continues)) || null;
    if (!host) { fresh.push(p); byId.set(p.id, p); continue; }
    if (host.id === p.id) {
      // Same post: the thread may have grown, and old copies had t.co links.
      if (p.content && p.content !== host.content && (p.content.length >= host.content.length || /t\.co\//.test(host.content))) { Object.assign(host, { content: p.content, title: p.title, image: host.image || p.image }); updated.push(host); }
    } else if (!(host.joined || []).includes(p.id)) {
      host.content = clip(`${host.content}\n\n${p.content}`, 2000);
      host.joined = [...(host.joined || []), p.id];
      updated.push(host);
    }
  }
  if (!fresh.length && !updated.length) return Object.assign([], { fresh, updated });
  const all = [...fresh, ...old].sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, 80);
  // Written to a temp file and renamed over: a crash mid-write can't leave half a JSON file.
  const tmp = `${X_POSTS_PATH()}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify({ ...file, posts: all }, null, 2), 'utf8');
  fs.renameSync(tmp, X_POSTS_PATH());
  return Object.assign([...fresh], { fresh, updated });
}

async function syncNow(client, deps = {}) {
  const posts = await fetchPosts(deps.fetch || fetch);
  const fresh = save(posts);
  require('../db/sqlite').kvSet('x_sync_ok', Date.now());
  if (fresh.length || fresh.updated?.length) require('./announcements').seedInitialAnnouncements();
  if (fresh.updated?.length) console.log(`[X] ${fresh.updated.length} post(s) updated (thread grew or links expanded)`);
  if (fresh.length) {
    console.log(`[X] ${fresh.length} new post(s) from @${handle()}`);
    // Time-bound news becomes a Discord event (only recent posts: never old promos).
    const events = deps.events || require('./eventsSync');
    for (const p of fresh.filter(p => Date.now() - Date.parse(p.date) < 3 * 86400e3)) {
      await events.consider(client, { id: p.id, title: p.title, content: p.content, url: p.url, createdAt: Date.parse(p.date), source: 'X' }).catch(e => console.warn('[EVENTS]', e.message));
    }
  }
  return fresh;
}

function start(client) {
  if (timer || cfg().enabled === false || process.env.PERCHBOT_LIVE_TEST === '1') return;
  // Every 5 minutes by default (config.xSync.everyMinutes, at least 2). FxTwitter often answers 404 for
  // a while: failures are only logged once in a row, the next run simply tries again.
  const every = Math.max(2, Number(cfg().everyMinutes ?? (cfg().everyHours ? cfg().everyHours * 60 : 5))) * 60000;
  let failing = 0;
  // One run at a time: a slow FxTwitter can't make two runs save and announce the same posts.
  let busy = false;
  const run = () => { if (busy) return Promise.resolve(); busy = true; return once().finally(() => { busy = false; }); };
  // FxTwitter misses a run now and then: only 3 in a row (about 15 minutes) are worth a log line.
  const once = () => syncNow(client).then(() => { if (failing >= 3) console.log(`[X] back after ${failing} failed runs`); failing = 0; }).catch((e) => {
    failing += 1;
    if (failing === 3) console.warn(`[X] ${e.message} (3 runs in a row)`);
  });
  setTimeout(run, 2 * 60000).unref?.();
  timer = setInterval(run, every);
  timer.unref?.();
}

module.exports = { start, syncNow, fetchPosts, save };
