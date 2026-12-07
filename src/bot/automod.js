'use strict';

/**
 * AutoMod: phishing & scams, porn/NSFW, malware files, invite spam, slurs, mention and
 * message floods, compromised-account spam across channels, copy-paste raid waves,
 * caps / repeat / zalgo noise — plus optional AI image screening for new members.
 *
 * Two layers:
 *   evaluateContent(content, ctx) — pure, synchronous checks on one message (also used by
 *                                   the dashboard tester and the unit tests).
 *   processMessage(message)       — adds Discord context (member age, channel, invites) and
 *                                   the time-window rules (spam, duplicates, cross-channel, waves).
 * executeAction() opens a numbered case, deletes the message, mutes (times out) / kicks / bans on a
 * strike ladder, DMs the member why (with a "Ask for a review" button) and posts a plain-text
 * incident card with staff buttons to the mod log.
 */

const crypto = require('crypto');
const { AttachmentBuilder, ChannelType } = require('discord.js');
const config = require('../config');
const db = require('../db/sqlite');
const L = require('../services/linkSafety');
const modLog = require('./modLog');

const SEVERITY_RANK = { low: 1, medium: 2, high: 3, critical: 4 };
const SEVERITY_ICON = { low: '🟢', medium: '🟡', high: '🟠', critical: '🔴' };
const RULE_LABEL = {
  secretLeak: 'Leaked API key / token',
  threats: 'Threat / self-harm bait',
  hateSpeech: 'Hate speech',
  doxxing: 'Personal info (doxxing)',
  linkSpam: 'Link spam',
  emojiSpam: 'Emoji spam',
  newlineFlood: 'Line flood',
  mentionFlood: 'Mention flood',
  attachmentFlood: 'File / image flood',
  phishingScam: 'Phishing / scam',
  nsfw: 'Porn / NSFW',
  nsfwImage: 'NSFW image',
  scamImage: 'Scam image',
  malware: 'Dangerous file',
  inviteLinks: 'Invite link',
  badWords: 'Slur / hate speech',
  massMention: 'Mass mention',
  antiSpam: 'Message flood',
  duplicateSpam: 'Repeated message',
  crossChannelSpam: 'Cross-channel spam',
  raidWave: 'Raid (copy-paste wave)',
  capsSpam: 'Caps spam',
  repeatSpam: 'Character flood',
  zalgo: 'Zalgo text'
};

// The rule in one line, as the member reads it in the DM.
const RULE_TEXT = {
  phishingScam: 'No scams, phishing, fake giveaways or suspicious links.',
  nsfw: 'No porn or sexual content outside NSFW channels.',
  nsfwImage: 'No sexual or graphic images.',
  scamImage: 'No scam images (fake giveaways, QR-code logins).',
  malware: 'No executable or script files.',
  inviteLinks: 'No invites to other servers.',
  badWords: 'No slurs or hate speech.',
  hateSpeech: 'No hate speech.',
  threats: 'No threats, and never tell anyone to hurt themselves.',
  doxxing: "Never share anyone's personal information.",
  massMention: "Don't mass-mention people.",
  mentionFlood: "Don't keep pinging people.",
  antiSpam: "Don't flood the chat.",
  duplicateSpam: "Don't repeat the same message.",
  crossChannelSpam: "Don't post the same message in several channels.",
  raidWave: 'No raids or coordinated spam.',
  linkSpam: "Don't spam links.",
  attachmentFlood: "Don't flood the chat with files or images.",
  emojiSpam: "Don't spam emojis.",
  newlineFlood: "Don't post walls of empty lines.",
  capsSpam: "Don't write in all caps.",
  repeatSpam: "Don't spam repeated characters.",
  zalgo: "Don't post glitch (zalgo) text.",
  secretLeak: 'Never post API keys or tokens in public.'
};

const DEFAULT_LADDER = [0, 10, 60, 360, 1440, 10080];
const MAX_TIMEOUT_MINUTES = 28 * 24 * 60;

const am = () => config.automod || {};
const DAY = 86400000;

// -----------------------------------------------------------------------------
// Time-window tracking
// -----------------------------------------------------------------------------

const userHistory = new Map(); // userId -> [{ ts, channelId, hash, messageId }]
const contentWaves = new Map(); // hash -> [{ ts, userId, channelId, messageId }]
const inviteCache = new Map(); // code -> { guildId, ts }
const recentlyFlagged = new Map(); // userId -> { ts, severity }
const noise = new Map(); // userId -> [ts] of low-severity removals (caps, emoji spam…)
const lastDm = new Map(); // userId -> ts of the last "message removed" DM

setInterval(() => {
  const now = Date.now();
  for (const [id, list] of userHistory) {
    const kept = list.filter(e => now - e.ts < 5 * 60 * 1000);
    if (kept.length) userHistory.set(id, kept); else userHistory.delete(id);
  }
  for (const [h, list] of contentWaves) {
    const kept = list.filter(e => now - e.ts < 5 * 60 * 1000);
    if (kept.length) contentWaves.set(h, kept); else contentWaves.delete(h);
  }
  for (const [code, v] of inviteCache) if (now - v.ts > 6 * 3600 * 1000) inviteCache.delete(code);
  for (const [id, v] of recentlyFlagged) if (now - v.ts > 10 * 60 * 1000) recentlyFlagged.delete(id);
  for (const [id, list] of noise) {
    const kept = list.filter(t => now - t < 60 * 60 * 1000);
    if (kept.length) noise.set(id, kept); else noise.delete(id);
  }
  for (const [id, t] of lastDm) if (now - t > 60 * 60 * 1000) lastDm.delete(id);
}, 60 * 1000).unref?.();

function resetTracking() {
  userHistory.clear();
  contentWaves.clear();
  recentlyFlagged.clear();
  noise.clear();
  lastDm.clear();
}

