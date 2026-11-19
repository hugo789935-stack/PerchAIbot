'use strict';

/**
 * Perch's own emojis and stickers (uploaded to the server as perch_*), looked up by name.
 * Everything falls back to a plain Unicode emoji, so the bot works the same where they're missing.
 */

const FALLBACK = {
  perch: '🐦', perch_wave: '👋', perch_solved: '✅', perch_thanks: '💚', perch_bug: '🐞',
  perch_idea: '💡', perch_shipped: '🚀', perch_flock: '🐦', perch_cli: '⌨️', perch_working: '⏳'
};
const emojis = new Map();   // name -> { id, animated, guildId }
const stickers = new Map(); // name -> { id, guildId }

/** Read the perch_* emojis and stickers from every server the bot is in (the main server first). */
async function load(client) {
  const config = require('../config');
  const found = new Map(), foundStickers = new Map();
  const guilds = [...client.guilds.cache.values()].sort((a, b) => (a.id === config.guildId ? -1 : b.id === config.guildId ? 1 : 0));
  for (const g of guilds) {
    const list = await g.emojis.fetch().catch(() => g.emojis.cache);
    for (const e of list.values()) {
      if (/^perch/.test(e.name || '') && !found.has(e.name) && e.available !== false) found.set(e.name, { id: e.id, animated: Boolean(e.animated), guildId: g.id });
    }
    const sl = g.stickers ? await g.stickers.fetch().catch(() => g.stickers.cache) : null;
    if (sl) for (const s of sl.values()) if (/^perch/.test(s.name || '') && !foundStickers.has(s.name)) foundStickers.set(s.name, { id: s.id, guildId: g.id });
  }
  emojis.clear(); stickers.clear();
  for (const [k, v] of found) emojis.set(k, v);
  for (const [k, v] of foundStickers) stickers.set(k, v);
  return { emojis: emojis.size, stickers: stickers.size };
}

const has = (name) => emojis.has(name);

/**
 * For message text: <:perch_x:id>, or the Unicode fallback. Pass the guild the message goes to:
 * an emoji from another server needs "Use External Emojis", so the fallback is used there instead.
 */
function text(name, guildId = null) {
  const e = emojis.get(name);
  if (!e || (guildId && e.guildId !== guildId)) return FALLBACK[name] || '';
  return `<${e.animated ? 'a' : ''}:${name}:${e.id}>`;
}

/** For message.react(): the custom emoji, or `fallback` / the Unicode fallback. */
function react(name, fallback, guildId = null) {
  const e = emojis.get(name);
  return e && (!guildId || e.guildId === guildId) ? text(name) : (fallback || FALLBACK[name]);
}

/** A sticker id the bot may send in `guildId` (guild stickers only work in their own server). */
function sticker(name, guildId) {
  const s = stickers.get(name);
  return s && (!guildId || s.guildId === guildId) ? s.id : null;
}

function setForTest(name, value, kind = 'emoji') { (kind === 'sticker' ? stickers : emojis).set(name, value); }
function resetForTest() { emojis.clear(); stickers.clear(); }

module.exports = { load, has, text, react, sticker, FALLBACK, setForTest, resetForTest };
