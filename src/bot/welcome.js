'use strict';

/**
 * A short welcome for new members, posted in the welcome channel.
 *
 * When Discord's own "X joined the server" line is in that channel, the welcome replies to it so
 * the two sit together. The new member's name is shown as a mention but never pinged. Nothing is
 * posted during a raid, for flagged names (scam, staff-impersonating, offensive), or past the
 * per-minute cap. If the member leaves within a few minutes, the welcome is deleted again.
 *
 * Joins are never lost: besides the live join event, a sweep (at start and every 2 minutes) reads the
 * welcome channel's recent join lines and welcomes anyone who got nothing, e.g. because they joined
 * while the bot was restarting. A join line that already has a welcome, or a member the join checks
 * decided not to welcome (raid, account-age gate, flagged name), is left alone.
 */

const { MessageType, PermissionFlagsBits } = require('discord.js');
const config = require('../config');
const raidGuard = require('./raidGuard');
const db = require('../db/sqlite');

const DEFAULT_MESSAGE = 'Welcome to **{server}**, {user}! 👋\nStart with the rules, check the FAQ for quick answers, and open a post in the help forum if you get stuck.';
const SKIP_FLAGS = ['suspicious name', 'impersonates staff', 'offensive name'];

const recent = new Map(); // guildId -> join timestamps (rate cap)
const posted = new Map(); // `${guildId}:${userId}` -> { channelId, messageId, at }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const cfg = () => config.welcome || {};

/** One line per join outcome, in the console and in the dashboard's activity list. */
function note(member, what, extra = {}) {
  const who = member.user?.username || member.id;
  console.log(`[WELCOME] ${who} (${member.id}): ${what}`);
  try { db.recordBotEvent?.({ type: 'welcome', userId: member.id, channelId: extra.channelId, title: what, details: { who, ...extra } }); } catch (e) { /* logging never breaks a join */ }
}

