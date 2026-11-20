'use strict';

/**
 * Private help for account and billing posts. Discord can't make a help-forum post private, so a post
 * triaged as "Account & billing" that talks about money (charges, refunds, invoices, cards, a
 * subscription…) or shows an email moves to a private thread in a channel members can see but not post
 * in (helpForum.privacy.channelId, created on first use as "🔒︱private-help"). Only the author and
 * staff are in that thread. The bot copies the post there (keys, passwords, cards and IBANs redacted,
 * attachments re-uploaded), deletes the public first message so its details and screenshots aren't
 * public any more, and leaves the public post locked with a pointer. Owners can move any ticket with
 * "private #12". Messages in these threads are never archived.
 * config.helpForum.privacy: { enabled (default true), autoMove (default true), channelId }.
 */

const config = require('../config');
const db = require('../db/sqlite');

const cfg = () => config.helpForum?.privacy || {};
const clip = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

// Money and account details, not "can't log in" (those stay public: others often have the same problem).
const MONEY = /\b(charg(e|ed|es|ing)|refund\w*|invoice\w*|receipt\w*|payments?|paid|pay|paying|billing|billed|subscri\w*|cancel\w*|card|credit|debit|money|purchase\w*|bought|stripe|paypal|renew\w*|reembols\w*|cobr\w*|factura\w*|pago\w*|pagu\w*|tarjeta|suscri\w*)\b|[$€£]\s?\d|\d\s?[$€£]/i;
const EMAIL = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i;

/** A new post that should move to a private thread. */
function shouldGoPrivate(report, analysis = {}) {
  if (cfg().enabled === false || cfg().autoMove === false) return false;
  if ((analysis.category || report?.category) !== 'account_billing') return false;
  const text = `${report?.title || ''}\n${report?.content || ''}`;
  return MONEY.test(text) || EMAIL.test(text);
}

/** A message in one of the private help threads (or the channel itself). */
function isPrivateChannel(channel) {
  const id = cfg().channelId;
  return Boolean(id && channel && (channel.parentId === id || channel.id === id));
}

/** The private-help channel: the configured one, or a new one next to the help forum. */
async function ensureChannel(guild, helpForumId = '') {
  const id = cfg().channelId;
  if (id) {
    const ch = await guild.channels.fetch(id).catch(() => null);
    if (ch) return ch;
  }
  const { ChannelType, PermissionFlagsBits: P } = require('discord.js');
  const forum = helpForumId ? await guild.channels.fetch(helpForumId).catch(() => null) : null;
  const meId = guild.members?.me?.id || guild.client?.user?.id;
  const ch = await guild.channels.create({
    name: '🔒︱private-help',
    type: ChannelType.GuildText,
    parent: forum?.parentId || null,
    topic: 'Private help for account and billing posts: each thread here is only visible to the member who asked and the Perch AI team.',
    permissionOverwrites: [
      { id: guild.roles.everyone.id, allow: [P.ViewChannel, P.ReadMessageHistory, P.SendMessagesInThreads], deny: [P.SendMessages, P.CreatePublicThreads, P.CreatePrivateThreads, P.AddReactions] },
      ...(meId ? [{ id: meId, allow: [P.ViewChannel, P.SendMessages, P.SendMessagesInThreads, P.CreatePrivateThreads, P.ManageThreads, P.ReadMessageHistory, P.AttachFiles, P.EmbedLinks] }] : [])
    ],
    reason: 'PerchBot: private threads for account and billing posts'
  });
  config.saveConfig({ helpForum: { privacy: { channelId: ch.id } } });
  const help = helpForumId ? `<#${helpForumId}>` : 'the help forum';
  await ch.send({ content: `🔒 **Private help.** When a post in ${help} is about your account or billing, PerchBot moves it here, into a private thread that only you and the Perch AI team can see. Share emails, receipts or invoice numbers only in your thread.`, allowedMentions: { parse: [] } }).catch(() => {});
  return ch;
}

