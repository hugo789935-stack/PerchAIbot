'use strict';

/**
 * Same question, same answer: when a member asks something the bot answered in the last hours
 * (same words, or nearly: 85% of the same words), the earlier answer is sent again at once instead
 * of asking a model. It saves the free models' daily quota and answers in under a second.
 *
 * Only general questions are cached: no pictures, not a reply to a message, not a follow-up that
 * leans on the conversation ("it", "that", "eso"...), no answer built from the member's own context
 * (their profile, their recent exchanges, the channel, the web), no files attached. Everything is
 * forgotten when the docs or facts change. A 👍 keeps an answer 24 hours instead of 6; a 👎 drops
 * it and leaves a note so the next answer to that question is written afresh, avoiding the miss.
 * config.answerCache: { enabled (default true), hours (6) }.
 */

const config = require('../config');
const db = require('../db/sqlite');

const cfg = () => config.answerCache || {};
const entries = new Map(); // key → { answer, at, good, words, query }
const bad = new Map(); // key → { answer, at }
const STOP = new Set('a an the is are was were be to of in on for and or with my me i you do does can how what why when where which it its this that please pls hey hi perchbot bot'.split(' '));
const DEICTIC = /\b(it|this|that|these|those|they|them|he|she|his|her|above|earlier|previous|same|again|also|too|eso|esto|ese|esa|este|esta|aquello|lo de|tambi[eé]n|otra vez)\b/i;
// An answer is cached only when EVERY tool behind it answers with public product knowledge.
const PUBLIC_TOOLS = new Set(['search_docs', 'get_doc_page', 'get_pricing', 'list_models', 'get_model_info', 'get_feature_info', 'get_troubleshooting', 'get_release_notes', 'compare_plans', 'recommend_model', 'estimate_pt_usage', 'get_bot_commands', 'get_perchbot_privacy', 'get_known_issues', 'search_solved_posts', 'search_github_issues']);

const normalize = (s) => String(s || '').toLowerCase()
  .replace(/<@[!&]?\d+>|<#\d+>|<a?:\w+:\d+>/g, ' ')
  .replace(/https?:\/\/\S+/g, ' url ')
  .replace(/[^\p{L}\p{N}.\s]/gu, ' ')
  .replace(/\s+/g, ' ').trim();
// Digits stay (gpt-5 vs gpt-6, 2 seats vs 5 seats are different questions).
const words = (s) => new Set(normalize(s).split(' ').filter(w => (w.length > 1 || /\d/.test(w)) && !STOP.has(w)));
const numbers = (set) => [...set].filter(w => /\d/.test(w)).sort().join(' ');
const outage = () => { try { return require('./statusWatch').summary() ? 1 : 0; } catch (e) { return 0; } };
// New docs, new facts or a change in Perch's live status: the old answers may be wrong now.
const version = () => `${db.kvGet('docs_sync_last')?.at || 0}:${db.kvGet('facts_updated_at') || 0}:${outage()}`;
const STATUSY = /\b(down|outage|working|works|status|broken|offline|online|up right now|right now|today|ca[ií]d[oa]|funciona)\b/i;
let seenVersion = null;

function fresh() {
  const v = version();
  if (seenVersion !== v) { entries.clear(); seenVersion = v; }
  const now = Date.now();
  const ttl = Number(cfg().hours ?? 6) * 3600e3;
  for (const [k, e] of entries) if (now - e.at > (e.good ? Math.max(ttl, 24 * 3600e3) : ttl)) entries.delete(k);
  for (const [k, b] of bad) if (now - b.at > 14 * 86400e3) bad.delete(k);
}

/**
 * Can this question be answered from (and stored in) the cache? Only when nothing around it can
 * shape the answer: no user messages in the channel history the model would see (theirs or anyone
 * else's), a channel everyone can read, no live-status question.
 */
function cacheable({ prompt, media = [], repliedTo = null, isForum = false, auto = null, analysis = {}, history = [], channelId = '', isPublic = null }) {
  if (cfg().enabled === false) return false;
  if (media.length || repliedTo || isForum || auto) return false;
  if (!channelId) return false;
  if (analysis.staff || analysis.owner) return false;
  if (!['question', 'howto', 'pricing'].includes(analysis.intent)) return false;
  const n = normalize(prompt);
  if (n.split(' ').length < 4 || n.length > 400) return false;
  if (DEICTIC.test(n) || STATUSY.test(n)) return false;
  if ((history || []).some(m => m.role !== 'model' && m.role !== 'assistant' && String(m.content || '').trim())) return false;
  const pub = isPublic || require('../tools').isPublicChannel;
  return Boolean(pub(channelId));
}

function similar(a, b) {
  if (a.size < 3 || b.size < 3) return 0;
  let both = 0;
  for (const w of a) if (b.has(w)) both += 1;
  return both / (a.size + b.size - both);
}

/** A cached answer for this question, or null. */
function get(prompt) {
  fresh();
  const key = normalize(prompt);
  if (bad.has(key)) return null;
  const hit = entries.get(key);
  if (hit) return hit;
  const w = words(prompt);
  let best = null;
  for (const e of entries.values()) {
    const s = similar(w, e.words);
    if (s >= 0.85 && numbers(w) === numbers(e.words) && (!best || s > best.s)) best = { s, e };
  }
  return best && !bad.has(normalize(best.e.query)) ? best.e : null;
}

/** Store an answer when nothing in it came from the member's own context. */
function put(prompt, result, { personal = false, authorName = '' } = {}) {
  if (cfg().enabled === false || personal) return false;
  if (!result?.answer || result.status !== 'ok' || result.images?.length) return false;
  if ((result.tools || []).some(t => !PUBLIC_TOOLS.has(t))) return false;
  const first = String(authorName || '').split(/\s+/)[0].replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  if (first && first.length > 2 && new RegExp(`(?<![\\p{L}\\p{N}])${first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu').test(result.answer)) return false;
  fresh();
  const key = normalize(prompt);
  if (bad.has(key)) return false;
  entries.set(key, { answer: result.answer, at: Date.now(), good: false, words: words(prompt), query: prompt, model: result.model });
  if (entries.size > 500) entries.delete(entries.keys().next().value);
  return true;
}

/**
 * 👎: forget it and remember that it missed. The answer's text is kept (and shown to the model next
 * time, for any member) only when it was a general answer: `general` false keeps just the fact.
 */
function markBad(prompt, answer, { general = true } = {}) {
  const key = normalize(prompt);
  for (const [k, e] of entries) if (k === key || (similar(words(prompt), e.words) >= 0.85 && numbers(words(prompt)) === numbers(e.words))) entries.delete(k);
  bad.set(key, { answer: general ? String(answer || '').slice(0, 1200) : '', at: Date.now() });
}

/** 👍: keep it longer. */
function markGood(prompt) {
  const e = entries.get(normalize(prompt));
  if (e) e.good = true;
}

/** The earlier answer to this question that members marked unhelpful, if any. */
function badNote(prompt) {
  fresh();
  const key = normalize(prompt);
  if (bad.has(key)) return bad.get(key);
  const w = words(prompt);
  for (const [k, b] of bad) if (similar(w, words(k)) >= 0.85 && numbers(w) === numbers(words(k))) return b;
  return null;
}

function reset() { entries.clear(); bad.clear(); seenVersion = null; }
const size = () => entries.size;

module.exports = { cacheable, get, put, markBad, markGood, badNote, normalize, reset, size, PUBLIC_TOOLS };