function escapeMd(text) {
  return String(text || '').replace(/([\\*_`~|>#\[\]()])/g, '\\$1').replace(/@/g, '@\u200b');
}

/** Fill in {user} {name} {server} {count} {bot}. */
function render(template, member, botId = '') {
  const guild = member.guild || {};
  const name = member.displayName || member.user?.globalName || member.user?.username || 'there';
  return String(template && String(template).trim() ? template : DEFAULT_MESSAGE)
    .replace(/\{user\}/g, `<@${member.id}>`)
    .replace(/\{name\}/g, escapeMd(name))
    .replace(/\{server\}/g, escapeMd(guild.name || 'the server'))
    .replace(/\{count\}/g, guild.memberCount ? Number(guild.memberCount).toLocaleString('en-US') : '')
    .replace(/\{bot\}/g, botId ? `<@${botId}>` : 'PerchBot')
    .replace(/👋/g, () => require('./emojis').text('perch_wave', guild.id || null))
    .slice(0, 1900);
}

function canPost(channel, guild) {
  const me = guild?.members?.me;
  const perms = me && channel?.permissionsFor?.(me);
  if (!perms) return true; // unknown: let Discord decide
  return perms.has(PermissionFlagsBits.ViewChannel) && perms.has(PermissionFlagsBits.SendMessages);
}

// Welcomes before this moment don't count (tests reset it; in production it's the start).
let countFrom = 0;

/** Why a join would not get a welcome (or null when it should). */
function skipReason(member, now = Date.now()) {
  const c = cfg();
  if (c.enabled !== true) return 'off';
  if (member.user?.bot) return 'bot';
  if (raidGuard.status(member.guild.id).active) return 'raid';
  if (raidGuard.nameFlags(member).some(f => SKIP_FLAGS.includes(f))) return 'flagged name';
  const list = (recent.get(member.guild.id) || []).filter(t => now - t < 60_000);
  recent.set(member.guild.id, list);
  if (list.length >= Math.max(1, c.maxPerMinute ?? 5)) return 'busy';
  return null;
}

/**
 * Post the welcome for `member`.
 * opts.channelId: post somewhere else (tests and the dashboard's "send a test").
 * opts.force: skip the on/raid/name/rate checks (tests only).
 */
async function joinWelcome(member, opts = {}) {
  const c = cfg();
  const guild = member.guild;
  if (!opts.force) {
    const why = skipReason(member);
    if (why) return { skipped: why };
    // Once per member per server (a rules acceptance after a welcome at join, or a duplicate event).
    if (Number(db.kvGet(`welcomed_${guild.id}_${member.id}`)) > countFrom) return { skipped: 'already welcomed' };
    recent.get(guild.id).push(Date.now());
  }
  const channelId = opts.channelId || c.channelId || guild.systemChannelId;
  if (!channelId) return { skipped: 'no channel' };
  const channel = await guild.channels.fetch(channelId).catch(() => null);
  if (!channel?.isTextBased?.() || !canPost(channel, guild)) return { skipped: 'cannot post there' };

  const botId = member.client?.user?.id || guild.members?.me?.id || '';
  const content = render(c.message, member, botId);
  const allowedMentions = { parse: [], repliedUser: false };

  // Sit under Discord's own join line when it is in this channel (it can take a few seconds to show).
  let joinMsg = opts.joinMsg || null;
  if (!joinMsg && !opts.channelId && c.replyToJoinMessage !== false && channel.id === guild.systemChannelId) {
    const waits = opts.waitMs != null ? [opts.waitMs] : (c.joinMessageWaitsMs || [1500, 2500, 4000]);
    for (const w of waits) {
      await sleep(w);
      const recentMsgs = await channel.messages.fetch({ limit: 15 }).catch(() => null);
      joinMsg = recentMsgs?.find?.(m => m.type === MessageType.UserJoin && m.author?.id === member.id) || null;
      if (joinMsg) break;
    }
  }
  const send = () => (joinMsg
    ? joinMsg.reply({ content, allowedMentions }).catch(() => channel.send({ content, allowedMentions }))
    : channel.send({ content, allowedMentions })).catch(() => null);
  let sent = await send();
  // One more try a moment later (Discord hiccup, rate limit).
  if (!sent) { await sleep(opts.retryMs ?? 3000); sent = await send(); }
  if (!sent) return { skipped: 'send failed' };
  if (!opts.channelId) {
    posted.set(`${guild.id}:${member.id}`, { channelId: channel.id, messageId: sent.id, at: Date.now() });
    if (!opts.force) db.kvSet(`welcomed_${guild.id}_${member.id}`, Date.now());
  }
  return { sent: true, messageId: sent.id, channelId: channel.id, replied: Boolean(joinMsg), content };
}

const inFlight = new Set(); // a join event and a sweep never welcome the same member twice

/** Post the welcome and log what happened (sent, or why not). */
async function onMemberJoin(member, opts = {}) {
  const key = `${member.guild?.id}:${member.id}`;
  if (inFlight.has(key)) return { skipped: 'already being welcomed' };
  inFlight.add(key);
  let res;
  try { res = await joinWelcome(member, opts); } finally { inFlight.delete(key); }
  // The join checks said no (raid, flagged name): the sweep must not welcome them later either.
  if (['raid', 'flagged name'].includes(res.skipped)) markSkipped(member, res.skipped);
  if (!opts.force && !opts.channelId) note(member, res.sent ? `welcome sent${res.replied ? ' (under the join line)' : ''}${opts.late ? ' (late: missed join)' : ''}` : `no welcome: ${res.skipped}`, { channelId: res.channelId });
  return res;
}

/** A join the checks decided not to welcome (raid mode, account-age gate, flagged name). */
function markSkipped(member, reason) {
  try { db.kvSet(`welcome_skip_${member.guild.id}_${member.id}`, { reason, at: Date.now() }); } catch (e) { /* never breaks a join */ }
}

/**
 * Welcomes the members whose join line in the welcome channel (last `minutes`) got no welcome: they
 * joined while the bot was down or restarting, or the join event never arrived.
 */
async function sweep(client, { minutes = cfg().catchUpMinutes ?? 60, now = Date.now() } = {}) {
  const c = cfg();
  if (c.enabled !== true || !client?.guilds?.cache) return { welcomed: 0 };
  const botId = client.user?.id || '';
  let welcomed = 0;
  for (const guild of client.guilds.cache.values()) {
    const channelId = c.channelId || guild.systemChannelId;
    if (!channelId) continue;
    const channel = await guild.channels.fetch(channelId).catch(() => null);
    if (!channel?.messages?.fetch) continue;
    const list = await channel.messages.fetch({ limit: 50 }).catch(() => null);
    const msgs = list ? [...(list.values ? list.values() : list)] : [];
    const joins = msgs.filter(m => m.type === MessageType.UserJoin && m.author && !m.author.bot && now - m.createdTimestamp < minutes * 60_000 && now - m.createdTimestamp > 20_000)
      .sort((a, b) => a.createdTimestamp - b.createdTimestamp);
    for (const j of joins) {
      const id = j.author.id;
      if (Number(db.kvGet(`welcomed_${guild.id}_${id}`)) > countFrom || db.kvGet(`welcome_skip_${guild.id}_${id}`)) continue;
      // Already welcomed (a reply to the join line, or a welcome naming them right after it).
      const done = msgs.some(m => m.author?.id === botId && (m.reference?.messageId === j.id
        || (String(m.content || '').includes(`<@${id}>`) && m.createdTimestamp >= j.createdTimestamp && m.createdTimestamp - j.createdTimestamp < 15 * 60_000)));
      if (done) { db.kvSet(`welcomed_${guild.id}_${id}`, j.createdTimestamp); continue; }
      const member = await guild.members.fetch(id).catch(() => null);
      if (!member || member.pending) continue; // left again, or still on the rules screen
      const r = await onMemberJoin(member, { joinMsg: j, late: true });
      if (r.sent) welcomed += 1;
    }
  }
  if (welcomed) console.log(`[WELCOME] sweep: welcomed ${welcomed} member(s) the join event missed`);
  return { welcomed };
}

let sweepTimer = null;
function start(client) {
  if (sweepTimer || process.env.PERCHBOT_LIVE_TEST === '1') return;
  setTimeout(() => sweep(client).catch(e => console.warn('[WELCOME] sweep failed:', e.message)), 15_000).unref?.();
  sweepTimer = setInterval(() => sweep(client).catch(e => console.warn('[WELCOME] sweep failed:', e.message)), 2 * 60_000);
  sweepTimer.unref?.();
}

/** Someone left right after joining (often spam accounts): take the welcome down again. */
async function onMemberLeave(member) {
  const key = `${member.guild.id}:${member.id}`;
  const p = posted.get(key);
  if (!p) return { skipped: 'none' };
  posted.delete(key);
  const minutes = cfg().deleteIfLeftWithinMinutes ?? 10;
  if (!minutes || Date.now() - p.at > minutes * 60_000) return { kept: true };
  const channel = await member.guild.channels.fetch(p.channelId).catch(() => null);
  const msg = channel && await channel.messages.fetch(p.messageId).catch(() => null);
  const ok = msg ? await msg.delete().then(() => true).catch(() => false) : false;
  if (ok) db.kvSet(`welcomed_${member.guild.id}_${member.id}`, 0);
  note(member, ok ? `welcome removed: left ${Math.max(1, Math.round((Date.now() - p.at) / 60000))} min after joining` : 'welcome could not be removed after the member left', { channelId: p.channelId });
  return { deleted: ok };
}

// Forget old entries so the map never grows.
setInterval(() => {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [k, v] of posted) if (v.at < cutoff) posted.delete(k);
}, 15 * 60_000).unref();

function resetForTest() {
  recent.clear();
  posted.clear();
  inFlight.clear();
  countFrom = Date.now(); // tests reuse member ids
}

module.exports = { onMemberJoin, onMemberLeave, render, skipReason, sweep, start, markSkipped, DEFAULT_MESSAGE, resetForTest };
