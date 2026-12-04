'use strict';

/**
 * Auto-assist: PerchBot joins in without slash commands.
 *
 * - Name trigger: "perchbot, how do I…", "hey perch bot" or "…perchbot?" count as talking to it.
 * - Unanswered questions: a clear Perch AI question in a public chat channel that nobody has
 *   answered after `delaySeconds` gets an answer. The model sees what was said after the
 *   question and replies SKIP when it shouldn't step in (off-topic, aimed at someone, already
 *   answered), in which case nothing is posted.
 * - Reactions: 👋 on a newcomer's first hello, 💚 when someone thanks the bot, ✅ when a forum
 *   author says their problem is solved.
 */

const config = require('../config');
const db = require('../db/sqlite');

const cfg = () => config.autoAssist || {};

const pending = new Map(); // questionId -> timeout
const channelLast = new Map(); // channelId -> ts of the last unprompted answer
const hourly = []; // timestamps of unprompted answers in the last hour
const perUser = new Map(); // userId -> [ts]
const lastAnswer = new Map(); // channelId -> { userId, ts } of the bot's latest answer there

// -----------------------------------------------------------------------------
// Text checks (pure)
// -----------------------------------------------------------------------------

const LEAD = '(?:(?:hey|hi|hello|yo|ok|okay|oye|hola|so|and|pls|please)\\W+)?';
const NAME_START = new RegExp(`^\\W*${LEAD}perch ?bot\\b`, 'i');
const NAME_END = /\bperch ?bot\W*$/i;
const NAME_QUESTION = /\bperch ?bot\b[^.!?\n]{0,120}\?/i;

/**
 * "perchbot, how do I…" / "thanks perchbot" / "is perchbot able to…?". toOther: the message mentions or
 * replies to someone else, so only "perchbot, …" at the start counts ("@founder, these perchbot channels…?" doesn't).
 */
function namesBot(text, { toOther = false } = {}) {
  if (cfg().nameTrigger === false) return false;
  const t = String(text || '');
  if (toOther) return NAME_START.test(t.replace(/^\s*(<@[!&]?\d+>[\s,]*)+/, ''));
  return NAME_START.test(t) || NAME_END.test(t) || NAME_QUESTION.test(t);
}

/** Drop the leading "hey perchbot," so the model gets the actual question. */
function stripName(text) {
  const out = String(text || '').replace(new RegExp(`^\\W*${LEAD}perch ?bot\\b[\\s,:!.-]*`, 'i'), '').trim();
  return out || String(text || '').trim();
}

