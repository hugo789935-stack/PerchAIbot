#!/usr/bin/env node
'use strict';
/**
 * Live evaluation of the bug-reproduction system: reports whose right answer is known (each one was
 * checked by hand in the sandbox or with curl; see "truth" in scripts/repro_eval_cases.json) go through
 * the real pipeline several times. It measures right and wrong verdicts, how often it can't tell, whether
 * the same report gets the same answer every time, and how long it takes.
 * Run where the bot and its sandbox live:
 *   docker exec perchbot node scripts/repro_eval.js [--repeat 3] [--concurrency 3] [--only id,id] [--out /app/data/eval.json]
 * It posts nothing to Discord and changes no report. The cases follow the live product: re-check the
 * "truth" of a case when a new CLI release or a site change makes it fail.
 * Two banks: repro_eval_cases.json is used while changing the reproducer (its answers shaped the
 * prompts, so it measures fit, not accuracy); repro_eval_heldout.json is never used for tuning: run it
 * once after a change (--cases scripts/repro_eval_heldout.json) and don't adjust prompts to its cases.
 * Remote machines (Windows/macOS) and the version bisect are off here (cost and time).
 * Every run's results go to --out, and with --save also to scripts/repro_eval_results/ for the record.
 */
const fs = require('fs');
const path = require('path');

const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : dflt; };
const root = fs.existsSync(path.join(__dirname, '..', 'src', 'services', 'repro.js')) ? path.join(__dirname, '..') : '/app';
const repro = require(path.join(root, 'src', 'services', 'repro'));
const db = require(path.join(root, 'src', 'db', 'sqlite'));

const numArg = (name, dflt) => {
  const raw = arg(name, String(dflt));
  if (!/^\d+$/.test(String(raw)) || Number(raw) < 1) { console.error(`usage: node scripts/repro_eval.js [--repeat N] [--concurrency N] [--only id,id] [--cases file] [--out file] [--save]\n--${name} must be an integer >= 1, got "${raw}"`); process.exit(2); }
  return Number(raw);
};
const REPEAT = numArg('repeat', 3);
const CONCURRENCY = numArg('concurrency', 3);
const only = arg('only', '') ? new Set(arg('only', '').split(',')) : null;
const casesFile = path.resolve(arg('cases', path.join(__dirname, 'repro_eval_cases.json')));
const outFile = arg('out', '');

/** What the product would say: reproduced, not reproduced, not tested (needs an account), or it couldn't tell. */
function outcome(r) {
  // The product's own rule (repro.outcome, what the headline uses); the copy below is for a build that doesn't have it yet.
  if (typeof repro.outcome === 'function') return repro.outcome(r);
  if ((r.reproduced || []).length) return 'reproduced';
  if (r.needsAccount) return 'needs_account';
  const v = Object.values(r.verdicts || {});
  if (v.includes('not_reproduced')) return 'not_reproduced';
  return 'inconclusive';
}
const grade = (want, got) => (want === 'yes' ? (got === 'reproduced' ? 'right' : got === 'not_reproduced' ? 'wrong' : 'undecided') : (got === 'not_reproduced' ? 'right' : got === 'reproduced' ? 'wrong' : 'undecided'));

