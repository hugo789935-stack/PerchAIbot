'use strict';

/**
 * 👍 / 👎 on the bot's answers.
 *   - Every AI answer's Discord message is remembered (db answer_feedback); reactions from members
 *     (not bots) are counted on it. ❌ from the asker (which removes the answer) counts as a 👎.
 *   - Learning: a 👎'd answer leaves a "this answer was marked unhelpful" note for that question
 *     (answerCache.markBad), so the next time the bot answers it differently and never serves the
 *     cached copy; a 👍 keeps a good cached answer around longer.
 *   - Every Monday morning staff get a short report: how many answers, 👍/👎, and the worst answers
 *     with the question, a link and the likely reason (one AI call for all of them).
 * config.feedback: { enabled (default true), weekday (1 = Monday), hour (10) }.
 */

const config = require('../config');
const db = require('../db/sqlite');

const cfg = () => config.feedback || {};
const UP = new Set(['👍', '👍🏻', '👍🏼', '👍🏽', '👍🏾', '👍🏿', '✅', '❤️', '🔥', '🙏']);
const DOWN = new Set(['👎', '👎🏻', '👎🏼', '👎🏽', '👎🏾', '👎🏿']);
const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
let timer = null;

/** Remember the message that carried an answer. */
function track(sent, result, { userId, channelId, guildId } = {}) {
  if (!sent?.id || !result?.answerId || result.skipped) return false;
  return db.recordAnswerMessage({ messageId: sent.id, answerId: result.answerId, channelId: channelId || sent.channelId, guildId: guildId || sent.guildId, userId });
}

/** Votes on a message from people (the bot's own reactions don't count). */
function count(message, botId) {
  let up = 0, down = 0;
  for (const r of message.reactions?.cache?.values?.() || []) {
    const name = r.emoji?.name || '';
    const mine = r.me || Boolean(botId && r.users?.cache?.has?.(botId));
    const n = Math.max(0, (r.count || 0) - (mine ? 1 : 0));
    if (UP.has(name)) up += n;
    else if (DOWN.has(name)) down += n;
  }
  return { up, down };
}

/** A reaction was added or removed on one of the bot's messages. Returns the row or null. */
function onReaction(message, { botId } = {}) {
  const row = db.getAnswerFeedback(message.id);
  if (!row) return null;
  const { up, down } = count(message, botId);
  if (up === row.up && down === row.down) return row;
  const next = db.setAnswerFeedback(message.id, { up, down });
  learn(next, row);
  return next;
}

