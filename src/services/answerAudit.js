'use strict';

/**
 * Weekly answer audit. Real member questions from the last two weeks are asked again (as the bot answers
 * today), and a second model reviews each new answer against the facts and the bot's own rules: claims
 * of "intentional" / "a bug" / "fixed" with no source, a current promotion mixed up with older ones,
 * invented prices, limits or features, the question not answered first, a reply that isn't in English.
 * Staff get one short report with the answers that need a look.
 * config.answerAudit: { enabled (default true), weekday (0 = Sunday), hour (18), questions (30) }.
 */

const config = require('../config');
const db = require('../db/sqlite');

const cfg = () => config.answerAudit || {};
const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9$%. ]+/g, ' ').replace(/\s+/g, ' ').trim();
const SKIP_INTENTS = new Set(['greeting', 'thanks', 'smalltalk', 'identity']);
let timer = null;

const SCHEMA = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['good', 'minor', 'wrong'] },
    issues: { type: 'array', items: { type: 'object', properties: { issue: { type: 'string' }, evidence: { type: 'string' } }, required: ['issue', 'evidence'] } }
  },
  required: ['verdict', 'issues']
};

const SYSTEM = `You review answers from PerchBot, the Discord assistant for Perch AI, against the FACTS below (the source of truth) and these rules:
- It answers the exact question first, in English.
- It never calls product behaviour intentional, by design, expected, a bug or fixed unless the FACTS say so.
- A current promotion has only its own announced terms: carrying over rules from past promotions is wrong.
- It never invents prices, limits, dates, models, features, commands, menu paths or URLs that the FACTS don't support.
- It keeps who said what straight (founder, moderator, member, docs).
The bot also reads the official docs, the app maps and the web, so the DOCS below are a source too. Something that neither FACTS nor DOCS mention is NOT an error by itself: only flag what contradicts them, a rule broken above, or a specific number, price, date or quote you can see is wrong.
Verdict: "wrong" = a factual error or a rule broken in a way that would mislead a member; "minor" = correct but it misses part of the question, is much longer than needed or hedges where the FACTS are clear; "good" otherwise. For each issue give: issue = one short sentence; evidence = the exact sentence from FACTS or DOCS that the answer contradicts, copied word for word (empty when you can't quote one). An issue without a real quote is at most minor. Empty list for good. Plain English, no em dashes.`;

/** The docs sections the bot would find for a question (so the reviewer sees what it saw). */
function docsFor(q) {
  try { return db.searchKnowledgeDocsFts(q, 8).map(d => `[${d.title}] ${clip(d.content || d.snippet, 900)}`).join('\n\n') || '(none matched)'; } catch (e) { return '(unavailable)'; }
}

/** Distinct real questions from the last `days` days, newest first. */
function pickQuestions(limit = 30, days = 14, now = Date.now()) {
  const rows = db.getDb().prepare(`SELECT query, intent FROM ai_answers WHERE created_at > ? AND status = 'ok' AND user_id NOT IN ('probe', 'audit', 'unknown') AND length(query) BETWEEN 12 AND 600 ORDER BY created_at DESC LIMIT 400`).all(now - days * 86400e3);
  const seen = new Set();
  const out = [];
  for (const r of rows) {
    // Questions that came with a screenshot can't be asked again without it, so the answer would be judged unfairly.
    if (SKIP_INTENTS.has(r.intent) || r.intent === 'vision' || /^\(a screenshot\)|\b(this|the) (image|screenshot|picture|photo)\b/i.test(r.query)) continue;
    const key = String(r.query).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 80);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(r.query);
    if (out.length >= limit) break;
  }
  return out;
}

