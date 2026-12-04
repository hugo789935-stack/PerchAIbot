'use strict';

const { ChannelType, SnowflakeUtil } = require('discord.js');
const config = require('../config');
const db = require('../db/sqlite');

/**
 * Resolve the target Discord GuildForum channel
 */
async function getForumChannel(client, targetChannelId = null) {
  if (!client || !client.isReady()) return null;
  const channelId = targetChannelId || config.helpForum?.channelId;

  if (channelId) {
    try {
      const ch = await client.channels.fetch(channelId).catch(() => null);
      if (ch && (ch.type === ChannelType.GuildForum || ch.isThreadOnly?.())) {
        return ch;
      }
    } catch (e) {}
  }

  // Fallback: search client cache for any GuildForum channel
  for (const [, guild] of client.guilds.cache) {
    const forum = guild.channels.cache.find(c => c.type === ChannelType.GuildForum);
    if (forum) return forum;
  }

  return null;
}

/**
 * Retrieve available tags defined on the Forum channel
 */
async function getAvailableTags(client, targetChannelId = null) {
  const forum = await getForumChannel(client, targetChannelId);
  if (!forum || !Array.isArray(forum.availableTags)) return [];

  return forum.availableTags.map(t => ({
    id: t.id,
    name: t.name,
    emoji: t.emoji?.name || (t.emoji?.id ? `<:${t.emoji.name}:${t.emoji.id}>` : ''),
    moderated: Boolean(t.moderated)
  }));
}

/**
 * Fetch active and recent archived forum threads
 */
async function fetchThreads(client, targetChannelId = null, limit = 50) {
  const forum = await getForumChannel(client, targetChannelId);
  if (!forum) return { ok: false, error: 'Forum channel not found or bot lacks permissions.' };

  const availableTags = forum.availableTags || [];
  const tagMap = new Map(availableTags.map(t => [t.id, t]));

  const threadsList = [];

  try {
    // 1. Fetch active threads
    const activeResult = await forum.threads.fetchActive().catch(() => null);
    if (activeResult?.threads) {
      for (const [, th] of activeResult.threads) {
        threadsList.push(formatThreadObject(th, tagMap, forum));
      }
    }

    // 2. Fetch recent archived threads if room remains
    if (threadsList.length < limit) {
      const archivedResult = await forum.threads.fetchArchived({ limit: limit - threadsList.length }).catch(() => null);
      if (archivedResult?.threads) {
        for (const [, th] of archivedResult.threads) {
          threadsList.push(formatThreadObject(th, tagMap, forum));
        }
      }
    }
  } catch (err) {
    console.warn('[FORUM] Error fetching threads:', err.message);
  }

  // Sort: open first, then by last message timestamp descending
  threadsList.sort((a, b) => {
    if (a.archived !== b.archived) return a.archived ? 1 : -1;
    return b.lastActivity - a.lastActivity;
  });

  return {
    ok: true,
    channelId: forum.id,
    channelName: forum.name,
    availableTags: availableTags.map(t => ({ id: t.id, name: t.name })),
    threads: threadsList.slice(0, limit)
  };
}

function formatThreadObject(th, tagMap, forum) {
  const appliedTagObjects = (th.appliedTags || []).map(tagId => {
    const t = tagMap.get(tagId);
    return t ? { id: t.id, name: t.name, emoji: t.emoji?.name || '' } : { id: tagId, name: 'Tag', emoji: '' };
  });

  const solvedKeyword = (config.helpForum?.solvedTagName || 'solved').toLowerCase();
  const isSolved = appliedTagObjects.some(t => t.name.toLowerCase().includes(solvedKeyword) || t.name.toLowerCase().includes('resolved'));

  return {
    id: th.id,
    name: th.name,
    channelId: forum.id,
    channelName: forum.name,
    guildId: th.guildId,
    authorId: th.ownerId,
    appliedTags: appliedTagObjects,
    isSolved,
    messageCount: th.messageCount || 0,
    archived: Boolean(th.archived),
    locked: Boolean(th.locked),
    createdAt: th.createdTimestamp || Date.now(),
    lastActivity: th.lastMessage?.createdTimestamp || th.createdTimestamp || Date.now()
  };
}

/**
 * Auto-detect and apply relevant category tags based on thread title and content
 */
