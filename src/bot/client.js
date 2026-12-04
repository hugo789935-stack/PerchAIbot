'use strict';

const { MessageFlags } = require('discord.js');

const { Client, GatewayIntentBits, Partials, REST, Routes, ChannelType, ActivityType, PermissionFlagsBits } = require('discord.js');
const config = require('../config');
const db = require('../db/sqlite');
const automod = require('./automod');
const raidGuard = require('./raidGuard');
const welcome = require('./welcome');
const emojis = require('./emojis');
const modLog = require('./modLog');
const linkSafety = require('../services/linkSafety');
const honeypot = require('./honeypot');
const autoAssist = require('./autoAssist');
const autorole = require('./autorole');
const forum = require('./forum');
const { commands, handleCommand, handleAnnounceInteraction } = require('./commands');
const announcer = require('../services/announcer');
const typingManager = require('./typing');
const aiRouter = require('../ai/router');
const formatter = require('./formatter');
const { seedInitialAnnouncements } = require('../services/announcements');
const { startChatSyncScheduler } = require('../services/chatSync');
const { startDocsSyncScheduler, ensureKnowledgeBase } = require('../services/docsSync');
const tableRenderer = require('../services/tableRenderer');
const forumTriage = require('../services/forumTriage');

let client = null;
const timers = [];

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

const IMAGE_EXT = /\.(png|jpe?g|webp|gif|heic|heif)$/i;
const VIDEO_EXT = /\.(mp4|mov|webm|m4v)$/i;
const MIME_BY_EXT = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic', heif: 'image/heif', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };
const MAX_MEDIA_BYTES = 15 * 1024 * 1024;

