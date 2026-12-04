'use strict';

/**
 * Repro checks that are running, kept in kv (repro_inflight) so a restart doesn't make them vanish:
 * the waiter lives in the bot's memory, and a check takes minutes, so a deploy in the middle used to
 * leave a "Started…" with no result ever. At boot, recover() tells whoever asked that the check was cut
 * short (staff requests: ask again) and runs a help post's automatic check once more.
 */

const db = require('../db/sqlite');

const KEY = 'repro_inflight';
// This process: checks started since the boot are not "cut short" (recover runs a minute in).
const RUN = require('crypto').randomBytes(6).toString('hex');
const list = () => { const l = db.kvGet(KEY, []); return Array.isArray(l) ? l : []; };
let seq = 0;

/** Remember a running check; returns its key for done(). */
function add(entry) {
  const key = `${RUN}-${++seq}`;
  db.kvSet(KEY, [...list(), { ...entry, key, run: RUN, at: Date.now() }].slice(-30));
  return key;
}

function done(key) {
  if (key) db.kvSet(KEY, list().filter(e => e.key !== key));
}

/** At boot: every entry was cut short by the restart. Recent ones (6 h) get a note or a new run. */
async function recover(client, deps = {}) {
  const all = list();
  // Entries older than 6 h are too stale to re-run and dropped up front; every other interrupted entry
  // leaves the list only after it was handled, so a second restart during recovery still finds the rest.
  const stale = (e) => Date.now() - (e.at || 0) >= 6 * 3600e3;
  db.kvSet(KEY, all.filter(e => e.run === RUN || !stale(e)));
  const left = all.filter(e => e.run !== RUN && !stale(e));
  const triage = deps.triage || require('./forumTriage');
  let n = 0;
  for (const e of left) {
    try {
      if (e.kind === 'forum') {
        const report = db.getForumReport(Number(e.reportId));
        if (!report || ['fixed', 'solved', 'shipped', 'not_planned', 'moved'].includes(report.status)) { db.kvSet(KEY, list().filter(x => x.key !== e.key)); continue; } // already closed: nothing to redo, so it leaves the list
        const job = triage.scheduleRepro(client, report, e.signedIn ? { signedIn: true } : {});
        await triage.postUpdate(client, report, job
          ? '-# 🔁 The repro check was cut short by a PerchBot restart: running it again.'
          : '-# ⚠️ The repro check was cut short by a PerchBot restart and can\'t run again right now. Press **Try signed in** or ask PerchBot to test it.').catch(() => {});
      } else if (e.kind === 'request') {
        const text = `⚠️ The check you asked for (${e.what}) was cut short by a PerchBot restart before it finished. Ask again to run it.`;
        const d = e.dest || {};
        const send = async (channelId, replyTo = '') => {
          const ch = channelId ? await client.channels.fetch(channelId).catch(() => null) : null;
          await ch?.send?.({ content: text, allowedMentions: { parse: [] }, ...(replyTo ? { reply: { messageReference: replyTo, failIfNotExists: false } } : {}) }).catch(() => {});
        };
        if (d.here) await send(d.here.channelId, d.here.messageId);
        const card = d.cardId ? db.getForumReport(Number(d.cardId)) : null;
        if (card) await triage.postUpdate(client, card, text).catch(() => {});
        if (d.staff) await send(d.staff);
      }
      n += 1;
    } catch (err) { console.warn('[REPRO] recovering an interrupted check:', err.message); }
    db.kvSet(KEY, list().filter(x => x.key !== e.key));
  }
  if (n) console.log(`[REPRO] ${n} check(s) cut short by the restart: told staff / started again`);
  return n;
}

module.exports = { add, done, list, recover };