async function autoTagThread(thread, initialContent = '') {
  if (!thread || !thread.parent) return;
  const availableTags = thread.parent.availableTags || [];
  if (availableTags.length === 0) return;

  const text = `${thread.name} ${initialContent}`.toLowerCase();
  const currentTags = new Set(thread.appliedTags || []);

  const tagRules = [
    { keywords: ['macos', 'apple', 'mac', 'darwin', 'dmg', 'gatekeeper', 'm1', 'm2', 'm3'], tagNames: ['macos', 'mac', 'desktop'] },
    { keywords: ['windows', 'win11', 'win10', 'powershell', 'exe', 'wsl'], tagNames: ['windows', 'desktop'] },
    { keywords: ['linux', 'ubuntu', 'debian', 'arch', 'fedora', 'apt'], tagNames: ['linux', 'desktop'] },
    { keywords: ['cli', 'npm', 'npx', 'terminal', 'command not found', 'perchai-cli'], tagNames: ['cli', 'terminal'] },
    { keywords: ['price', 'pricing', 'plan', 'plans', 'cost', 'ultra', 'pro', 'pt', 'tokens', 'quota', 'limit', 'billing'], tagNames: ['pricing', 'billing', 'plans'] },
    { keywords: ['bug', 'error', 'fail', 'crash', 'broken', 'issue', 'not working', 'daemon down', 'damaged'], tagNames: ['bug', 'issue', 'troubleshooting'] },
    { keywords: ['question', 'how to', 'how do i', 'can i', 'is it possible'], tagNames: ['question', 'help'] }
  ];

  let tagsChanged = false;

  for (const rule of tagRules) {
    const matched = rule.keywords.some(kw => text.includes(kw));
    if (matched) {
      for (const tName of rule.tagNames) {
        const matchingTag = availableTags.find(t => t.name.toLowerCase().includes(tName));
        if (matchingTag && !currentTags.has(matchingTag.id)) {
          currentTags.add(matchingTag.id);
          tagsChanged = true;
          break;
        }
      }
    }
  }

  // Ensure Question tag is added if required and not present
  const questionKeyword = (config.helpForum?.questionTagName || 'question').toLowerCase();
  const qTag = availableTags.find(t => t.name.toLowerCase().includes(questionKeyword));
  if (qTag && !currentTags.has(qTag.id)) {
    currentTags.add(qTag.id);
    tagsChanged = true;
  }

  if (tagsChanged) {
    try {
      await thread.setAppliedTags(Array.from(currentTags).slice(0, 5), 'Auto-categorized by PerchBot');
      console.log(`[FORUM] Auto-tagged thread "${thread.name}" with ${currentTags.size} tags.`);
    } catch (e) {
      console.warn('[FORUM] Failed to auto-tag thread:', e.message);
    }
  }
}

/**
 * Mark a forum thread as solved:
 * - Adds Solved tag
 * - Dispatches resolution confirmation card
 * - Optionally archives the thread
 */
async function solveThread(client, threadId, resolvedBy = 'Perch Support', autoArchive = false) {
  if (!client) throw new Error('Bot client not ready');
  const thread = await client.channels.fetch(threadId).catch(() => null);
  if (!thread || !thread.isThread()) throw new Error('Target thread not found');

  // A suggestion is closed, not "solved": no Solved tag, and the idea stays logged for the team.
  const report = db.getForumReportByThread?.(thread.id);
  if (report?.category === 'feature_request') {
    await require('../services/forumTriage').closeIdeaPost(client, report, { who: resolvedBy, thread });
    return { ok: true, solved: false, closed: true, idea: true, threadId: thread.id, title: thread.name };
  }

  const availableTags = thread.parent?.availableTags || [];
  const solvedKeyword = (config.helpForum?.solvedTagName || 'solved').toLowerCase();
  const solvedTag = availableTags.find(t => t.name.toLowerCase().includes(solvedKeyword) || t.name.toLowerCase().includes('resolved'));

  // Our own Solved tag must not be followed as if staff had tagged it (a second closing note).
  require('../services/forumTriage').markClosing(thread.id);
  // An archived post can't be edited: open it for the tag and the message, then close it again.
  const wasArchived = Boolean(thread.archived);
  if (wasArchived) await thread.setArchived(false, `Marked solved by ${resolvedBy}`).catch(() => {});

  const tags = new Set(thread.appliedTags || []);
  if (solvedTag) {
    tags.add(solvedTag.id);
    await thread.setAppliedTags(Array.from(tags).slice(0, 5), `Marked solved by ${resolvedBy}`).catch(() => {});
  }

  await thread.send({
    content: `**Marked as solved** by ${resolvedBy}. If it comes back, reply here; for a different issue, open a new post.`,
    allowedMentions: { parse: [] }
  }).catch(() => {});

  await require('../services/forumTriage').onSolved(client, thread.id, resolvedBy).catch(() => {});
  if (report) await require('../services/closingSurvey').ask(db.getForumReport(report.id) || report, thread);

  if (autoArchive || wasArchived) {
    await thread.setArchived(true, `Resolved by ${resolvedBy}`).catch(() => {});
  }

  return { ok: true, solved: true, threadId: thread.id, title: thread.name };
}