// The asker's next message often says it: "thanks, that worked" or "that's wrong". Short and plain only,
// so "thanks, but it still doesn't work" is a 👎 and a long new question is neither.
const THANKS = /^(?:(?:ok(?:ay)?|great|perfect|nice|awesome|cool|oh|ah|yes|yep)[,!. ]+)*(?:thanks?(?: you| a lot| so much)?|thank u|thx|tysm|ty|that (?:worked|works|fixed it|did it|helped)|it (?:works|worked)(?: now)?|(?:that )?fixed it|solved|got it(?:,? thanks?)?)\b/i;
const WRONG = /\b(?:that'?s (?:wrong|not (?:right|true|correct|what i asked))|(?:still|it) (?:doesn'?t|does not|didn'?t|did not) work|didn'?t (?:work|help)|not helpful|wrong answer|you'?re wrong|that'?s incorrect|doesn'?t answer my question)\b/i;

/** Implicit vote from the asker's reply to a recent answer: +1, -1 or 0. Counted once per answer. */
function onReply(message) {
  if (!message || message.author?.bot || !message.channelId) return null;
  const text = String(message.content || '').trim();
  if (!text || text.length > 280) return null;
  const vote = WRONG.test(text) ? -1 : THANKS.test(text) ? 1 : 0;
  if (!vote) return null;
  const row = db.lastAnswerTo(message.channelId, message.author.id);
  if (!row || row.implicit) return null;
  const next = db.setAnswerFeedback(row.message_id, { implicit: vote });
  learn({ ...next, down: next.down + (vote < 0 ? 1 : 0), up: next.up + (vote > 0 ? 1 : 0) }, row);
  return next;
}

/** The asker removed the answer with ❌: a 👎. */
function onRemoved(messageId) {
  const row = db.getAnswerFeedback(messageId);
  if (!row) return null;
  const next = db.setAnswerFeedback(messageId, { down: Math.max(1, row.down), removed: 1 });
  learn(next, row);
  return next;
}

function learn(now, before) {
  if (!now?.answer_id) return;
  const ans = db.feedbackSince(now.created_at - 1).find(r => r.message_id === now.message_id);
  if (!ans?.query) return;
  const cache = require('./answerCache');
  let tools = [];
  try { tools = JSON.parse(ans.tools || '[]'); } catch (e) { tools = []; }
  const general = require('../tools').isPublicChannel(ans.channel_id) && tools.length > 0 && tools.every(t => cache.PUBLIC_TOOLS.has(t));
  if (now.down > (before?.down || 0) && now.down >= now.up) cache.markBad(ans.query, ans.answer, { general });
  else if (now.up > (before?.up || 0) && now.up > now.down) cache.markGood(ans.query);
}

/** The week's numbers and the worst answers. */
function weekly(since = Date.now() - 7 * 86400e3) {
  const rows = db.feedbackSince(since);
  // A "thanks, that worked" / "that's wrong" reply from the asker counts like a reaction.
  for (const r of rows) { r.up = (r.up || 0) + (r.implicit > 0 ? 1 : 0); r.down = (r.down || 0) + (r.implicit < 0 ? 1 : 0); }
  const up = rows.reduce((a, r) => a + r.up, 0);
  const down = rows.reduce((a, r) => a + r.down, 0);
  const rated = rows.filter(r => r.up || r.down).length;
  const fromReplies = rows.filter(r => r.implicit).length;
  const worst = rows.filter(r => r.down > r.up).sort((a, b) => (b.down - b.up) - (a.down - a.up) || b.created_at - a.created_at).slice(0, 5);
  const best = rows.filter(r => r.up > r.down).sort((a, b) => (b.up - b.down) - (a.up - a.down)).slice(0, 3);
  return { answers: rows.length, rated, up, down, fromReplies, worst, best };
}

const link = (r) => (r.guild_id && r.channel_id ? `https://discord.com/channels/${r.guild_id}/${r.channel_id}/${r.message_id}` : '');

/** Why the worst answers missed, in one AI call (free models only; background work). */
async function reasons(worst, deps = {}) {
  if (!worst.length) return [];
  const gemini = deps.gemini || require('../ai/gemini');
  const list = worst.map((r, i) => `${i + 1}. QUESTION: ${clip(r.query, 400)}\nANSWER: ${clip(r.answer, 900)}`).join('\n\n');
  try {
    const out = await gemini.generateJson(gemini.backgroundModels(), {
      system: 'You review a Discord support bot for Perch AI. Members marked these answers unhelpful (👎). For each, say in one short sentence the most likely reason (wrong fact, missed the question, too long, outdated, should have linked support, etc.). Plain English, no em dashes.',
      parts: [{ text: list }],
      schema: { type: 'object', properties: { reasons: { type: 'array', items: { type: 'string' } } }, required: ['reasons'] },
      temperature: 0.2, maxOutputTokens: 800
    }, { timeoutMs: 60000 });
    return (out.data?.reasons || []).map(s => clip(s, 200));
  } catch (e) { return []; }
}

/** The staff report text. */
/** How fast the week's answers were and which models gave them (model answers only, no cache/canned). */
function speed(since = Date.now() - 7 * 86400e3) {
  let rows = [];
  try {
    rows = db.getDb().prepare(`SELECT model, duration_ms FROM ai_answers WHERE created_at >= ? AND duration_ms > 0
      AND COALESCE(provider, '') NOT IN ('cache', 'none') AND status IN ('ok', 'fallback')`).all(since);
  } catch (e) { return null; }
  if (!rows.length) return null;
  const ms = rows.map(r => r.duration_ms).sort((a, b) => a - b);
  const at = (q) => ms[Math.min(ms.length - 1, Math.floor(q * ms.length))];
  const by = {};
  for (const r of rows) { const m = require('../ai/openaiCompat').isOai(r.model) ? require('../ai/openaiCompat').label(r.model) : String(r.model || '?'); by[m] = (by[m] || 0) + 1; }
  const models = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([m, n]) => `${m} ${Math.round((n / rows.length) * 100)}%`).join(', ');
  return `⏱️ Median ${(at(0.5) / 1000).toFixed(1)} s, 90% under ${(at(0.9) / 1000).toFixed(1)} s · ${models}`;
}

