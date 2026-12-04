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
// Closing the account is the member's own business; sign-in trouble alone stays public (others hit it too).
const OWN_ACCOUNT = /\b(delete|close|remove|deactivate)\s+(my|our)\s+(perch\s+(ai\s+)?)?account\b/i;

/** A new post that should move to a private thread. */
function shouldGoPrivate(report, analysis = {}) {
  if (cfg().enabled === false || cfg().autoMove === false) return false;
  if ((analysis.category || report?.category) !== 'account_billing') return false;
  const text = `${report?.title || ''}\n${report?.content || ''}`;
  // Money, an email address, or closing the member's own account.
  return MONEY.test(text) || EMAIL.test(text) || OWN_ACCOUNT.test(text);
}

/** A message in one of the private help threads (or the channel itself). */
function isPrivateChannel(channel) {
  const id = cfg().channelId;
  return Boolean(id && channel && (channel.parentId === id || channel.id === id));
}

/** The private-help channel: the configured one, or a new one next to the help forum. */
const creating = new Map(); // guild id -> in-flight creation, so two simultaneous moves don't open two channels

async function ensureChannel(guild, helpForumId = '') {
  const id = cfg().channelId;
  if (id) {
    const ch = await guild.channels.fetch(id).catch(() => null);
    if (ch) return ch;
  }
  const gid = String(guild?.id || '');
  if (creating.has(gid)) return creating.get(gid);
  const work = createChannel(guild, helpForumId).finally(() => creating.delete(gid));
  creating.set(gid, work);
  return work;
}

