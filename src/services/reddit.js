'use strict';

/**
 * PerchBot on Reddit. Every few minutes it reads the new posts in the configured subreddits and the
 * bot account's inbox (u/ mentions and replies to its comments), asks the same AI as on Discord, and:
 *   - mode "draft" (the default): posts the answer to the staff channel on Discord as a numbered draft;
 *     an owner sends it with `reddit send 3`, rewrites it with `reddit edit 3 <text>` or drops it;
 *   - mode "live": comments on Reddit directly (still capped per hour) and logs it to the staff channel.
 * New posts go through the same "should I step in?" check as unprompted Discord answers, so only real
 * Perch AI questions get an answer; a mention or a reply to the bot is always answered.
 *
 * Credentials (.env): REDDIT_CLIENT_ID, REDDIT_CLIENT_SECRET and either REDDIT_REFRESH_TOKEN (from
 * scripts/reddit_auth.js, works for accounts made with "Continue with Google") or REDDIT_USERNAME +
 * REDDIT_PASSWORD (a "script" app on an account with a password and no 2FA).
 * config.reddit: { enabled, mode, subreddits, everyMinutes, delayMinutes, maxRepliesPerHour, ... }.
 */

const config = require('../config');
const db = require('../db/sqlite');

const cfg = () => config.reddit || {};
const VERSION = '1.0';
let timer = null;
let token = null; // { value, until }
let me = '';

