'use strict';

/**
 * Known-issues board: one pinned, locked post in the help forum that the bot keeps up to date with the
 * open bugs it reproduced (or that several members have, or that staff marked "Seen"), how many people have each, since which
 * release, the way around it the checks saw work, Perch's live status, and what got fixed this week.
 * It is re-rendered every 15 minutes and only edited when something changed.
 * config.knownIssues: { enabled (default true), forumId (default the first help forum), max (12) }.
 */

const config = require('../config');
const db = require('../db/sqlite');

const cfg = () => config.knownIssues || {};
const KEY = 'known_issues_board';
const CLOSED = new Set(['fixed', 'solved', 'shipped', 'not_planned', 'moved']);
const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
let timer = null;

const forumId = () => cfg().forumId || (config.helpForum?.channelIds || [])[0] || config.helpForum?.channelId || '';
const link = (r) => (r.guild_id && r.thread_id ? `https://discord.com/channels/${r.guild_id}/${r.thread_id}` : null);
const headline = (r) => clip(String(r.analysis?.headline || r.title || 'Untitled').replace(/[.\s]+$/, ''), 70);
const AREA = { cli: 'CLI', desktop: 'Desktop', web: 'Web', cloud: 'Cloud', account: 'Account', billing: 'Billing' };

/** The bugs worth listing: reproduced by the checks, reported by 2+ people, or marked "Seen" by staff. Most affected first. */
function issues(forum = forumId()) {
  const all = db.listForumReports({ limit: 400 }).map(r => db.getForumReport(r.id)).filter(Boolean)
    .filter(r => !db.isTestReport(r) && r.category === 'bug' && (!forum || r.forum_id === forum));
  const open = all.filter(r => !CLOSED.has(r.status))
    .map(r => ({ r, affected: (r.analysis?.affected_ids || []).length + 1, repro: r.analysis?.repro || {} }))
    .filter(x => x.repro.reproduced || x.affected >= 2 || x.r.status === 'acknowledged')
    .sort((a, b) => b.affected - a.affected || (b.r.created_at - a.r.created_at));
  const week = Date.now() - 7 * 86400e3;
  const fixed = all.filter(r => r.status === 'fixed' && r.updated_at >= week).slice(0, 5);
  return { open, fixed };
}

