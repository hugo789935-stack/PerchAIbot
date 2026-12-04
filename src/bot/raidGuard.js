'use strict';

/**
 * Raid guard.
 *
 * - Join floods: N joins within T seconds → raid mode.
 * - Copy-paste waves (several accounts posting the same text) → raid mode (from AutoMod).
 * - In raid mode, new joiners with young accounts or scam/porn/staff-impersonating names are
 *   timed out (or kicked/banned, configurable) and staff get one alert in the mod log.
 * - Optional lockdown while the raid lasts: raise the server verification level and/or put
 *   slowmode on chosen channels. Everything is restored when raid mode ends (automatically
 *   after a quiet period, or with /automod raid off).
 * - Outside raids: an optional minimum account age, and a batched "members to watch" note
 *   for brand-new accounts and suspicious names.
 */

const { PermissionFlagsBits, GuildVerificationLevel } = require('discord.js');
const config = require('../config');
const db = require('../db/sqlite');
const modLog = require('./modLog');
const L = require('../services/linkSafety');

const DAY = 86400000;
const state = new Map(); // guildId -> { joins: number[], raid, watch: [], watchTimer }
const rc = () => config.automod?.raid || {};

function guildState(guildId) {
  if (!state.has(guildId)) state.set(guildId, { joins: [], raid: null, watch: [], watchTimer: null });
  return state.get(guildId);
}

// Substring matching (impersonators squash names: PerchSupport, xXfreenitroXx); only a leading letter before
// "sex" is excluded, so Essex/Sussex/Middlesex stay clean while sexygirl99 does not.
const SUSPICIOUS_NAME = /(free ?nitro|nitro ?(gift|drop)|giveaway|onlyfans|only ?fans|fansly|18\+|nsfw|nudes?|porn|(?<![a-z])sex|hot ?girls?|xxx|e-?girl|crypto|airdrop|bitcoin|forex|investment|steam ?support|discord ?(staff|mod|support|team|official|security|trust)|hypesquad ?events|support ?team|admin ?team)/i;

/** Red flags in a new member's names/avatar. */
function nameFlags(member) {
  const names = [member.user?.username, member.user?.globalName, member.displayName].filter(Boolean).map(n => L.foldForFilter(n));
  const flags = [];
  if (names.some(n => SUSPICIOUS_NAME.test(n))) flags.push('suspicious name');
  if (names.some(n => /(perch|discord)/.test(n.replace(/[^a-z]/g, '')) && /(staff|support|team|official|admin|helpdesk|mod(?!el))/.test(n.replace(/[^a-z]/g, '')))) flags.push('impersonates staff');
  const raw = [member.user?.username, member.user?.globalName, member.displayName, member.nickname].filter(Boolean).join(' ');
  if (config.automod?.badWords?.enabled && L.findFilteredWord(raw, config.automod.badWords.words || [])) flags.push('offensive name');
  if (!member.user?.avatar) flags.push('default avatar');
  return flags;
}

/**
 * Nickname changes: a member renaming themselves to "Perch Support", a scam name or a slur.
 * Staff-impersonating and offensive nicknames are reset (when the bot can), and logged.
 */
async function onMemberUpdate(oldMember, member) {
  const cfg = rc();
  if (config.automod?.enabled === false || cfg.nameChecks === false || member.user?.bot) return { skipped: true };
  if ((oldMember?.nickname || '') === (member.nickname || '') && (oldMember?.displayName || '') === (member.displayName || '')) return { unchanged: true };
  if (!member.nickname) return { unchanged: true };
  const { isExempt } = require('./automod');
  if (isExempt(member)) return { exempt: true };
  const flags = nameFlags({ ...member, user: { ...member.user, username: '', globalName: '' }, displayName: member.nickname, nickname: member.nickname });
  const bad = flags.filter(f => ['impersonates staff', 'offensive name', 'suspicious name'].includes(f));
  if (!bad.length) return { ok: true };
  let reset = false;
  if (cfg.resetBadNicknames !== false && member.manageable && (bad.includes('impersonates staff') || bad.includes('offensive name'))) {
    reset = await member.setNickname(null, `Nickname check: ${bad.join(', ')}`).then(() => true).catch(() => false);
  }
  await modLog.send(member.guild, `**Nickname check** · ${member.user.tag || member.user.username} (\`${member.id}\`) changed their nickname to “${L.defang(String(member.nickname).slice(0, 60))}” · ${bad.join(', ')}${reset ? ' · nickname reset' : ''}`, { userId: member.id, buttons: ['kick', 'ban'] });
  db.recordModAction({ userId: member.id, moderatorId: 'automod', action: reset ? 'nickname_reset' : 'nickname_flag', reason: bad.join(', ') });
  return { flagged: bad, reset };
}

function accountDays(user) {
  return (Date.now() - (user?.createdTimestamp || Date.now())) / DAY;
}

