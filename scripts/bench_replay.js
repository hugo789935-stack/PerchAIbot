'use strict';

/**
 * Replays real member questions from ai_answers through the current AI settings (on a copy of the DB)
 * and flags answers that break house rules or look off next to the answer the bot gave back then.
 *
 *   node scripts/bench_replay.js [--n 20] [--show] [--judge]   (--judge: a model flags facts that contradict the old answer)      (or BENCH_SCRIPT=scripts/bench_replay.js scripts/bench_remote.sh --n 20)
 *
 * Questions that came with a picture are left out (the picture isn't stored).
 * Flags: em dash, a ping, a markdown table, no source line on a docs answer, much shorter than before,
 * "I'm not sure", an error status, slow (> 12 s).
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const args = process.argv.slice(2);
const opt = (name, dflt = '') => { const i = args.indexOf(`--${name}`); return i >= 0 ? (args[i + 1] || '') : dflt; };
const APP = fs.existsSync('/app/src/ai/router.js') ? '/app' : path.resolve(__dirname, '..');
process.env.PERCHBOT_LIVE_TEST = '1';
// --set KEY=VALUE (repeatable): try a setting without changing .env
args.forEach((a, i) => { if (a === '--set' && /^[A-Z0-9_]+=/.test(args[i + 1] || '')) { const [k, ...v] = args[i + 1].split('='); process.env[k] = v.join('='); } });
const live = process.env.DB_PATH || path.join(APP, 'data', 'perch.db');
const copy = path.join(os.tmpdir(), `perch-replay-${process.pid}.db`);
if (fs.existsSync(live)) fs.copyFileSync(live, copy);
process.env.DB_PATH = copy;

const N = Math.max(1, Math.min(60, Number(opt('n', '20')) || 20));
const show = args.includes('--show');

(async () => {
  const db = require(path.join(APP, 'src', 'db', 'sqlite'));
  require(path.join(APP, 'src', 'config')).answerCache = { enabled: false };
  const router = require(path.join(APP, 'src', 'ai', 'router'));
  const seen = new Set();
  const rows = db.getDb().prepare(`SELECT query, answer, model, intent FROM ai_answers
    WHERE status IN ('ok') AND provider NOT IN ('cache', 'none') AND length(query) BETWEEN 8 AND 600
      AND COALESCE(intent, '') NOT IN ('vision')
    ORDER BY created_at DESC LIMIT 400`).all()
    .map(r => ({ ...r, q: String(r.query).replace(/<@!?\d+>/g, '').trim() }))
    .filter(r => r.q.length >= 8 && !seen.has(r.q.toLowerCase()) && seen.add(r.q.toLowerCase()))
    .slice(Number(opt('offset', '0')) || 0, (Number(opt('offset', '0')) || 0) + N);
  const flagsAll = {};
  const judged = [];
  let total = 0;
  for (const [i, r] of rows.entries()) {
    // These runs share the bot's NVIDIA (~40 requests a minute) and OpenRouter (50 a day) quotas: pace them.
    if (i) await new Promise(res => setTimeout(res, Number(opt('pace', '3000')) || 0));
    const t = Date.now();
    let out;
    try { out = await router.answerQuestion({ prompt: r.q, userId: 'replay', channelId: '' }); } catch (e) { out = { status: 'error', answer: String(e.message) }; }
    const ms = Date.now() - t;
    total += ms;
    // What members would actually see (the formatter fixes dashes, tables, wrappers).
    const fmt = require(path.join(APP, 'src', 'bot', 'formatter'));
    const a = String(fmt.formatAnswerText ? fmt.formatAnswerText(out) : (out.answer || ''));
    const flags = [];
    if (/—/.test(a)) flags.push('em-dash');
    if (/<@[!&]?\d+>/.test(a)) flags.push('ping');
    if (/^\s*\|.+\|\s*$/m.test(a) && /^\s*\|?\s*:?-{3,}/m.test(a)) flags.push('table');
    if ((out.tools || []).some(x => /search_docs|get_doc_page/.test(x.name || x)) && !/-# Source/i.test(a) && a.length > 300) flags.push('no-source');
    // Short banter ("how fast are u") is meant to get a one-liner: not a regression.
    if (r.answer && r.q.split(/\s+/).length > 5 && a.length < String(r.answer).length * 0.35 && a.length < 400) flags.push('much-shorter');
    if (/not sure|i don't know|couldn't find/i.test(a)) flags.push('unsure');
    if (out.status && !['ok', 'cached'].includes(out.status)) flags.push(`status:${out.status}`);
    if (ms > 12000) flags.push('slow');
    // --judge: another model checks the new answer against the one the bot gave back then (facts only).
    if (args.includes('--judge') && r.answer && a.length > 40) {
      const gemini = require(path.join(APP, 'src', 'ai', 'gemini'));
      try {
        const j = await gemini.generateJson(gemini.backgroundModels(), {
          system: 'You compare two answers a Discord support bot gave to the same question about Perch AI (an AI coding tool). The OLD answer was checked by people back then. Say whether the NEW answer contradicts the OLD one on any fact (prices, limits, plan names, model names, commands, steps, dates). Style, length and extra correct detail do not matter. Things that changed over time (promotions, new models) are not contradictions if the NEW answer is plausible.',
          parts: [{ text: `QUESTION: ${r.q}\n\nOLD ANSWER:\n${String(r.answer).slice(0, 2500)}\n\nNEW ANSWER:\n${a.slice(0, 2500)}` }],
          schema: { type: 'object', properties: { contradicts: { type: 'boolean' }, problem: { type: 'string', description: 'the contradicting fact in one sentence, or empty' } }, required: ['contradicts', 'problem'] },
          temperature: 0, maxOutputTokens: 300
        }, { timeoutMs: 30000 });
        if (j.data?.contradicts) { flags.push('contradicts-old'); judged.push(`${r.q.slice(0, 60)}: ${String(j.data.problem || '').slice(0, 200)}`); }
      } catch (e) { /* judge unavailable */ }
    }
    for (const f of flags) flagsAll[f] = (flagsAll[f] || 0) + 1;
    console.log(`${(ms / 1000).toFixed(1).padStart(5)}s ${flags.length ? `[${flags.join(',')}]` : '[ok]'.padEnd(6)} ${r.q.slice(0, 70).replace(/\s+/g, ' ')}  (${String(out.model || '').split('/').pop()}, was ${String(r.model || '').split('/').pop()})`);
    if (show || flags.length) console.log(`${a.split('\n').slice(0, show ? 40 : 12).map(l => `      | ${l}`).join('\n')}\n`);
  }
  if (judged.length) console.log(`\nContradictions found by the judge:\n${judged.map(x => `  - ${x}`).join('\n')}`);
  console.log(`\n${rows.length} questions, ${(total / 1000).toFixed(0)}s total, ${(total / rows.length / 1000).toFixed(1)}s average. Flags: ${JSON.stringify(flagsAll)}`);
  try { fs.unlinkSync(copy); } catch (e) { /* gone */ }
  process.exit(0);
})();