/**
 * Reopen an archived / solved thread
 */
async function reopenThread(client, threadId) {
  if (!client) throw new Error('Bot client not ready');
  const thread = await client.channels.fetch(threadId).catch(() => null);
  if (!thread || !thread.isThread()) throw new Error('Target thread not found');

  if (thread.archived) {
    await thread.setArchived(false, 'Reopened via dashboard');
  }

  const availableTags = thread.parent?.availableTags || [];
  const solvedKeyword = (config.helpForum?.solvedTagName || 'solved').toLowerCase();
  const solvedTag = availableTags.find(t => t.name.toLowerCase().includes(solvedKeyword) || t.name.toLowerCase().includes('resolved'));

  if (solvedTag && thread.appliedTags) {
    const newTags = thread.appliedTags.filter(id => id !== solvedTag.id);
    await thread.setAppliedTags(newTags, 'Reopened via dashboard').catch(() => {});
  }
  // Fixed too, and the ticket itself, so the member can mark it solved again later.
  const triage = require('../services/forumTriage');
  await triage.setStatusTag?.(thread, 'open');
  const report = db.getForumReportByThread(thread.id);
  if (report && report.status !== 'open') {
    const updated = db.updateForumReport(report.id, { status: 'open' }) || report;
    await triage.refreshCard?.(client, updated, { status: 'open', note: 'reopened from the dashboard' }).catch(() => {});
  }

  await thread.send({ content: '🔄 **Post reopened** for more help.', allowedMentions: { parse: [] } }).catch(() => {});
  return { ok: true, reopened: true };
}

/**
 * Staff reply directly into thread from Dashboard
 */
async function replyThread(client, threadId, content, staffName = 'Staff Moderator') {
  if (!client) throw new Error('Bot client not ready');
  const thread = await client.channels.fetch(threadId).catch(() => null);
  if (!thread || !thread.isThread()) throw new Error('Target thread not found');

  if (thread.archived) {
    await thread.setArchived(false, 'Unarchived for staff reply');
  }

  const { splitMessage } = require('./formatter');
  const chunks = splitMessage(`**${staffName}** · Perch AI team\n${content}`);
  let first = null;
  for (const c of chunks) {
    const m = await thread.send({ content: c, allowedMentions: { parse: [] } });
    if (!first) first = m;
  }
  return { ok: true, messageId: first?.id };
}

/**
 * Reap inactive threads older than X days
 */
async function reapStaleThreads(client, daysThreshold = 3) {
  const forum = await getForumChannel(client);
  if (!forum) return { reapedCount: 0 };

  const activeResult = await forum.threads.fetchActive().catch(() => null);
  if (!activeResult?.threads) return { reapedCount: 0 };

  const days = Number(daysThreshold);
  if (!Number.isFinite(days) || days < 1) return { reapedCount: 0 };
  const cutoff = Date.now() - (days * 86400000);
  let count = 0;

  for (const [, th] of activeResult.threads) {
    // The last message id is a timestamp too; the cached lastMessage is empty after a restart.
    let lastTime = th.lastMessage?.createdTimestamp || 0;
    if (!lastTime && th.lastMessageId) { try { lastTime = Number(SnowflakeUtil.timestampFrom(th.lastMessageId)); } catch (e) { lastTime = 0; } }
    lastTime = lastTime || th.createdTimestamp || 0;
    if (lastTime < cutoff && !th.archived) {
      await th.send({
        content: `ℹ️ *This post has been automatically closed due to ${days} days of inactivity. If your issue persists, feel free to reply or start a new post!*`
      }).catch(() => {});
      await th.setArchived(true, `Auto-closed after ${days} days inactivity`).catch(() => {});
      count++;
    }
  }

  return { reapedCount: count };
}

module.exports = {
  getForumChannel,
  getAvailableTags,
  fetchThreads,
  autoTagThread,
  solveThread,
  reopenThread,
  replyThread,
  reapStaleThreads
};