function ageText(days) {
  if (days < 1 / 24) return `${Math.max(1, Math.round(days * 1440))} min`;
  if (days < 1) return `${Math.round(days * 24)} h`;
  return `${Math.round(days)} days`;
}

async function act(member, action, minutes, reason) {
  try {
    if (action === 'timeout' && member.moderatable) { await member.timeout(minutes * 60 * 1000, reason); return true; }
    if (action === 'kick' && member.kickable) { await member.kick(reason); return true; }
    if (action === 'ban' && member.bannable) { await member.ban({ reason, deleteMessageSeconds: 3600 }); return true; }
  } catch (e) { /* hierarchy or already gone */ }
  return false;
}

// -----------------------------------------------------------------------------
// Raid mode
// -----------------------------------------------------------------------------

/** Start raid mode (no-op if already active; refreshes the activity clock). */
async function trigger(guild, reason, { manual = false, by = '' } = {}) {
  const cfg = rc();
  const s = guildState(guild.id);
  if (s.raid) { s.raid.lastActivity = Date.now(); return s.raid; }
  s.raid = { since: Date.now(), reason, manual, joined: [], actioned: 0, lastActivity: Date.now(), prevVerification: null, slowmodes: new Map(), timer: null };
  const raid = s.raid;
  const me = guild.members.me;
  const changes = [];

  if (cfg.raiseVerification && me?.permissions?.has(PermissionFlagsBits.ManageGuild) && guild.verificationLevel < GuildVerificationLevel.High) {
    s.raid.prevVerification = guild.verificationLevel;
    await guild.setVerificationLevel(GuildVerificationLevel.High, `Raid detected: ${reason}`)
      .then(() => changes.push('verification level → High'))
      .catch(err => { raid.prevVerification = null; console.warn('[RAID] verification change failed:', err.message); });
  }
  const slow = Number(cfg.slowmodeSeconds || 0);
  for (const id of cfg.lockdownChannelIds || []) {
    if (!slow) break;
    const ch = guild.channels.cache.get(id);
    if (!ch || typeof ch.setRateLimitPerUser !== 'function') continue;
    s.raid.slowmodes.set(id, ch.rateLimitPerUser || 0);
    await ch.setRateLimitPerUser(slow, 'Raid lockdown').then(() => changes.push(`slowmode ${slow}s in <#${id}>`)).catch(() => raid.slowmodes.delete(id));
  }

  if (s.raid !== raid) return raid; // ended while the lockdown was being applied

  const alertRole = cfg.alertRoleId || config.automod?.alertRoleId || '';
  const ping = alertRole && process.env.PERCHBOT_LIVE_TEST !== '1' ? `<@&${alertRole}> ` : '';
  const joinAction = cfg.raidJoinAction || 'timeout';
  await modLog.send(guild, [
    `${ping}🚨 **Raid mode ON**: ${reason}${manual ? ` (started by ${by})` : ''}`,
    `New joiners with accounts under ${cfg.newAccountMaxAgeDays ?? 7} days or scam/porn/staff-like names will be **${joinAction === 'none' ? 'logged only' : joinAction === 'timeout' ? `timed out ${cfg.raidJoinTimeoutMinutes || 60}m` : `${joinAction}ed`}**.`,
    changes.length ? `**Lockdown:** ${changes.join(' · ')}` : '-# No lockdown changes (raiseVerification / slowmode are off).',
    `-# Ends automatically after ${cfg.autoEndMinutes || 10} quiet minutes, or run \`/automod raid mode:off\`.`
  ].join('\n'), { mentions: ping ? { parse: [], roles: [alertRole] } : null });
  db.recordBotEvent?.({ type: 'raid_start', title: reason, details: { manual } });
  console.warn(`[RAID] ${guild.name}: raid mode ON — ${reason}`);

  if (s.raid !== raid) return raid;
  s.raid.timer = setInterval(() => {
    const r = guildState(guild.id).raid;
    if (r && !r.manual && Date.now() - r.lastActivity > (rc().autoEndMinutes || 10) * 60 * 1000) end(guild).catch(() => {});
  }, 30 * 1000);
  s.raid.timer.unref?.();
  return s.raid;
}

/** End raid mode and undo the lockdown. */
async function end(guild, { by = 'auto' } = {}) {
  const s = guildState(guild.id);
  const r = s.raid;
  if (!r) return null;
  clearInterval(r.timer);
  s.raid = null;
  const restored = [];
  if (r.prevVerification != null) {
    await guild.setVerificationLevel(r.prevVerification, 'Raid mode ended').then(() => restored.push('verification level')).catch(() => {});
  }
  for (const [id, prev] of r.slowmodes) {
    const ch = guild.channels.cache.get(id);
    if (ch) await ch.setRateLimitPerUser(prev, 'Raid mode ended').then(() => restored.push(`<#${id}>`)).catch(() => {});
  }
  const minutes = Math.max(1, Math.round((Date.now() - r.since) / 60000));
  await modLog.send(guild, `✅ **Raid mode OFF** (${by === 'auto' ? 'quiet for a while' : `by ${by}`}) after ${minutes} min · ${r.joined.length} joins during the raid · ${r.actioned} actioned${restored.length ? ` · restored ${restored.join(', ')}` : ''}`);
  db.recordBotEvent?.({ type: 'raid_end', title: `${minutes} min`, details: { joins: r.joined.length, actioned: r.actioned } });
  return r;
}