/** Download up to 3 images/videos from a message (or the message it replies to) for the model. */
async function extractMediaAttachments(message, refMsg = null) {
  let list = message?.attachments ? Array.from(message.attachments.values()) : [];
  if (list.length === 0 && refMsg?.attachments?.size) list = Array.from(refMsg.attachments.values());
  const out = [];
  let total = 0;
  for (const att of list) {
    const ext = (att.name || '').split('.').pop().toLowerCase();
    const mimeType = (att.contentType || MIME_BY_EXT[ext] || '').split(';')[0].toLowerCase();
    const isMedia = mimeType.startsWith('image/') || mimeType.startsWith('video/') || IMAGE_EXT.test(att.name || '') || VIDEO_EXT.test(att.name || '');
    if (!isMedia || !mimeType) continue;
    if (att.size && (att.size > MAX_MEDIA_BYTES || total + att.size > MAX_MEDIA_BYTES * 1.5)) continue;
    try {
      const res = await fetch(att.url, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      total += buf.length;
      out.push({ mimeType, data: buf.toString('base64'), name: att.name, size: buf.length });
    } catch (err) {
      console.warn(`[AI] Could not download attachment ${att.name}: ${err.message}`);
    }
    if (out.length >= 3) break;
  }
  return out;
}

function displayName(msg) {
  return msg.member?.displayName || msg.author?.globalName || msg.author?.username || 'user';
}

function stripBotMention(text) {
  if (!client?.user) return text || '';
  return String(text || '').replace(new RegExp(`<@!?${client.user.id}>`, 'g'), '').trim();
}

/** A thread inside one of the configured help forums (or any forum if none is configured). */
/**
 * PerchBot's own servers: config.guildId (Perch AI), DISCORD_GUILD_ID (the test server), config.guilds and
 * config.allowedGuildIds. With none set (a fresh setup) every server counts.
 */
function knownGuild(id) {
  const known = new Set([config.guildId, process.env.DISCORD_GUILD_ID, ...Object.keys(config.guilds || {}), ...(config.allowedGuildIds || [])]
    .map(x => String(x || '').trim()).filter(Boolean));
  return known.size === 0 || known.has(String(id || ''));
}

function isForumThread(channel) {
  if (!channel?.isThread?.()) return false;
  const managed = forumTriage.managedForumIds();
  if (managed.length) return managed.includes(String(channel.parentId));
  return channel.parent?.type === ChannelType.GuildForum;
}

function historyRole(m) {
  const founder = require('../knowledge/facts').getFacts().support?.founderDiscordId;
  if (founder && m.author.id === String(founder)) return ' (the Perch AI founder)';
  return isStaff(m.member) ? ' (Perch AI staff)' : '';
}

async function recentHistory(channel, beforeId, limit) {
  try {
    const recent = await channel.messages.fetch({ limit: Math.min(limit + 1, 25), before: beforeId });
    return Array.from(recent.values())
      .filter(m => (m.content || '').trim())
      .sort((a, b) => a.createdTimestamp - b.createdTimestamp)
      .slice(-limit)
      .map(m => ({
        role: m.author.id === client.user?.id ? 'model' : 'user',
        // Who said it matters (lessons: a member's claim was passed off as the team's): the founder and staff are marked.
        author: m.author.id === client.user?.id ? null : `${displayName(m)}${historyRole(m)}`,
        content: stripBotMention(m.content)
      }));
  } catch (e) {
    return [];
  }
}

// Per-user rate limit for AI answers: protects the API budget from spam.
const aiUsage = new Map(); // userId -> { stamps: number[], busy: boolean }
// The bot's answer to each recent question: when the asker deletes the question within 10 minutes
// (a mistake, a pasted key, a question they solved), the answer goes too instead of replying to nothing.
const answersTo = new Map(); // question id → { parts: [{ channelId, id }], at }
function rememberAnswer(questionId, sent) {
  if (!questionId || !sent?.id) return;
  const parts = (sent.perchParts?.length ? sent.perchParts : [sent]).map(m => ({ channelId: m.channelId, id: m.id }));
  answersTo.set(questionId, { parts, at: Date.now() });
  if (answersTo.size > 300) answersTo.delete(answersTo.keys().next().value);
}
async function removeAnswerTo(questionId, deps = {}) {
  const a = answersTo.get(questionId);
  answersTo.delete(questionId);
  if (!a || Date.now() - a.at > 10 * 60000) return 0;
  const c = deps.client || client;
  let n = 0;
  for (const p of a.parts) {
    const ch = await c?.channels?.fetch(p.channelId).catch(() => null);
    if (await ch?.messages?.delete?.(p.id).then(() => true).catch(() => false)) n += 1;
  }
  if (n) console.log(`[AI] question ${questionId} was deleted: removed the answer too (${n} message${n === 1 ? '' : 's'})`);
  return n;
}

function checkRateLimit(userId) {
  const now = Date.now();
  const entry = aiUsage.get(userId) || { stamps: [], busy: false };
  entry.stamps = entry.stamps.filter(t => now - t < 60000);
  aiUsage.set(userId, entry);
  if (entry.busy) return 'busy';
  if (entry.stamps.length >= 6) return 'limited';
  entry.stamps.push(now);
  return 'ok';
}

function isStaff(member) {
  return Boolean(member?.permissions?.has?.(PermissionFlagsBits.ManageMessages) || member?.permissions?.has?.(PermissionFlagsBits.ManageThreads));
}

function applyPresence(options) {
  if (!client?.user) return false;
  try {
    const p = options || config.presence || {};
    const types = { Playing: ActivityType.Playing, Listening: ActivityType.Listening, Competing: ActivityType.Competing, Watching: ActivityType.Watching };
    client.user.setPresence({
      status: p.status || 'online',
      activities: [{ name: p.activityText || 'perchai.app/docs · @mention me', type: types[p.activityType] ?? ActivityType.Watching }]
    });
    return true;
  } catch (err) {
    console.warn('[BOT] Error setting presence:', err.message);
    return false;
  }
}

async function registerCommands() {
  const token = process.env.DISCORD_TOKEN;
  const clientId = process.env.DISCORD_CLIENT_ID || client.user?.id;
  if (!token || !clientId) return;
  const rest = new REST({ version: '10' }).setToken(token);
  const body = commands.map(c => c.toJSON());
  // Guild commands update instantly. We register ONLY per guild and clear the global set,
  // otherwise Discord shows every command twice.
  for (const [id, g] of client.guilds.cache) {
    try {
      await rest.put(Routes.applicationGuildCommands(clientId, id), { body });
      console.log(`[BOT] Registered ${body.length} commands in "${g.name}"`);
    } catch (err) {
      console.warn(`[BOT] Could not register commands in ${g.name}: ${err.message}`);
    }
  }
  try {
    await rest.put(Routes.applicationCommands(clientId), { body: [] });
  } catch (e) { /* ignore */ }
}

// -----------------------------------------------------------------------------
// AI reply flow
// -----------------------------------------------------------------------------

/**
 * The public help forum in this guild (for "post it in the forum" suggestions): a managed
 * forum @everyone can see, else any public forum named help/support. Never a private one.
 */
function helpForumFor(guild) {
  const everyone = guild?.roles?.everyone;
  const visible = (ch) => {
    try { return Boolean(everyone && ch.permissionsFor(everyone)?.has(PermissionFlagsBits.ViewChannel)); } catch (e) { return false; }
  };
  const channels = guild?.channels?.cache;
  if (!channels) return '';
  const managed = forumTriage.managedForumIds().map(id => channels.get(id)).filter(Boolean);
  const pick = managed.find(visible)
    || [...channels.values()].find(c => c.type === ChannelType.GuildForum && /help|support/i.test(String(c.name || '').normalize('NFKC')) && visible(c));
  return pick?.id || '';
}

/**
 * Answer a message with the AI. `auto` = unprompted answer to an unanswered question:
 * no typing indicator (the model may decide to stay silent) and nothing is posted on SKIP.
 */
async function replyWithAi(message, { query, refMsg, isForum, trigger, skipRateLimit = false, auto = null, extraMediaFrom = null }) {
  const rate = skipRateLimit || auto ? (aiUsage.get(message.author.id)?.busy ? 'busy' : 'ok') : checkRateLimit(message.author.id);
  if (!aiUsage.has(message.author.id)) aiUsage.set(message.author.id, { stamps: [], busy: false });
  if (rate !== 'ok') {
    if (!auto) await message.react(rate === 'busy' ? emojis.react('perch_working', '⏳', message.guildId) : '🐢').catch(() => {});
    // The first 🐢 of a burst also says why and when (a reaction alone reads like the bot ignored them);
    // the note goes away after 15 s.
    const entry = aiUsage.get(message.author.id);
    if (!auto && rate === 'limited' && entry && !(entry.toldAt > Date.now() - 60000)) {
      entry.toldAt = Date.now();
      const wait = Math.max(5, Math.ceil((60000 - (Date.now() - Math.min(...entry.stamps))) / 1000));
      const note = await message.reply({ content: `-# 🐢 That's a lot of questions in a minute. Ask again in about ${wait} s and I'll answer.`, allowedMentions: { parse: [], repliedUser: false } }).catch(() => null);
      if (note) setTimeout(() => note.delete().catch(() => {}), 15000).unref?.();
    }
    return null;
  }
  const usage = aiUsage.get(message.author.id);
  usage.busy = true;

  // "@PerchBot" alone, in reply to someone's question: answer that question, not a greeting.
  // The asker's own words stay what the acting tools check (tools.js asked/namesTicket, serverTools
  // idsInPrompt): the quoted message is someone else's, so it can never point a staff action.
  let ownPrompt = null;
  if (refMsg && refMsg.author?.id !== client.user?.id && !String(query || '').replace(/<@!?\d+>/g, '').trim()) { ownPrompt = String(query || ''); query = stripBotMention(refMsg.content) || query; }
  const media = await extractMediaAttachments(message, refMsg);
  // The screenshot the asker sent just before their question (an unprompted answer to a burst).
  if (extraMediaFrom && media.length < 3) media.push(...(await extractMediaAttachments(extraMediaFrom).catch(() => [])).slice(0, 3 - media.length));
  const stopTyping = auto ? () => {} : typingManager.start(message.channel);
  try {
    const conversationHistory = await recentHistory(message.channel, message.id, config.ai?.historyMessages || 10);
    // The ticket this is about: the message replied to (a logged idea, a staff card) or this help post / card thread.
    const ticket = require('../services/tickets').ticketFor(refMsg ? { channelId: refMsg.channelId, messageId: refMsg.id } : null, message.channel.id);
    const repliedTo = refMsg
      ? { content: stripBotMention(refMsg.content), author: displayName(refMsg), isBot: refMsg.author?.id === client.user?.id, ...(ticket ? { ticket: { id: ticket.id, title: ticket.analysis?.headline || ticket.title, status: ticket.status } } : {}) }
      : null;

    const result = await aiRouter.answerQuestion({
      prompt: query,
      ownPrompt,
      userId: message.author.id,
      authorName: displayName(message),
      channelId: message.channel.id,
      guildId: message.guildId,
      conversationHistory,
      repliedTo,
      mediaAttachments: media,
      isForum,
      trigger,
      auto,
      helpForumId: helpForumFor(message.guild),
      // The founder or a bot admin: their word overrides the bot's rules (verified by Discord user id).
      speakerRole: require('./adminCommands').roleOf(message.author.id),
      isStaff: isStaff(message.member),
      ticketId: ticket?.id || null,
      // For the tools that act (a test's result is posted as a reply; "log the message I replied to").
      messageId: message.id,
      repliedRef: refMsg ? { channelId: refMsg.channelId, messageId: refMsg.id } : null
    });
    stopTyping();
    if (!auto) typingManager.stopAll(message.channel.id);
    if (result.skipped) return result;
    const sent = await formatter.sendAnswer({ target: message, result, isReply: true });
    require('../services/feedback').track(sent, result, { userId: message.author.id, channelId: message.channel.id, guildId: message.guildId });
    rememberAnswer(message.id, sent);
    autoAssist.noteAnswer(message.channel.id, message.author.id);
    return result;
  } catch (err) {
    stopTyping();
    if (auto) { console.warn('[AUTO] answer error:', err.message); return null; }
    typingManager.stopAll(message.channel.id);
    console.error('[AI] Answering error:', err);
    await message.reply({
      content: 'Something went wrong while answering. Please try again in a moment, or check <https://www.perchai.app/docs>.',
      allowedMentions: { parse: [], repliedUser: false }
    }).catch(() => {});
  } finally {
    stopTyping();
    usage.busy = false;
  }
}

// Narrow set of obvious Perch questions the bot may answer unprompted inside help threads.
const BASIC_QUESTION_PATTERNS = [
  /\b(how much|price|pricing|cuanto cuesta|precio)\b.*\b(perch|pro|ultra|starter|pass|pase)\b/i,
  /^(what is|que es|qué es)\s+(perch|roost|flock|byok)\b/i,
  /\b(how (do i|to) install|como (instalo|se instala)|where (do i|to) download|donde (descargo|se descarga))\b/i,
  /\b(damaged|dañad[ao]|danad[ao]|quarantine|gatekeeper)\b/i,
  /\b(git attribution|co-authored-by|atribuci[oó]n)\b/i
];

// -----------------------------------------------------------------------------
// Client
// -----------------------------------------------------------------------------

/**
 * discord.js uploads files through its own undici (6.x), but cheerio brings undici 7 and both read
 * undici's *global* dispatcher. When a v7 dispatcher ends up there, every upload (images, videos)
 * fails with "action is not a function". discord.js gets an Agent from its own undici instead.
 */
function pinRestAgent(c) {
  try {
    const undici = require(require.resolve('undici', { paths: [require.resolve('@discordjs/rest')] }));
    c.rest.setAgent(new undici.Agent({ connect: { timeout: 30000 } }));
  } catch (err) {
    console.warn('[BOT] Could not give discord.js its own HTTP agent:', err.message);
  }
}

function createClient() {
  if (client) return client;

  client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.GuildMessageReactions,
      GatewayIntentBits.GuildExpressions ?? GatewayIntentBits.GuildEmojisAndStickers
    ],
    partials: [Partials.Message, Partials.Channel, Partials.Reaction, Partials.User],
    allowedMentions: { parse: [], repliedUser: false }
  });
  // Live tests (scripts/live_test.js, live_forum_test.js) log in with the same token while the real bot
  // runs. They push their own messages through the pipeline by hand, so no member-facing event handler
  // may be attached here: otherwise every member message, new post and join would be handled twice.
  if (process.env.PERCHBOT_LIVE_TEST === '1') {
    const realOn = client.on.bind(client);
    const ALLOWED = new Set(['clientReady', 'ready', 'error', 'warn', 'shardError', 'shardDisconnect', 'shardReconnecting', 'shardResume']);
    client.on = (event, fn) => (ALLOWED.has(event) ? realOn(event, fn) : client);
  }

  pinRestAgent(client);

  client.once('clientReady', async () => {
    emojis.load(client).then(n => console.log(`[EMOJI] ${n.emojis} Perch emojis, ${n.stickers} stickers`)).catch(err => console.warn('[EMOJI] load failed:', err.message));
    console.log(`[BOT] Logged in as ${client.user.tag} · ${client.guilds.cache.size} guild(s)`);
    applyPresence();
    timers.push(setInterval(() => applyPresence(), 15 * 60 * 1000));

    ensureKnowledgeBase();
    seedInitialAnnouncements();
    // Phishing-domain feed for AutoMod (cached on disk, refreshed every 6 hours).
    linkSafety.refreshPhishingFeed().catch(() => {});
    timers.push(setInterval(() => linkSafety.refreshPhishingFeed().catch(() => {}), 6 * 3600 * 1000));
    if (process.env.PERCHBOT_LIVE_TEST === '1') {
      console.log('[BOT] Live-test mode: schedulers disabled.');
      await registerCommands();
      return;
    }
    startDocsSyncScheduler();
    announcer.start(client);
    forumTriage.startCheckIns(client);
    require('../services/reproWatch').start(client);
    // Repro checks a restart cut short: staff are told, help posts' checks run again.
    setTimeout(() => require('../services/reproInflight').recover(client).catch(e => console.warn('[REPRO]', e.message)), 60000).unref?.();
    require('../services/reminders').start(client);
    require('../services/statusWatch').start(client);
    require('../services/changelogWatch').start(client);
    require('../services/xSync').start(client);
    require('../services/reddit').start(client);
    welcome.start(client);
    require('../knowledge/news').backfillFounder(client).catch(() => {});
    require('../services/solutions').start(client);
    require('../services/knownIssues').start(client);
    require('../services/ama').watch(client);
    require('../services/moodWatch').start(client).catch(e => console.warn('[MOOD]', e.message));
    require('../services/perchProbe').start(client);
    require('../services/selfCheck').start(client);
    require('../services/backups').start();
    require('../services/feedback').start(client);
    require('../services/answerAudit').start(client);
    require('../services/factsWatch').start(client);
    require('../services/memberMemory').start();
    forumTriage.startRetries(client);
    try { startChatSyncScheduler(client); } catch (err) { console.warn('[BOT] Chat sync scheduler failed:', err.message); }

    // Daily housekeeping: retention + generated image cleanup.
    const housekeeping = () => {
      const pruned = db.pruneOldData();
      const removed = tableRenderer.cleanupGenerated();
      console.log(`[HOUSEKEEPING] pruned ${JSON.stringify(pruned)}, removed ${removed} generated images`);
    };
    setTimeout(housekeeping, 60 * 1000).unref?.();
    timers.push(setInterval(housekeeping, 6 * 3600 * 1000));

    await registerCommands();
  });

  client.on('guildCreate', async (guild) => {
    // Anyone with the bot's id can add it to their server: it leaves servers that aren't its own
    // instead of archiving their messages and answering them on PerchBot's AI quota.
    if (!knownGuild(guild.id)) {
      console.warn(`[GUILD_JOIN] Added to "${guild.name}" (${guild.id}), not one of PerchBot's servers: leaving.`);
      await guild.leave().catch(err => console.warn('[GUILD_JOIN] leave failed:', err.message));
      return;
    }
    console.log(`[GUILD_JOIN] Added to "${guild.name}" (${guild.id})`);
    await registerCommands();
    const { deepCrawlAndEvaluateGuild } = require('../services/chatSync');
    deepCrawlAndEvaluateGuild(client, guild, { deep: true }).catch(err => console.error(`[CRAWL] ${guild.name}:`, err.message));
  });

  // New help-forum post → triage (thread acknowledgement + staff report).
  client.on('threadCreate', (thread, newlyCreated) => {
    if (newlyCreated) handleForumPost(thread, { allowBot: isSelfTest(thread) }).catch(err => console.error('[FORUM] threadCreate error:', err));
  });

  // A Fixed / Solved / Shipped tag put on a help post by hand: the ticket follows.
  client.on('threadUpdate', (oldThread, thread) => forumTriage.onThreadUpdate(oldThread, thread).catch(err => console.warn('[FORUM] threadUpdate:', err.message)));

  client.on('messageCreate', (message) => onMessage(message).catch(err => console.error('[BOT] messageCreate error:', err)));
  // "thanks, that worked" / "that's wrong" right after an answer counts as feedback on it.
  client.on('messageCreate', (message) => { try { require('../services/feedback').onReply(message); } catch (e) { /* feedback is best effort */ } });
  // Perch's announcements (team, webhooks, cross-posts): learned as news, time-bound ones become Discord events.
  client.on('messageCreate', (message) => require('../services/eventsSync').onDiscordMessage(message));
  // Raid guard: join floods, young accounts, scam/porn/staff-like names.
  // Then a short welcome in the welcome channel (skipped for kicked, raid and flagged joins).
  client.on('guildMemberAdd', async (member) => {
    const r = await raidGuard.onMemberJoin(member).catch(err => { console.warn('[RAID] join check failed:', err.message); return {}; });
    if (r?.gated || r?.raid) { welcome.markSkipped(member, r.gated ? 'account-age gate' : 'raid'); console.log(`[WELCOME] ${member.user?.username || member.id} (${member.id}): no welcome, ${r.gated ? 'account-age gate' : 'raid mode'}`); return; }
    // With Discord's rules screening on, the member is "pending" until they accept the rules, and
    // Discord's own "joined" line only appears then: welcome them at that moment, right under it.
    if (member.pending) { console.log(`[WELCOME] ${member.user?.username || member.id} (${member.id}): waits until they accept the rules`); return; }
    welcome.onMemberJoin(member).catch(err => console.warn('[WELCOME] failed:', err.message));
  });
  client.on('guildMemberRemove', (member) => welcome.onMemberLeave(member).catch(() => {}));
  // Keep the Perch emoji/sticker list current when staff add, rename or remove them.
  for (const ev of ['emojiCreate', 'emojiDelete', 'emojiUpdate', 'stickerCreate', 'stickerDelete', 'stickerUpdate']) client.on(ev, () => emojis.load(client).catch(() => {}));
  // Nickname changes to staff-like, scam or offensive names.
  client.on('guildMemberUpdate', (oldMember, member) => {
    raidGuard.onMemberUpdate(oldMember, member).catch(err => console.warn('[RAID] nickname check failed:', err.message));
    // Accepted the rules (pending → member): now the welcome. A partial old member counts if they joined in the last day.
    const accepted = !member.pending && (oldMember?.pending === true || (oldMember?.partial && Date.now() - (member.joinedTimestamp || 0) < 86400e3));
    if (accepted && !raidGuard.status(member.guild.id).active) welcome.onMemberJoin(member).catch(err => console.warn('[WELCOME] failed:', err.message));
  });
  attachSecondaryHandlers();
  return client;
}