async function report(deps = {}) {
  const w = weekly(deps.since);
  const why = await reasons(w.worst, deps);
  const lines = [`📊 **PerchBot answers this week** · ${w.answers} answers · 👍 ${w.up} · 👎 ${w.down}${w.rated ? ` · ${w.rated} rated` : ''}${w.fromReplies ? ` (${w.fromReplies} from replies like "thanks, that worked")` : ''}`];
  const sp = speed(deps.since);
  if (sp) lines.push(`-# ${sp}`);
  if (!w.rated) lines.push('-# Nobody reacted to or replied about an answer this week.');
  // The closing survey on resolved help posts (services/closingSurvey.js).
  const sv = require('./closingSurvey').stats(deps.since);
  if (sv.asked) {
    const fmt = (x) => (x ? `${x.avg.toFixed(1)}/4 (${x.n})` : 'no ratings');
    lines.push('', `**Closed help posts** · ${sv.answered}/${sv.asked} authors answered · Perch team ${fmt(sv.team)} · PerchBot ${fmt(sv.bot)}`);
    for (const c of sv.comments.slice(-3)) lines.push(`> ${clip(c, 160)}`);
  }
  if (w.worst.length) {
    lines.push('', '**Marked unhelpful**');
    w.worst.forEach((r, i) => {
      lines.push(`${i + 1}. "${clip(r.query, 110)}" · 👎 ${r.down}${r.up ? ` 👍 ${r.up}` : ''}${r.removed ? ' · removed by the asker' : ''}${link(r) ? ` · <${link(r)}>` : ''}`);
      if (why[i]) lines.push(`-# Likely why: ${why[i]}`);
    });
    lines.push('-# The bot now answers these questions afresh (no cached copy) with a note that the last answer missed.');
  }
  if (w.best.length) {
    lines.push('', '**Liked most**');
    for (const r of w.best) lines.push(`• "${clip(r.query, 110)}" · 👍 ${r.up}${link(r) ? ` · <${link(r)}>` : ''}`);
  }
  return require('../bot/formatter').fitMessage(lines.join('\n'));
}

async function sendReport(client, deps = {}) {
  const text = await report(deps);
  const ch = await client.channels.fetch(deps.channelId || require('./releaseRadar').staffChannelId()).catch(() => null);
  const sent = ch?.send ? await ch.send({ content: text, allowedMentions: { parse: [] } }).then(() => true).catch(() => false) : false;
  // A report that never reached staff is not this week's: the next tick tries again.
  if (sent) db.kvSet('feedback_report_last', Date.now());
  return text;
}

function start(client) {
  if (timer || cfg().enabled === false || process.env.PERCHBOT_LIVE_TEST === '1') return;
  const tick = () => {
    const now = new Date();
    const last = db.kvGet('feedback_report_last') || 0;
    if (now.getDay() === Number(cfg().weekday ?? 1) && now.getHours() >= Number(cfg().hour ?? 10) && Date.now() - last > 5 * 86400e3) {
      sendReport(client).catch(e => console.warn('[FEEDBACK]', e.message));
    }
  };
  timer = setInterval(tick, 30 * 60000);
  timer.unref?.();
}

module.exports = { speed, track, onReaction, onRemoved, onReply, count, weekly, report, sendReport, start, UP, DOWN, THANKS, WRONG };
