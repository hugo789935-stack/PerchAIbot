'use strict';

/**
 * Runs the forum triage analysis (category, severity, area, what's missing) on sample posts with the
 * current AI settings, on a copy of the database. Nothing is posted. Use with scripts/bench_remote.sh
 * via BENCH_SCRIPT=scripts/bench_triage.js, or inside the container.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const APP = fs.existsSync('/app/src/ai/router.js') ? '/app' : path.resolve(__dirname, '..');
process.env.PERCHBOT_LIVE_TEST = '1';
const argv = process.argv.slice(2);
argv.forEach((a, i) => { if (a === '--set' && /^[A-Z0-9_]+=/.test(argv[i + 1] || '')) { const [k, ...v] = argv[i + 1].split('='); process.env[k] = v.join('='); } });
const live = process.env.DB_PATH || path.join(APP, 'data', 'perch.db');
const copy = path.join(os.tmpdir(), `perch-triage-${process.pid}.db`);
if (fs.existsSync(live)) fs.copyFileSync(live, copy);
process.env.DB_PATH = copy;

const POSTS = [
  { title: 'CLI crashes on start', content: 'After updating to 2.4.137 perch exits immediately with "TypeError: Cannot read properties of undefined (reading \'model\')". Windows 11, Node 22.5.' },
  { title: 'Please add dark mode to the web app', content: 'It would be great to have a dark theme on perchai.app, my eyes hurt at night.' },
  { title: 'Charged twice', content: 'I paid for Pro yesterday and see two charges of $10 on my card. Still shows Starter.' },
  { title: 'how do i use claude code in perch', content: 'title says it' },
  { title: 'it doesnt work', content: 'nothing works help' },
  { title: 'No puedo iniciar sesión en la app de escritorio', content: 'Le doy a iniciar sesión con Google y se abre una ventana negra que se cierra. Windows 11, versión 2.5.8.' },
  { title: 'O CLI trava ao abrir', content: 'Depois de atualizar, o perch fica travado na tela inicial e não responde. macOS 15.' }
];

(async () => {
  const triage = require(path.join(APP, 'src', 'services', 'forumTriage'));
  for (const p of POSTS) {
    const t = Date.now();
    let a;
    try { a = await triage.analyzePost(p); } catch (e) { a = { error: e.message }; }
    const r = a?.analysis || a || {};
    console.log(`${((Date.now() - t) / 1000).toFixed(1).padStart(5)}s  ${p.title.slice(0, 36).padEnd(36)} → ${r.category || '?'}/${r.severity || '?'}/${r.area || '?'}  model=${a?.model || '?'}  missing=${JSON.stringify(r.missing_info || []).slice(0, 120)}${a?.error ? `  ERROR ${a.error}` : ''}`);
    // --replies: the first message the member would see in their post.
    if (argv.includes('--replies') && a?.analysis) console.log(triage.threadAck({ id: 99, title: p.title, content: p.content }, a.analysis, { authorName: 'Sam' }).split('\n').map(l => `      | ${l}`).join('\n') + '\n');
  }
  // The auto-reply gate (messages that don't mention the bot).
  const router = require(path.join(APP, 'src', 'ai', 'router'));
  const GATE = [
    ['how do I add my own API key in perch?', true],
    ['anyone playing the new zelda tonight?', false],
    ['@sam did you fix your laptop?', false],
    ['does the pro plan include claude opus?', true],
    ['lol', false]
  ];
  console.log('\nauto-reply gate');
  for (const [msg, want] of GATE) {
    const t = Date.now();
    const g = await router.shouldStepIn(msg).catch(e => ({ reply: null, reason: e.message }));
    console.log(`${((Date.now() - t) / 1000).toFixed(1).padStart(5)}s  ${g.reply === want ? 'ok  ' : 'MISS'} reply=${g.reply} (wanted ${want})  ${msg}  · ${String(g.reason || '').slice(0, 80)}`);
  }
  // Member profiles: relearn up to 3 active members on the DB copy (only sizes are printed, never the text).
  const db = require(path.join(APP, 'src', 'db', 'sqlite'));
  const mm = require(path.join(APP, 'src', 'services', 'memberMemory'));
  const authors = db.activeAuthors(Date.now() - 30 * 86400e3, 8, 3);
  for (const a of authors) {
    db.getDb().prepare('DELETE FROM member_profiles WHERE user_id = ?').run(a.author_id);
    const t = Date.now();
    const s = await mm.learnOne(a, { minNew: 8, isPublic: () => true }).catch(e => `ERROR ${e.message}`);
    console.log(`${((Date.now() - t) / 1000).toFixed(1).padStart(5)}s  profile: ${s == null ? 'none' : typeof s === 'string' && s.startsWith('ERROR') ? s : `${String(s).split('\n').length} lines, ${String(s).length} chars`}`);
  }

  // --draft N: the staff "Draft reply" for report #N (on the DB copy; nothing is posted).
  const di = argv.indexOf('--draft');
  if (di >= 0) {
    const rep = db.getForumReport(Number(argv[di + 1]));
    if (rep) {
      const t = Date.now();
      const out = await router.answerQuestion({ prompt: require(path.join(APP, 'src', 'services', 'replyDraft')).promptFor(rep), userId: 'staff-draft-bench', channelId: rep.thread_id, guildId: rep.guild_id, isForum: true, trigger: 'staff_draft' });
      console.log(`\nstaff draft for #${rep.id} (${((Date.now() - t) / 1000).toFixed(1)}s, ${out.model}):\n${String(out.answer || '').replace(/\n*-# .*$/gm, '').trim().split('\n').map(l => `      | ${l}`).join('\n')}`);
    }
  }

  // Mood watch: cancel / frustration alerts for staff (fake message and channel, nothing is sent).
  const mood = require(path.join(APP, 'src', 'services', 'moodWatch'));
  const MOODS = [
    ["I'm cancelling my Pro subscription, this thing is useless and support never answers", true],
    ['lol the CLI just roasted my code, love it', false],
    ['Cursor is so frustrating today, nothing works there', false]
  ];
  console.log('\nmood watch');
  for (const [i, [text, want]] of MOODS.entries()) {
    const sent = [];
    const msg = { content: text, author: { id: `mood-${i}` }, member: { displayName: 'Sam' }, channelId: 'c1', guild: null, channel: {} };
    const t = Date.now();
    await mood.checkFrustration(msg, { channel: { send: async (p) => { sent.push(p); return { id: 'x' }; } } }).catch(e => sent.push({ content: `ERROR ${e.message}` }));
    const alerted = sent.length > 0 && !/^ERROR/.test(sent[0].content || '');
    console.log(`${((Date.now() - t) / 1000).toFixed(1).padStart(5)}s  ${alerted === want ? 'ok  ' : 'MISS'} alert=${alerted} (wanted ${want})  ${text.slice(0, 60)}${alerted ? `  · ${String(sent[0].content || '').split('\n')[0].slice(0, 70)}` : ''}`);
  }

  // Heated discussions: a fight vs friendly banter, fed message by message into one fake channel each.
  const convs = {
    fight: ['this is garbage and so are you', 'shut up you clearly have no idea', 'you are an idiot, stop posting', 'lmao you are the idiot here', 'I swear mods should ban you', 'go away nobody wants you here', 'you are pathetic honestly', 'cry about it loser'],
    banter: ['LOL this is AMAZING', 'haha you got roasted by the CLI', 'NO WAY it fixed it first try', 'bro this is insane', 'ok that was hilarious', 'GG perch', 'cant stop laughing', 'best update ever lol']
  };
  console.log('\nheated discussions');
  for (const [kind, msgs] of Object.entries(convs)) {
    const sent = [];
    const history = msgs.map((c, i) => ({ content: c, author: { id: `h${i % 3}`, bot: false, username: `user${i % 3}` }, member: { displayName: `user${i % 3}` } }));
    const channel = { name: 'general', messages: { fetch: async () => new Map(history.map((m, i) => [String(i), m])) } };
    let d = null;
    const t = Date.now();
    for (const [i, m] of history.entries()) {
      d = await mood.checkHeated({ ...m, channelId: `heat-${kind}`, channel, url: '', guild: null }, { channel: { send: async (p) => { sent.push(p); } } }).catch(() => null) || d;
    }
    const want = kind === 'fight';
    console.log(`${((Date.now() - t) / 1000).toFixed(1).padStart(5)}s  ${(sent.length > 0) === want ? 'ok  ' : 'MISS'} ${kind}: alert=${sent.length > 0}${d?.summary ? `  · ${String(d.summary).slice(0, 80)}` : ''}`);
  }

  // The automod image check's request shape (vision + JSON) on a safe Perch image.
  const gemini = require(path.join(APP, 'src', 'ai', 'gemini'));
  const config = require(path.join(APP, 'src', 'config'));
  const img = path.join(APP, 'public', 'assets', 'perch_surfaces.jpg');
  if (fs.existsSync(img)) {
    const t = Date.now();
    try {
      const res = await gemini.generateWithFallback([config.ai?.fastModel, ...(config.ai?.fallbackModels || [])].filter(Boolean), {
        contents: [{ role: 'user', parts: [{ text: 'Classify these images posted in a public, all-ages Discord server for an AI product. Return JSON only.' }, { inlineData: { mimeType: 'image/jpeg', data: fs.readFileSync(img).toString('base64') } }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 300, responseMimeType: 'application/json', responseSchema: { type: 'OBJECT', properties: { sexual: { type: 'BOOLEAN' }, gore: { type: 'BOOLEAN' }, scam: { type: 'BOOLEAN' }, confidence: { type: 'NUMBER' }, reason: { type: 'STRING' } }, required: ['sexual', 'gore', 'scam', 'confidence'] } }
      }, { timeoutMs: 25000, hedgeMs: 12000 });
      console.log(`\nautomod image check: ${((Date.now() - t) / 1000).toFixed(1)}s ${res.model}  ${JSON.stringify(gemini.parseJsonReply(res.text || '{}'))}`);
    } catch (e) { console.log(`\nautomod image check FAILED after ${((Date.now() - t) / 1000).toFixed(1)}s: ${e.message}`); }
  }
  try { fs.unlinkSync(copy); } catch (e) { /* gone */ }
  process.exit(0);
})();