/**
 * Triage a new help-forum post. `opts.allowBot` exists for the live test harness only.
 */
/**
 * Live self-test: in the private test forum (helpForum.selfTestForumId), a "[TEST] ..." post the bot
 * made itself runs the normal flow. Anywhere else, and for any other bot, bot posts stay ignored.
 */
function isSelfTest(thread) {
  const forum = config.helpForum?.selfTestForumId;
  return Boolean(forum && String(thread.parentId) === String(forum) && thread.ownerId && thread.ownerId === thread.client?.user?.id && /^\[TEST\]/i.test(thread.name || ''));
}

async function handleForumPost(thread, opts = {}) {
  if (!config.helpForum?.enabled || !isForumThread(thread)) return null;
  if (config.helpForum.requireQuestionTag) {
    const qName = (config.helpForum.questionTagName || 'question').toLowerCase();
    const qTag = (thread.parent?.availableTags || []).find(t => t.name.toLowerCase().includes(qName));
    if (qTag && !(thread.appliedTags || []).includes(qTag.id)) return null;
  }
  // The starter message can arrive slightly after the thread.
  let starter = null;
  for (let i = 0; i < 5 && !starter; i++) {
    starter = await thread.fetchStarterMessage().catch(() => null);
    if (!starter) await new Promise(r => setTimeout(r, 800));
  }
  // No starter after retries = it was deleted (usually by AutoMod): nothing to triage.
  if (!starter) return null;
  if (starter.author?.bot && !opts.allowBot) return null;
  // Spam, scams and porn are AutoMod's job, not a support ticket.
  if (!automod.isExempt(starter.member, thread)) {
    const flagged = automod.evaluateContent(`${thread.name || ''}\n${starter.content || ''}`, { accountDays: automod.memberRisk(starter.member).accountDays })
      .some(f => ['critical', 'high'].includes(f.severity));
    if (flagged) return null;
  }
  db.archiveMessage(starter);

  const stopTyping = typingManager.start(thread);
  try {
    const media = starter ? await extractMediaAttachments(starter) : [];
    const authorName = starter ? displayName(starter) : '';
    return await forumTriage.handleNewPost(thread, {
      starter,
      media,
      authorName,
      answerQuestion: ({ prompt, media: m }) => aiRouter.answerQuestion({
        prompt,
        userId: starter?.author?.id || thread.ownerId || 'forum-user',
        authorName,
        channelId: thread.id,
        guildId: thread.guildId,
        mediaAttachments: m,
        isForum: true,
        trigger: 'forum_post'
      })
    });
  } finally {
    stopTyping();
    typingManager.stopAll(thread.id);
  }
}