function hashContent(content) {
  const norm = L.foldForFilter(content).replace(/<@[!&]?\d+>|<#\d+>|<a?:\w+:\d+>/g, '').replace(/\s+/g, ' ').trim();
  if (norm.length < 8) return '';
  return crypto.createHash('sha1').update(norm).digest('hex').slice(0, 16);
}

// -----------------------------------------------------------------------------
// Exemptions & member risk
// -----------------------------------------------------------------------------

function isExempt(member, channel = null) {
  if (!member) return true;
  if (member.user?.bot) return true;
  const exemptPerms = am().exemptPermissions || ['Administrator', 'ManageGuild', 'ModerateMembers'];
  for (const perm of exemptPerms) {
    try { if (member.permissions?.has(perm)) return true; } catch (e) { /* unknown perm name */ }
  }
  const exemptRoles = am().exemptRoleIds || [];
  if (member.roles?.cache) {
    for (const roleId of exemptRoles) if (member.roles.cache.has(roleId)) return true;
  }
  const exemptChannels = am().exemptChannelIds || [];
  if (channel && (exemptChannels.includes(channel.id) || (channel.parentId && exemptChannels.includes(channel.parentId)))) return true;
  return false;
}

function memberRisk(member) {
  const now = Date.now();
  const created = member?.user?.createdTimestamp || now;
  const joined = member?.joinedTimestamp || 0;
  const accountDays = (now - created) / DAY;
  const memberDays = joined ? (now - joined) / DAY : 999;
  const roleCount = member?.roles?.cache ? member.roles.cache.size - 1 : 1;
  return {
    accountDays,
    memberDays,
    newAccount: accountDays < (am().newAccountDays ?? 7),
    newMember: memberDays < (am().newMemberDays ?? 3),
    noRoles: roleCount <= 0
  };
}

function fmtAge(days) {
  if (days >= 999) return 'unknown';
  if (days < 1 / 24) return `${Math.max(1, Math.round(days * 1440))} min`;
  if (days < 1) return `${Math.round(days * 24)} h`;
  if (days < 60) return `${Math.round(days)} days`;
  return `${Math.round(days / 30)} months`;
}

// -----------------------------------------------------------------------------
// Pure content checks
// -----------------------------------------------------------------------------

const INVITE_RE = /(?:discord(?:app)?\.com\/invite|discord\.(?:gg|io|me|li|link)|dsc\.gg|invite\.gg|discord\.new)\/([\w-]{2,32})/gi;

function inviteCodes(content) {
  // Bounded: an unbounded \s* before the slash was quadratic on long runs of spaces.
  const text = L.refang(L.normalizeText(content)).replace(/\s{0,3}\/\s{0,3}/g, '/');
  const codes = [];
  let m;
  INVITE_RE.lastIndex = 0;
  while ((m = INVITE_RE.exec(text))) codes.push(m[1]);
  return [...new Set(codes)];
}

function finding(rule, severity, extra = {}) {
  const cfg = am()[rule === 'nsfwImage' || rule === 'scamImage' ? 'nsfw' : rule] || {};
  return {
    rule,
    severity,
    action: extra.action || cfg.action || 'delete',
    timeoutMinutes: extra.timeoutMinutes || cfg.timeoutMinutes || 10,
    reason: extra.reason || RULE_LABEL[rule] || rule,
    signals: extra.signals || [],
    score: extra.score || 0,
    compromised: Boolean(extra.compromised),
    // Protective rules (leaked keys) remove the message to help the member: no strike, no mute.
    protective: Boolean(extra.protective),
    ...(extra.secrets ? { secrets: extra.secrets } : {})
  };
}

function secretFinding(secrets) {
  const labels = [...new Set(secrets.map(x => x.label))];
  return finding('secretLeak', 'medium', {
    reason: `Posted ${labels.length === 1 ? `${/^[aeiou]/i.test(labels[0]) ? 'an' : 'a'} ${labels[0]}` : labels.join(', ')} in public`,
    signals: [],
    action: 'delete',
    protective: true,
    secrets
  });
}

// Low-severity "noise" rules: never a strike on their own, off in forum posts and for regulars.
const NOISE_RULES = ['emojiSpam', 'newlineFlood', 'capsSpam', 'repeatSpam', 'zalgo'];

/** Chat text without code, links, mentions and custom emojis (what the noise rules look at). */
function noiseText(text) {
  return String(text || '')
    .replace(/```[\s\S]*?(?:```|$)/g, '\n')
    .replace(/`[^`\n]*`/g, ' ')
    .replace(/<a?:\w+:\d+>|<(?:@[!&]?|#|\/[\w -]+:)\d+>|<t:\d+(?::\w)?>/g, ' ')
    .replace(/\bhttps?:\/\/\S+/gi, ' ');
}

function noiseFindings(text, cfg) {
  const out = [];
  const plain = noiseText(text);
  if (cfg.emojiSpam?.enabled !== false) {
    const n = L.countEmojis(text.replace(/```[\s\S]*?(?:```|$)/g, ''));
    const max = cfg.emojiSpam?.maxEmojis || 20;
    if (n >= max) out.push(finding('emojiSpam', 'low', { reason: 'Too many emojis in one message', signals: [`${n} emojis, limit ${max}`] }));
  }
  if (cfg.newlineFlood?.enabled !== false) {
    // A wall is many empty lines in a row (or a long message of almost nothing), not a
    // well-spaced bug report with a blank line between every paragraph.
    const lines = text.replace(/```[\s\S]*?(?:```|$)/g, '').split('\n');
    let run = 0;
    let longest = 0;
    for (const l of lines) { run = l.trim().length <= 1 ? run + 1 : 0; longest = Math.max(longest, run); }
    const max = cfg.newlineFlood?.maxBlankLines || 10;
    if (longest >= max || (lines.length >= 40 && lines.every(l => l.trim().length <= 3))) {
      out.push(finding('newlineFlood', 'low', { reason: 'Wall of empty lines', signals: [`${longest} empty lines in a row`] }));
    }
  }
  if (cfg.zalgo?.enabled !== false && L.zalgoRatio(plain) > (cfg.zalgo?.maxRatio ?? 0.5)) {
    out.push(finding('zalgo', 'low', { reason: 'Zalgo / glitch text' }));
  }
  if (cfg.capsSpam?.enabled !== false) {
    // Error names, constants and acronyms (ENOENT, API_KEY, HTTP 504) aren't shouting.
    const words = plain.split(/\s+/).filter(w => !/[\d_]/.test(w) && w.replace(/[^a-zA-Z]/g, '').length >= 2);
    const letters = words.join('').replace(/[^a-zA-Z]/g, '');
    const minLetters = Math.max(30, cfg.capsSpam?.minChars || 30);
    const threshold = (cfg.capsSpam?.thresholdPercent || 85) / 100;
    if (letters.length >= minLetters && words.length >= 6) {
      const uppers = letters.replace(/[^A-Z]/g, '').length;
      if (uppers / letters.length >= threshold) {
        out.push(finding('capsSpam', 'low', { reason: `Mostly capital letters (${Math.round((uppers / letters.length) * 100)}%)` }));
      }
    }
  }
  if (cfg.repeatSpam?.enabled !== false) {
    // Letters, digits or emojis held down ("aaaaaaaa…", "lolololol…"); spaces, dashes and
    // box-drawing lines from pasted output don't count, and a normal "jajajaja" is fine.
    const n = Math.max(12, cfg.repeatSpam?.maxRepeats || 20);
    const unit = '[\\p{L}\\p{N}\\p{Extended_Pictographic}]';
    const single = new RegExp(`(${unit})\\1{${n},}`, 'u');
    const multi = new RegExp(`(${unit}{2,6})\\1{${n},}`, 'u');
    const squashed = plain.replace(/\s+/g, ' ');
    const m = squashed.match(single) || squashed.match(multi);
    if (m) out.push(finding('repeatSpam', 'low', { reason: 'Repeated characters', signals: [`"${m[1]}" ${Math.round(m[0].length / m[1].length)} times in a row`] }));
  }
  return out;
}

/**
 * Check one message's text and attachments. Pure (no network): invite codes that are
 * allowed must be passed in ctx.allowedInviteCodes.
 *
 * ctx: { attachments: [{ name, contentType, size }], nsfwChannel, newAccount, newMember,
 *        accountDays, mentionCount, everyoneAttempt, allowedInviteCodes: Set,
 *        skipNoise: leave out the low-severity noise rules (NOISE_RULES) }
 * Returns findings sorted by severity (most severe first).
 */
function evaluateContent(content, ctx = {}) {
  const cfg = am();
  const text = String(content || '');
  const findings = [];
  const links = L.extractLinks(text);
  const attachments = ctx.attachments || [];
  const everyoneAttempt = ctx.everyoneAttempt ?? /@(everyone|here)\b/.test(text);

  // 1) Phishing & scams ------------------------------------------------------
  if (cfg.phishingScam?.enabled !== false) {
    const signals = [];
    let score = 0;
    let hard = false;
    for (const link of links) {
      // A safe domain where anyone can publish (sites.google.com, raw.githubusercontent.com) is checked like any other.
      const allowed = L.isAllowedDomain(link.host) && !L.isUserContentHost(link.host);
      if (link.credentialTrick) { signals.push(`hidden destination (user@host trick → ${link.host})`); score += 80; hard = true; }
      // A masked link only deceives when it really opens somewhere unsafe ([twitter.com/x](https://x.com/x) is fine).
      if (!allowed && L.isDeceptiveMaskedLink(link)) { signals.push(`masked link shows ${link.shownHost} but opens ${link.host}`); score += 80; hard = true; }
      if (allowed) continue;
      const known = L.isKnownPhishing(link.host);
      if (known) { signals.push(`${known === 'custom' ? 'blocked' : 'known phishing'} domain ${link.host}`); score += 100; hard = true; continue; }
      const brand = L.lookalikeBrand(link.host);
      if (brand) { signals.push(`fake ${brand} domain ${link.host}`); score += 100; hard = true; continue; }
      if (L.isIpLogger(link.host)) { signals.push(`IP logger ${link.host}`); score += 90; hard = true; continue; }
      if (L.isShortener(link.host)) { signals.push(`link shortener ${link.host}`); score += ctx.newAccount ? 25 : 12; }
      if (L.isPunycode(link.host)) { signals.push(`look-alike letters in ${link.host}`); score += 25; }
    }
    const riskyLinks = links.filter(l => !L.isAllowedDomain(l.host));
    if (riskyLinks.length && /\|\|[^|]*(?:https?:\/\/|www\.)[^|]*\|\|/i.test(text)) { signals.push('link hidden in a spoiler'); score += 20; }
    if (L.hasBidiTrick(text)) { signals.push('right-to-left text trick'); score += 40; }
    const scam = L.scamSignals(text).filter(s => s.label !== 'adult / leaks spam');
    if (scam.length) {
      const weights = scam.map(s => s.weight).sort((a, b) => b - a);
      score += weights[0] + (weights[1] ? Math.round(weights[1] / 2) : 0);
      signals.push(...[...new Set(scam.map(s => s.label))]);
      if (riskyLinks.length || inviteCodes(text).length) score += 20;
    }
    if (everyoneAttempt && (links.length || scam.length)) { signals.push('tried to ping @everyone'); score += 25; }
    if ((ctx.newAccount || ctx.newMember) && signals.length && (links.length || scam.length)) { signals.push('new account'); score += 10; }
    const threshold = cfg.phishingScam?.threshold ?? 60;
    if (score >= threshold) {
      findings.push(finding('phishingScam', hard || score >= 90 ? 'critical' : 'high', {
        reason: 'Phishing or scam',
        signals: [...new Set(signals)],
        score,
        timeoutMinutes: cfg.phishingScam?.timeoutMinutes || 60,
        // An established member suddenly posting scams has usually been hacked.
        compromised: !ctx.newAccount && (ctx.accountDays ?? 999) > 30
      }));
    }
  }

  // 1b) Leaked API keys / tokens (protective) --------------------------------
  if (cfg.secretLeak?.enabled !== false) {
    const secrets = L.findSecrets(text);
    if (secrets.length) findings.push(secretFinding(secrets));
  }

  // 1c) Threats, hate, doxxing --------------------------------------------------
  if (cfg.threats?.enabled !== false) {
    const th = L.threatSignals(text);
    if (th.length) {
      findings.push(finding('threats', 'high', {
        reason: 'Threat or telling someone to hurt themselves',
        signals: th,
        action: cfg.threats?.action || 'timeout',
        timeoutMinutes: cfg.threats?.timeoutMinutes || 60
      }));
    }
  }
  if (cfg.hateSpeech?.enabled !== false) {
    const hs = L.hateSignals(text);
    if (hs.length) {
      findings.push(finding('hateSpeech', 'high', {
        reason: 'Hate speech',
        signals: hs,
        action: cfg.hateSpeech?.action || 'timeout',
        timeoutMinutes: cfg.hateSpeech?.timeoutMinutes || 60
      }));
    }
  }
  if (cfg.doxxing?.enabled !== false) {
    const dx = L.doxSignals(text);
    if (dx.length) {
      findings.push(finding('doxxing', 'high', {
        reason: "Posted someone's personal information",
        signals: dx.map(d => `${d} with a dox cue`),
        action: cfg.doxxing?.action || 'timeout',
        timeoutMinutes: cfg.doxxing?.timeoutMinutes || 60
      }));
    }
  }

  // 2) Porn / NSFW -----------------------------------------------------------
  if (cfg.nsfw?.enabled !== false && !ctx.nsfwChannel) {
    const signals = [];
    for (const link of links) if (L.isAdultHost(link.host)) signals.push(`adult site ${link.host}`);
    const sexual = L.hasSexualText(text);
    const leaks = L.scamSignals(text).some(s => s.label === 'adult / leaks spam');
    if (leaks) signals.push('adult "leaks"/nudes spam');
    // Links to well-known sites (docs, GitHub…) don't make a sexual word suspicious.
    const riskyLinks = links.filter(l => !L.isAllowedDomain(l.host));
    if (sexual && (riskyLinks.length || inviteCodes(text).length)) signals.push('sexual text with a link');
    if (sexual && cfg.nsfw?.blockSexualText) signals.push('sexual text');
    if (signals.length) {
      const severe = leaks || signals.some(s => s.startsWith('adult site')) && (ctx.newAccount || ctx.newMember);
      findings.push(finding('nsfw', severe ? 'high' : 'medium', {
        reason: 'Porn / NSFW content outside an NSFW channel',
        signals,
        action: severe ? (cfg.nsfw?.severeAction || 'timeout') : (cfg.nsfw?.action || 'delete'),
        timeoutMinutes: cfg.nsfw?.timeoutMinutes || 60
      }));
    }
  }

  // 3) Dangerous files -------------------------------------------------------
  if (cfg.attachments?.enabled !== false && attachments.length) {
    const blocked = new Set((cfg.attachments?.blockExtensions || []).length ? cfg.attachments.blockExtensions : [...L.DANGEROUS_EXTENSIONS]);
    const bad = attachments.filter(a => blocked.has(L.fileExtension(a.name)) || L.isDisguisedExecutable(a.name));
    if (bad.length) {
      findings.push(finding('malware', L.isDisguisedExecutable(bad[0].name) || ctx.newAccount ? 'critical' : 'high', {
        reason: 'Executable or script file',
        signals: bad.map(a => `${a.name}${L.isDisguisedExecutable(a.name) ? ' (disguised)' : ''}`),
        action: ctx.newAccount || L.isDisguisedExecutable(bad[0].name) ? 'timeout' : (cfg.attachments?.action || 'delete'),
        timeoutMinutes: cfg.attachments?.timeoutMinutes || 60
      }));
    }
  }

  // 4) Invite links ----------------------------------------------------------
  if (cfg.inviteLinks?.enabled) {
    const allowed = new Set([...(cfg.inviteLinks.allowedCodes || []), ...(ctx.allowedInviteCodes || [])].map(c => String(c).toLowerCase()));
    const foreign = inviteCodes(text).filter(c => !allowed.has(c.toLowerCase()));
    if (foreign.length) {
      findings.push(finding('inviteLinks', ctx.newAccount ? 'medium' : 'low', {
        reason: 'Invite to another server',
        signals: foreign.map(c => `discord.gg/${c}`),
        action: cfg.inviteLinks.action || 'delete'
      }));
    }
  }

  // 5) Slurs (leetspeak / spacing aware) ------------------------------------
  if (cfg.badWords?.enabled) {
    const word = L.findFilteredWord(text, cfg.badWords.words || []);
    if (word) findings.push(finding('badWords', 'medium', { reason: 'Slur / hate speech', signals: [`matched “${word}”`] }));
  }

  // 6) Mass mentions ---------------------------------------------------------
  if (cfg.massMention?.enabled) {
    const max = cfg.massMention.maxMentions || 6;
    const count = ctx.mentionCount ?? (text.match(/<@[!&]?\d+>/g) || []).length;
    if (count >= max) {
      findings.push(finding('massMention', count >= max * 2 ? 'high' : 'medium', {
        reason: 'Too many mentions in one message',
        signals: [`${count} mentions, limit ${max}`],
        action: count >= max * 2 ? 'timeout' : (cfg.massMention.action || 'delete'),
        timeoutMinutes: cfg.massMention.timeoutMinutes || 30
      }));
    }
  }

  // 6b) Link spam, emoji spam, empty-line floods -------------------------------
  if (cfg.linkSpam?.enabled !== false) {
    const hosts = new Set(links.filter(l => !L.isAllowedDomain(l.host)).map(l => l.url));
    const max = ctx.newAccount || ctx.newMember ? (cfg.linkSpam?.maxLinksNew || 3) : (cfg.linkSpam?.maxLinks || 5);
    if (hosts.size >= max) {
      findings.push(finding('linkSpam', 'medium', {
        reason: 'Too many links in one message',
        signals: [`${hosts.size} links, limit ${max}${ctx.newAccount || ctx.newMember ? ' for new members' : ''}`],
        action: cfg.linkSpam?.action || 'delete'
      }));
    }
  }
  // 7) Noise: emoji / empty-line / caps / character floods, zalgo -------------
  // Only for real chat text: code blocks, inline code, links, mentions and custom emojis are
  // left out (pasted terminal output is full of spaces, box lines and capitals), and
  // processMessage turns these rules off in forum posts and for established members.
  if (!ctx.skipNoise) findings.push(...noiseFindings(text, cfg));

  return findings.sort((a, b) => (SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity]) || (b.score - a.score));
}

// -----------------------------------------------------------------------------
// Discord-aware processing
// -----------------------------------------------------------------------------

async function allowedInvites(guild, codes) {
  const allowed = [];
  // At most 5 lookups a message (they are one API call each); more distinct invites is spam-shaped anyway.
  for (const code of [...new Set(codes)].slice(0, 5)) {
    // Invite codes are case-sensitive: the cache key is the exact code.
    const cached = inviteCache.get(code);
    if (cached) { if (cached.guildId === guild.id) allowed.push(code); continue; }
    try {
      const invite = await guild.client.fetchInvite(code);
      inviteCache.set(code, { guildId: invite.guild?.id || '', ts: Date.now() });
      if (invite.guild?.id === guild.id) allowed.push(code);
    } catch (e) {
      inviteCache.set(code, { guildId: '', ts: Date.now() });
    }
  }
  return allowed;
}

function windowRules(message, risk) {
  const cfg = am();
  const now = Date.now();
  const userId = message.author.id;
  const hash = hashContent(message.content);
  const entry = {
    ts: now,
    channelId: message.channel.id,
    hash,
    messageId: message.id,
    userId,
    mentions: (message.mentions?.users?.size || 0) + (message.mentions?.roles?.size || 0),
    files: (message.attachments?.size || 0) + (message.stickers?.size || 0),
    links: L.extractLinks(message.content || '').filter(l => !L.isAllowedDomain(l.host)).length,
    // New or role-less accounts: the ones a copy-paste raid is made of.
    risky: Boolean(risk && (risk.newAccount || risk.newMember || risk.noRoles))
  };

  const history = (userHistory.get(userId) || []).filter(e => now - e.ts < 5 * 60 * 1000);
  history.push(entry);
  userHistory.set(userId, history);
  if (hash) {
    const wave = (contentWaves.get(hash) || []).filter(e => now - e.ts < 5 * 60 * 1000);
    wave.push(entry);
    contentWaves.set(hash, wave);
  }

  const out = [];
  // Copy-paste raid: the same text from several different accounts in a short window.
  const raid = cfg.raid || {};
  if (hash && raid.enabled !== false && raid.messageWave?.enabled !== false) {
    const win = (raid.messageWave?.windowSeconds || 45) * 1000;
    const all = (contentWaves.get(hash) || []).filter(e => now - e.ts < win);
    // "Happy new year!" or "same here" from regulars isn't a raid: count new / role-less accounts,
    // plus anyone whose copy carries a link, mention or file. Short texts need more to count.
    const wave = all.filter(e => e.risky || e.links || e.mentions || e.files);
    const users = new Set(wave.map(e => e.userId));
    const shortText = (message.content || '').trim().length < 25;
    if (wave.some(e => e.messageId === message.id) && users.size >= (raid.messageWave?.minUsers || 4) + (shortText ? 2 : 0)) {
      out.push({
        ...finding('raidWave', 'critical', {
          reason: `${users.size} accounts posted the same message`,
          signals: [`${users.size} accounts · ${wave.length} copies in ${Math.round(win / 1000)}s`],
          action: 'timeout',
          timeoutMinutes: raid.messageWave?.timeoutMinutes || 60
        }),
        related: wave.filter(e => e.messageId !== message.id),
        raid: true
      });
    }
  }
  // Same text in several channels within seconds: classic hacked-account spam.
  if (hash && cfg.crossChannelSpam?.enabled !== false) {
    const win = (cfg.crossChannelSpam?.windowSeconds || 30) * 1000;
    const same = history.filter(e => e.hash === hash && now - e.ts < win);
    const channels = new Set(same.map(e => e.channelId));
    if (channels.size >= (cfg.crossChannelSpam?.minChannels || 3)) {
      out.push({
        ...finding('crossChannelSpam', 'high', {
          reason: `Same message in ${channels.size} channels`,
          signals: [`${channels.size} channels in ${Math.round(win / 1000)}s`, risk.newAccount ? 'new account' : 'possibly compromised account'],
          action: cfg.crossChannelSpam?.action || 'timeout',
          timeoutMinutes: cfg.crossChannelSpam?.timeoutMinutes || 60,
          compromised: !risk.newAccount
        }),
        related: same.filter(e => e.messageId !== message.id)
      });
    }
  }
  // Same message repeated in one place.
  if (hash && cfg.duplicateSpam?.enabled !== false) {
    const win = (cfg.duplicateSpam?.windowSeconds || 60) * 1000;
    const same = history.filter(e => e.hash === hash && now - e.ts < win);
    if (same.length >= (cfg.duplicateSpam?.maxDuplicates || 4)) {
      out.push({
        ...finding('duplicateSpam', 'medium', {
          reason: 'Repeating the same message',
          signals: [`${same.length} copies in ${Math.round(win / 1000)}s`],
          action: cfg.duplicateSpam?.action || 'timeout',
          timeoutMinutes: cfg.duplicateSpam?.timeoutMinutes || 10
        }),
        related: same.filter(e => e.messageId !== message.id)
      });
    }
  }
  // Pinging people again and again (ghost pings, harassment) across several messages.
  if (cfg.mentionFlood?.enabled !== false && entry.mentions) {
    const win = (cfg.mentionFlood?.windowSeconds || 60) * 1000;
    const recent = history.filter(e => now - e.ts < win);
    const total = recent.reduce((n, e) => n + (e.mentions || 0), 0);
    const max = cfg.mentionFlood?.maxMentions || 10;
    if (total >= max && recent.length > 1) {
      out.push({
        ...finding('mentionFlood', 'medium', {
          reason: 'Too many pings in a short time',
          signals: [`${total} mentions in ${Math.round(win / 1000)}s across ${recent.length} messages, limit ${max}`],
          action: cfg.mentionFlood?.action || 'timeout',
          timeoutMinutes: cfg.mentionFlood?.timeoutMinutes || 10
        }),
        related: recent.filter(e => e.messageId !== message.id && e.mentions)
      });
    }
  }
  // Files / images / stickers dumped in a burst.
  if (cfg.attachmentFlood?.enabled !== false && entry.files) {
    const win = (cfg.attachmentFlood?.windowSeconds || 30) * 1000;
    const recent = history.filter(e => now - e.ts < win);
    const total = recent.reduce((n, e) => n + (e.files || 0), 0);
    const max = cfg.attachmentFlood?.maxFiles || 8;
    if (total >= max) {
      out.push({
        ...finding('attachmentFlood', 'medium', {
          reason: 'Too many files or images in a short time',
          signals: [`${total} files in ${Math.round(win / 1000)}s, limit ${max}`],
          action: cfg.attachmentFlood?.action || 'timeout',
          timeoutMinutes: cfg.attachmentFlood?.timeoutMinutes || 10
        }),
        related: recent.filter(e => e.messageId !== message.id && e.files)
      });
    }
  }
  // Links spread over several messages.
  if (cfg.linkSpam?.enabled !== false && entry.links) {
    const win = (cfg.linkSpam?.windowSeconds || 60) * 1000;
    const recent = history.filter(e => now - e.ts < win);
    const total = recent.reduce((n, e) => n + (e.links || 0), 0);
    const max = cfg.linkSpam?.maxLinksPerWindow || 8;
    if (total >= max && recent.length > 1) {
      out.push({
        ...finding('linkSpam', 'medium', {
          reason: 'Too many links in a short time',
          signals: [`${total} links in ${Math.round(win / 1000)}s across ${recent.length} messages, limit ${max}`],
          action: 'timeout',
          timeoutMinutes: cfg.linkSpam?.timeoutMinutes || 10
        }),
        related: recent.filter(e => e.messageId !== message.id && e.links)
      });
    }
  }
  // Message flood.
  if (cfg.antiSpam?.enabled) {
    const max = cfg.antiSpam.maxMessages || 6;
    const win = (cfg.antiSpam.windowSeconds || 8) * 1000;
    const recent = history.filter(e => now - e.ts < win);
    if (recent.length > max) {
      out.push({
        ...finding('antiSpam', 'medium', {
          reason: 'Sending messages too fast',
          signals: [`${recent.length} messages in ${Math.round(win / 1000)}s, limit ${max}`],
          action: cfg.antiSpam.action || 'timeout',
          timeoutMinutes: cfg.antiSpam.timeoutMinutes || 10
        }),
        related: recent.filter(e => e.messageId !== message.id)
      });
    }
  }
  return out;
}

/**
 * Noise rules (caps, emoji, repeated characters, empty lines, zalgo) are for drive-by spam in
 * chat. They stay off in forum posts, where people paste logs and terminal output, and for
 * members who have been around for a while (noiseTrustDays, 0 = check everyone).
 */
function skipNoiseFor(message, risk) {
  const cfg = am();
  const ch = message.channel;
  const inForum = ch?.parent?.type === ChannelType.GuildForum || ch?.type === ChannelType.GuildForum;
  if (inForum && cfg.noiseInForums !== true) return true;
  const trustDays = cfg.noiseTrustDays ?? 14;
  return trustDays > 0 && risk.memberDays < 999 && risk.memberDays >= trustDays && risk.accountDays >= 30;
}

/**
 * Run AutoMod on an incoming message.
 * Returns { violated: false } or a violation { rule, severity, action, reason, signals, related, ... }.
 * opts.force skips the staff exemption (live tests only).
 */
async function processMessage(message, opts = {}) {
  const cfg = am();
  if (!cfg.enabled) return { violated: false };
  if (!message.guild || !message.member) return { violated: false };
  if (!opts.force && isExempt(message.member, message.channel)) {
    // Staff are trusted, but a leaked API key is removed for anyone (it protects them).
    if (message.author?.bot || cfg.secretLeak?.enabled === false) return { violated: false };
    const secrets = L.findSecrets(message.content || '');
    if (!secrets.length) return { violated: false };
    const f = secretFinding(secrets);
    return { violated: true, ...f, related: [], findings: ['secretLeak'], risk: memberRisk(message.member), isStarter: false };
  }

  // A forum post's title is part of the post: scam titles with an innocent body are common.
  const isStarter = Boolean(message.channel?.isThread?.() && message.id === message.channel.id);
  let content = isStarter && message.channel.name ? `${message.channel.name}\n${message.content || ''}` : (message.content || '');
  // Forwarded messages and native polls carry text AutoMod must see too.
  for (const snap of (message.messageSnapshots?.values?.() || [])) if (snap?.content) content += `\n${snap.content}`;
  if (message.poll?.question?.text) {
    content += `\n${message.poll.question.text}`;
    for (const a of (message.poll.answers?.values?.() || [])) if (a?.text) content += `\n${a.text}`;
  }
  const risk = memberRisk(message.member);
  const codes = inviteCodes(content);
  const ctx = {
    attachments: [...(message.attachments?.values?.() || [])].map(a => ({ name: a.name, contentType: a.contentType, size: a.size })),
    nsfwChannel: Boolean(message.channel?.nsfw || message.channel?.parent?.nsfw),
    newAccount: risk.newAccount,
    newMember: risk.newMember,
    accountDays: risk.accountDays,
    mentionCount: (message.mentions?.users?.size || 0) + (message.mentions?.roles?.size || 0),
    everyoneAttempt: /@(everyone|here)\b/.test(content) && !message.mentions?.everyone,
    allowedInviteCodes: codes.length && cfg.inviteLinks?.enabled ? await allowedInvites(message.guild, codes) : [],
    skipNoise: skipNoiseFor(message, risk)
  };

  const findings = evaluateContent(content, ctx);
  if (!opts.skipWindows) findings.push(...windowRules(message, risk));
  if (!findings.length) {
    // Someone just flagged for a critical scam keeps posting: remove it straight away.
    const prev = recentlyFlagged.get(message.author.id);
    if (prev && prev.severity === 'critical' && Date.now() - prev.ts < 60 * 1000 && L.extractLinks(content).length) {
      findings.push(finding('phishingScam', 'high', { reason: 'Follow-up link right after a scam', signals: ['posted again within 60s of a removed scam'], action: 'delete' }));
    } else {
      return { violated: false };
    }
  }
  findings.sort((a, b) => (SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity]) || (b.score - a.score));
  const top = findings[0];
  const related = findings.flatMap(f => f.related || []);
  const signals = [...new Set(findings.flatMap(f => f.signals || []))];
  return {
    violated: true,
    ...top,
    signals,
    related,
    findings: findings.map(f => f.rule),
    risk,
    isStarter
  };
}

// -----------------------------------------------------------------------------
// Actions
// -----------------------------------------------------------------------------

async function deleteRelated(guild, related) {
  const byChannel = new Map();
  for (const r of related || []) {
    if (!r?.messageId || !r.channelId) continue;
    if (!byChannel.has(r.channelId)) byChannel.set(r.channelId, new Set());
    byChannel.get(r.channelId).add(r.messageId);
  }
  let removed = 0;
  for (const [channelId, ids] of byChannel) {
    const ch = guild.channels.cache.get(channelId) || await guild.client.channels.fetch(channelId).catch(() => null);
    if (!ch?.isTextBased?.()) continue;
    const list = [...ids];
    try {
      if (list.length > 1 && typeof ch.bulkDelete === 'function') {
        // Discord's bulk delete takes at most 100 ids at a time.
        for (let i = 0; i < list.length; i += 100) {
          const chunk = list.slice(i, i + 100);
          if (chunk.length > 1) {
            const res = await ch.bulkDelete(chunk, true);
            removed += res?.size || 0;
          } else {
            await ch.messages.delete(chunk[0]).catch(() => {});
            removed++;
          }
        }
      } else {
        await ch.messages.delete(list[0]);
        removed++;
      }
    } catch (e) { /* already gone or no permission */ }
  }
  return removed;
}

function ladderFor(esc = {}) {
  const l = Array.isArray(esc.ladderMinutes) && esc.ladderMinutes.length ? esc.ladderMinutes : DEFAULT_LADDER;
  return l.map(n => Math.min(Math.max(0, Number(n) || 0), MAX_TIMEOUT_MINUTES));
}

function fmtMinutes(min) {
  const m = Number(min) || 0;
  if (!m) return '';
  if (m < 60) return `${m} min`;
  if (m < 1440) { const h = Math.round(m / 60); return `${h} hour${h === 1 ? '' : 's'}`; }
  const d = Math.round(m / 1440);
  return `${d} day${d === 1 ? '' : 's'}`;
}

/** "10-minute", "6-hour", "7-day" (for "a 6-hour mute"). */
function fmtMinutesAdj(min) {
  const m = Number(min) || 0;
  if (!m) return '';
  if (m < 60) return `${m}-minute`;
  if (m < 1440) return `${Math.round(m / 60)}-hour`;
  return `${Math.round(m / 1440)}-day`;
}

function windowLabel(esc = {}) {
  const h = Number(esc.windowHours || 72);
  return h % 24 === 0 ? `${h / 24} day${h === 24 ? '' : 's'}` : `${h} hours`;
}

/** Message text safe to quote: no live links, no code-fence breakouts, no leaked keys. */
function quoteSnippet(content, max = 300) {
  return L.defang(L.redactSecrets(String(content || '')))
    .replace(/```/g, 'ˋˋˋ')
    .slice(0, max)
    .trim();
}

/** Signals as text, with domains made inert. */
function signalText(signals, n, sep) {
  return L.defang((signals || []).slice(0, n).join(sep));
}

/** The DM the member gets: what happened, why, the rule, their message, strikes and how to appeal. */
function dmText(guild, violation, { caseNo = null, strikes = 0, nextMinutes = 0, snippet = '', untilTs = 0, fullAttached = false } = {}) {
  const esc = am().autoEscalation || {};
  const tag = `-# Automated message from PerchBot${caseNo ? ` · case #${caseNo}` : ''}`;
  if (violation.protective) {
    const what = String(violation.reason || 'an API key').replace(/^Posted /, '').replace(/ in public$/, '');
    const rotate = (violation.secrets || []).map(x => x.rotate).filter(Boolean)[0];
    const advice = (violation.secrets || []).map(x => x.advice).filter(Boolean)[0];
    return [
      `**Heads up: I removed your message in ${guild.name}** because it contained ${what}.`,
      advice && !rotate ? `Anyone who saw it could use it: ${advice}.` : `Anyone who saw it could use it, so revoke it and create a new one now${rotate ? `: <${rotate}>` : '.'}`,
      'This is not a strike and nothing else happens.',
      tag
    ].join('\n');
  }
  const head = violation.action === 'timeout'
    ? `**You've been muted in ${guild.name} for ${fmtMinutes(violation.timeoutMinutes || 10)}**${untilTs ? ` (until <t:${untilTs}:t>, <t:${untilTs}:R>)` : ''}.`
    : violation.action === 'kick' ? `**You were removed from ${guild.name}.**`
      : violation.action === 'ban' ? `**You were banned from ${guild.name}.**`
        : `**Your message in ${guild.name} was removed.**`;
  const why = `${violation.reason}${violation.signals?.length ? ` (${signalText(violation.signals, 3, '; ')})` : ''}`;
  const lines = [head, `**Why:** ${why}.`];
  if (RULE_TEXT[violation.rule]) lines.push(`**Rule:** ${RULE_TEXT[violation.rule]}`);
  if (snippet) lines.push('**Your message:**', '```', snippet, '```');
  if (fullAttached) lines.push('-# Your full message is attached, so nothing you wrote is lost.');
  if (strikes) lines.push(`**Strikes:** ${strikes} in the last ${windowLabel(esc)}.${nextMinutes ? ` The next one means a ${fmtMinutesAdj(nextMinutes)} mute.` : ''}`);
  if (violation.compromised) {
    lines.push('', "If you didn't send this, your account may be compromised: change your Discord password, turn on 2FA, and remove apps you don't recognise under **User Settings → Authorized Apps**.");
  }
  lines.push(`${tag}${caseNo ? " · Think it's a mistake? Press **Ask for a review** and a moderator will look at it." : ' · Contact the server staff if you think it was a mistake.'}`);
  return lines.join('\n');
}

async function punish(member, action, minutes, reason) {
  try {
    if (action === 'timeout') {
      if (!member.moderatable) return 'not allowed (role hierarchy)';
      await member.timeout(minutes * 60 * 1000, reason);
      return `muted ${fmtMinutes(minutes)}`;
    }
    if (action === 'kick') {
      if (!member.kickable) return 'not allowed (role hierarchy)';
      await member.kick(reason);
      return 'kicked';
    }
    if (action === 'ban') {
      if (!member.bannable) return 'not allowed (role hierarchy)';
      await member.ban({ reason, deleteMessageSeconds: 3600 });
      return 'banned';
    }
  } catch (err) {
    return `failed (${err.message})`;
  }
  return '';
}

function incidentCard(message, violation, { outcome, removed = 0, strikes = 0, extraUsers = 0, caseNo = null, dmStatus = '', nextMinutes = 0, untilTs = 0 } = {}) {
  const u = message.author;
  const esc = config.automod?.autoEscalation || {};
  const risk = violation.risk || memberRisk(message.member);
  const snippet = quoteSnippet(message.content, 400);
  const lines = [
    `${SEVERITY_ICON[violation.severity] || ''} **${caseNo ? `Case #${caseNo} · ` : ''}${RULE_LABEL[violation.rule] || violation.rule}** · ${violation.severity}${violation.protective ? ' · protective' : ''}${config.automod?.dryRun ? ' · DRY RUN' : ''}`.trim(),
    `**User:** ${L.defang(u.tag || u.username)} (\`${u.id}\`) · account ${fmtAge(risk.accountDays)} old · joined ${fmtAge(risk.memberDays)} ago`,
    `**Channel:** <#${message.channel.id}> · **Action:** ${outcome}${untilTs ? ` (until <t:${untilTs}:t>)` : ''}`,
    `**Why:** ${violation.reason}${violation.signals?.length ? ` · ${signalText(violation.signals, 6, ' · ')}` : ''}`
  ];
  if (snippet) lines.push(`\`\`\`\n${snippet}\n\`\`\``);
  else if (message.attachments?.size) lines.push(`-# Attachments: ${L.defang([...message.attachments.values()].map(a => a.name).join(', ')).slice(0, 200)}`);
  const foot = [];
  if (removed) foot.push(`${removed} related message${removed === 1 ? '' : 's'} removed`);
  if (extraUsers) foot.push(`${extraUsers} other account${extraUsers === 1 ? '' : 's'} muted`);
  if (strikes) foot.push(`strike ${strikes} in ${windowLabel(esc)}`);
  if (nextMinutes) foot.push(`next: ${fmtMinutesAdj(nextMinutes)} mute`);
  if (dmStatus) foot.push(dmStatus === 'sent' ? 'DM sent' : dmStatus === 'closed' ? "couldn't DM (DMs closed)" : dmStatus);
  if (violation.compromised) foot.push('looks like a hacked account');
  if (foot.length) lines.push(`-# ${foot.join(' · ')}`);
  return lines.join('\n');
}

// Rules whose forum posts are removed whole (the post itself is the abuse).
const SEVERE = ['phishingScam', 'nsfw', 'nsfwImage', 'scamImage', 'malware', 'raidWave', 'crossChannelSpam', 'threats', 'hateSpeech', 'doxxing'];

/**
 * Apply the penalty for a violation: open a case, delete, mute on the strike ladder, DM the
 * member why (with a review button), and post the incident card to the mod log.
 */
async function executeAction(message, violation) {
  const cfg = am();
  const esc = cfg.autoEscalation || {};
  const guild = message.guild;
  const member = message.member;
  const uid = message.author.id;
  const reasonText = `AutoMod: ${violation.reason}`;

  if (cfg.dryRun) {
    console.log(`[AutoMod DRY-RUN] ${violation.rule}/${violation.severity} on ${message.author.tag}: ${violation.reason}`);
    db.recordModAction({ userId: uid, moderatorId: 'automod-dry-run', action: violation.action, reason: `[DRY-RUN] ${violation.reason}` });
    await modLog.send(guild, incidentCard(message, violation, { outcome: `would ${violation.action}` }), { userId: uid, buttons: [] });
    return { dryRun: true };
  }

  // Live tests post as the bot itself: delete + log, but never punish, DM or store strikes.
  const selfTest = Boolean(message.client?.user && uid === message.client.user.id);
  const protective = Boolean(violation.protective);
  if (!selfTest && !protective) recentlyFlagged.set(uid, { ts: Date.now(), severity: violation.severity });

  // A forum post that is itself a scam/porn/malware post: remove the whole thread, not just the text.
  let threadRemoved = false;
  if (!protective && violation.isStarter && SEVERE.includes(violation.rule) && message.channel?.parent?.type === ChannelType.GuildForum) {
    threadRemoved = await message.channel.delete(`AutoMod: ${violation.reason}`).then(() => true).catch(() => false);
  }
  if (!threadRemoved) await message.delete().catch(() => {});
  const removed = await deleteRelated(guild, (violation.related || []).filter(r => r.userId === uid || violation.raid));

  // Strikes and the auto-mute ladder: every medium+ violation is a strike; low-level noise
  // (caps, emoji spam…) becomes one when it keeps happening.
  const ladder = ladderFor(esc);
  let strikes = 0;
  let warningId = null;
  if (!selfTest && !protective) {
    let counts = violation.severity !== 'low';
    if (!counts) {
      const win = (esc.noiseWindowMinutes || 10) * 60 * 1000;
      const list = (noise.get(uid) || []).filter(t => Date.now() - t < win);
      list.push(Date.now());
      noise.set(uid, list);
      if (list.length >= (esc.noiseLimit || 3)) {
        counts = true;
        noise.delete(uid);
        violation.reason = `${violation.reason} (${list.length} times in ${esc.noiseWindowMinutes || 10} min)`;
      }
    }
    if (counts) {
      warningId = db.addUserWarning({ userId: uid, guildId: guild.id, reason: `[AutoMod ${violation.rule}] ${violation.reason}`, moderatorId: 'automod' });
      strikes = db.getUserWarnings(uid, { sinceMs: (esc.windowHours || 72) * 3600000 }).length;
      if (esc.enabled !== false && !['kick', 'ban'].includes(violation.action)) {
        let step = ladder[Math.min(strikes, ladder.length) - 1] || 0;
        if (violation.severity === 'low') step = Math.max(step, esc.noiseTimeoutMinutes || 5);
        const current = violation.action === 'timeout' ? (violation.timeoutMinutes || 10) : 0;
        if (step > current) {
          violation.action = 'timeout';
          violation.timeoutMinutes = step;
          violation.escalated = true;
        }
      }
    }
  }
  if (violation.action === 'timeout') violation.timeoutMinutes = Math.min(violation.timeoutMinutes || 10, MAX_TIMEOUT_MINUTES);
  const nextMinutes = strikes && esc.enabled !== false ? (ladder[Math.min(strikes + 1, ladder.length) - 1] || 0) : 0;
  const untilTs = violation.action === 'timeout' && !selfTest && !protective ? Math.floor((Date.now() + violation.timeoutMinutes * 60000) / 1000) : 0;

  // The case.
  const rec = db.recordAutoModViolation({
    guildId: guild.id,
    userId: uid,
    userTag: message.author.tag || message.author.username,
    channelId: message.channel.id,
    messageId: message.id,
    rule: violation.rule,
    severity: violation.severity,
    action: selfTest ? 'test' : violation.action,
    durationMinutes: violation.action === 'timeout' ? violation.timeoutMinutes : null,
    snippet: L.redactSecrets(message.content || ''),
    reason: `${selfTest ? '[live test] ' : ''}${violation.reason}`,
    signals: violation.signals,
    warningId
  });
  const caseNo = rec?.caseNo || null;

  // DM before kicking/banning, or it can't be delivered. Mutes, kicks, bans, leaked keys and
  // hacked accounts always get one; plain removals at most one every 10 minutes.
  const snippet = quoteSnippet(message.content, 300);
  // A long message that wasn't abuse in itself (caps, a flood, a link limit…) goes back to
  // the member in full, so a bug report or a long answer isn't lost.
  const fullText = L.redactSecrets(String(message.content || ''));
  const fullAttached = !protective && !selfTest && !SEVERE.includes(violation.rule) && fullText.length > 300;
  const dmBody = dmText(guild, violation, { caseNo, strikes, nextMinutes, snippet, untilTs, fullAttached });
  let dmStatus = '';
  const important = protective || violation.action !== 'delete' || violation.compromised || fullAttached;
  if (!selfTest && cfg.notifyUser !== false && (important || Date.now() - (lastDm.get(uid) || 0) > 10 * 60 * 1000)) {
    const payload = { content: require('./formatter').fitMessage(dmBody, 2000), allowedMentions: { parse: [] } };
    if (caseNo && !protective) payload.components = [modLog.appealRow(caseNo)];
    if (fullAttached) payload.files = [new AttachmentBuilder(Buffer.from(fullText, 'utf8'), { name: 'your-message.txt' })];
    dmStatus = await message.author.send(payload).then(() => 'sent').catch(() => 'closed');
    if (dmStatus === 'sent') lastDm.set(uid, Date.now());
  }

  let outcome = protective ? 'message removed (no strike)' : threadRemoved ? 'forum post deleted' : 'message deleted';
  const p = selfTest
    ? (violation.action !== 'delete' && !protective ? `would ${violation.action === 'timeout' ? `mute ${fmtMinutes(violation.timeoutMinutes || 10)}` : violation.action} (live test)` : '')
    : protective ? '' : await punish(member, violation.action, violation.timeoutMinutes || 10, `${reasonText}${caseNo ? ` (case #${caseNo})` : ''}`);
  if (p) outcome += ` · ${p}`;

  // Raid wave: the other accounts posting the same text get the same treatment.
  let extraUsers = 0;
  if (violation.raid) {
    const others = [...new Set((violation.related || []).map(r => r.userId))].filter(id => id !== uid);
    for (const id of others) {
      const m = await guild.members.fetch(id).catch(() => null);
      if (!m || isExempt(m)) continue;
      const r = await punish(m, 'timeout', violation.timeoutMinutes || 60, `${reasonText} (raid wave)`);
      if (r.startsWith('muted')) extraUsers++;
    }
    try { require('./raidGuard').trigger(guild, `copy-paste wave (${others.length + 1} accounts)`); } catch (e) { /* optional */ }
  }

  if (caseNo) db.updateAutoModCase(caseNo, { outcome, dm_status: dmStatus || 'not sent', action: selfTest ? 'test' : violation.action, duration_minutes: violation.action === 'timeout' ? violation.timeoutMinutes : null });
  db.recordModAction({
    userId: uid,
    moderatorId: 'automod',
    action: selfTest ? 'test' : violation.action,
    reason: violation.reason,
    details: { caseNo, channelId: message.channel.id, rule: violation.rule, severity: violation.severity, signals: violation.signals, removed, strikes, dm: dmStatus }
  });

  const buttons = protective ? [] : violation.action === 'timeout' ? ['untimeout', 'kick', 'ban'] : ['kick', 'ban'];
  const pingRole = cfg.alertRoleId && SEVERITY_RANK[violation.severity] >= SEVERITY_RANK[cfg.alertSeverity || 'critical'] && process.env.PERCHBOT_LIVE_TEST !== '1' ? cfg.alertRoleId : '';
  const card = `${pingRole ? `<@&${pingRole}> ` : ''}${incidentCard(message, violation, { outcome, removed, strikes, extraUsers, caseNo, dmStatus: selfTest ? 'DM preview below (live test)' : dmStatus, nextMinutes, untilTs })}`;
  const logMsg = await modLog.send(guild, card, { userId: uid, caseNo, buttons, mentions: pingRole ? { parse: [], roles: [pingRole] } : null });
  if (logMsg && caseNo) db.updateAutoModCase(caseNo, { log_channel_id: logMsg.channelId, log_message_id: logMsg.id });
  // Live tests can't DM the bot itself: show the member's DM in the log instead.
  if (selfTest && process.env.PERCHBOT_LIVE_TEST === '1') {
    await modLog.send(guild, require('./formatter').fitMessage(`-# DM the member would get (case #${caseNo || '?'}):\n${dmBody}`, 2000), { buttons: [] });
  }
  console.log(`[AutoMod] case #${caseNo || '?'} ${violation.rule}/${violation.severity} ${message.author.tag}: ${outcome}${dmStatus ? ` · DM ${dmStatus}` : ''}`);
  return { outcome, removed, strikes, caseNo, dmStatus, dm: dmBody };
}

// -----------------------------------------------------------------------------
// AI image screening (porn / gore / scam screenshots) for new or unverified members
// -----------------------------------------------------------------------------

const IMAGE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    sexual: { type: 'BOOLEAN', description: 'Nudity, pornography or sexual content' },
    gore: { type: 'BOOLEAN', description: 'Graphic violence, gore or shock content' },
    scam: { type: 'BOOLEAN', description: 'Fake giveaway, free Nitro/crypto offer, QR-code login bait or fake official notice' },
    confidence: { type: 'NUMBER', description: '0 to 1' },
    reason: { type: 'STRING', description: 'Short neutral description, max 12 words' }
  },
  required: ['sexual', 'gore', 'scam', 'confidence', 'reason']
};
const scanTimes = [];

function shouldScanImages(message) {
  const mode = am().nsfw?.scanImages ?? 'new';
  if (am().enabled === false || mode === 'off' || am().nsfw?.enabled === false) return false;
  if (message.channel?.nsfw || message.channel?.parent?.nsfw) return false;
  const imgs = [...(message.attachments?.values?.() || [])].filter(a => /^image\//.test(a.contentType || '') || /\.(png|jpe?g|webp|gif)$/i.test(a.name || ''));
  if (!imgs.length) return false;
  if (mode === 'all') return true;
  const risk = memberRisk(message.member);
  return risk.newAccount || risk.newMember || risk.noRoles;
}

async function scanImages(message, { force = false } = {}) {
  if (!force && !shouldScanImages(message)) return { scanned: false };
  const gemini = require('../ai/gemini');
  if (!gemini.isConfigured()) return { scanned: false };
  const now = Date.now();
  while (scanTimes.length && now - scanTimes[0] > 60000) scanTimes.shift();
  if (scanTimes.length >= (am().nsfw?.imageScansPerMinute || 12)) return { scanned: false, limited: true };
  scanTimes.push(now);

  const parts = [{ text: 'Classify these images posted in a public, all-ages Discord server for an AI product. Return JSON only.' }];
  for (const att of [...message.attachments.values()].filter(a => /^image\//.test(a.contentType || '') || /\.(png|jpe?g|webp|gif)$/i.test(a.name || '')).slice(0, 3)) {
    if (att.size > 8 * 1024 * 1024) continue;
    try {
      const res = await fetch(att.url, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) continue;
      parts.push({ inlineData: { mimeType: (att.contentType || 'image/png').split(';')[0], data: Buffer.from(await res.arrayBuffer()).toString('base64') } });
    } catch (e) { /* skip */ }
  }
  if (parts.length < 2) return { scanned: false };

  let verdict = null;
  try {
    const res = await gemini.generateWithFallback([config.ai?.fastModel, ...(config.ai?.fallbackModels || [])].filter(Boolean), {
      contents: [{ role: 'user', parts }],
      generationConfig: { temperature: 0, maxOutputTokens: 300, responseMimeType: 'application/json', responseSchema: IMAGE_SCHEMA, thinkingConfig: { thinkingLevel: 'LOW' } },
      safetySettings: ['HARM_CATEGORY_SEXUALLY_EXPLICIT', 'HARM_CATEGORY_DANGEROUS_CONTENT', 'HARM_CATEGORY_HARASSMENT', 'HARM_CATEGORY_HATE_SPEECH']
        .map(category => ({ category, threshold: 'BLOCK_ONLY_HIGH' }))
    }, { timeoutMs: 25000, hedgeMs: 12000 });
    if (!res.blocked && /SPII/i.test(res.finishReason || '')) {
      // The model refused because the picture holds personal data (a receipt, an id): not a violation.
    } else if (res.blocked || /SAFETY|PROHIBITED|BLOCKLIST/i.test(res.finishReason || '')) {
      verdict = { sexual: true, gore: false, scam: false, confidence: 0.9, reason: 'blocked by the model safety filter' };
    } else {
      verdict = gemini.parseJsonReply(res.text || '{}');
    }
  } catch (err) {
    console.warn('[AutoMod] image scan failed:', err.message);
    return { scanned: false, error: err.message };
  }

  const minConf = am().nsfw?.imageMinConfidence ?? 0.7;
  if ((verdict.sexual || verdict.gore) && verdict.confidence >= minConf) {
    const v = { ...finding('nsfwImage', 'high', { reason: verdict.gore ? 'Graphic / gore image' : 'Sexual image', signals: [verdict.reason].filter(Boolean), action: am().nsfw?.severeAction || 'timeout', timeoutMinutes: am().nsfw?.timeoutMinutes || 60 }), violated: true, risk: memberRisk(message.member) };
    await executeAction(message, v);
    return { scanned: true, violated: true, verdict };
  }
  if (verdict.scam && verdict.confidence >= Math.max(minConf, 0.8)) {
    const v = { ...finding('scamImage', 'high', { reason: 'Scam image (fake giveaway / QR bait)', signals: [verdict.reason].filter(Boolean), action: 'timeout', timeoutMinutes: am().phishingScam?.timeoutMinutes || 60 }), violated: true, risk: memberRisk(message.member) };
    await executeAction(message, v);
    return { scanned: true, violated: true, verdict };
  }
  return { scanned: true, violated: false, verdict };
}

/**
 * Text a member typed into a modal or form, before the bot posts or stores it (the bot's own posts
 * skip AutoMod): the content rules of processMessage without any Discord action. Returns
 * { ok, text, findings } — text with secrets redacted; ok false when a rule that deletes messages fires.
 */
function checkText(text, { member = null, channel = null } = {}) {
  const risk = member ? memberRisk(member) : {};
  // Redact first: a key pasted inside a log is not a secret leak, and the member keeps what they typed.
  const clean = require('../services/linkSafety').redactSecrets(String(text || ''));
  const findings = evaluateContent(clean, {
    attachments: [],
    nsfwChannel: Boolean(channel?.nsfw || channel?.parent?.nsfw),
    newAccount: risk.newAccount,
    newMember: risk.newMember,
    accountDays: risk.accountDays,
    mentionCount: 0,
    everyoneAttempt: false,
    allowedInviteCodes: [],
    skipNoise: true
  });
  const bad = findings.filter(f => f.action === 'delete' || f.severity === 'critical');
  return { ok: bad.length === 0, text: clean, findings };
}

module.exports = {
  processMessage,
  executeAction,
  evaluateContent,
  checkText,
  scanImages,
  shouldScanImages,
  inviteCodes,
  hashContent,
  memberRisk,
  isExempt,
  resetTracking,
  dmText,
  incidentCard,
  ladderFor,
  fmtMinutes,
  RULE_LABEL,
  RULE_TEXT,
  NOISE_RULES,
  noiseText,
  _windowRules: windowRules
};