function status(guildId) {
  const s = guildState(guildId);
  const now = Date.now();
  const win = (rc().joinWindowSeconds || 30) * 1000;
  return {
    active: Boolean(s.raid),
    since: s.raid?.since || null,
    reason: s.raid?.reason || '',
    joinsDuringRaid: s.raid?.joined.length || 0,
    actioned: s.raid?.actioned || 0,
    recentJoins: s.joins.filter(t => now - t < win).length,
    threshold: rc().joinThreshold || 10,
    windowSeconds: win / 1000
  };
}

// -----------------------------------------------------------------------------
// Joins
// -----------------------------------------------------------------------------

function queueWatch(guild, line, userId) {
  const s = guildState(guild.id);
  s.watch.push({ line, userId });
  if (s.watchTimer) return;
  s.watchTimer = setTimeout(async () => {
    const items = s.watch.splice(0, s.watch.length);
    s.watchTimer = null;
    if (!items.length) return;
    const body = [`**New member${items.length > 1 ? 's' : ''} to watch** (${items.length})`, ...items.slice(0, 12).map(i => `- ${i.line}`)];
    if (items.length > 12) body.push(`-# …and ${items.length - 12} more`);
    await modLog.send(guild, body.join('\n'), { userId: items.length === 1 ? items[0].userId : null });
  }, 15 * 1000);
  s.watchTimer.unref?.();
}

async function onMemberJoin(member) {
  const cfg = rc();
  if (config.automod?.enabled === false || cfg.enabled === false || member.user?.bot) return { skipped: true };
  const guild = member.guild;
  const s = guildState(guild.id);
  const now = Date.now();
  const win = (cfg.joinWindowSeconds || 30) * 1000;
  s.joins = s.joins.filter(t => now - t < win);
  s.joins.push(now);
  const days = accountDays(member.user);
  const flags = nameFlags(member);
  const who = `${L.defang(member.user.tag || member.user.username)} (\`${member.id}\`) · account ${ageText(days)} old${flags.length ? ` · ${flags.join(', ')}` : ''}`;

  // Minimum account age (off by default).
  const minAge = Number(cfg.minAccountAgeDays || 0);
  if (minAge > 0 && days < minAge) {
    await member.send({ content: `**${guild.name}** only accepts Discord accounts older than ${minAge} day${minAge === 1 ? '' : 's'}. You're welcome to join again later.`, allowedMentions: { parse: [] } }).catch(() => {});
    const ok = await act(member, 'kick', 0, `Account younger than ${minAge} days`);
    await modLog.send(guild, `⛔ **Account-age gate** ${ok ? 'kicked' : "couldn't kick"} ${who}`, { userId: member.id, buttons: ['ban'] });
    return { gated: true };
  }

  if (!s.raid && s.joins.length >= (cfg.joinThreshold || 10)) {
    await trigger(guild, `${s.joins.length} joins in ${Math.round(win / 1000)}s`);
  }

  if (s.raid) {
    s.raid.lastActivity = now;
    s.raid.joined.push(member.id);
    const risky = days < (cfg.newAccountMaxAgeDays ?? 7) || flags.includes('suspicious name') || flags.includes('impersonates staff') || flags.includes('offensive name');
    const action = cfg.raidJoinAction || 'timeout';
    if (risky && action !== 'none') {
      const ok = await act(member, action, cfg.raidJoinTimeoutMinutes || 60, `Raid protection: ${s.raid.reason}`);
      if (ok) s.raid.actioned++;
    }
    return { raid: true };
  }

  // Not a raid: just flag members worth a look.
  const flagged = flags.includes('suspicious name') || flags.includes('impersonates staff') || flags.includes('offensive name');
  if (cfg.watchNewMembers !== false && (flagged || days < (cfg.watchAccountAgeDays ?? 1))) {
    queueWatch(guild, who, member.id);
    if (flagged && cfg.timeoutSuspiciousNames) await act(member, 'timeout', 60, 'Suspicious name on join');
  }
  return { watched: flagged };
}

function resetForTest() {
  for (const s of state.values()) { clearInterval(s.raid?.timer); clearTimeout(s.watchTimer); }
  state.clear();
}

module.exports = { onMemberJoin, onMemberUpdate, trigger, end, status, nameFlags, resetForTest };
