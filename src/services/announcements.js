'use strict';

/**
 * Announcements = perchai.app/announcements (synced by services/docsSync.js)
 *               + recent @PerchTerminal posts mirrored in data/x_posts.json.
 */

const fs = require('fs');
const path = require('path');
const config = require('../config');
const db = require('../db/sqlite');

const X_POSTS_PATH = path.join(config.DATA_DIR, 'x_posts.json');

function loadXPosts() {
  try {
    if (!fs.existsSync(X_POSTS_PATH)) return [];
    const data = JSON.parse(fs.readFileSync(X_POSTS_PATH, 'utf8'));
    return Array.isArray(data.posts) ? data.posts : [];
  } catch (err) {
    console.warn('[ANNOUNCEMENTS] Could not read x_posts.json:', err.message);
    return [];
  }
}

/** Upsert the mirrored X posts (idempotent; safe to call on every boot). */
function seedInitialAnnouncements() {
  let n = 0;
  for (const p of loadXPosts()) {
    if (!p.id || !p.title || !p.content) continue;
    db.recordAnnouncement({
      id: p.id,
      source: 'x_twitter',
      author: '@PerchTerminal',
      title: p.title,
      content: p.content,
      imageUrl: p.image || null,
      postUrl: p.url || 'https://x.com/PerchTerminal',
      createdAt: Date.parse(p.date) || Date.now()
    });
    n++;
  }
  return n;
}

function addXPost(post) {
  const posts = loadXPosts();
  const id = post.id || `x-${new Date(post.date || Date.now()).toISOString().slice(0, 10)}-${Math.random().toString(36).slice(2, 6)}`;
  const entry = { id, date: post.date || new Date().toISOString(), title: post.title, content: post.content, url: post.url || 'https://x.com/PerchTerminal' };
  const next = [entry, ...posts.filter(p => p.id !== id)];
  const file = fs.existsSync(X_POSTS_PATH) ? JSON.parse(fs.readFileSync(X_POSTS_PATH, 'utf8')) : {};
  fs.writeFileSync(X_POSTS_PATH, JSON.stringify({ ...file, posts: next }, null, 2), 'utf8');
  seedInitialAnnouncements();
  return entry;
}

/** Kept for compatibility; live syncing now happens in docsSync every few hours. */
function startAnnouncementsPoller() {
  return seedInitialAnnouncements();
}

async function fetchLiveAnnouncements() {
  const { syncOfficialDocs } = require('./docsSync');
  return syncOfficialDocs({ includeCards: false });
}

module.exports = {
  startAnnouncementsPoller,
  fetchLiveAnnouncements,
  seedInitialAnnouncements,
  addXPost,
  loadXPosts
};
