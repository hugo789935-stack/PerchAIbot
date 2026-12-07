'use strict';

/**
 * Official Perch AI videos that the bot posts itself.
 *
 * The MP4s come from perchai.app/demos (listed in data/perch_facts.json → media.videos) and are
 * cached in <DATA_DIR>/media/videos. When the bot answers with a video it uploads the file if it
 * fits the server's upload limit (20 MB without boosts since August 2026, 50 MB at level 2, 100 MB at level 3);
 * otherwise it posts the direct MP4 link on its own line, which Discord plays inline.
 */

const fs = require('fs');
const path = require('path');
const config = require('../config');
const { getFacts } = require('../knowledge/facts');

const VIDEO_DIR = path.join(config.DATA_DIR, 'media', 'videos');
const ALLOWED_HOSTS = new Set(['www.perchai.app', 'perchai.app']);
const MAX_BYTES = 100 * 1024 * 1024;
const DAY = 86400000;
const inflight = new Map();

const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'video';

function catalog() {
  // The key names a file on disk: always a slug, whatever the facts say.
  return (getFacts().media?.videos || []).map(v => ({ ...v, key: slug(v.key || v.title) }));
}

function byKey(key) {
  return catalog().find(v => v.key === key) || null;
}

function localPath(v) {
  const p = path.resolve(VIDEO_DIR, `${slug(v.key)}.mp4`);
  if (path.dirname(p) !== path.resolve(VIDEO_DIR)) throw new Error('a video path outside the videos folder');
  return p;
}

/** GET that follows at most 3 redirects, each to an allowed https host (a redirect elsewhere is refused). */
async function fetchAllowed(url, opts) {
  let u = url;
  for (let hop = 0; hop <= 3; hop++) {
    const res = await fetch(u, { ...opts, redirect: 'manual' });
    if (![301, 302, 303, 307, 308].includes(res.status)) return res;
    await res.body?.cancel?.().catch(() => {});
    let next;
    try { next = new URL(res.headers.get('location') || '', u); } catch (e) { return null; }
    if (next.protocol !== 'https:' || !ALLOWED_HOSTS.has(next.hostname)) return null;
    u = next;
  }
  return null;
}

/** The body, read until it passes `max` bytes (then null: the rest is never downloaded). */
async function readCapped(res, max) {
  if (!res.body?.getReader) { const b = Buffer.from(await res.arrayBuffer()); return b.length > max ? null : b; }
  const reader = res.body.getReader();
  const parts = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > max) { await reader.cancel().catch(() => {}); return null; }
    parts.push(Buffer.from(value));
  }
  return Buffer.concat(parts);
}

function cached(v) {
  try {
    const p = localPath(v);
    const st = fs.statSync(p);
    return st.size > 0 ? { path: p, size: st.size, mtimeMs: st.mtimeMs } : null;
  } catch (e) {
    return null;
  }
}

