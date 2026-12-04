'use strict';

/**
 * Loads data/perch_facts.json — the single source of truth for plans, prices,
 * models, links and support contacts. Reloads automatically when the file changes,
 * so edits (by hand or from the dashboard) apply without a restart.
 */

const fs = require('fs');
const path = require('path');
const config = require('../config');

const FACTS_PATH = path.join(config.DATA_DIR, 'perch_facts.json');
const BUNDLED_PATH = path.resolve(__dirname, '..', '..', 'data', 'perch_facts.json');

let cache = null;
let cacheMtime = 0;
let cachePath = '';

function resolvePath() {
  if (fs.existsSync(FACTS_PATH)) return FACTS_PATH;
  return BUNDLED_PATH;
}

function getFacts() {
  const p = resolvePath();
  try {
    const mtime = fs.statSync(p).mtimeMs;
    if (cache && mtime === cacheMtime && p === cachePath) return cache;
    cache = JSON.parse(fs.readFileSync(p, 'utf8'));
    cacheMtime = mtime;
    cachePath = p;
  } catch (err) {
    if (!cache) {
      console.error('[FACTS] Could not load perch_facts.json:', err.message);
      cache = { plans: {}, models: { catalog: [] }, links: {}, support: {}, media: { images: {}, videos: [] }, features: {} };
    }
  }
  return cache;
}