const QUESTION_START = /^(how|what|whats|what's|where|why|when|which|who|can|could|does|do|did|is|are|will|would|should|has|have|any ?one|anybody|someone|is there|are there|como|cómo|que|qué|donde|dónde|por ?qu[eé]|cu[aá]l|cu[aá]nto|alguien|se puede|hay)\b/i;
const UI_TERMS = /\b(buttons?|side ?bar|panel|menu|tab|toggle|shortcut|model picker|chat list|dark mode|theme|composer|input box)\b/i;
const PERCH_TERMS = /\b(perch|perchai|roost|flock|byok|pt|perch tokens?|cli|desktop( app)?|terminal|starter|pro|ultra|deepseek|pass|plans?|subscription|models?|agents?|artifacts?|mcp|skills?|routines?|memory|remote control|workspace|personas?|sub-?agents?|api ?key|install(ed|ing)?|login|log ?in|sign ?in|usage|limits?|quota|credits?|billing|refund|windows|macos|mac|linux|npm|update|website|web ?site|web ?app|settings|guidance|custom instructions|feature)\b/i;
// "I can't find it", "I don't see it", "where is…", "no lo encuentro": asking for help without a question mark.
const CANT_FIND = /\b(can['’´]?t|cannot|couldn['’´]?t|don['’´]?t|doesn['’´]?t|do not|does not)\s+(find|see|locate|get to|figure out|open)\b|\b(not|isn['’´]?t|aren['’´]?t)\s+(there|showing|visible|appearing)\b|\bwhere(['’´]?s| is| are| do i| can i)\b|\bno (lo |la )?(veo|encuentro|aparece|sale)\b|\bd[oó]nde (est[aá]|lo|la|se)\b/i;
const NOT_A_QUESTION = /^(lol|lmao|haha|ok|okay|yes|no|nah|yep|nope|same|true|this|\+1|gg)\b/i;

/** A real question (not chat), roughly about Perch AI. */
function looksLikePerchQuestion(text) {
  const t = String(text || '').trim();
  if (t.length < 12 || t.length > 700 || (NOT_A_QUESTION.test(t) && !CANT_FIND.test(t))) return false;
  if (/^```[\s\S]*```$/.test(t)) return false;
  const words = t.split(/\s+/).length;
  if (words < 3) return false;
  const question = /\?\s*$/.test(t) || /\?\s/.test(t) || QUESTION_START.test(t) || CANT_FIND.test(t);
  // In Perch's own server, a question about a button or panel is about Perch's app.
  return question && (PERCH_TERMS.test(t) || UI_TERMS.test(t));
}

// "it keeps crashing", "the sidebar is broken for me", "3gb of ram??": a bug report, not a question.
// Needs the same Perch or UI context as a question, so random venting in chat doesn't count.
const BUG_TERMS = /\b(bugs?|broken|doesn[''']?t work|not working|isn[''']?t working|crash(es|ed|ing)?|freez(e|es|ing)|stuck|white screen|black screen|blank screen|keeps? (failing|crashing|freezing|asking)|fails? (every time|each time|for me)|glitch(y|ed|es)?|memory leak|ram usage|hogging)\b/i;
/** A bug report in chat (not a question: those go through the question path). */
function looksLikeBugReport(text) {
  const t = String(text || '').trim();
  if (t.length < 15 || t.length > 700 || /\?/.test(t)) return false;
  if (/^(lol|lmao|haha)\b/i.test(t)) return false;
  return BUG_TERMS.test(t) && (PERCH_TERMS.test(t) || UI_TERMS.test(t));
}

/** A follow-up that asks something (the topic is already set by the post, so no Perch terms needed). */
function looksLikeFollowUpQuestion(text) {
  const t = String(text || '').trim();
  if (t.length < 8 || t.length > 1500 || NOT_A_QUESTION.test(t) || isCourtesy(t)) return false;
  return /\?/.test(t) || QUESTION_START.test(t);
}

const COURTESY = /^(thanks|thank you|thx|ty|tysm|gracias|muchas gracias|cheers|perfect|perfecto|genial|great,? thanks|awesome,? thanks|that worked|it worked|works now)\b/i;
function isCourtesy(text) {
  const t = stripName(text);
  return COURTESY.test(t) && t.split(/\s+/).length <= 8;
}

const GREETING = /^(hi|hello|hey|hiya|hola|buenas|yo|sup|good (morning|afternoon|evening)|greetings|howdy)\b|\b(i'?m new|new here|just joined|soy nuevo|soy nueva|acabo de (unirme|entrar))\b/i;

const SOLVED = /\b(solved|fixed( it)?|it works( now)?|working now|works now|that worked|it worked|resolved|figured it out|all good now|sorted( it)?|ya funciona|solucionado|resuelto)\b/i;
const NOT_SOLVED = /\b(not|n't|no|still|but|isn'?t|aren'?t|wasn'?t|doesn'?t|didn'?t|sigue|todav[ií]a|pero)\b/i;
// Questions, hopes and plans about a fix ("when will this be fixed?", "hope it gets resolved",
// "is it fixed in 2.6") aren't the author saying it's gone, and neither is a new error after a fix.
const NOT_YET = /\?|\b(when|will|would|could|should|hope|hopefully|if|yet|any (update|news|eta)|eta|is (it|this)|has (it|this)|have you|did you|cu[aá]ndo|ser[aá]|espero|ojal[aá])\b|\b(error|crash(es|ed)?|fails?|broke|broken|again)\b/i;
/** The post author saying their problem is gone ("fixed it, thanks!"), not "still not fixed" or "when will it be fixed?". */
function saysSolved(text) {
  const t = String(text || '').trim();
  if (!t || t.length > 200 || !SOLVED.test(t)) return false;
  return !NOT_SOLVED.test(t) && !NOT_YET.test(t);
}

// -----------------------------------------------------------------------------
// Channels and rate limits
// -----------------------------------------------------------------------------

const CHATTY = /help|support|question|ask|general|chat|lounge|community|perch|discuss|talk|newcomer|beginner|faq|cli|desktop|terminal|off-?topic|english/i;
const NEVER = /staff|mod|admin|log|audit|announce|news|rules|welcome|verify|verification|roles?\b|ticket|triage|honeypot|private|internal|team|dev-?only|alerts?|reports?|suggestion|idea|showcase|media|meme/i;

function channelAllowed(channel) {
  if (!channel || channel.nsfw) return false;
  const c = cfg();
  const id = String(channel.id);
  const parentId = channel.parentId ? String(channel.parentId) : '';
  if ((c.ignoreChannelIds || []).map(String).includes(id)) return false;
  // Channels staff listed by hand always count; otherwise go by the channel's name.
  const listed = (c.channelIds || []).map(String);
  if (listed.length) return listed.includes(id) || Boolean(parentId && listed.includes(parentId));
  const staffChannels = [config.automod?.logChannelId, config.logChannelId, config.helpForum?.triageChannelId,
    ...Object.values(config.helpForum?.triageChannels || {}),
    ...Object.values(config.helpForum?.triageRoutes || {}).flatMap(r => Object.values(r || {})),
    config.honeypot?.channelId].filter(Boolean).map(String);
  if (staffChannels.includes(id)) return false;
  if (channel.isThread?.()) return false;
  const name = String(channel.name || '').normalize('NFKC');
  return CHATTY.test(name) && !NEVER.test(name);
}

function rateOk(channelId, userId, now = Date.now()) {
  const c = cfg();
  if (now - (channelLast.get(channelId) || 0) < (c.channelCooldownSeconds ?? 120) * 1000) return false;
  while (hourly.length && now - hourly[0] > 3600 * 1000) hourly.shift();
  if (hourly.length >= (c.maxPerHour ?? 20)) return false;
  const u = (perUser.get(userId) || []).filter(t => now - t < 10 * 60 * 1000);
  perUser.set(userId, u);
  return u.length < (c.maxPerUserPer10Min ?? 3);
}

/** Counts an answer; returns its mark, so taking it back removes this one and never another answer's. */
function markAnswered(channelId, userId, now = Date.now()) {
  const mark = { t: now };
  channelLast.set(channelId, now);
  hourly.push(mark.t);
  perUser.set(userId, [...(perUser.get(userId) || []).filter(t => now - t < 10 * 60 * 1000), now]);
  // Members who stopped asking don't stay in memory for good.
  if (perUser.size > 5000) for (const [id, list] of perUser) if (!list.some(t => now - t < 10 * 60 * 1000)) perUser.delete(id);
  if (lastAnswer.size > 2000) lastAnswer.delete(lastAnswer.keys().next().value);
  return mark;
}

function unmark(channelId, userId, prevChannelTs, mark = null) {
  const t = mark ? mark.t : hourly[hourly.length - 1];
  // Only roll the channel back when no later answer there has been counted since.
  if (channelLast.get(channelId) === t) { if (prevChannelTs) channelLast.set(channelId, prevChannelTs); else channelLast.delete(channelId); }
  const h = hourly.lastIndexOf(t);
  if (h >= 0) hourly.splice(h, 1);
  const u = perUser.get(userId) || [];
  const i = u.lastIndexOf(t);
  if (i >= 0) u.splice(i, 1);
}

/** Remember who the bot last answered in a channel (so a plain "thanks" can get a 💚). */
function noteAnswer(channelId, userId) {
  if (channelId && userId) lastAnswer.set(channelId, { userId, ts: Date.now() });
}

function recentlyAnswered(channelId, userId, withinMs = 10 * 60 * 1000) {
  const a = lastAnswer.get(channelId);
  return Boolean(a && a.userId === userId && Date.now() - a.ts < withinMs);
}

// -----------------------------------------------------------------------------
// Unanswered questions
// -----------------------------------------------------------------------------

/**
 * Queue a question for an unprompted answer. `answer(message, { after })` posts the answer
 * and resolves to the router result ({ skipped } when the model chose not to reply).
 * Returns true when the question was queued.
 */
/**
 * Answer a member's message after a short wait unless someone else does first. kind 'idea': a suggestion
 * services/chatIdeas.js logged (not a question, so the question check is skipped; it replaces a pending
 * question answer for the same message, so the member gets one reply).
 */
function maybeQueue(message, { isStaff = false, answer, delayMs = null, kind = 'question' } = {}) {
  const c = cfg();
  if (c.enabled === false || c.answerUnanswered === false || typeof answer !== 'function') return false;
  if (!message?.guild || !message.channel || message.webhookId) return false;
  if (isStaff && c.answerStaff !== true) return false;
  if (!channelAllowed(message.channel)) return false;
  const text = String(message.content || '');
  if (kind === 'idea') cancel(message.id);
  else if (kind !== 'bugnudge' && !looksLikePerchQuestion(text)) return false;
  // Aimed at someone else, or part of a conversation between members.
  const meId = message.client?.user?.id;
  const others = [...(message.mentions?.users?.keys?.() || [])].filter(id => id !== meId);
  // A Perch question aimed at the founder ("@Perch AI any word on ACP support?"): the founder gets a few
  // minutes to answer first, then the bot does, so the member isn't left waiting all night.
  const founder = String(require('../knowledge/facts').getFacts().support?.founderDiscordId || '');
  const askedFounder = Boolean(founder) && others.length === 1 && others[0] === founder && c.answerFounderQuestions !== false;
  if ((others.length && !askedFounder) || message.mentions?.roles?.size || message.mentions?.everyone) return false;
  if (message.reference?.messageId) return false;
  if (!rateOk(message.channel.id, message.author.id)) return false;
  if (pending.size >= 50 || pending.has(message.id)) return false;

  let wait = delayMs ?? Math.max(10, Number(c.delaySeconds ?? 45)) * 1000;
  if (askedFounder && delayMs == null) wait = Math.max(wait, Number(c.founderWaitSeconds ?? 180) * 1000);
  const t = setTimeout(() => {
    fire(message, answer, { askedFounder, founder }).catch(err => console.warn('[AUTO] answer failed:', err.message));
  }, wait);
  t.unref?.();
  pending.set(message.id, t);
  return true;
}

const MOVED_ON = /\b(nvm|never ?mind|got it|figured( it)? out|solved|fixed it|found it|no worries|ya est[aá]|ya lo|da igual|olv[ií]dalo)\b/i;

/** Decide, after the wait, whether to step in. Exported for tests. */
async function fire(message, answer, { askedFounder = false, founder = '' } = {}) {
  pending.delete(message.id);
  const channel = message.channel;
  const meId = message.client?.user?.id;
  const still = await channel.messages.fetch(message.id).catch(() => null);
  if (!still) return 'deleted';
  const after = await channel.messages.fetch({ after: message.id, limit: 30 }).catch(() => null);
  const later = after ? [...after.values()].sort((a, b) => a.createdTimestamp - b.createdTimestamp) : [];
  const asker = message.author.id;

  if (later.some(m => m.reference?.messageId === message.id && m.author.id !== asker && m.author.id !== meId)) return 'replied';
  if (later.some(m => m.author.id === meId && (m.reference?.messageId === message.id || m.mentions?.users?.has?.(asker)))) return 'bot-answered';
  if (later.some(m => m.author.id !== asker && !m.author.bot && m.mentions?.users?.has?.(asker))) return 'addressed';
  if (later.some(m => m.author.id === asker && MOVED_ON.test(m.content || ''))) return 'moved-on';
  if (later.some(m => m.author.id === asker && meId && m.mentions?.users?.has?.(meId))) return 'pinged';
  if (!rateOk(channel.id, asker)) return 'rate-limited';
  if (askedFounder && later.some(m => m.author.id === founder)) return 'founder-answered';

  // A question sent in a few messages in a row (a screenshot, the question, "it doesn't work"): the
  // asker's own messages from the 3 minutes before go with it, so the answer sees the whole thing.
  const before = await channel.messages.fetch({ before: message.id, limit: 6 }).catch(() => null);
  const qTs = message.createdTimestamp;
  const earlier = [];
  for (const m of (before ? [...before.values()] : []).sort((a, b) => b.createdTimestamp - a.createdTimestamp)) {
    if (m.author?.id !== asker || !(qTs - m.createdTimestamp <= 180000 && m.createdTimestamp <= qTs) || earlier.length >= 3) break;
    earlier.unshift(m);
  }
  const noSecrets = (t) => { try { return require('../services/linkSafety').redactSecrets(t); } catch (e) { return t; } };
  const afterText = later
    .filter(m => (m.content || '').trim())
    .slice(0, 15)
    .map(m => `[${m.member?.displayName || m.author.username}${m.author.id === asker ? ' (asker)' : ''}${m.author.id === meId ? ' (you)' : ''}]: ${noSecrets(String(m.content).replace(/\s+/g, ' ').slice(0, 300))}`)
    .join('\n');

  const prev = channelLast.get(channel.id);
  const mark = markAnswered(channel.id, asker);
  // Without the founder's mention, so the model treats it as the open question it is.
  const own = askedFounder ? String(still.content || message.content || '').replace(/<@!?\d+>/g, '').trim() : String(still.content || message.content || '');
  const burst = earlier.map(m => String(m.content || '').trim() || (m.attachments?.size ? '(a screenshot)' : '')).filter(Boolean);
  const query = burst.length ? `${burst.join('\n')}\n${own}` : askedFounder ? own : undefined;
  // An answer that throws (a provider, a timeout) gives the member's slot back too.
  const result = await answer(still, { after: afterText, earlier, ...(query ? { query } : {}) })
    .catch((err) => { unmark(channel.id, asker, prev, mark); throw err; });
  if (!result || result.skipped) {
    unmark(channel.id, asker, prev, mark);
    db.recordBotEvent?.({ type: 'auto_answer_skipped', userId: asker, channelId: channel.id, title: String(message.content || '').slice(0, 120) });
    return 'skipped';
  }
  db.recordBotEvent?.({ type: 'auto_answer', userId: asker, channelId: channel.id, title: String(message.content || '').slice(0, 120) });
  return 'answered';
}

function cancel(messageId) {
  const t = pending.get(messageId);
  if (t) { clearTimeout(t); pending.delete(messageId); }
}

// -----------------------------------------------------------------------------
// Reactions
// -----------------------------------------------------------------------------

/** 👋 on a new member's first message when it's a hello. */
async function maybeWelcome(message) {
  if (cfg().enabled === false || cfg().reactions?.welcome === false) return false;
  const joined = message.member?.joinedTimestamp || 0;
  if (!joined || Date.now() - joined > 14 * 86400000) return false;
  if (!GREETING.test(String(message.content || '').trim())) return false;
  const count = db.countUserMessages ? db.countUserMessages(message.author.id, message.guildId) : 1;
  if (count > 1) return false;
  await message.react(require('./emojis').react('perch_wave', '👋', message.guildId)).catch(() => {});
  return true;
}

function resetForTest() {
  for (const t of pending.values()) clearTimeout(t);
  pending.clear();
  channelLast.clear();
  hourly.length = 0;
  perUser.clear();
  lastAnswer.clear();
}

module.exports = {
  namesBot,
  stripName,
  looksLikePerchQuestion,
  looksLikeBugReport,
  looksLikeFollowUpQuestion,
  isCourtesy,
  saysSolved,
  channelAllowed,
  maybeQueue,
  fire,
  cancel,
  maybeWelcome,
  noteAnswer,
  recentlyAnswered,
  resetForTest,
  _pending: pending
};