(async () => {
  const cases = JSON.parse(fs.readFileSync(casesFile, 'utf8')).filter(c => !only || only.has(c.id)).map((c) => {
    if (!c.report) return c;
    const r = db.getForumReport(c.report);
    if (!r) throw new Error(`case ${c.id}: no report #${c.report} in this database`);
    return { ...c, title: r.title, content: r.content };
  });
  // Round by round, so the same case never runs twice at once.
  const queue = [];
  for (let round = 1; round <= REPEAT; round++) for (const c of cases) queue.push({ c, round });
  const runs = [];
  let next = 0;
  // A case's rounds never overlap: round n+1 of a case starts only after round n of it finished,
  // however many workers run in parallel.
  const inFlight = new Map(); // case id -> promise of its last round
  const worker = async () => {
    while (next < queue.length) {
      const { c, round } = queue[next++];
      const t0 = Date.now();
      let r;
      const prev = inFlight.get(c.id) || Promise.resolve();
      try {
        await prev.catch(() => {});
        let done;
        const mine = new Promise((resolve) => { done = resolve; });
        inFlight.set(c.id, mine);
        try {
          r = await repro.runChecks({ title: c.title, content: c.content, analysis: { area: c.area, category: 'bug' }, noBisect: true }, { remote: { available: () => false } });
        } finally { done(); }
      } catch (e) { r = { reproduced: [], verdicts: { error: 'error' }, lines: [`threw: ${e.message}`], files: [], threw: true }; }
      const got = outcome(r);
      const run = { id: c.id, round, want: c.want, got, grade: grade(c.want, got), verdicts: r.verdicts || {}, secs: Math.round((Date.now() - t0) / 1000), aiCalls: r.usage?.calls || 0, threw: Boolean(r.threw), files: (r.files || []).map(f => f.name).filter(Boolean), lines: (r.lines || []).map(l => String(l).slice(0, 300)) };
      runs.push(run);
      console.log(`${String(runs.length).padStart(3)}/${queue.length} ${run.grade.toUpperCase().padEnd(9)} ${c.id.padEnd(22)} want=${c.want.padEnd(3)} got=${got.padEnd(14)} ${JSON.stringify(run.verdicts)} ${run.secs}s`);
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, worker));

  const pct = (n, d) => (d ? `${Math.round(100 * n / d)}%` : '-');
  const group = (name, list) => {
    const n = list.length;
    const by = (g) => list.filter(x => x.grade === g).length;
    return { group: name, runs: n, right: by('right'), wrong: by('wrong'), undecided: by('undecided'), right_pct: pct(by('right'), n), wrong_pct: pct(by('wrong'), n) };
  };
  const perCase = cases.map((c) => {
    const mine = runs.filter(x => x.id === c.id);
    return { id: c.id, want: c.want, got: mine.map(x => x.got), ran: mine.length, expected: REPEAT,
      // Consistency needs at least two runs to compare; a case that never ran is not "always the same".
      same_every_time: mine.length >= 2 && new Set(mine.map(x => x.got)).size === 1, grades: mine.map(x => x.grade) };
  });
  const notRun = perCase.filter(c => c.ran < c.expected);
  for (const c of notRun) console.error(`NOT RUN ${c.id}: ${c.ran}/${c.expected} runs finished`);
  const secs = runs.map(x => x.secs).sort((a, b) => a - b);
  const summary = {
    at: new Date().toISOString(), cases: cases.length, repeat: REPEAT,
    groups: [group('real bugs (should reproduce)', runs.filter(x => x.want === 'yes')), group('false reports (should not reproduce)', runs.filter(x => x.want === 'no')), group('all', runs)],
    cases_always_right: perCase.filter(c => c.grades.length > 0 && c.grades.every(g => g === 'right')).length,
    cases_ever_wrong: perCase.filter(c => c.grades.includes('wrong')).map(c => c.id),
    cases_same_every_time: `${perCase.filter(c => c.same_every_time).length}/${perCase.length}`,
    cases_that_changed: perCase.filter(c => !c.same_every_time).map(c => `${c.id}: ${c.got.join(' / ')}`),
    seconds: { median: secs[Math.floor(secs.length / 2)] || 0, p90: secs[Math.floor(secs.length * 0.9)] || 0, max: secs[secs.length - 1] || 0 },
    ai_calls_per_run: +(runs.reduce((s, x) => s + x.aiCalls, 0) / Math.max(1, runs.length)).toFixed(1),
    threw: runs.filter(x => x.threw).length
  };
  console.log('\n' + JSON.stringify(summary, null, 1));
  if (outFile) fs.writeFileSync(outFile, JSON.stringify({ summary, perCase, runs }, null, 1));
  if (process.argv.includes('--save')) {
    const dir = path.join(__dirname, 'repro_eval_results');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${summary.at.slice(0, 16).replace(/[:T]/g, '-')}-${path.basename(casesFile, '.json')}.json`);
    fs.writeFileSync(file, JSON.stringify({ summary, perCase, runs }, null, 1));
    console.log(`saved ${file}`);
  }
  process.exit(notRun.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