const env = (k) => String(process.env[k] || '').trim();
function configured() {
  return Boolean(env('REDDIT_CLIENT_ID') && (env('REDDIT_REFRESH_TOKEN') || (env('REDDIT_USERNAME') && env('REDDIT_PASSWORD'))));
}
const userAgent = () => env('REDDIT_USER_AGENT') || `nodejs:perchbot:${VERSION} (by /u/${env('REDDIT_USERNAME') || me || 'perchbot'})`;
const subreddits = () => (cfg().subreddits || []).map(s => String(s).replace(/^\/?r\//i, '').trim()).filter(Boolean);
const mode = () => {
  const saved = db.kvGet('reddit_mode', null);
  return ['draft', 'live', 'off'].includes(saved) ? saved : (cfg().mode === 'live' ? 'live' : 'draft');
};
const setMode = (m) => db.kvSet('reddit_mode', m);

// -----------------------------------------------------------------------------
// Reddit API
// -----------------------------------------------------------------------------

async function accessToken(fetchImpl = fetch, now = Date.now()) {
  if (token && token.until > now + 60000) return token.value;
  const refresh = env('REDDIT_REFRESH_TOKEN');
  const body = new URLSearchParams(refresh
    ? { grant_type: 'refresh_token', refresh_token: refresh }
    : { grant_type: 'password', username: env('REDDIT_USERNAME'), password: env('REDDIT_PASSWORD') });
  const r = await fetchImpl('https://www.reddit.com/api/v1/access_token', {
    method: 'POST',
    headers: { authorization: `Basic ${Buffer.from(`${env('REDDIT_CLIENT_ID')}:${env('REDDIT_CLIENT_SECRET')}`).toString('base64')}`, 'content-type': 'application/x-www-form-urlencoded', 'user-agent': userAgent() },
    body: body.toString(),
    signal: AbortSignal.timeout(15000)
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.access_token) throw new Error(`Reddit sign-in failed (${r.status}${d.error ? `: ${d.error}` : ''})`);
  token = { value: d.access_token, until: now + Number(d.expires_in || 3600) * 1000 };
  return token.value;
}

// A nearly used-up quota pauses the calls that come after it, never the one that already went through
// (a comment that was posted must still be marked as answered, or it is posted again next pass).
let pausedUntil = 0;

async function api(path, { method = 'GET', form = null, fetchImpl = fetch } = {}) {
  if (Date.now() < pausedUntil) throw new Error('Reddit rate limit almost used up, waiting for the next run');
  const t = await accessToken(fetchImpl);
  const r = await fetchImpl(`https://oauth.reddit.com${path}`, {
    method,
    headers: { authorization: `Bearer ${t}`, 'user-agent': userAgent(), ...(form ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) },
    body: form ? new URLSearchParams(form).toString() : undefined,
    signal: AbortSignal.timeout(20000)
  });
  if (r.status === 401) token = null;
  // Reddit allows ~100 requests a minute per app; it says how many are left.
  const raw = r.headers?.get?.('x-ratelimit-remaining');
  const left = raw == null || raw === '' ? NaN : Number(raw);
  if (Number.isFinite(left) && left < 5) {
    const reset = Number(r.headers?.get?.('x-ratelimit-reset'));
    pausedUntil = Date.now() + (Number.isFinite(reset) && reset > 0 ? Math.min(reset, 900) : 60) * 1000;
  }
  const d = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`Reddit ${method} ${path.split('?')[0]} failed (${r.status})`);
  return d;
}

async function whoAmI(fetchImpl = fetch) {
  if (!me) me = String((await api('/api/v1/me', { fetchImpl }))?.name || '');
  return me;
}

/** Comments a reply under a post (t3_…) or comment (t1_…). Returns the new comment's permalink. */
async function comment(thingId, text, fetchImpl = fetch) {
  const d = await api('/api/comment', { method: 'POST', form: { api_type: 'json', thing_id: thingId, text }, fetchImpl });
  const errors = d?.json?.errors || [];
  if (errors.length) throw new Error(`Reddit refused the comment: ${errors.map(e => (Array.isArray(e) ? e.slice(0, 2).join(' ') : String(e))).join('; ')}`);
  const c = d?.json?.data?.things?.[0]?.data || {};
  return c.permalink ? `https://www.reddit.com${c.permalink}` : '';
}

// -----------------------------------------------------------------------------
// Text
// -----------------------------------------------------------------------------

const clip = (s, n) => { const t = String(s ?? '').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const isList = (l) => /^\s*([-*+]|\d+[.)])\s/.test(l);

/** A Discord-shaped answer as Reddit markdown, with the footer. */
function toReddit(answer, { footer = true } = {}) {
  // Code (blocks and inline) is kept exactly as written: "a || b" in code is not a spoiler.
  const code = [];
  let t = String(answer || '').replace(/```[\s\S]*?```|`[^`\n]+`/g, (m) => { code.push(m); return `\u0000${code.length - 1}\u0000`; })
    .replace(/<a?:\w+:\d+>/g, '')                                  // custom emojis
    .replace(/<@[!&]?\d+>/g, '').replace(/<#\d+>/g, 'the Perch AI Discord')
    .replace(/<t:(\d+)(:\w)?>/g, (m, s) => new Date(Number(s) * 1000).toISOString().slice(0, 10))
    .replace(/<(https?:\/\/[^\s>]+)>/g, '$1')                      // <links> (Discord's no-preview form)
    .replace(/\|\|([^|]+)\|\|/g, '>!$1!<')                         // spoilers
    .replace(/^-#\s*/gm, '')                                       // Discord subtext lines
    .replace(/\s+—\s+/g, ', ').replace(/—/g, '-')
    .replace(/\u0000(\d+)\u0000/g, (m, i) => code[Number(i)]);
  // Old Reddit joins single line breaks: keep them as breaks, and give lists a blank line before them.
  const lines = t.split('\n');
  const out = [];
  let fence = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].replace(/\s+$/, '');
    if (/^```/.test(l)) fence = !fence;
    const next = lines[i + 1];
    if (fence || /^```/.test(l) || !l || next === undefined || !next.trim()) { out.push(l); continue; }
    if (isList(next) && !isList(l)) { out.push(l, ''); continue; }
    out.push(isList(l) && isList(next) ? l : `${l}  `);
  }
  t = out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!footer) return clip(t, 9500);
  const invite = require('../knowledge/facts').getFacts()?.support?.discordInvite || 'https://discord.gg/FHZy8kbEpE';
  const foot = cfg().footer || `*I'm PerchBot, the Perch AI community's AI assistant (not staff), so double-check anything important. More help in the [Perch AI Discord](${invite}).*`;
  return `${clip(t, 9500)}\n\n---\n${foot}`;
}

// -----------------------------------------------------------------------------
// Drafts, caps and memory of what was done
// -----------------------------------------------------------------------------

const drafts = () => db.kvGet('reddit_drafts', []) || [];
const saveDrafts = (list) => db.kvSet('reddit_drafts', list.slice(-50));
const replied = () => new Set(db.kvGet('reddit_replied', []) || []);
function markReplied(id) { const s = [...replied(), id]; db.kvSet('reddit_replied', s.slice(-1000)); }
const handledIds = () => new Set(db.kvGet('reddit_handled', []) || []);
function markHandled(ids) { db.kvSet('reddit_handled', [...handledIds(), ...ids].slice(-2000)); }

/** Live comments in the last hour stay under maxRepliesPerHour (and 2 an hour per Reddit user). */
function underCap(author = '', now = Date.now()) {
  const log = (db.kvGet('reddit_sent', []) || []).filter(x => now - x.at < 3600e3);
  if (log.length >= Math.max(1, Number(cfg().maxRepliesPerHour || 6))) return false;
  return !author || log.filter(x => x.author === author).length < 2;
}
function noteSent(author, now = Date.now()) {
  const log = (db.kvGet('reddit_sent', []) || []).filter(x => now - x.at < 3600e3);
  db.kvSet('reddit_sent', [...log, { author, at: now }]);
}

async function staffSay(client, content) {
  const id = cfg().staffChannelId || require('./releaseRadar').staffChannelId();
  const ch = client && id ? await client.channels.fetch(id).catch(() => null) : null;
  if (!ch?.send) return null;
  const { splitMessage } = require('../bot/formatter');
  let first = null;
  for (const part of splitMessage(content, { maxLength: 1900 })) {
    const m = await ch.send({ content: part, allowedMentions: { parse: [] } }).catch(() => null);
    first = first || m;
  }
  return first;
}

// -----------------------------------------------------------------------------
// One run
// -----------------------------------------------------------------------------

const SKIP_AUTHORS = /^(automoderator|\[deleted\])$/i;

/** New posts in a subreddit that are worth a look (oldest first). The first run only marks them seen. */
async function newPosts(sub, { fetchImpl = fetch, now = Date.now() } = {}) {
  const d = await api(`/r/${encodeURIComponent(sub)}/new?limit=25&raw_json=1`, { fetchImpl });
  const posts = (d?.data?.children || []).map(c => c.data).filter(Boolean);
  const key = `reddit_seen_${sub.toLowerCase()}`;
  const seen = db.kvGet(key, null);
  if (seen === null) { db.kvSet(key, posts.map(p => p.name)); return []; }
  const seenSet = new Set(seen);
  const delay = Math.max(0, Number(cfg().delayMinutes ?? 5)) * 60000;
  const fresh = posts.filter(p => !seenSet.has(p.name) && now - Number(p.created_utc || 0) * 1000 >= delay);
  if (fresh.length) db.kvSet(key, [...seen, ...fresh.map(p => p.name)].slice(-500));
  return fresh.reverse().filter(p => !p.locked && !p.archived && !p.stickied && !p.removed_by_category && !p.distinguished
    && !SKIP_AUTHORS.test(p.author || '') && String(p.author || '').toLowerCase() !== me.toLowerCase());
}

/** What others already said under a post (for "nobody answered yet"). */
async function commentsOf(post, fetchImpl = fetch) {
  if (!Number(post.num_comments)) return '';
  const d = await api(`/comments/${post.id}?limit=15&depth=1&raw_json=1`, { fetchImpl }).catch(() => null);
  const list = (d?.[1]?.data?.children || []).map(c => c.data).filter(c => c?.body && !SKIP_AUTHORS.test(c.author || ''));
  return list.map(c => `u/${c.author}: ${clip(c.body, 300)}`).join('\n').slice(0, 2500);
}

/** Answers one thing (a post or an inbox comment): a draft on Discord, or a live comment. */
async function respond(client, item, { answer, fetchImpl = fetch, now = Date.now() } = {}) {
  if (replied().has(item.thingId)) return { done: false, reason: 'already answered' };
  const ask = answer || ((p) => require('../ai/router').answerQuestion(p));
  const result = await ask({
    prompt: item.prompt,
    userId: `reddit:${item.author}`,
    authorName: `u/${item.author}`,
    channelId: `reddit:${item.sub}`,
    trigger: 'reddit',
    platform: 'reddit',
    ...(item.auto ? { auto: { after: item.after || '' } } : {})
  });
  if (!result || result.skipped || !String(result.answer || '').trim() || result.status === 'error') return { done: false, reason: result?.skipReason || 'no answer' };
  const text = toReddit(result.answer);
  const where = `r/${item.sub} · u/${item.author}`;
  if (mode() === 'live' && underCap(item.author, now)) {
    const link = await comment(item.thingId, text, fetchImpl);
    markReplied(item.thingId);
    noteSent(item.author, now);
    db.recordBotEvent({ type: 'reddit_reply', title: `Reddit reply · ${where}`.slice(0, 200), details: { thingId: item.thingId, link } });
    await staffSay(client, `💬 **Replied on Reddit** · ${where}\n**${clip(item.title, 150)}** <${item.url}>\n${link ? `My comment: <${link}>` : ''}`);
    return { done: true, live: true, link };
  }
  const list = drafts();
  const n = (db.kvGet('reddit_draft_n', 0) || 0) + 1;
  db.kvSet('reddit_draft_n', n);
  list.push({ n, thingId: item.thingId, sub: item.sub, author: item.author, title: clip(item.title, 200), url: item.url, text, at: now });
  saveDrafts(list);
  const why = mode() === 'live' ? ' (hourly cap reached, so it waits here)' : '';
  await staffSay(client, `📝 **Reddit draft #${n}**${why} · ${where}\n**${clip(item.title, 150)}** <${item.url}>\n${clip(item.question, 400).split('\n').map(l => `> ${l}`).join('\n')}\n\n**Answer:**\n${clip(text, 1300)}\n\n-# Owners: \`reddit send ${n}\` · \`reddit edit ${n} <your text>\` · \`reddit drop ${n}\``);
  return { done: true, draft: n };
}

// One Reddit job at a time: a pass that runs long is not started again on top of itself, and an owner's
// "reddit send" waits for the pass in flight (both could answer the same comment).
let lock = Promise.resolve();
let passing = false;
const serial = (fn) => { const p = lock.then(fn, fn); lock = p.catch(() => {}); return p; };

async function runOnce(client, deps = {}) {
  if (passing) return { posts: 0, inbox: 0, skipped: 'a pass is already running' };
  passing = true;
  try { return await serial(() => runPass(client, deps)); } finally { passing = false; }
}

async function runPass(client, deps = {}) {
  if (!configured() || mode() === 'off') return { posts: 0, inbox: 0 };
  const fetchImpl = deps.fetchImpl || fetch;
  const now = deps.now || Date.now();
  await whoAmI(fetchImpl);
  const subs = subreddits();
  const allowed = new Set(subs.map(s => s.toLowerCase()));
  let posts = 0;
  let inbox = 0;
  if (cfg().answerPosts !== false) {
    for (const sub of subs) {
      for (const p of await newPosts(sub, { fetchImpl, now })) {
        const question = `${p.title}\n\n${p.selftext || ''}`.trim();
        if (question.length < 8) continue;
        const after = await commentsOf(p, fetchImpl);
        const r = await respond(client, { thingId: p.name, sub, author: p.author, title: p.title, url: `https://www.reddit.com${p.permalink}`, question, prompt: clip(question, 4000), auto: true, after }, { ...deps, fetchImpl, now }).catch((e) => ({ done: false, reason: e.message }));
        if (r.done) posts += 1;
        else if (r.reason && !/answer|skip|already/i.test(r.reason)) console.warn('[REDDIT]', r.reason);
      }
    }
  }
  if (cfg().answerMentions !== false) {
    const d = await api('/message/unread?limit=25&raw_json=1', { fetchImpl });
    const items = (d?.data?.children || []).filter(c => c.kind === 't1').map(c => c.data);
    const done = [];
    const handled = handledIds();
    for (const m of items) {
      done.push(m.name);
      if (handled.has(m.name) || SKIP_AUTHORS.test(m.author || '') || String(m.author || '').toLowerCase() === me.toLowerCase()) continue;
      if (!['username_mention', 'comment_reply', 'post_reply'].includes(m.type)) continue;
      if (!cfg().answerMentionsAnywhere && !allowed.has(String(m.subreddit || '').toLowerCase())) continue;
      const body = String(m.body || '').replace(new RegExp(`/?u/${me}\\b`, 'ig'), '').trim();
      if (body.length < 3) continue;
      const prompt = `${m.link_title ? `(On the Reddit post "${clip(m.link_title, 200)}")\n` : ''}${clip(body, 3000)}`;
      const r = await respond(client, { thingId: m.name, sub: m.subreddit, author: m.author, title: m.link_title || 'a comment', url: `https://www.reddit.com${m.context || ''}`, question: body, prompt }, { ...deps, fetchImpl, now }).catch((e) => ({ done: false, reason: e.message }));
      if (r.done) inbox += 1;
    }
    if (done.length) {
      markHandled(done);
      await api('/api/read_message', { method: 'POST', form: { id: done.join(',') }, fetchImpl }).catch(() => null);
    }
  }
  return { posts, inbox };
}

// -----------------------------------------------------------------------------
// Owner commands: "reddit", "reddit send 3", "reddit edit 3 text", "reddit drop 3", "reddit live|draft|off"
// -----------------------------------------------------------------------------

const COMMAND = /^reddit(\s+(status|estado))?\s*[?!.]*$|^reddit\s+(send|env[ií]a|post|publica|drop|skip|descarta|borra|edit|edita|live|draft|drafts|borradores|off|pause|pausa|on|resume|reanuda)\b/i;

function parseCommand(text) {
  const t = String(text || '').trim();
  if (!COMMAND.test(t)) return null;
  const word = (t.match(/^reddit\s+(\S+)/i) || [])[1]?.toLowerCase() || 'status';
  const n = Number((t.match(/^reddit\s+\S+\s+#?(\d+)/i) || [])[1]) || 0;
  if (/^(send|env[ií]a|post|publica)$/.test(word)) return { action: 'send', n };
  if (/^(drop|skip|descarta|borra)$/.test(word)) return { action: 'drop', n };
  if (/^(edit|edita)$/.test(word)) return { action: 'edit', n, text: t.replace(/^reddit\s+\S+\s+#?\d+\s*[:,-]?\s*/i, '').trim() };
  if (/^(live|on|resume|reanuda)$/.test(word)) return { action: 'mode', mode: 'live' };
  if (/^(draft|drafts|borradores)$/.test(word)) return { action: 'mode', mode: 'draft' };
  if (/^(off|pause|pausa)$/.test(word)) return { action: 'mode', mode: 'off' };
  return { action: 'status' };
}

function statusText() {
  const subs = subreddits();
  const pending = drafts();
  const lines = [`**Reddit** · ${configured() ? `signed in as ${me ? `u/${me}` : 'the bot account'}` : 'not set up yet (REDDIT_CLIENT_ID, REDDIT_CLIENT_SECRET and REDDIT_REFRESH_TOKEN in .env)'}`,
    `- Mode: **${mode()}**${mode() === 'draft' ? ' (answers come here first, nothing is posted until an owner sends it)' : mode() === 'live' ? ` (comments directly, at most ${cfg().maxRepliesPerHour || 6} an hour)` : ' (paused)'}`,
    `- Watching: ${subs.length ? subs.map(s => `r/${s}`).join(', ') : 'no subreddit yet (config.reddit.subreddits)'}${cfg().answerMentions !== false ? ' + mentions of the bot' : ''}`,
    `- Drafts waiting: ${pending.length ? pending.slice(-10).map(d => `#${d.n} (r/${d.sub}, ${clip(d.title, 40)})`).join(', ') : 'none'}`];
  return lines.join('\n');
}

/** Runs an owner's "reddit …" message. Returns the reply text, or null when it isn't a Reddit command. */
async function command(text, opts = {}) {
  const cmd = parseCommand(text);
  if (!cmd) return null;
  return ['send', 'edit'].includes(cmd.action) ? serial(() => runCommand(cmd, opts)) : runCommand(cmd, opts);
}

async function runCommand(cmd, { fetchImpl = fetch } = {}) {
  if (cmd.action === 'status') return statusText();
  if (cmd.action === 'mode') {
    setMode(cmd.mode);
    return cmd.mode === 'live' ? `✅ Reddit is **live**: I comment directly (at most ${cfg().maxRepliesPerHour || 6} an hour) and log each one here.`
      : cmd.mode === 'draft' ? '✅ Reddit is in **draft** mode: answers come to the staff channel and wait for `reddit send N`.'
        : '⏸️ Reddit is **paused**: I stop reading and answering until `reddit draft` or `reddit live`.';
  }
  const list = drafts();
  const d = list.find(x => x.n === cmd.n);
  if (!cmd.n || !d) return cmd.n ? `There's no Reddit draft #${cmd.n} waiting.` : 'Which draft? e.g. `reddit send 3`.';
  if (cmd.action === 'drop') { saveDrafts(list.filter(x => x !== d)); return `🗑️ Dropped Reddit draft #${d.n}.`; }
  if (!configured()) return 'Reddit is not set up yet, so I can\'t post.';
  if (replied().has(d.thingId)) { saveDrafts(list.filter(x => x !== d)); return `I already answered that one, so draft #${d.n} is gone.`; }
  const body = cmd.action === 'edit' ? (cmd.text ? toReddit(cmd.text) : '') : d.text;
  if (!body) return 'What should it say? e.g. `reddit edit 3 Pro is $10 a month during Early Access.`';
  const link = await comment(d.thingId, body, fetchImpl);
  markReplied(d.thingId);
  saveDrafts(list.filter(x => x !== d));
  db.recordBotEvent({ type: 'reddit_reply', title: `Reddit reply (draft #${d.n}) · r/${d.sub}`.slice(0, 200), details: { thingId: d.thingId, link, edited: cmd.action === 'edit' } });
  return `✅ Posted on Reddit${link ? `: <${link}>` : '.'}`;
}

function start(client) {
  if (timer || cfg().enabled === false || process.env.PERCHBOT_LIVE_TEST === '1') return;
  if (!configured()) return;
  const every = Math.max(2, Number(cfg().everyMinutes || 3)) * 60000;
  let failing = 0;
  const run = () => runOnce(client).then(() => { if (failing) console.log(`[REDDIT] back after ${failing} failed run(s)`); failing = 0; }).catch((e) => {
    if (!failing) console.warn('[REDDIT]', e.message);
    failing += 1;
  });
  setTimeout(run, 60000).unref?.();
  timer = setInterval(run, every);
  timer.unref?.();
}

function resetForTest() { token = null; me = ''; pausedUntil = 0; if (timer) clearInterval(timer); timer = null; }

module.exports = { start, runOnce, command, parseCommand, statusText, toReddit, configured, mode, comment, accessToken, resetForTest };
