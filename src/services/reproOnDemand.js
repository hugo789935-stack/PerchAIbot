'use strict';

/**
 * Repro checks staff ask for in their own words, from any channel: "@PerchBot try perchai-cli 2.4.142 and
 * see whether it opens to the welcome screen, compare with 2.4.141", "open chat.perchai.app signed in and
 * check Settings → Memory", "run the release checks on the newest CLI", "try ticket #46 on Windows".
 * The run_repro tool starts one in the background (they take minutes); the result is posted as a reply to
 * the message that asked (in a public channel only a one-line summary there, the details go to the staff
 * side), and on the ticket's staff card when it's about one. Staff and the bot's owners only. The agents
 * keep their own limits: no secrets typed, no billing or sign-out pages, at most 2 chat messages signed in.
 */

const config = require('../config');
const db = require('../db/sqlite');

const TARGETS = ['cli', 'desktop', 'web', 'windows', 'macos', 'release_checks', 'auto'];
const ALIASES = {
  tui: 'cli', perch_cli: 'cli', perchai_cli: 'cli', terminal_cli: 'cli',
  app: 'desktop', perch_terminal: 'desktop', terminal: 'desktop', desktop_app: 'desktop', linux: 'desktop',
  browser: 'web', chat: 'web', website: 'web', web_app: 'web', perch_ai_web: 'web',
  win: 'windows', windows_11: 'windows', mac: 'macos', mac_os: 'macos', osx: 'macos',
  release: 'release_checks', radar: 'release_checks', release_radar: 'release_checks', smoke: 'release_checks', smoke_test: 'release_checks',
  all: 'auto', full: 'auto', everything: 'auto'
};
const MAX_RUNNING = 2;
const PER_USER_HOUR = 8;
const VERSION = /^\d+\.\d+\.\d+(?:-[\w.]+)?$/;
const PERCH_URL = /^https:\/\/([a-z0-9-]+\.)*perchai\.app(\/|$)/i;

const running = new Map();
const recent = [];
const runsBy = new Map();
let seq = 0;

