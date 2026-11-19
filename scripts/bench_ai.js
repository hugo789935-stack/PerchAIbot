'use strict';

/**
 * Times real AI answers (the same answerQuestion a Discord message goes through) per model, on a
 * throwaway copy of the database, and shows where the time went (each model or embeddings call).
 * Nothing is posted to Discord and the live database is not touched.
 *
 *   node scripts/bench_ai.js                                    # current settings, default questions
 *   node scripts/bench_ai.js --models nvidia:nvidia/nemotron-3.5-lightning-30b-a3b,openrouter:nvidia/nemotron-3.5-super-vl:free
 *   node scripts/bench_ai.js --q "Is Perch open source?|How do I install the CLI?" --answers
 *   node scripts/bench_ai.js --q "What does this show?" --image public/assets/pro-models.png   (vision path)
 *
 * On the server: docker cp scripts/bench_ai.js perchbot:/tmp/ && docker exec perchbot node /tmp/bench_ai.js
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const args = process.argv.slice(2);
const opt = (name, dflt = '') => { const i = args.indexOf(`--${name}`); return i >= 0 ? (args[i + 1] || '') : dflt; };
const flag = (name) => args.includes(`--${name}`);

const APP = fs.existsSync('/app/src/ai/router.js') ? '/app' : path.resolve(__dirname, '..');
require(path.join(APP, 'node_modules', 'dotenv')).config({ path: path.join(APP, '.env') });
process.env.PERCHBOT_LIVE_TEST = '1';
// --set KEY=VALUE (repeatable): try a setting without changing .env, e.g. --set NVIDIA_THINKING=off
args.forEach((a, i) => { if (a === '--set' && /^[A-Z0-9_]+=/.test(args[i + 1] || '')) { const [k, ...v] = args[i + 1].split('='); process.env[k] = v.join('='); } });

// A copy of the database, so benchmark answers never land in the real stats.
const live = process.env.DB_PATH || path.join(APP, 'data', 'perch.db');
const copy = path.join(os.tmpdir(), `perch-bench-${process.pid}.db`);
if (fs.existsSync(live)) fs.copyFileSync(live, copy);
process.env.DB_PATH = copy;

const QUESTIONS = (opt('q') || [
  'How much does Pro cost and what models does it include?',
  'How do I install the Perch CLI on Windows?',
  'I get Direct API access is not included on every message, what do I do?',
  'Is Perch open source?',
  'hi'
].join('|')).split('|').map(s => s.trim()).filter(Boolean);
const MODELS = (opt('models') || '').split(',').map(s => s.trim()).filter(Boolean);
const showAnswers = flag('answers');

const t0 = Date.now();
const calls = [];
const realFetch = global.fetch;
global.fetch = async (url, o) => {
  const start = Date.now();
  try { return await realFetch(url, o); } finally {
    const u = String(url);
    if (!/discord\.com/.test(u)) calls.push({ what: /embeddings/.test(u) ? 'embeddings' : /chat\/completions|generateContent/.test(u) ? 'model' : 'other', ms: Date.now() - start });
  }
};

function freshRouter() {
  for (const k of Object.keys(require.cache)) if (k.includes(`${path.sep}src${path.sep}`)) delete require.cache[k];
  const config = require(path.join(APP, 'src', 'config'));
  config.answerCache = { enabled: false };
  return require(path.join(APP, 'src', 'ai', 'router'));
}

async function run(label) {
  const router = freshRouter();
  // --status: run one round of Perch's status checks first, so "is Perch down?" has live data.
  if (flag('status')) await require(path.join(APP, 'src', 'services', 'statusWatch')).checkNow(null).catch(() => {});
  const rows = [];
  const history = [];
  for (const q of QUESTIONS) {
    calls.length = 0;
    // These runs share the bot's NVIDIA (~40 requests a minute) and OpenRouter (50 a day) quotas: pace them.
    if (rows.length) await new Promise(r => setTimeout(r, Number(opt('pace', '2000')) || 0));
    const start = Date.now();
    let r;
    const image = opt('image');
    const media = image ? [{ mimeType: image.endsWith('.jpg') || image.endsWith('.jpeg') ? 'image/jpeg' : 'image/png', data: fs.readFileSync(path.isAbsolute(image) ? image : path.join(APP, image)).toString('base64') }] : [];
    // --chain: each question sees the earlier ones and their answers as channel history (follow-ups).
    const conversationHistory = flag('chain') ? history.slice(-10) : undefined;
    // --auto: the unprompted path (nobody answered within a minute): it should answer Perch questions and skip the rest.
    const auto = flag('auto') ? { after: '' } : undefined;
    try { r = await router.answerQuestion({ prompt: q, userId: 'bench', channelId: '', mediaAttachments: media, conversationHistory, authorName: flag('chain') ? 'Sam' : undefined, auto, trigger: auto ? 'auto_unanswered' : flag('forum') ? 'forum_followup' : undefined, isForum: flag('forum'), ...(flag('reddit') ? { platform: 'reddit', trigger: 'reddit' } : {}) }); if (flag('reddit') && r?.answer) r.answer = require(require('path').join(APP, 'src', 'services', 'reddit')).toReddit(r.answer); } catch (e) { r = { status: `error: ${e.message}` }; }
    const ms = Date.now() - start;
    if (flag('chain')) history.push({ role: 'user', author: 'Sam', content: q }, { role: 'model', content: r.answer || '' });
    const model = calls.filter(c => c.what === 'model');
    const emb = calls.filter(c => c.what === 'embeddings');
    rows.push({ q, ms, r, model, emb });
    const tools = (r.tools || []).map(x => x.name || x).join('+') || '-';
    console.log(`  ${(ms / 1000).toFixed(1).padStart(5)}s  ${String(r.status || '').padEnd(8)} ${q.slice(0, 48).padEnd(48)}  model calls ${model.length} (${model.map(c => (c.ms / 1000).toFixed(1)).join(', ')}s)${emb.length ? `  embeddings ${emb.map(c => (c.ms / 1000).toFixed(1)).join(', ')}s` : ''}  tools ${tools}  in ${r.usage?.input || 0} tok  → ${r.model || "?"}`);
    if (showAnswers && r.answer) console.log(`${r.answer.split('\n').map(l => `      | ${l}`).join('\n')}\n`);
  }
  const total = rows.reduce((s, x) => s + x.ms, 0);
  const sorted = rows.map(x => x.ms).sort((a, b) => a - b);
  console.log(`  ${label}: median ${(sorted[Math.floor(sorted.length / 2)] / 1000).toFixed(1)}s, slowest ${(sorted[sorted.length - 1] / 1000).toFixed(1)}s, total ${(total / 1000).toFixed(1)}s\n`);
}

(async () => {
  if (!MODELS.length) {
    console.log(`Current settings (AI_FREE_ORDER=${process.env.AI_FREE_ORDER || 'default'}, NVIDIA_MODELS=${process.env.NVIDIA_MODELS || 'default'})`);
    await run('current settings');
  }
  for (const m of MODELS) {
    const [prov, ...rest] = m.split(':');
    const model = rest.join(':');
    process.env.AI_FREE_ORDER = prov;
    process.env[`${prov.toUpperCase()}_MODELS`] = model;
    console.log(`${m}`);
    await run(m);
  }
  try { fs.unlinkSync(copy); } catch (e) { /* gone */ }
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  process.exit(0);
})();