/** Download (or reuse) the official MP4. Never throws; returns { path, size } or null. */
async function ensureDownloaded(v, { timeoutMs = 90000, maxAgeDays = 7 } = {}) {
  if (!v?.mp4) return null;
  const have = cached(v);
  if (have && Date.now() - have.mtimeMs < maxAgeDays * DAY) return have;
  let url;
  try { url = new URL(v.mp4); } catch (e) { return have; }
  if (url.protocol !== 'https:' || !ALLOWED_HOSTS.has(url.hostname)) return have;
  if (inflight.has(v.key)) return inflight.get(v.key);

  const job = (async () => {
    try {
      const res = await fetchAllowed(url, { signal: AbortSignal.timeout(timeoutMs), headers: { 'User-Agent': 'PerchBot/1.0 (+https://www.perchai.app)' } });
      if (!res) return have;
      if (!res.ok || !/^video\//i.test(res.headers.get('content-type') || '')) { await res.body?.cancel?.().catch(() => {}); return have; }
      const len = Number(res.headers.get('content-length') || 0);
      if (len > MAX_BYTES) { await res.body?.cancel?.().catch(() => {}); return have; }
      const buf = await readCapped(res, MAX_BYTES);
      if (!buf?.length) return have;
      fs.mkdirSync(VIDEO_DIR, { recursive: true });
      const tmp = `${localPath(v)}.tmp`;
      fs.writeFileSync(tmp, buf);
      fs.renameSync(tmp, localPath(v));
      return { path: localPath(v), size: buf.length, mtimeMs: Date.now() };
    } catch (err) {
      console.warn(`[VIDEOS] ${v.key}: download failed (${err.message})`);
      return have;
    }
  })().finally(() => inflight.delete(v.key));
  inflight.set(v.key, job);
  return job;
}

/** Download every official video in the background (called from the docs sync). */
async function prefetchAll() {
  if (config.media?.videoUploads === false) return { ok: false, skipped: true };
  let ok = 0;
  for (const v of catalog().filter(x => x.mp4)) if (await ensureDownloaded(v)) ok++;
  return { ok: true, cached: ok };
}

/** Bytes a bot may upload in this server (per message, with a safety margin). */
function uploadLimit(guild) {
  const override = Number(config.media?.maxUploadMB || 0);
  const tier = Number(guild?.premiumTier || 0);
  const mb = override || (tier >= 3 ? 100 : tier === 2 ? 50 : 20);
  return mb * 1024 * 1024 - 256 * 1024;
}

const STOP = new Set(['the', 'a', 'an', 'of', 'on', 'in', 'to', 'me', 'my', 'you', 'your', 'video', 'videos', 'send', 'show', 'share', 'post', 'demo', 'demos', 'perch', 'ai', 'any', 'some', 'please', 'can', 'have', 'got', 'about', 'with', 'and', 'or', 'for', 'is', 'there', 'de', 'el', 'la', 'los', 'las', 'un', 'una', 'manda', 'mandame', 'muestra', 'ensena', 'enseña', 'pasame', 'video', 'vídeo', 'vídeos']);

/** Best videos for a topic ("cloud agents", "CLI agents", "artifacts", "audit"...). */
function pick(topic, count = 1) {
  const list = catalog();
  const words = String(topic || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9]+/).filter(w => w.length > 1 && !STOP.has(w));
  const scored = list.map((v, i) => {
    const hay = `${v.title} ${(v.topics || []).join(' ')} ${v.key}`.toLowerCase();
    let score = 0;
    for (const w of words) if (hay.includes(w)) score += w.length > 3 ? 2 : 1;
    if (v.mp4) score += 0.5;
    return { v, score, i };
  });
  const any = scored.some(s => s.score >= 1);
  scored.sort((a, b) => (any ? b.score - a.score : 0) || a.i - b.i);
  return scored.slice(0, Math.max(1, count)).map(s => s.v);
}

// Questions that are clearly about the feature a video shows ("how do cloud agents work?").
// A video entry in perch_facts.json can override this with an "autoPost" regex string.
const AUTO_TOPICS = {
  'cloud-agents-launch': /\b(cloud|background) agents?\b/,
  'cli-agents-launch': /\bcli agents?\b|\b(claude code|codex|droid)\b.{0,40}\b(in|inside|with|from|on) (perch|the desktop app|perch terminal)\b|\bworktrees?\b/,
  'artifacts-launch': /\bartifacts?\b/,
  'ap-audit': /\b(accounts payable|ap audit|invoice audit|financ(e|ial) audit)\b/
};

/** The video to post with an answer about its feature, or null. */
function autoMatch(text) {
  const t = String(text || '').toLowerCase();
  for (const v of catalog()) {
    if (!v.mp4) continue;
    let re = AUTO_TOPICS[v.key] || null;
    if (v.autoPost) { try { re = new RegExp(v.autoPost, 'i'); } catch (e) { /* keep default */ } }
    if (re && re.test(t)) return v;
  }
  return null;
}

/**
 * Turn requested videos into what to post: files to upload and links to post bare.
 * @param {Array<{video: string}>} requests
 * @returns {Promise<{ files: Array<{path,name,size}>, links: Array<{title,url}> }>}
 */
async function prepare(requests, guild, { usedBytes = 0 } = {}) {
  const limit = uploadLimit(guild);
  const files = [];
  const links = [];
  let total = usedBytes;
  for (const r of requests || []) {
    const v = byKey(r?.video);
    if (!v) continue;
    let local = null;
    if (v.mp4 && config.media?.videoUploads !== false) {
      local = cached(v) || await Promise.race([ensureDownloaded(v), new Promise(res => setTimeout(() => res(null), 25000))]);
    }
    if (local && total + local.size <= limit && files.length < 2) {
      files.push({ path: local.path, name: `${v.key}.mp4`, size: local.size, title: v.title });
      total += local.size;
    } else {
      links.push({ title: v.title, url: v.mp4 || v.url, size: local?.size || 0 });
    }
  }
  return { files, links };
}

module.exports = { catalog, byKey, pick, autoMatch, prepare, ensureDownloaded, prefetchAll, uploadLimit, cached, VIDEO_DIR };