/** The board's text (≤ 2000 characters). */
function render({ open, fixed }, { now = Date.now(), status = '' } = {}) {
  const lines = ['## 📌 Known issues', '-# Kept up to date by PerchBot from the help posts it reproduced. Have one of these? Press **I have this too** in its post instead of opening a new one.'];
  if (status) lines.push('', `🌐 **Perch right now:** ${status}`);
  lines.push('');
  if (!open.length) lines.push('✅ No known issues right now.');
  const max = Math.max(1, cfg().max ?? 12);
  for (const { r, affected, repro } of open.slice(0, max)) {
    const meta = [AREA[r.area] || r.area, repro.alreadyIn ? `since ${repro.alreadyIn} or earlier` : repro.firstBad ? `since ${repro.firstBad}` : '', affected > 1 ? `👥 ${affected}` : '', r.status === 'acknowledged' ? '👀 seen by the team' : '', repro.stillIn ? `still in ${repro.stillIn.replace(/^perchai-cli /, '')}` : ''].filter(Boolean).join(' · ');
    const post = link(r);
    lines.push(`${r.severity === 'high' || r.severity === 'critical' ? '🔴' : '🟠'} **${headline(r)}**${post ? ` · [#${r.id}](<${post}>)` : ''}`);
    if (meta) lines.push(`-# ${meta}`);
    if (repro.workaround) lines.push(`↳ Way around it: ${clip(repro.workaround, 140)}`);
  }
  if (open.length > max) lines.push(`-# …and ${open.length - max} more.`);
  if (fixed.length) {
    lines.push('', '**✅ Fixed this week**');
    for (const r of fixed) lines.push(`• ${headline(r)}${r.analysis?.repro?.fixedIn ? ` · in ${clip(r.analysis.repro.fixedIn, 40)}` : ''}${link(r) ? ` · [#${r.id}](<${link(r)}>)` : ''}`);
  }
  lines.push('', `-# Updated <t:${Math.floor(now / 1000)}:R>`);
  let text = lines.join('\n');
  while (text.length > 1990 && lines.length > 6) { lines.splice(lines.length - 3, 1); text = lines.join('\n'); }
  return require('../bot/formatter').fitMessage(text);
}

/** Create the board post (pinned, locked) or edit it when the content changed. */
async function update(client, deps = {}) {
  if (cfg().enabled === false || !client?.isReady?.()) return null;
  const fid = forumId();
  if (!fid) return null;
  const forum = await client.channels.fetch(fid).catch(() => null);
  if (!forum?.threads) return null;
  const data = issues(fid);
  const status = (deps.status || require('./statusWatch')).summary();
  const body = render(data, { status });
  // The "updated" line changes every time: compare without it.
  const sig = body.replace(/-# Updated <t:\d+:R>$/, '');
  const saved = db.kvGet(KEY) || {};
  let thread = saved.threadId ? await client.channels.fetch(saved.threadId).catch(() => null) : null;
  // Unchanged content is still re-stamped hourly, so the board never looks abandoned.
  if (thread && saved.sig === sig && Date.now() - (saved.at || 0) < 3600e3) return { unchanged: true };
  if (!thread) {
    // Forums can require a tag: a "known issues"/"info" one if there is, else "bug", else the first.
    const tags = forum.availableTags || [];
    const tag = tags.find(t => /known|info|status|pinned/i.test(t.name)) || tags.find(t => /\bbug/i.test(t.name)) || tags[0];
    thread = await forum.threads.create({
      name: '📌 Known issues (kept up to date)',
      message: { content: body, allowedMentions: { parse: [] } },
      ...(tag ? { appliedTags: [tag.id] } : {}),
      reason: 'PerchBot known-issues board'
    }).catch(err => { console.warn('[KNOWN] create failed:', err.message); return null; });
    if (!thread) return null;
    await thread.pin?.('PerchBot known-issues board').catch(() => {});
    await thread.setLocked?.(true, 'Read-only board: members reply in each issue\'s post').catch(() => {});
    db.kvSet(KEY, { threadId: thread.id, sig, at: Date.now() });
    console.log(`[KNOWN] board created (${data.open.length} open)`);
    return { created: true, threadId: thread.id };
  }
  if (thread.archived) await thread.setArchived(false, 'Known-issues board update').catch(() => {});
  const starter = await thread.fetchStarterMessage?.().catch(() => null);
  if (!starter) return null;
  const ok = await starter.edit({ content: body, allowedMentions: { parse: [] } }).then(() => true).catch(err => { console.warn('[KNOWN] edit failed:', err.message); return false; });
  if (!ok) return null;
  db.kvSet(KEY, { ...saved, sig, at: Date.now() });
  return { updated: true, open: data.open.length };
}

/** The board's link, for "this is a known issue" lines. */
function boardUrl() {
  const s = db.kvGet(KEY) || {};
  return s.threadId && config.guildId ? `https://discord.com/channels/${config.guildId}/${s.threadId}` : null;
}

/** Re-render shortly after a status change (debounced), instead of waiting for the next 15-minute tick. */
let soonTimer = null;
function soon(client, ms = 20000) {
  if (soonTimer || cfg().enabled === false) return;
  soonTimer = setTimeout(() => { soonTimer = null; update(client).catch(e => console.warn('[KNOWN]', e.message)); }, ms);
  soonTimer.unref?.();
}

function start(client) {
  if (timer || cfg().enabled === false || process.env.PERCHBOT_LIVE_TEST === '1') return;
  setTimeout(() => update(client).catch(e => console.warn('[KNOWN]', e.message)), 90000).unref?.();
  timer = setInterval(() => update(client).catch(e => console.warn('[KNOWN]', e.message)), 15 * 60000);
  timer.unref?.();
}

module.exports = { issues, render, update, boardUrl, start, soon };