/** Ask, judge, and return { checked, good, minor, wrong, worst: [{ question, answer, verdict, issues }] }. */
async function audit(deps = {}) {
  const router = deps.router || require('../ai/router');
  const gemini = deps.gemini || require('../ai/gemini');
  const facts = deps.facts || require('../knowledge/facts');
  const questions = deps.questions || pickQuestions(Number(cfg().questions) || 30);
  const brief = facts.promptBrief();
  const results = [];
  for (const q of questions) {
    let answer = '';
    try { answer = String((await router.answerQuestion({ prompt: q, userId: 'audit', channelId: '' }))?.answer || ''); } catch (e) { answer = ''; }
    if (!answer) continue;
    let verdict = 'good', issues = [];
    try {
      // Same model that answers members (the strongest one we have), with the docs the bot itself finds.
      const docs = docsFor(`${q} ${answer.slice(0, 400)}`);
      const out = await gemini.generateJson(deps.models || [config.ai?.fastModel, ...(config.ai?.fallbackModels || [])].filter(Boolean), {
        system: `${SYSTEM}\n\nFACTS\n${brief}`,
        parts: [{ text: `DOCS (what the bot finds for this question)\n${docs}\n\nQUESTION: ${clip(q, 600)}\n\nANSWER: ${clip(answer, 2500)}` }],
        schema: SCHEMA, temperature: 0, maxOutputTokens: 500
      }, { timeoutMs: 60000 });
      verdict = ['good', 'minor', 'wrong'].includes(out.data?.verdict) ? out.data.verdict : 'good';
      // "Wrong" needs a real quote it contradicts; a quote that isn't in the facts or docs doesn't count.
      const source = norm(`${brief}\n${docs}`);
      const raw = (out.data?.issues || []).map(i => (typeof i === 'string' ? { issue: i, evidence: '' } : i)).filter(i => i?.issue);
      const proven = raw.filter(i => { const e = norm(i.evidence); return e.length >= 20 && source.includes(e.slice(0, 120)); });
      if (verdict === 'wrong' && !proven.length) verdict = raw.length ? 'minor' : 'good';
      issues = (verdict === 'wrong' ? proven : raw).map(i => clip(`${i.issue}${verdict === 'wrong' && i.evidence ? ` (source says: "${clip(i.evidence, 140)}")` : ''}`, 280)).slice(0, 3);
    } catch (e) { continue; }
    results.push({ question: q, answer, verdict, issues });
  }
  try { db.getDb().prepare("DELETE FROM ai_answers WHERE user_id = 'audit'").run(); } catch (e) { /* nothing to clean */ }
  const count = (v) => results.filter(r => r.verdict === v).length;
  const rank = { wrong: 0, minor: 1, good: 2 };
  return {
    checked: results.length, good: count('good'), minor: count('minor'), wrong: count('wrong'),
    worst: results.filter(r => r.verdict !== 'good').sort((a, b) => rank[a.verdict] - rank[b.verdict]).slice(0, 8)
  };
}

/** The staff report text. */
function reportText(r) {
  const lines = [`🧪 **Weekly answer check** · ${r.checked} real questions asked again · ✅ ${r.good} good · 🟡 ${r.minor} minor · 🔴 ${r.wrong} wrong`];
  if (!r.checked) lines.push('-# No questions to check this week.');
  for (const w of r.worst) {
    lines.push('', `${w.verdict === 'wrong' ? '🔴' : '🟡'} "${clip(w.question, 140)}"`);
    for (const i of w.issues) lines.push(`- ${i}`);
    lines.push(`-# Answer now: ${clip(w.answer, 220)}`);
  }
  if (r.worst.length) lines.push('', '-# Fix the facts or the docs behind these, or tell me and I will.');
  return require('../bot/formatter').fitMessage(lines.join('\n'));
}

async function sendReport(client, deps = {}) {
  const r = await audit(deps);
  const text = reportText(r);
  const ch = await client.channels.fetch(deps.channelId || require('./releaseRadar').staffChannelId()).catch(() => null);
  const sent = ch?.send ? await ch.send({ content: text, allowedMentions: { parse: [] } }).then(() => true).catch(() => false) : false;
  // Only a report staff got counts as this week's: otherwise it is tried again (after a pause, the audit costs AI calls).
  if (sent) db.kvSet('answer_audit_last', Date.now());
  else db.kvSet('answer_audit_failed_at', Date.now());
  db.recordBotEvent?.({ type: 'answer_audit', title: `${r.wrong} wrong, ${r.minor} minor of ${r.checked}${sent ? '' : ' (not delivered)'}` });
  return { ...r, text, sent };
}

function start(client) {
  if (timer || cfg().enabled === false || process.env.PERCHBOT_LIVE_TEST === '1') return;
  const tick = () => {
    const now = new Date();
    const last = Number(db.kvGet('answer_audit_last')) || 0;
    const failed = Number(db.kvGet('answer_audit_failed_at')) || 0;
    if (now.getDay() === Number(cfg().weekday ?? 0) && now.getHours() >= Number(cfg().hour ?? 18) && Date.now() - last > 5 * 86400e3 && Date.now() - failed > 3 * 3600e3) {
      sendReport(client).catch(e => console.warn('[AUDIT]', e.message));
    }
  };
  timer = setInterval(tick, 30 * 60000);
  timer.unref?.();
}

module.exports = { pickQuestions, audit, reportText, sendReport, start };