const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const mdSafe = (s, n) => clip(s, n).replace(/[`*_~|<>@]/g, '');
const asInt = (v, d, min, max) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : d; };
const kTokens = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n || 0));
const osLabel = (os) => (os === 'macos' ? 'macOS' : 'Windows');

/** The tool's arguments, checked: { target, instructions, version, compareWith, … } or { error }. */
function normalize(args = {}) {
  const raw = String(args.target || 'auto').toLowerCase().trim().replace(/[\s-]+/g, '_');
  const target = ALIASES[raw] || raw;
  if (!TARGETS.includes(target)) return { error: `Unknown target "${clip(args.target, 30)}". Use one of: ${TARGETS.join(', ')}.` };
  const ticket = asInt(String(args.ticket ?? '').replace(/^#/, ''), 0, 0, 1e6) || null;
  const instructions = clip(args.instructions, 1500);
  if (!instructions && target !== 'release_checks' && !ticket) return { error: 'Say what to check (instructions): the steps to follow and what should or shouldn\'t happen.' };
  const ver = (v) => { const s = String(v ?? '').trim().replace(/^v/i, ''); return VERSION.test(s) ? s : ''; };
  const version = ver(args.version);
  if (args.version && !/^latest$/i.test(String(args.version).trim()) && !version) return { error: `"${clip(args.version, 30)}" isn't a version like 2.4.142.` };
  const compareWith = ver(args.compare_with);
  let url = String(args.url || '').trim();
  if (url && url.startsWith('/')) url = `https://chat.perchai.app${url}`;
  if (url && !PERCH_URL.test(url)) return { error: 'The app agent only opens perchai.app pages (for example https://chat.perchai.app/ or a path like "/settings").' };
  const size = String(args.terminal_size || '').match(/^(\d{2,3})\s*x\s*(\d{2})$/i);
  const surface = /cli|terminal app|tui/i.test(String(args.surface || '')) ? 'cli' : /desktop|app/i.test(String(args.surface || '')) ? 'desktop' : '';
  return {
    target,
    instructions,
    version,
    compareWith: compareWith && compareWith !== version ? compareWith : '',
    signedIn: args.signed_in === true || /^(true|yes)$/i.test(String(args.signed_in || '')),
    signedOutOnly: args.signed_in === false || /^(false|no)$/i.test(String(args.signed_in ?? '')),
    url,
    ticket,
    node: [22, 24, 26].includes(Number(args.node)) ? Number(args.node) : 22,
    cols: size ? asInt(size[1], 120, 40, 220) : 120,
    rows: size ? asInt(size[2], 35, 15, 60) : 35,
    surface: surface || (target === 'release_checks' ? 'cli' : 'desktop'),
    maxSteps: asInt(args.max_steps, 16, 3, 20)
  };
}

/** One line for staff: what will run. */
function describe(job) {
  const v = job.version ? `perchai-cli ${job.version}` : 'the newest perchai-cli';
  const cmp = job.compareWith ? ` and ${job.compareWith}` : '';
  const account = job.signedIn ? 'signed in with the test account' : 'signed out';
  switch (job.target) {
    case 'cli': return `the CLI agent on ${v}${cmp} (Linux, Node ${job.node}, ${job.cols}x${job.rows}, ${account})`;
    case 'desktop': return `the app agent in Perch Terminal (Linux build, ${account})`;
    case 'web': return `the app agent in Perch AI Web (${job.url ? clip(job.url, 60) : 'chat.perchai.app'}, ${account})`;
    case 'windows': case 'macos': return job.surface === 'cli' ? `${v} installed and started on a real ${osLabel(job.target)} machine` : `the app agent in Perch Terminal on a real ${osLabel(job.target)} machine (signed out)`;
    case 'release_checks': return job.surface === 'desktop' ? 'the release checks on the newest Perch Terminal build' : `the release checks on ${v}${job.compareWith ? `, compared with ${job.compareWith}` : ''}`;
    default: return 'every check that fits the request (links, sites, CLI, terminal app, desktop app, web, Windows/macOS)';
  }
}

const eta = (job) => ({ cli: '3 to 8 minutes', desktop: '3 to 8 minutes', web: '2 to 5 minutes', windows: '5 to 15 minutes', macos: '5 to 15 minutes', release_checks: '5 to 12 minutes', auto: '3 to 15 minutes' }[job.target]);

/** What the agents read: the staff's request (as the steps), and the ticket when there is one. */
function inputFor(job, report) {
  const title = report ? (report.analysis?.headline || report.title || `Ticket #${report.id}`) : `Staff check: ${clip(job.instructions, 90)}`;
  const content = [
    job.instructions ? `A Perch AI staff member asks for this check. Follow it as the steps, and judge the result by what it says should or shouldn't happen:\n${job.instructions}` : '',
    report ? `THE TICKET (#${report.id}, ${report.category || 'report'}):\n${clip(`${report.title || ''}\n${report.content || ''}`, 1500)}` : ''
  ].filter(Boolean).join('\n\n');
  return { title, content, extra: '', url: job.url || null };
}

/** Up to 8 files and ~18 MB per Discord message, videos first. */
function fitFiles(files, max = 8) {
  const sorted = (files || []).filter(f => f?.attachment).slice().sort((a, b) => String(b.name).endsWith('.mp4') - String(a.name).endsWith('.mp4'));
  // A file that doesn't fit is skipped, and the smaller ones after it still go.
  let total = 0;
  return sorted.filter((f) => { const n = f.attachment?.length || 0; if (total + n > 18 * 1024 * 1024) return false; total += n; return true; }).slice(0, max);
}

const VERDICT = { reproduced: 'the problem shows', not_reproduced: 'works as expected', needs_account: 'needs the test account', unclear: 'unclear', error: 'did not finish' };
const usageLine = (u) => (u?.calls ? ` · AI: ${u.calls} call${u.calls === 1 ? '' : 's'}, ${kTokens((u.input || 0) + (u.output || 0))} tokens` : '');

/**
 * Runs it and returns { verdict, lines, files, followUps: [Promise<{ content, files }>] }.
 * deps: { runner, remote, ai, repro, tuiAgent, agent, radar } (tests swap them).
 */
async function execute(job, report, deps = {}) {
  const runner = deps.runner || require('./reproRunner');
  const remote = deps.remote || require('./reproRemote');
  const ai = deps.ai || require('../ai/gemini');
  const repro = deps.repro || require('./repro');
  const input = inputFor(job, report);
  const usage = { calls: 0, input: 0, output: 0 };
  const models = repro.aiModels();
  const lines = [], files = [], followUps = [];
  const verdicts = [];
  const resolveCli = async () => {
    const info = await repro.npmInfo();
    if (job.version && !info.versions.has(job.version)) throw new Error(`perchai-cli ${job.version} isn't on npm (the newest is ${info.latest})`);
    const cmp = job.compareWith && info.versions.has(job.compareWith) ? job.compareWith : '';
    if (job.compareWith && !cmp) lines.push(`-# perchai-cli ${mdSafe(job.compareWith, 20)} isn't on npm, so only one version was tested.`);
    return { versions: [job.version || info.latest, ...(cmp ? [cmp] : [])], latest: info.latest };
  };

  if (job.target === 'cli') {
    const { versions } = await resolveCli();
    const tui = deps.tuiAgent || require('./reproTuiAgent');
    // As for a help post, the agent's "reproduced" only counts when replaying its keys shows it too.
    const corroborate = repro.corroborateAgent || require('./repro').corroborateAgent;
    const box = runner.status?.() || {};
    const runs = await Promise.all(versions.map(v => tui.runTuiAgent(input, { runner, ai, models, version: v, node: job.node, cols: job.cols, rows: job.rows, usage, signedIn: job.signedIn, maxSteps: job.maxSteps })
      .catch(e => ({ lines: [`⚠️ CLI agent on ${v}: ${mdSafe(e.message, 120)}`], files: [], verdict: 'error' }))
      .then(async (r) => {
        const c = await corroborate(input, r, { runner, ai, version: v, box, usage, signedIn: job.signedIn, p: { nodeMajor: job.node } });
        return { ...r, lines: [...(r.lines || []), ...c.lines], files: [...(r.files || []), ...c.files] };
      })));
    runs.forEach((r, i) => {
      if (versions.length > 1) lines.push(`**perchai-cli ${versions[i]}** · ${VERDICT[r.verdict] || r.verdict}`);
      lines.push(...(r.lines || []));
      files.push(...(r.files || []).map(f => ({ ...f, name: versions.length > 1 ? `${versions[i]}-${f.name}` : f.name })));
      verdicts.push(r.verdict || 'unclear');
    });
    return { verdict: verdicts.includes('reproduced') ? 'reproduced' : verdicts[0], lines, files, usage, followUps };
  }

  if (job.target === 'desktop' || job.target === 'web') {
    const agent = deps.agent || require('./reproAgent');
    const run = (signedIn) => agent.runAppAgent(input, { target: job.target, runner, ai, models, usage, signedIn, maxSteps: job.maxSteps })
      .catch(e => ({ lines: [`⚠️ App agent: ${mdSafe(e.message, 120)}`], files: [], verdict: 'error' }));
    let r = await run(job.signedIn);
    // Staff asked for this check: stopped at the sign-in screen, it tries again with the test account.
    if (!job.signedIn && !job.signedOutOnly && r.verdict === 'needs_account') {
      lines.push(...(r.lines || []), '-# Signed out it needs an account, so I tried again with the test account.');
      files.push(...(r.files || []));
      r = await run(true);
    }
    lines.push(...(r.lines || []));
    files.push(...(r.files || []));
    return { verdict: r.verdict || 'unclear', lines, files, usage, followUps };
  }

  if (job.target === 'windows' || job.target === 'macos') {
    if (job.surface === 'cli') {
      const { versions } = await resolveCli();
      const runs = [];
      for (const v of versions.slice(0, 2)) {
        const r = await remote.run(job.target, { cli: { version: v } });
        runs.push({ v, r, part: repro.remoteLines(r) });
      }
      let anyRepro = false, anyError = false;
      for (const { v, r, part } of runs) {
        if (runs.length > 1) lines.push(`**perchai-cli ${v}**`);
        lines.push(...part.lines);
        files.push(...(r.files || []).slice(0, 4).map(f => ({ attachment: f.data, name: `${job.target === 'windows' ? 'win' : 'mac'}-${f.name}` })));
        if (part.reproduced.length) anyRepro = true;
        if (!r.ok) anyError = true;
      }
      if (anyRepro) return { verdict: 'reproduced', lines, files, usage, followUps };
      if (anyError) return { verdict: 'error', lines, files, usage, followUps };
      // Nothing failed, but the request's steps were never followed there: only install and start were checked,
      // which only rules out a report about installing or starting.
      const installish = repro.startVerdict ? repro.startVerdict('not_reproduced', input) === 'not_reproduced' : false;
      if (installish) return { verdict: 'not_reproduced', lines, files, usage, followUps };
      lines.push(`-# On ${osLabel(job.target)} this only checks that it installs and starts; the steps in the request were not run there.`);
      return { verdict: 'unclear', lines, files, usage, followUps };
    }
    const agent = deps.agent || require('./reproAgent');
    const r = await agent.runAppAgent({ ...input, url: null }, { target: 'desktop', remote: true, where: `Perch Terminal on ${osLabel(job.target)}`, runner: { session: () => remote.session(job.target) }, ai, models, usage, maxSteps: job.maxSteps })
      .catch(e => ({ lines: [`⚠️ App agent on ${osLabel(job.target)}: ${mdSafe(e.message, 120)}`], files: [], verdict: 'error' }));
    lines.push(...(r.lines || []));
    files.push(...(r.files || []));
    return { verdict: r.verdict || 'unclear', lines, files, usage, followUps };
  }

  if (job.target === 'release_checks') {
    const radar = deps.radar || require('./releaseRadar');
    if (job.surface === 'desktop') {
      const r = await radar.desktopSuite({ runner });
      const d = radar.diff(r.checks, db.kvGet('radar_desktop_last')?.checks || null);
      const shots = [...d.broke, ...d.fresh].map(c => c.shot).filter(s => s && r.files.has(s)).slice(0, 4).map(s => ({ attachment: r.files.get(s), name: `radar-${s}` }));
      return { verdict: r.checks.every(c => c.ok) ? 'not_reproduced' : 'reproduced', text: radar.format({ name: `Perch Terminal ${r.version || 'newest build'}`, prevName: null, checks: r.checks, d }), lines, files: shots, usage, followUps };
    }
    const { versions } = await resolveCli();
    const [v, prev] = versions;
    const now = await radar.cliSuite(v, { runner, remote, windows: true, narrow: true });
    let before = null;
    if (prev) before = db.kvGet(radar.storeKey('cli', prev))?.checks || (await radar.cliSuite(prev, { runner, remote, windows: false, signedIn: false, narrow: true })).checks;
    const d = radar.diff(now.checks, before);
    const shots = [...d.broke, ...d.fresh].map(c => c.shot).filter(s => s && now.files.has(s)).slice(0, 4).map(s => ({ attachment: now.files.get(s), name: `radar-${s}` }));
    return { verdict: now.checks.every(c => c.ok) ? 'not_reproduced' : 'reproduced', text: radar.format({ name: `perchai-cli ${v}`, prevName: prev ? `perchai-cli ${prev}` : null, checks: now.checks, d }), lines, files: shots, usage, followUps };
  }

  // auto: every check that fits, as for a help post, with the request as the report.
  const result = await repro.runChecks({ ...input, ...(job.version ? { version: job.version } : {}), ...(job.signedIn ? { signedIn: true } : {}) });
  if (!result.ran) return { verdict: 'unclear', lines: ['Nothing in the request matched a check I can run. Name the product (CLI, Perch Terminal, Perch AI Web), the version and the steps, or pick a target.'], files: [], usage: result.usage, followUps };
  if (result.remote) followUps.push(result.remote.then(rr => (rr ? { content: repro.formatRemote(rr), files: rr.files || [] } : null)));
  if (result.remoteAgent) followUps.push(result.remoteAgent.then(ag => (ag?.lines?.length ? { content: `${ag.lines.join('\n')}${usageLine(ag.usage)}`, files: (ag.files || []).slice(0, 4) } : null)));
  if (result.bisect) followUps.push(result.bisect.then(b => { const l = b && !b.error ? repro.bisectLines(b) : []; return l.length ? { content: l.join('\n'), files: [] } : null; }));
  const oc = repro.outcome(result);
  const verdict = oc === 'reproduced' ? 'reproduced' : oc === 'not_reproduced' ? 'not_reproduced' : oc === 'needs_account' ? 'needs_account' : 'unclear';
  return { verdict, text: repro.format(result), lines: [], files: result.files || [], usage: result.usage, followUps };
}

/** Where the result goes: { channelId, messageId, summaryOnly }. A public channel only gets a summary. */
function destination(ctx, report, deps = {}) {
  // Full detail only where members can't read along: staff-only channels. A channel that is neither
  // public nor staff-only (a customer's private thread, a role-gated one) gets the public treatment.
  const staffOnly = deps.isStaffOnly ? deps.isStaffOnly(ctx.channelId)
    : deps.isPublic ? !deps.isPublic(ctx.channelId)
    : require('../tools').isStaffOnlyChannel(ctx.channelId);
  const open = !staffOnly;
  const staffChannel = deps.staffChannel ?? require('./releaseRadar').staffChannelId();
  const cardThread = report?.triage_message_id || '';
  return {
    here: ctx.channelId ? { channelId: ctx.channelId, messageId: ctx.messageId || '', summaryOnly: open } : null,
    // The ticket's card gets the full result (unless that's where they asked); with no ticket, a public
    // request's details go to the staff channel.
    card: report?.triage_channel_id && ctx.channelId !== cardThread ? report : null,
    staff: open && !report?.triage_channel_id && staffChannel && staffChannel !== ctx.channelId ? staffChannel : ''
  };
}

async function send(client, channelId, { content, files = [], replyTo = '' }) {
  const ch = channelId ? await client?.channels?.fetch(channelId).catch(() => null) : null;
  if (!ch?.send) return null;
  const { splitMessage } = require('../bot/formatter');
  let first = null;
  for (const [i, chunk] of splitMessage(content).entries()) {
    const m = await ch.send({
      content: chunk,
      allowedMentions: { parse: [], repliedUser: true },
      ...(i === 0 && files.length ? { files } : {}),
      ...(i === 0 && replyTo ? { reply: { messageReference: replyTo, failIfNotExists: false } } : {})
    }).catch(err => { console.warn('[REPRO] on-request result send failed:', err.message); return null; });
    first = first || m;
  }
  return first;
}

/** Posts a result (or a follow-up) everywhere it belongs. */
async function deliver(client, dest, { content, files = [], summary = '' }, deps = {}) {
  const fit = fitFiles(files);
  if (dest.here) await send(client, dest.here.channelId, dest.here.summaryOnly ? { content: summary || clip(content, 300), replyTo: dest.here.messageId } : { content, files: fit, replyTo: dest.here.messageId });
  if (dest.card) await (deps.postUpdate || require('./forumTriage').postUpdate)(client, dest.card, content, { files: fitFiles(files, 4) });
  if (dest.staff) await send(client, dest.staff, { content, files: fit });
}

/**
 * The run_repro tool. ctx: { staff, owner, userId, authorName, channelId, messageId }. Returns at once
 * with what was started; deps.wait (tests) waits for the run and its posts.
 */
async function start(args = {}, ctx = {}, deps = {}) {
  if (!ctx.staff && !ctx.owner) return { ok: false, refused: true, error: 'Only Perch AI staff and the bot\'s owners can start repro checks. Members\' bug posts in the help forum are checked automatically.' };
  if (config.helpForum?.repro?.enabled === false || (process.env.PERCHBOT_NO_REPRO === '1' && !deps.runner)) return { ok: false, error: 'Repro checks are turned off on this copy of the bot.' };
  const job = normalize(args);
  if (job.error) return { ok: false, error: job.error };
  const runner = deps.runner || require('./reproRunner');
  const remote = deps.remote || require('./reproRemote');
  const ai = deps.ai || require('../ai/gemini');
  const box = runner.status?.();
  const boxJobs = box?.jobs || [];
  const needsAi = ['cli', 'desktop', 'web'].includes(job.target) || (['windows', 'macos'].includes(job.target) && job.surface !== 'cli');
  if (['cli', 'desktop', 'web', 'release_checks'].includes(job.target) && !box) return { ok: false, error: 'The repro sandbox isn\'t running right now (it restarts with each deploy), so nothing can be tested. Try again in a few minutes.' };
  if (job.target === 'cli' && !boxJobs.includes('tui')) return { ok: false, error: 'This sandbox can\'t run the CLI\'s terminal screen (no tui job).' };
  if (['desktop', 'web'].includes(job.target) && !boxJobs.includes('app')) return { ok: false, error: 'This sandbox can\'t run the app agent (no app job).' };
  if (['windows', 'macos'].includes(job.target) && !remote.available?.()) return { ok: false, error: 'The real Windows/macOS machines (GitHub) aren\'t set up on this bot.' };
  if (needsAi && !(config.ai?.enabled !== false && ai.isConfigured?.())) return { ok: false, error: 'No AI model is available for the test agents right now.' };
  if (running.size >= MAX_RUNNING) return { ok: false, busy: true, error: `${running.size} checks are already running (${[...running.values()].map(r => r.what).join('; ')}). Try again when one finishes.` };
  const uid = String(ctx.userId || 'anon');
  const mine = (runsBy.get(uid) || []).filter(t => Date.now() - t < 3600e3);
  if (!ctx.owner && mine.length >= PER_USER_HOUR) return { ok: false, busy: true, error: `That's ${mine.length} checks in the last hour: try again later.` };
  const report = job.ticket ? db.getForumReport(job.ticket) : null;
  if (job.ticket && !report) return { ok: false, error: `There is no ticket #${job.ticket}.` };
  runsBy.set(uid, [...mine, Date.now()]);

  const id = ++seq;
  const what = describe(job);
  const who = clip(ctx.authorName || 'staff', 40);
  const client = deps.client || require('../bot/client').getClient();
  const dest = destination(ctx, report, deps);
  const started = Date.now();
  running.set(id, { id, what, by: who, target: job.target, startedAt: started });
  // Survives a restart: whoever asked is told it was cut short (services/reproInflight.js).
  const flight = (deps.inflight || require('./reproInflight')).add({ kind: 'request', what, by: who, dest: { here: dest.here, cardId: dest.card?.id || null, staff: dest.staff || '' } });
  console.log(`[REPRO] on request #${id} by ${who}: ${what}${report ? ` (ticket #${report.id})` : ''}`);
  const head = `🔁 **Check on request** · ${what}${report ? ` · ticket **#${report.id}**` : ''} · asked by **${mdSafe(who, 40)}**`;

  const run = (async () => {
    let out;
    try {
      out = await execute(job, report, { ...deps, runner, remote, ai });
    } catch (e) {
      out = { verdict: 'error', lines: [`⚠️ It didn't finish: ${mdSafe(e.message, 200)}`], files: [], usage: null, followUps: [] };
    }
    const mins = Math.max(1, Math.round((Date.now() - started) / 60000));
    const body = out.text || out.lines.join('\n');
    const content = `${head}\n${out.text ? `${out.lines.length ? `${out.lines.join('\n')}\n` : ''}${body}` : body}\n-# ${mins} min${usageLine(out.usage)} · staff request${job.instructions ? `: "${mdSafe(job.instructions, 140)}"` : ''}`;
    const summary = `🔁 Check done (${VERDICT[out.verdict] || out.verdict}): ${what}. The details are ${dest.card ? `on ticket #${report.id}'s staff card` : 'in the staff channel'}.`;
    await deliver(client, dest, { content, files: out.files || [], summary }, deps);
    recent.push({ id, what, by: who, verdict: out.verdict, minutes: mins, at: new Date().toISOString() });
    if (recent.length > 10) recent.shift();
    console.log(`[REPRO] on request #${id}: ${out.verdict} in ${mins} min${usageLine(out.usage)}`);
    // Windows/macOS runs and the version bisect of an "auto" check come later, each as its own post.
    await Promise.all((out.followUps || []).map(p => p.then(f => (f ? deliver(client, dest, { content: `${head}\n${f.content}`, files: f.files || [], summary: `🔁 Follow-up for the check above: ${clip(f.content.split('\n')[0], 160)}` }, deps) : null))
      .catch(err => console.warn('[REPRO] on-request follow-up failed:', err.message))));
    return out;
  })().catch(err => console.warn('[REPRO] on-request run failed:', err.message)).finally(() => { running.delete(id); (deps.inflight || require('./reproInflight')).done(flight); });
  if (deps.wait) await run;

  return {
    ok: true,
    started: true,
    id,
    what,
    eta: eta(job),
    results_posted: [dest.here ? (dest.here.summaryOnly ? 'a short summary here' : 'here, as a reply to this message') : '', dest.card ? `ticket #${report.id}'s staff card` : '', dest.staff ? 'the staff channel' : ''].filter(Boolean).join(' and '),
    note: 'It is running in the background now. Tell them in 1-3 lines that it started, what it will do and where and roughly when the result will be posted. Don\'t invent results.'
  };
}

/** The repro_status tool: what can run right now, what is running, the last results. */
function status(deps = {}) {
  const runner = deps.runner || require('./reproRunner');
  const remote = deps.remote || require('./reproRemote');
  const box = runner.status?.();
  let session = null;
  try { session = (deps.agent || require('./reproAgent')).sessionInfo(); } catch (e) { session = null; }
  return {
    ok: true,
    sandbox: box
      ? { running: true, can_run: (box.jobs || []).map(j => ({ cli: 'CLI install/--help/status', tui: 'CLI terminal screen (agent and replays)', ask: 'CLI signed in (chat, tool calls, skills)', desktop: 'Perch Terminal Linux build', web: 'web pages with screenshots', app: 'app agent (Perch Terminal and Perch AI Web)' }[j] || j)), node_versions: Object.keys(box.nodes || {}), parallel: box.parallel || null, busy_now: (box.busy || []).length, desktop_build: box.desktop || null }
      : { running: false, note: 'The sandbox restarts with each deploy; it comes back within minutes.' },
    real_machines: remote.available?.() ? ['Windows', 'macOS'] : [],
    test_account_web: session ? { signed_in: true, saved: session.savedAt, refreshed: session.refreshedAt } : { signed_in: false, how: 'the owner runs scripts/perch_web_login.sh start once from the Mac' },
    checks_running: [...running.values()].map(r => ({ id: r.id, what: r.what, by: r.by, minutes: Math.round((Date.now() - r.startedAt) / 60000) })),
    recent_checks: recent.slice(-5),
    targets: 'cli (CLI agent on any npm version, compare two versions), desktop (Perch Terminal Linux), web (Perch AI Web), windows / macos (real machines: the desktop app agent, or surface=cli for install and start), release_checks (the release radar suite on a version), auto (every check that fits)'
  };
}

function _reset() { running.clear(); recent.length = 0; runsBy.clear(); seq = 0; }

module.exports = { start, status, normalize, describe, destination, execute, inputFor, TARGETS, _reset };