/**
 * Main message pipeline. `opts.allowBot` / `opts.skipRateLimit` exist only for the live
 * test harness (scripts/live_test.js), which posts test prompts as the bot itself.
 */
async function onMessage(message, opts = {}) {
  {
    if (!message || (message.author?.bot && !opts.allowBot) || message.webhookId || !message.guild) return;

    db.archiveMessage(message);
    if (require('../services/privateHelp').isPrivateChannel(message.channel)) return;
    try { require('../knowledge/news').noteFounderMessage(message); } catch (e) { /* never blocks a message */ }

    if (config.honeypot?.enabled && message.channel.id === config.honeypot.channelId) {
      await honeypot.handleHoneypotMessage(message);
      return;
    }

    // A key, token or password pasted in a staff-only channel: automod is off there, so warn in
    // plain sight instead (once per channel a day; the warning itself never quotes the secret).
    if (!message.author.bot) {
      const staffish = [config.automod?.logChannelId, config.logChannelId, config.helpForum?.triageChannelId,
        ...Object.values(config.helpForum?.triageChannels || {}),
        ...Object.values(config.helpForum?.triageRoutes || {}).flatMap(r => Object.values(r || {}))].filter(Boolean).map(String);
      if (isStaffChannelForSecrets(message.channel, staffish)) {
        const found = require('../services/linkSafety').findSecrets(message.content || '');
        const key = `secretwarn:${message.channel.id}`;
        if (found.length && Date.now() - (secretWarned.get(key) || 0) > 24 * 3600e3) {
          secretWarned.set(key, Date.now());
          message.reply({
            content: `⚠️ That looks like a **${found[0].label}** in plain text. Even in a staff channel: rotate it if it's real, and prefer DMs or a password manager link for sharing.`,
            allowedMentions: { parse: [], repliedUser: false }
          }).catch(() => {});
        }
      }
    }
    const violation = await automod.processMessage(message, { force: Boolean(opts.forceAutomod) });
    if (violation.violated) {
      await automod.executeAction(message, violation);
      return;
    }
    // Images from new / role-less members get an AI check for porn, gore and scam screenshots.
    if (automod.shouldScanImages(message) && !automod.isExempt(message.member, message.channel)) {
      automod.scanImages(message).catch(err => console.warn('[AutoMod] image scan error:', err.message));
    }
    // Cancel / frustration signals and heated discussions: quiet alerts for staff (in the background).
    if (!opts.allowBot) require('../services/moodWatch').onMessage(message).catch(err => console.warn('[MOOD]', err.message));

    const inForum = isForumThread(message.channel);
    // Forum starter messages are handled by threadCreate (avoid answering twice).
    if (inForum && message.id === message.channel.id) return;

    const isMentioned = Boolean(client.user && message.mentions.users.has(client.user.id));
    let refMsg = null;
    if (message.reference?.messageId) {
      refMsg = await message.channel.messages.fetch(message.reference.messageId).catch(() => null);
    }
    const isReplyToBot = refMsg?.author?.id === client.user?.id;
    const text = (message.content || '').trim();
    // "perchbot, how do I…" counts as talking to the bot (no slash commands needed).
    // Talking to someone else ("@founder, these perchbot channels…", a reply to another member): only
    // "perchbot, …" at the start counts as talking to the bot.
    const toOther = message.mentions.users.some(u => u.id !== client.user?.id) || Boolean(refMsg && !isReplyToBot);
    const isNamed = !isMentioned && !isReplyToBot && autoAssist.namesBot(text, { toOther });
    const isAddressed = isMentioned || isReplyToBot || isNamed;
    // An idea posted outside the help forum becomes a ticket for the team, and the member gets an answer
    // (in the background; when they pinged the bot, the normal answer below is the reply).
    if (!inForum && !opts.allowBot) {
      require('../services/chatIdeas').consider(message, {
        staff: isStaff(message.member),
        addressed: isAddressed,
        answer: (m, { after, idea }) => replyWithAi(m, { query: stripBotMention(m.content), refMsg: null, isForum: false, trigger: 'chat_idea', auto: { after, idea } })
      }).catch(err => console.warn('[IDEAS]', err.message));
    }

    // The owners (the founder and the bot's admins) can moderate in plain words: "@PerchBot mute @x 1h".
    if (isAddressed && require('./adminCommands').isOwner(message.author.id)) {
      const cmdText = isNamed ? autoAssist.stripName(text) : stripBotMention(text);
      if (await require('./adminCommands').handle(message, cmdText).catch(err => { console.warn('[ADMIN] command failed:', err.message); return false; })) return;
    }
    // "@PerchBot log this" in reply to a message: it becomes a ticket (owners, staff or its author).
    if (isAddressed) {
      const cmdText = isNamed ? autoAssist.stripName(text) : stripBotMention(text);
      const ideas = require('../services/chatIdeas');
      if (ideas.asksToLog(cmdText) && await ideas.handleLogRequest(message, { refMsg, text: cmdText, staff: isStaff(message.member), owner: require('./adminCommands').isOwner(message.author.id) }).catch(err => { console.warn('[IDEAS] log request failed:', err.message); return false; })) return;
    }

    // A voice note can't @mention: listen when it replies to the bot, comes from the post's author in
    // their help post, or follows the bot's answer to them here.
    const voice = require('../services/voice');
    if (voice.isVoice(message) && (isReplyToBot || (inForum && message.author.id === message.channel.ownerId) || autoAssist.recentlyAnswered(message.channel.id, message.author.id))) {
      // Transcribing costs a download and an AI call: the same per-user rate limit as a written question.
      const voiceRate = opts.skipRateLimit ? 'ok' : checkRateLimit(message.author.id);
      if (voiceRate !== 'ok') {
        await message.reply({ content: '-# 🎙️ One at a time: try your voice message again in a minute.', allowedMentions: { parse: [], repliedUser: false } }).catch(() => {});
        return;
      }
      const heard = await voice.transcribe(message).catch(() => ({ error: 'failed' }));
      if (!heard?.text) {
        if (heard?.error !== 'nothing said') await message.reply({ content: `-# 🎙️ I couldn't listen to that voice message${heard?.error === 'too long' ? ' (over 3 minutes)' : ' right now'}. Could you type it?`, allowedMentions: { parse: [], repliedUser: false } }).catch(() => {});
        return;
      }
      // The transcript becomes the bot's own text: it passes the same content rules as typed text.
      const heardCheck = require('./automod').checkText(heard.text, { member: message.member, channel: message.channel });
      if (!heardCheck.ok) { await message.react('🚫').catch(() => {}); return; }
      heard.text = heardCheck.text;
      await message.reply({ content: `-# 🎙️ Heard: "${heard.text.replace(/\s+/g, ' ').slice(0, 1500).replace(/[*_`~|]/g, '')}"`, allowedMentions: { parse: [], repliedUser: false } }).catch(() => {});
      db.updateArchivedMessage?.({ id: message.id, content: `[voice] ${heard.text}` });
      console.log(`[AI] voice note from ${message.author.tag} (${heard.seconds || '?'} s)`);
      await replyWithAi(message, { query: heard.text, refMsg, isForum: inForum, trigger: 'voice', skipRateLimit: true });
      return;
    }

    // Custom triggers / auto-responders (exact = anywhere; contains/regex = when addressed or in scoped channels)
    if (config.triggers?.enabled && Array.isArray(config.triggers.rules)) {
      for (const rule of config.triggers.rules) {
        if (!rule?.trigger || rule.enabled === false) continue;
        const scoped = Array.isArray(rule.channels) && rule.channels.length > 0;
        if (scoped && !rule.channels.includes(message.channel.id)) continue;
        const addressed = isAddressed || scoped;
        let matched = false;
        const body = stripBotMention(text).toLowerCase();
        if (rule.matchType === 'exact') matched = body === rule.trigger.toLowerCase();
        else if (rule.matchType === 'regex' && addressed) {
          try { matched = rule.trigger.length < 300 && new RegExp(rule.trigger, 'i').test(body); } catch (e) { /* invalid regex */ }
        } else if (addressed) matched = body.includes(rule.trigger.toLowerCase());
        if (!matched) continue;

        if (rule.replyEmbed) {
          const { EmbedBuilder } = require('discord.js');
          const embed = new EmbedBuilder()
            .setTitle(String(rule.replyEmbed.title || 'Perch AI').slice(0, 256))
            .setDescription(String(rule.replyEmbed.description || '').slice(0, 4000) || null)
            .setColor(parseInt(String(rule.replyEmbed.color || '#2f5e43').replace('#', ''), 16) || 0x2f5e43);
          if (rule.replyEmbed.footer) embed.setFooter({ text: String(rule.replyEmbed.footer).slice(0, 2048) });
          if (/^https:\/\//.test(rule.replyEmbed.imageUrl || '')) embed.setImage(rule.replyEmbed.imageUrl);
          await message.reply({ embeds: [embed], allowedMentions: { parse: [], repliedUser: false } }).catch(() => {});
        } else if (rule.replyText) {
          await message.reply({ content: String(rule.replyText).slice(0, 2000), allowedMentions: { parse: [], repliedUser: false } }).catch(() => {});
        }
        return;
      }
    }

    // Forum author says it's sorted ("fixed it, thanks!") → ✅ and the post is marked solved.
    const reactions = config.autoAssist?.reactions || {};
    if (inForum && message.author.id === message.channel.ownerId && reactions.solved !== false && autoAssist.saysSolved(stripBotMention(text))) {
      const report = db.getForumReportByThread?.(message.channel.id);
      if (!report || report.status !== 'solved') {
        await message.react(emojis.react('perch_solved', '✅', message.guildId)).catch(() => {});
        await forum.solveThread(client, message.channel.id, displayName(message), require('../services/forumTriage').closesPost('solved')).catch(() => {});
        return;
      }
    }

    // Thanks → small reaction instead of another message (also right after the bot helped them).
    if (autoAssist.isCourtesy(stripBotMention(text)) && reactions.thanks !== false
      && (isAddressed || autoAssist.recentlyAnswered(message.channel.id, message.author.id))) {
      await message.react(emojis.react('perch_thanks', '💚', message.guildId)).catch(() => {});
      // A thank-you from the author on a closed post (the message reopened it): close it again.
      if (inForum && message.author.id === message.channel.ownerId) {
        const report = db.getForumReportByThread?.(message.channel.id);
        if (report && require('../services/forumTriage').closesPost(report.status)) await message.channel.setArchived?.(true, 'Closed again after a thank-you').catch(() => {});
      }
      return;
    }

    // 👋 for a newcomer's first hello.
    if (!isAddressed && !inForum) await autoAssist.maybeWelcome(message).catch(() => {});

    // "!solved" in a forum post: only the author of the post or staff.
    if (inForum && /^[!/](solved|solve|close)\b/i.test(text)) {
      if (message.author.id === message.channel.ownerId || isStaff(message.member)) {
        await forum.solveThread(client, message.channel.id, displayName(message), true).catch(() => {});
      } else {
        await message.react('🚫').catch(() => {});
      }
      return;
    }

    // "@PerchBot is this still open?" in a report thread: the founder is pinged instead of an AI answer.
    // "@PerchBot it's fixed" from the author or staff: marked fixed, like the same line without the mention.
    // "@PerchBot close this" / "mark it as resolved" (or the same from the author without the mention):
    // the author, staff or an owner close it like "!solved"; anyone else is told who can.
    if (inForum && forumTriage.asksClose(isNamed ? autoAssist.stripName(text) : stripBotMention(text))) {
      const canClose = message.author.id === message.channel.ownerId || isStaff(message.member) || require('./adminCommands').isOwner(message.author.id);
      if (canClose && (isAddressed || message.author.id === message.channel.ownerId)) {
        await message.react(emojis.react('perch_solved', '✅', message.guildId)).catch(() => {});
        await forum.solveThread(client, message.channel.id, displayName(message), true).catch(err => console.warn('[TRIAGE] close failed:', err.message));
        return;
      }
      if (isAddressed) {
        await message.reply({ content: '-# Only the person who opened this post or the staff can close it.', allowedMentions: { parse: [], repliedUser: false } }).catch(() => {});
        return;
      }
    }
    if (inForum && isAddressed) {
      const report = db.getForumReportByThread?.(message.channel.id);
      if (report && forumTriage.asksOpen(text) && await forumTriage.pingFounder(message, report).catch(() => false)) return;
      if (report && forumTriage.saysFixed(text) && (message.author.id === report.author_id || isStaff(message.member))
        && ['open', 'needs_info', 'acknowledged'].includes(report.status)) {
        await forumTriage.handleFollowUp(message, { media: [] }).catch(err => console.warn('[TRIAGE] follow-up failed:', err.message));
        return;
      }
    }

    // Help-forum follow-ups go to the staff report. In a question post the bot also answers the
    // author's follow-up questions, so a reply never just disappears.
    let forumFollowUp = false;
    if (inForum && !isAddressed) {
      const media = message.attachments.size ? await extractMediaAttachments(message) : [];
      const report = db.getForumReportByThread?.(message.channel.id);
      forumFollowUp = Boolean(report && report.category === 'question' && !['solved', 'moved'].includes(report.status)
        && message.author.id === report.author_id && config.helpForum?.answerFollowUps !== false
        && autoAssist.looksLikeFollowUpQuestion(stripBotMention(text))
        && !forumTriage.asksOpen(text)); // "still open?" pings the founder instead (handleFollowUp)
      await forumTriage.handleFollowUp(message, { media, quiet: forumFollowUp }).catch(err => console.warn('[TRIAGE] follow-up failed:', err.message));
      if (!forumFollowUp) return;
    }

    const isHelpThread = !inForum && message.channel.isThread?.() && /help|support|ayuda|soporte|questions/i.test(message.channel.parent?.name || '');
    const basic = isHelpThread && BASIC_QUESTION_PATTERNS.some(re => re.test(text));
    if (!isAddressed && !basic && !forumFollowUp) {
      // A Perch AI question nobody answers within a minute gets an answer anyway.
      autoAssist.maybeQueue(message, {
        isStaff: isStaff(message.member),
        answer: (m, { after, query, earlier = [] }) => replyWithAi(m, { query: query || stripBotMention(m.content), refMsg: null, isForum: false, trigger: 'auto_unanswered', auto: { after }, extraMediaFrom: earlier.filter(e => e.attachments?.size).pop() || null })
      });
      // A bug report dropped in chat that nobody picks up: nudge towards the help forum, where it's
      // logged as a ticket and tracked. Longer wait than a question, so members and staff answer first.
      if (!isStaff(message.member) && autoAssist.looksLikeBugReport(text)) {
        autoAssist.maybeQueue(message, {
          isStaff: false,
          kind: 'bugnudge',
          delayMs: Math.max(60, Number(config.autoAssist?.bugNudgeMinutes ?? 15) * 60) * 1000,
          answer: async (m) => {
            const helpId = require('../knowledge/facts').getFacts().channels?.help || '1569052827920109639';
            await m.reply({
              content: `That sounds like it could be a bug. It's worth a post in <#${helpId}> — things there get logged as tickets and tracked by the team, while chat messages get buried. Happy to answer questions here too.`,
              allowedMentions: { parse: [], repliedUser: false }
            }).catch(() => {});
            return { skipped: false };
          }
        });
      }
      return;
    }

    let query = isNamed ? autoAssist.stripName(text) : stripBotMention(text);
    if (!query && !message.attachments.size && !refMsg?.attachments?.size) {
      // A bare "@PerchBot" reply to someone else's text is a question about that text, not a greeting.
      const quotedText = refMsg && refMsg.author?.id !== message.client?.user?.id ? stripBotMention(refMsg.content) : '';
      if (!quotedText) {
        if (!isMentioned) return;
        query = 'hi';
      }
    }
    console.log(`[AI] ${message.author.tag} in #${message.channel.name || message.channel.id} (mention=${isMentioned}, reply=${isReplyToBot}, name=${isNamed}, auto=${basic})`);
    await replyWithAi(message, { query, refMsg, isForum: inForum, trigger: opts.trigger || (forumFollowUp ? 'forum_followup' : isMentioned ? 'mention' : isReplyToBot ? 'reply' : isNamed ? 'name' : 'auto'), skipRateLimit: opts.skipRateLimit });
  }
}