function saveFacts(next) {
  if (!next || typeof next !== 'object') throw new Error('Invalid facts object');
  const p = FACTS_PATH;
  fs.writeFileSync(`${p}.tmp`, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(`${p}.tmp`, p);
  cache = null;
  // Cached AI answers were built from the old facts (services/answerCache.js).
  try { require('../db/sqlite').kvSet('facts_updated_at', Date.now()); } catch (e) { /* ignore */ }
  return getFacts();
}

const live = (item, now) => !item?.until || !Number.isFinite(Date.parse(item.until)) || Date.parse(item.until) > now;

/** Current promotions as text: entries are strings or { text, until }; expired ones drop out. */
function activePromotions(f = getFacts(), now = Date.now()) {
  return (f.currentPromotions || [])
    .filter(p => typeof p === 'string' || live(p, now))
    .map(p => (typeof p === 'string' ? p : p?.text))
    .filter(Boolean);
}

/**
 * Promotions that ended in the last `days` days, so "is the free weekend still on?" gets "it ended on
 * Nov 15" instead of only knowing an older one that is still in the facts as history.
 */
function recentlyEndedPromotions(f = getFacts(), now = Date.now(), days = 14) {
  return (f.currentPromotions || [])
    .filter(p => p && typeof p === 'object' && Number.isFinite(Date.parse(p.until)) && Date.parse(p.until) <= now && now - Date.parse(p.until) < days * 86400e3)
    .map(p => `${p.text} (ENDED ${new Date(Date.parse(p.until)).toISOString().slice(0, 10)})`);
}

/** The founder's answers from Discord (fromDiscord.notes), optionally by tag; expired ones drop out. */
function discordNotes(f = getFacts(), { tags = null, now = Date.now() } = {}) {
  const want = tags ? [].concat(tags).map(t => String(t).toLowerCase()) : null;
  return (f.fromDiscord?.notes || [])
    .filter(n => n?.text && live(n, now))
    .filter(n => !want || (n.tags || []).some(t => want.includes(String(t).toLowerCase())))
    .map(n => ({ text: n.text, said: n.said || '', tags: n.tags || [] }));
}

/** Compact plain-text brief injected into the system prompt (kept short on purpose). */
function promptBrief() {
  const f = getFacts();
  const p = f.plans || {};
  const pass = f.unlimitedDeepseekPass || {};
  const lines = [
    `Facts verified ${f.verifiedAt || ''} (source of truth; prefer these over memory):`,
    `- ${f.product?.oneLiner || ''} ${f.product?.principle || ''}`,
    f.product?.short ? `- ${f.product.short}` : '',
    f.product?.about ? `- About Perch: ${f.product.about}` : '',
    f.features?.agentModes ? `- ${f.features.agentModes}` : '',
    f.features?.gitGithub ? `- ${f.features.gitGithub}` : '',
    // Asked often ("can I run my skill on Desktop?"), and the docs page alone got half-answered.
    f.features?.skills ? `- ${f.features.skills}` : '',
    // Also asked often in chat: what the helpers run on, and reopening a CLI thread.
    f.features?.subagentModel ? `- ${f.features.subagentModel}` : '',
    f.features?.cliThreads ? `- ${f.features.cliThreads}` : '',
    f.roost ? `- ${f.roost}` : '',
    // Smaller models kept saying GPT goes through Roost: the same fact once more, as a rule.
    /not routed by roost/i.test(f.roost || '') ? '- Never say GPT, Claude or Gemini models run through Roost or that Roost picks them: Roost only routes open-weight models; on Pro and Ultra you choose GPT, Claude and Gemini yourself (model picker or /model).' : '',
    `- Surfaces: ${(f.product?.surfaces || []).map(s => `${s.name} (${s.where})`).join('; ')}. ${f.product?.oneAccount || ''}`,
    `- ${f.pt?.definition || ''}`,
    p.starter ? `- Starter: ${p.starter.price}; ${p.starter.included}. Models: ${(p.starter.models || []).join(', ')}.` : '',
    p.pro ? `- Pro: ${p.pro.price}; ${p.pro.included}. Limits: ${p.pro.limits}` : '',
    p.pro?.models?.length ? `- All ${p.pro.models.length} Pro models (official picker order): ${p.pro.models.join(', ')}.` : '',
    p.ultra ? `- Ultra: ${p.ultra.price}; ${p.ultra.included}. ${p.ultra.limits}${(() => { const base = (m) => String(m).replace(/\s*\(.*$/, '').trim(); const pro = new Set((p.pro?.models || []).map(base)); const only = (p.ultra.models || []).map(base).filter(m => !pro.has(m) && !/^every\b/i.test(m)); return only.length ? ` Ultra-only: ${only.join(', ')}.` : ''; })()}` : '',
    p.enterprise ? `- Enterprise: ${p.enterprise.price} (${p.enterprise.url}).` : '',
    pass.name ? `- ${pass.name}: ${pass.price} ${pass.unlocks} ${pass.limits}` : '',
    `- ${f.pt?.byok || ''}`,
    activePromotions(f).length ? `- Current promotions: ${activePromotions(f).join(' ')}` : '',
    recentlyEndedPromotions(f).length ? `- Promotions that already ENDED recently (never present them as current; say when they ended): ${recentlyEndedPromotions(f).join(' ')}` : '',
    discordNotes(f).length ? `- The founder's answers in Discord (official; the docs win if they disagree):\n${discordNotes(f).map(n => `  - ${n.text}`).join('\n')}` : '',
    `- The founder and owner of Perch AI is the Discord account ${f.support?.founderDiscordName || 'Perch AI (@perchai)'}: refer to them by that name.`,
    `- Support: ${f.support?.email || 'support@perchai.app'} · ${f.support?.supportPage || ''}`,
    discordChannelsLine(f),
    `- Links: app ${f.links?.app}, docs ${f.links?.docs}, pricing ${f.links?.pricing}, desktop ${f.links?.desktop}, X ${f.links?.x}`
  ];
  return lines.filter(Boolean).join('\n');
}

/**
 * A few lines for small talk ("hi", "you're fast"): who runs Perch, the plans in one line each and support.
 * The full brief is ~10 kB; a greeting doesn't need the model lists, limits and promotions.
 */
function shortBrief(f = getFacts()) {
  const p = f.plans || {};
  return [
    `- Plans: ${['starter', 'pro', 'ultra'].filter(k => p[k]).map(k => `${p[k].name} ${p[k].price}`).join('; ')}.`,
    `- The founder and owner of Perch AI is the Discord account ${f.support?.founderDiscordName || 'Perch AI (@perchai)'}.`,
    `- Support: ${f.support?.email || 'support@perchai.app'}`,
    discordChannelsLine(f)
  ].filter(Boolean).join('\n');
}

/** Where things go in the Perch AI Discord, as channel mentions Discord turns into links. */
function discordChannelsLine(f) {
  const c = f.support?.discordChannels || {};
  const m = (k) => (/^\d{15,22}$/.test(String(c[k] || '')) ? `<#${c[k]}>` : '');
  const parts = [
    m('help') && `bugs, questions and ideas: a post in ${m('help')}`,
    m('showcase') && `share projects built with Perch in ${m('showcase')}`,
    m('changelog') && `new versions in ${m('changelog')}${m('releasesFeedback') ? ` (talk about them in ${m('releasesFeedback')})` : ''}`,
    m('faq') && `FAQ ${m('faq')}`,
    m('rules') && `rules ${m('rules')}`,
    m('roles') && `pick roles in ${m('roles')} (what you run Perch on, and pings for News, Releases and Promos & free weekends instead of @everyone)`,
    f.support?.discordServer?.tag && `the server's tag is ${f.support.discordServer.tag}, which members can wear next to their name (${f.support.discordServer.tagHowTo || "Discord's User Settings → Profiles → Server Tag"})`
  ].filter(Boolean);
  return parts.length ? `- This Discord server: ${parts.join('; ')}. Write these channel mentions exactly as given. These are facts about this server itself: give them without a source line.` : '';
}

module.exports = { getFacts, saveFacts, promptBrief, shortBrief, discordChannelsLine, activePromotions, recentlyEndedPromotions, discordNotes, FACTS_PATH };
