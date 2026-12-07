'use strict';

/**
 * Staff hear when something time-bound in the facts runs out (a promotion, a notice like "payments
 * paused"): the bot already stops mentioning it on its own, but the FAQ, announcements and events
 * written by hand may still say it. Each ended item is reported once.
 */

const db = require('../db/sqlite');
const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
let timer = null;

/** Items whose `until` passed in the last 3 days and that staff weren't told about yet. */
function ended(now = Date.now(), f = require('../knowledge/facts').getFacts()) {
  return (f.currentPromotions || [])
    .filter(p => p && typeof p === 'object' && Number.isFinite(Date.parse(p.until)) && Date.parse(p.until) <= now && now - Date.parse(p.until) < 3 * 86400e3)
    .filter(p => !db.kvGet(`facts_ended_${Date.parse(p.until)}_${clip(p.text, 40)}`));
}

async function tick(client, { now = Date.now(), facts } = {}) {
  const list = ended(now, facts);
  if (!list.length) return 0;
  const ch = await client.channels.fetch(require('./releaseRadar').staffChannelId()).catch(() => null);
  let told = 0;
  for (const p of list) {
    const sent = await ch?.send?.({ content: `⏰ **This ended:** ${clip(p.text, 300)}\n-# I've stopped mentioning it. If the FAQ, a pinned message, an announcement or a Discord event still says it, update or remove it there.`, allowedMentions: { parse: [] } }).then(() => true).catch(() => false);
    // Remembered only once staff were told: a failed send is tried again on the next tick (it stays "ended" for 3 days).
    if (sent) { db.kvSet(`facts_ended_${Date.parse(p.until)}_${clip(p.text, 40)}`, now); told += 1; }
  }
  return told;
}

function start(client) {
  if (timer || process.env.PERCHBOT_LIVE_TEST === '1') return;
  timer = setInterval(() => tick(client).catch(e => console.warn('[FACTS]', e.message)), 30 * 60000);
  timer.unref?.();
}

module.exports = { ended, tick, start };