const secretWarned = new Map(); // staff channel id -> ts of the last plain-text-secret warning

function attachSecondaryHandlers() {
  // Keep the archive in sync with edits and deletions.
  client.on('messageUpdate', async (oldMsg, newMsg) => {
    if (newMsg?.author?.bot) return;
    if (newMsg?.content != null) db.updateArchivedMessage(newMsg);
    // Scammers often post something harmless and edit a link in later.
    try {
      if (!newMsg?.guild) return;
      // Partials carry no content: null === null must not skip the check before the fetch.
      if (oldMsg?.content != null && newMsg?.content != null && oldMsg.content === newMsg.content) return;
      const msg = newMsg.partial ? await newMsg.fetch().catch(() => null) : newMsg;
      if (!msg || msg.author?.bot) return;
      if (!msg.member && msg.author?.id) {
        const fetched = await msg.guild.members.fetch(msg.author.id).catch(() => null);
        if (!fetched) return;
        try { Object.defineProperty(msg, 'member', { value: fetched, configurable: true }); } catch (e) { msg.member = fetched; }
      }
      if (!msg.member) return;
      const violation = await automod.processMessage(msg, { skipWindows: true });
      if (violation.violated) await automod.executeAction(msg, { ...violation, reason: `${violation.reason} (edited message)` });
    } catch (e) { /* message gone */ }
  });
  client.on('messageDelete', (msg) => {
    if (msg?.id) { db.deleteArchivedMessage(msg.id); autoAssist.cancel(msg.id); removeAnswerTo(msg.id).catch(() => {}); }
  });

  client.on('messageDeleteBulk', (messages) => {
    for (const [id] of messages || []) { db.deleteArchivedMessage(id); autoAssist.cancel(id); removeAnswerTo(id).catch(() => {}); }
  });

  client.on('threadDelete', (thread) => {
    if (thread?.id) db.deleteArchivedChannel(thread.id);
  });

  client.on('channelDelete', (channel) => {
    if (!channel?.id) return;
    db.deleteArchivedChannel(channel.id);
    for (const [, thread] of channel.threads?.cache || []) db.deleteArchivedChannel(thread.id);
  });

  // Staff reactions: 📌 pins, ❌ removes the bot's own answer.
  client.on('messageReactionAdd', async (reaction, user) => {
    if (user.partial) await user.fetch().catch(() => {});
    if (user.bot) return;
    try {
      if (reaction.partial) await reaction.fetch();
      if (reaction.message.partial) await reaction.message.fetch();
      const msg = reaction.message;
      if (!msg.guild) return;
      const name = reaction.emoji.name;
      const feedback = require('../services/feedback');
      // 👍 / 👎 on the bot's answers (services/feedback.js).
      if (msg.author?.id === client.user?.id && (feedback.UP.has(name) || feedback.DOWN.has(name))) { feedback.onReaction(msg, { botId: client.user.id }); return; }
      if (name !== '📌' && name !== '❌') return;
      const member = await msg.guild.members.fetch(user.id).catch(() => null);
      if (name === '❌' && msg.author?.id === client.user?.id) {
        // The person the bot replied to can also remove a wrong answer.
        const askedBy = msg.reference?.messageId ? (await msg.channel.messages.fetch(msg.reference.messageId).catch(() => null))?.author?.id : null;
        if (isStaff(member) || askedBy === user.id) {
          if (askedBy === user.id) feedback.onRemoved(msg.id);
          await msg.delete().catch(() => {});
        }
        return;
      }
      if (name === '📌' && isStaff(member)) await msg.pin().catch(() => {});
    } catch (e) {
      console.warn('[REACTION] add error:', e.message);
    }
  });

  client.on('messageReactionRemove', async (reaction, user) => {
    if (user.partial) await user.fetch().catch(() => {});
    if (user.bot) return;
    try {
      if (reaction.partial) await reaction.fetch();
      if (reaction.message.partial) await reaction.message.fetch().catch(() => {});
      const feedback = require('../services/feedback');
      if (reaction.message.author?.id === client.user?.id && (feedback.UP.has(reaction.emoji.name) || feedback.DOWN.has(reaction.emoji.name))) { feedback.onReaction(reaction.message, { botId: client.user.id }); return; }
      if (reaction.emoji.name !== '📌' || !reaction.message.guild) return;
      const member = await reaction.message.guild.members.fetch(user.id).catch(() => null);
      if (isStaff(member) && reaction.count === 0) await reaction.message.unpin().catch(() => {});
    } catch (e) { /* ignore */ }
  });

  client.on('interactionCreate', async (interaction) => {
    try {
      if (interaction.isChatInputCommand()) await handleCommand(interaction);
      else if (interaction.isModalSubmit()) {
        if (await require('../services/closingSurvey').handleInteraction(interaction)) return;
        if (await require('../services/ama').handleInteraction(interaction)) return;
        if (await forumTriage.handleModal(interaction)) return;
        await handleAnnounceInteraction(interaction);
      } else if (interaction.isButton()) {
        if (await require('../services/closingSurvey').handleInteraction(interaction)) return;
        if (await require('../services/ama').handleInteraction(interaction)) return;
        if (await modLog.handleButton(interaction)) return;
        if (await require('../services/moodWatch').handleButton(interaction)) return;
        if (await handleAnnounceInteraction(interaction)) return;
        if (await forumTriage.handleButton(interaction)) return;
        if (await autorole.handleRoleButton(interaction)) return;
        // A button nothing handles any more (an old message from a feature that changed): a plain line
        // instead of Discord's "This interaction failed".
        if (!interaction.replied && !interaction.deferred) await interaction.reply({ content: 'This button doesn\'t work any more. If you still need it, ask PerchBot or a moderator.', flags: MessageFlags.Ephemeral }).catch(() => {});
      }
    } catch (err) {
      console.error('[BOT] Interaction error:', err);
      const payload = { content: `Something went wrong${interaction.isChatInputCommand?.() ? ` running /${interaction.commandName}` : ''}. Please try again in a moment.`, flags: MessageFlags.Ephemeral };
      // Already answered: a follow-up, so the answer that went out isn't replaced by the error.
      if (interaction.replied) await interaction.followUp(payload).catch(() => {});
      else if (interaction.deferred) await interaction.editReply(payload).catch(() => {});
      else await interaction.reply(payload).catch(() => {});
    }
  });

  client.on('error', (err) => console.error('[BOT] Client error:', err.message));
  client.on('shardDisconnect', (_, id) => console.warn(`[BOT] Shard ${id} disconnected`));
}