async function createChannel(guild, helpForumId = '') {
  const id = cfg().channelId;
  if (id) {
    const again = await guild.channels.fetch(id).catch(() => null);
    if (again) return again;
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

/** Every message of the public post after its first one, oldest first (up to 300). */
async function postMessages(thread, starterId) {
  if (!thread?.messages?.fetch) return [];
  const all = [];
  let before;
  for (let i = 0; i < 3; i++) {
    const page = await thread.messages.fetch({ limit: 100, ...(before ? { before } : {}) }).catch(() => null);
    const list = page ? [...(page.values ? page.values() : page)] : [];
    if (!list.length) break;
    all.push(...list);
    before = list[list.length - 1].id;
    if (list.length < 100) break;
  }
  return all.filter(m => m.id !== starterId && m.id !== thread.id).sort((a, b) => (a.createdTimestamp || 0) - (b.createdTimestamp || 0));
}

/**
 * The rest of the conversation goes with the post: each message from people (redacted, with its pictures)
 * is replayed in the private thread, and a full transcript (the bot's replies too) is attached as a file.
 * Returns the ids of the author's public messages that were copied (they are then taken down).
 */
async function copyConversation(pt, thread, report, { starter, fetchImpl, botId = '' } = {}) {
  const L = require('./linkSafety');
  const { AttachmentBuilder } = require('discord.js');
  const msgs = await postMessages(thread, starter?.id);
  if (!msgs.length) return [];
  const name = (m) => m.member?.displayName || m.author?.globalName || m.author?.username || 'someone';
  const when = (m) => new Date(m.createdTimestamp || Date.now()).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  const transcript = [`# Ticket #${report.id}: ${report.title || ''}`, `Public post: https://discord.com/channels/${thread.guild?.id || report.guild_id}/${thread.id}`, '',
    `## ${when(starter || { createdTimestamp: report.created_at })} · ${report.author_name || 'author'} (author)`, L.redactSecrets(starter?.content ?? report.content ?? ''), ''];
  const copied = [];
  let batch = '', inBatch = [];
  const flush = async () => { const ok = batch.trim() ? await pt.send({ content: batch.trim(), allowedMentions: { parse: [] } }).then(() => true, () => false) : true; if (ok) copied.push(...inBatch); batch = ''; inBatch = []; };
  await pt.send({ content: `**The conversation so far** (${msgs.length} message${msgs.length === 1 ? '' : 's'} from the public post):`, allowedMentions: { parse: [] } }).catch(() => {});
  for (const m of msgs) {
    const bot = m.author?.bot || (botId && m.author?.id === botId);
    const text = L.redactSecrets(String(m.content || '')).trim();
    const atts = [...(m.attachments?.values?.() || [])];
    transcript.push(`## ${when(m)} · ${name(m)}${bot ? ' (PerchBot)' : m.author?.id === report.author_id ? ' (author)' : ''}`, text || '(no text)', ...atts.map(a => `[attachment: ${a.name || 'file'}]`), '');
    if (bot) continue; // the bot's own replies are in the transcript file only
    const line = `**${name(m).replace(/[*_`~|]/g, '')}** · <t:${Math.floor((m.createdTimestamp || Date.now()) / 1000)}:f>\n${text ? `> ${clip(text, 1500).replace(/\n/g, '\n> ')}` : '> (no text)'}`;
    if (atts.length) {
      await flush();
      const files = await copyAttachments(m, fetchImpl).catch(() => []);
      const sent = await pt.send({ content: line, files, allowedMentions: { parse: [] } }).then(() => true, () => false);
      if (sent && m.author?.id === report.author_id && files.length === atts.length) copied.push(m);
      continue;
    }
    if ((batch + '\n\n' + line).length > 1900) await flush();
    batch = batch ? `${batch}\n\n${line}` : line;
    if (m.author?.id === report.author_id) inBatch.push(m);
  }
  await flush();
  await pt.send({ content: '-# Full transcript of the public post, PerchBot replies included:', files: [new AttachmentBuilder(Buffer.from(transcript.join('\n')), { name: `ticket-${report.id}-transcript.md` })], allowedMentions: { parse: [] } }).catch(() => {});
  return copied;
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
  if (author && !(await pt.members.add(author).then(() => true, err => { console.warn('[PRIVATE] could not add the member:', err.message); return false; }))) {
    await pt.delete?.('The author could not be added').catch(() => {});
    return null;
  }
  const body = L.redactSecrets(starter?.content ?? report.content ?? '');
  const quoted = clip(body, 1400) ? `> ${clip(body, 1400)}` : '> (no text)';
  const files = await copyAttachments(starter, fetchImpl).catch(() => []);
  const wanted = starter?.attachments?.size || 0;
  const firstContent = [
    `${author ? `<@${author}> ` : ''}I moved your post **${clip(report.title, 120).replace(/[*_`~|]/g, '')}** here, to a private thread: only you and the Perch AI team can see it.`,
    quoted,
    `Share your account email, receipts or invoice numbers here, never in public. The team answers in this thread; you can also email ${support}.`,
    `-# Ticket #${report.id} · moved from the help forum by ${who}`
  ].join('\n');
  // One message never carries more than 8 MB of files (Discord answers 413 past that, and the whole
  // move would fail after the thread was already created).
  const sizeOf = (f) => f?.attachment?.length || f?.attachment?.byteLength || 0;
  const packs = [[]];
  let packSize = 0;
  for (const f of files) {
    const sz = sizeOf(f) || 1;
    if (packSize + sz > 8 * 1024 * 1024 && packs[packs.length - 1].length) { packs.push([]); packSize = 0; }
    packs[packs.length - 1].push(f);
    packSize += sz;
  }
  const firstFiles = packs.shift() || [];
  let filesLost = Math.max(0, wanted - files.length);
  let sentFirst = await pt.send({ content: firstContent, files: firstFiles, allowedMentions: { users: author ? [author] : [] } }).then(() => true, () => false);
  if (!sentFirst && firstFiles.length) {
    filesLost += firstFiles.length;
    sentFirst = await pt.send({ content: firstContent, allowedMentions: { users: author ? [author] : [] } }).then(() => true, () => false);
  }
  if (!sentFirst) {
    // Even the text would not post: the move never happened, the public post stays as it was.
    await pt.delete?.('The first message could not be sent').catch(() => {});
    return null;
  }
  for (const pack of packs) {
    const ok = await pt.send({ files: pack, allowedMentions: { parse: [] } }).then(() => true, () => false);
    if (!ok) filesLost += pack.length;
  }
  const notCopied = filesLost;
  if (notCopied > 0) await pt.send({ content: `${notCopied} attachment(s) could not be copied: please upload them again here.`, allowedMentions: { parse: [] } }).catch(() => {});
  for (let i = 1400; i < body.length; i += 1800) {
    const chunk = { content: `> ${body.slice(i, i + 1800).replace(/\n/g, '\n> ')}`, allowedMentions: { parse: [] } };
    // A chunk that won't go (after one retry) leaves the post half-moved: better to undo the whole
    // move, exactly like a first message that cannot be sent, so a retry can start clean.
    const ok = await pt.send(chunk).then(() => true, () => pt.send(chunk).then(() => true, () => false));
    if (!ok) {
      await pt.delete?.('The rest of the post could not be copied').catch(() => {});
      return null;
    }
  }
  // Everything said in the post after it comes along too (and the author's own messages leave the public post).
  const copied = await copyConversation(pt, thread, report, { starter, fetchImpl, botId: client.user?.id }).catch(err => { console.warn('[PRIVATE] could not copy the conversation:', err.message); return []; });

  if (thread.archived) await thread.setArchived?.(false).catch(() => {});
  await thread.send({ content: `🔒 This post is about an account or billing, so I moved it to a private thread that only ${author ? `<@${author}>` : 'its author'} and the Perch AI team can see: <#${pt.id}>. Its text, screenshots and the author's replies are there now and aren't public any more.`, allowedMentions: { parse: [] } }).catch(() => {});
  if (starter?.delete) await starter.delete().catch(err => console.warn('[PRIVATE] could not delete the public post:', err.message));
  for (const m of copied) if (m.delete) await m.delete().catch(() => {});

  const fresh = db.getForumReport(report.id) || report;
  const updated = db.updateForumReport(report.id, { status: 'moved', analysis: { ...(fresh.analysis || {}), private_thread_id: pt.id } }) || { ...fresh, status: 'moved' };
  await triage.refreshCard?.(client, updated, { status: 'moved', note: `private thread <#${pt.id}>` }).catch(() => {});
  await triage.postUpdate?.(client, updated, `🔒 Moved to a private thread with the member: <#${pt.id}> (by ${who}).`).catch(() => {});
  await thread.setName?.(`🔒 Ticket #${report.id} (moved to a private thread)`).catch(() => {});
  await thread.setLocked?.(true, 'Moved to a private thread').catch(() => {});
  await thread.setArchived?.(true, 'Moved to a private thread').catch(() => {});
  db.recordModAction({ userId: author || 'forum', moderatorId: who, action: 'forum_private', reason: `#${report.id} ${clip(report.title, 120)}` });
  console.log(`[PRIVATE] #${report.id} moved to private thread ${pt.id}`);
  return pt;
}

module.exports = { shouldGoPrivate, isPrivateChannel, ensureChannel, moveToPrivate, _copyConversation: copyConversation };