/** The post's attachments, downloaded again (at most 4, 8 MB each), so the copy keeps the screenshots. */
async function copyAttachments(starter, fetchImpl = fetch) {
  const { AttachmentBuilder } = require('discord.js');
  const out = [];
  for (const a of [...(starter?.attachments?.values?.() || [])].slice(0, 4)) {
    if (!a?.url || (a.size && a.size > 8 * 1024 * 1024)) continue;
    const r = await fetchImpl(a.url, { signal: AbortSignal.timeout(20000) }).catch(() => null);
    if (!r?.ok) continue;
    out.push(new AttachmentBuilder(Buffer.from(await r.arrayBuffer()), { name: a.name || 'attachment' }));
  }
  return out;
}

/**
 * Move a help-forum post to a private thread. Returns the private thread, or null when it couldn't
 * (the public post is then left as it was). deps.fetch for tests.
 */
async function moveToPrivate(client, thread, report, { starter = null, who = 'PerchBot', fetchImpl = fetch } = {}) {
  const L = require('./linkSafety');
  const triage = require('./forumTriage');
  const { ChannelType } = require('discord.js');
  const author = report.author_id || thread.ownerId || '';
  const support = require('../knowledge/facts').getFacts().support?.email || 'support@perchai.app';
  const ch = await ensureChannel(thread.guild, thread.parentId);
  const pt = await ch.threads.create({
    name: `🔒 #${report.id} ${clip(report.title, 80)}`,
    type: ChannelType.PrivateThread,
    invitable: false,
    autoArchiveDuration: 10080,
    reason: `Private help for ticket #${report.id}`
  });
  if (author) await pt.members.add(author).catch(err => console.warn('[PRIVATE] could not add the member:', err.message));
  const body = L.redactSecrets(starter?.content ?? report.content ?? '');
  const quoted = clip(body, 1400) ? `> ${clip(body, 1400)}` : '> (no text)';
  const files = await copyAttachments(starter, fetchImpl).catch(() => []);
  await pt.send({
    content: [
      `${author ? `<@${author}> ` : ''}I moved your post **${clip(report.title, 120).replace(/[*_`~|]/g, '')}** here, to a private thread: only you and the Perch AI team can see it.`,
      quoted,
      `Share your account email, receipts or invoice numbers here, never in public. The team answers in this thread; you can also email ${support}.`,
      `-# Ticket #${report.id} · moved from the help forum by ${who}`
    ].join('\n'),
    files,
    allowedMentions: { users: author ? [author] : [] }
  });

  if (thread.archived) await thread.setArchived?.(false).catch(() => {});
  await thread.send({ content: `🔒 This post is about an account or billing, so I moved it to a private thread that only ${author ? `<@${author}>` : 'its author'} and the Perch AI team can see: <#${pt.id}>. Its text and screenshots aren't public any more.`, allowedMentions: { parse: [] } }).catch(() => {});
  if (starter?.delete) await starter.delete().catch(err => console.warn('[PRIVATE] could not delete the public post:', err.message));

  const fresh = db.getForumReport(report.id) || report;
  const updated = db.updateForumReport(report.id, { status: 'moved', analysis: { ...(fresh.analysis || {}), private_thread_id: pt.id } }) || { ...fresh, status: 'moved' };
  await triage.refreshCard?.(client, updated, { status: 'moved', note: `private thread <#${pt.id}>` }).catch(() => {});
  await triage.postUpdate?.(client, updated, `🔒 Moved to a private thread with the member: <#${pt.id}> (by ${who}).`).catch(() => {});
  await thread.setLocked?.(true, 'Moved to a private thread').catch(() => {});
  await thread.setArchived?.(true, 'Moved to a private thread').catch(() => {});
  db.recordModAction({ userId: author || 'forum', moderatorId: who, action: 'forum_private', reason: `#${report.id} ${clip(report.title, 120)}` });
  console.log(`[PRIVATE] #${report.id} moved to private thread ${pt.id}`);
  return pt;
}

module.exports = { shouldGoPrivate, isPrivateChannel, ensureChannel, moveToPrivate };