function startBot() {
  const token = process.env.DISCORD_TOKEN;
  if (!token) {
    console.warn('[BOT] DISCORD_TOKEN is not set. Running dashboard only.');
    ensureKnowledgeBase();
    return null;
  }
  const botClient = createClient();
  // A network blip or a Discord outage at start must not leave the bot offline until someone restarts
  // the container: retry with backoff (up to 10 minutes apart). A refused token won't get better.
  let attempt = 0;
  const login = () => botClient.login(token).catch((err) => {
    if (/TokenInvalid|invalid token|DisallowedIntents|disallowed intents/i.test(`${err.code || ''} ${err.message}`)) {
      console.error('[BOT] Discord login failed for good:', err.message);
      return;
    }
    const wait = Math.min(10 * 60000, 15000 * 2 ** attempt++);
    console.error(`[BOT] Discord login failed (${err.message}); trying again in ${Math.round(wait / 1000)} s`);
    setTimeout(login, wait).unref?.();
  });
  login();
  return botClient;
}

function stopBot() {
  for (const t of timers) clearInterval(t);
  if (client) client.destroy();
}

// A key pasted where only staff read: worth a warning. Staff-only by config or by permissions,
// never by the channel's name — but never in the test forum either.
function isStaffChannelForSecrets(channel, staffish = []) {
  if (!channel?.id) return false;
  if (/test forum/i.test(channel.parent?.name || '')) return false;
  return staffish.includes(String(channel.id)) || require('../tools').isStaffOnlyChannel(String(channel.id));
}

module.exports = {
  isStaffChannelForSecrets,
  isSelfTest,
  knownGuild,
  pinRestAgent,
  createClient,
  onMessage,
  replyWithAi,
  rememberAnswer,
  removeAnswerTo,
  handleForumPost,
  startBot,
  stopBot,
  applyPresence,
  getClient: () => client
};
