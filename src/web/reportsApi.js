'use strict';

/**
 * Read-only API for the Perch team (and their AI agents) to read PerchBot's help-forum reports with
 * everything the bot knows about each one.
 *
 *   GET  /api/v1                     what's here
 *   GET  /api/v1/llms.txt            a plain-text guide for AI agents
 *   GET  /api/v1/reports             list (status, category, area, severity, q, since, limit, offset)
 *   GET  /api/v1/reports/:id         one report in full (?format=md for Markdown)
 *   GET  /api/v1/reports/:id/images  the member's screenshots and the sandbox's screenshots/videos
 *   GET  /api/v1/reports/:id/images/:n  one of them (the bytes, through the bot: no Discord login)
 *   GET  /api/v1/known-issues        open bugs the bot reproduced or that several people have
 *   GET  /api/v1/digest?days=7       a Markdown summary of the period
 *   GET  /api/v1/releases/:version?  what changed in a CLI version (npm, release radar, help posts)
 *   GET  /api/v1/status              Perch's status checks and the bot's own health
 *   POST /mcp                        the same as MCP tools (Streamable HTTP, JSON responses)
 *
 * Auth: an access key from the dashboard (Settings > API access), sent as `Authorization: Bearer
 * pbk_...` or `X-API-Key`, or a dashboard session. Keys are stored hashed, read-only, can be revoked,
 * and each one is limited to 120 requests a minute. Emails and key-like strings in member text are
 * hidden; who is affected is a count, never a list of Discord IDs.
 */

const crypto = require('crypto');
const config = require('../config');
const db = require('../db/sqlite');

const KEYS = 'api_keys';
const CLOSED = ['solved', 'fixed', 'shipped', 'not_planned', 'moved'];
const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const scrub = (t) => String(t ?? '')
  .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '(email hidden)')
  .replace(/\b(sk|pk|ghp|gho|github_pat|xox[bpa]|AIza|nvapi|pbk)[-_][\w-]{10,}\b/g, '(key hidden)');
const hash = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');
const iso = (ms) => (ms ? new Date(Number(ms)).toISOString() : null);

// -----------------------------------------------------------------------------
// Access keys
// -----------------------------------------------------------------------------

const keys = () => { const k = db.kvGet(KEYS, []); return Array.isArray(k) ? k : []; };

/** A new key: the token is returned once and only its hash is kept. */
function createKey(name) {
  const token = `pbk_${crypto.randomBytes(24).toString('base64url')}`;
  const entry = { id: crypto.randomBytes(6).toString('hex'), name: clip(name || 'API key', 60), hash: hash(token), prefix: token.slice(0, 10), created: Date.now(), lastUsed: null, uses: 0 };
  db.kvSet(KEYS, [...keys(), entry].slice(-20));
  return { token, key: publicKey(entry) };
}
const publicKey = (k) => ({ id: k.id, name: k.name, prefix: k.prefix, created: k.created, lastUsed: k.lastUsed, uses: k.uses || 0 });
function listKeys() { return keys().map(publicKey); }
function revokeKey(id) { const before = keys(); db.kvSet(KEYS, before.filter(k => k.id !== id)); return before.length !== keys().length; }

const rate = new Map(); // key id → [timestamps]
function checkKey(req) {
  const h = String(req.headers.authorization || '');
  const token = (h.match(/^Bearer\s+(\S+)/i) || [])[1] || String(req.headers['x-api-key'] || '');
  if (!token.startsWith('pbk_')) return null;
  const want = hash(token);
  const list = keys();
  const k = list.find(x => x.hash.length === want.length && crypto.timingSafeEqual(Buffer.from(x.hash), Buffer.from(want)));
  if (!k) return null;
  // Usage is saved at most once a minute per key.
  if (!k.lastUsed || Date.now() - k.lastUsed > 60000) { k.lastUsed = Date.now(); k.uses = (k.uses || 0) + 1; db.kvSet(KEYS, list); }
  return k;
}

const PER_MINUTE = 120;
/** Counts `n` calls against the key's minute window; false (nothing counted) when that goes over. */
function spend(k, n = 1) {
  if (!k) return true;
  const now = Date.now();
  const r = (rate.get(k.id) || []).filter(t => now - t < 60000);
  if (r.length + n > PER_MINUTE) { rate.set(k.id, r); return false; }
  for (let i = 0; i < n; i++) r.push(now);
  rate.set(k.id, r);
  return true;
}

function auth(isAuthenticated) {
  return (req, res, next) => {
    const k = checkKey(req);
    if (!k && !isAuthenticated(req)) return res.status(401).json({ error: 'Send an access key from the PerchBot dashboard: Authorization: Bearer pbk_...' });
    if (k && !spend(k)) return res.status(429).json({ error: `Over ${PER_MINUTE} requests a minute for this key` });
    req.apiKey = k || null;
    return next();
  };
}

// -----------------------------------------------------------------------------
// Reports
// -----------------------------------------------------------------------------

const threadUrl = (r) => (r.guild_id && r.thread_id ? `https://discord.com/channels/${r.guild_id}/${r.thread_id}` : null);
const cardUrl = (r) => (r.guild_id && r.triage_channel_id && r.triage_message_id ? `https://discord.com/channels/${r.guild_id}/${r.triage_channel_id}/${r.triage_message_id}` : null);
const affected = (r) => (r.analysis?.affected_ids || []).length + 1;

function summary(r) {
  const a = r.analysis || {};
  return {
    id: r.id,
    title: scrub(a.headline || r.title),
    original_title: scrub(r.title),
    category: r.category, severity: r.severity, area: r.area, status: r.status,
    summary: scrub(r.summary),
    affected: affected(r),
    reproduced: Boolean(a.repro?.reproduced),
    created_at: iso(r.created_at), updated_at: iso(r.updated_at),
    url: threadUrl(r)
  };
}

/** Everything the bot knows about a report. */
function detail(r) {
  const a = { ...(r.analysis || {}) };
  delete a.affected_ids;
  const repro = a.repro || null;
  delete a.repro;
  const messages = db.getChannelMessages(r.thread_id, 200).sort((x, y) => x.created_at - y.created_at)
    .map(m => ({ author: String(m.author_tag || '').replace(/#0$/, ''), is_author: m.author_id === r.author_id, at: iso(m.created_at), text: scrub(m.content) }));
  return {
    ...summary(r),
    author: r.author_name || null,
    post: scrub(r.content),
    verdict: scrub(r.verdict),
    analysis: JSON.parse(scrub(JSON.stringify(a))),
    repro: repro ? JSON.parse(scrub(JSON.stringify(repro))) : null,
    duplicates: a.duplicates || [],
    duplicate_of: a.dup_of || null,
    thread: messages,
    staff_card: cardUrl(r),
    model: r.model || null
  };
}

function markdown(d) {
  const L = [`# #${d.id} ${d.title}`, '', `- **Status:** ${d.status} · **Category:** ${d.category} · **Severity:** ${d.severity} · **Area:** ${d.area}`,
    `- **Affected:** ${d.affected} ${d.affected === 1 ? 'person' : 'people'} · **Reproduced by the bot:** ${d.reproduced ? 'yes' : 'no'}`,
    `- **Opened:** ${d.created_at} by ${d.author || 'a member'} · **Updated:** ${d.updated_at}`, `- **Post:** ${d.url || 'n/a'}${d.staff_card ? ` · **Staff card:** ${d.staff_card}` : ''}`];
  if (d.original_title !== d.title) L.push(`- **Title as posted:** ${d.original_title}`);
  if (d.duplicate_of) L.push(`- **Duplicate of:** #${d.duplicate_of}`);
  if (d.duplicates.length) L.push(`- **Merged duplicates:** ${d.duplicates.map(x => `#${x}`).join(', ')}`);
  L.push('', '## What the member wrote', '', d.post || '(empty)', '', '## Bot analysis', '', `**Summary:** ${d.summary}`, '', `**Likely cause:** ${d.verdict}`);
  const a = d.analysis || {};
  const list = (title, items) => { if (Array.isArray(items) && items.length) { L.push('', `**${title}:**`); for (const i of items) L.push(`- ${typeof i === 'string' ? i : i.text || i.cause || JSON.stringify(i)}`); } };
  list('Hypotheses', a.hypotheses); list('Missing info', a.missing_info); list('Next steps for staff', a.staff_next_steps);
  if (a.user_impact) L.push('', `**User impact:** ${a.user_impact}`);
  if (a.past_solution) L.push('', `**Solved before:** ${a.past_solution.solution || ''} (${a.past_solution.url || `#${a.past_solution.id}`})`);
  if (d.repro) {
    const r = d.repro;
    L.push('', '## Reproduction (bot sandbox)', '', `- **Reproduced:** ${r.reproduced ? 'yes' : 'no'}${r.by?.length ? ` (by ${r.by.join(', ')})` : ''}${r.version ? ` · tested on ${r.version}` : ''}`);
    if (r.summary) L.push(`- **What it saw:** ${r.summary}`);
    if (r.firstBad || r.alreadyIn) L.push(`- **Started in:** ${r.firstBad || `${r.alreadyIn} or earlier`}`);
    if (r.stillIn) L.push(`- **Still in:** ${r.stillIn}`);
    if (r.fixedIn) L.push(`- **Fixed in:** ${r.fixedIn}`);
    if (r.workaround) L.push(`- **Workaround seen working:** ${r.workaround}`);
    if (r.tui?.steps?.length) L.push(`- **Keystrokes:** ${r.tui.steps.map(s => (s.type === 'text' ? `"${s.value}"` : s.value)).join(' → ')}`);
  }
  if (d.images?.length) {
    L.push('', '## Screenshots and videos', '', '-# Fetch with the same Authorization header. Member pictures are as posted (not blurred).', '');
    for (const i of d.images) L.push(`- ${i.type.startsWith('image/') ? `![${i.from}: ${i.name}](${i.url})` : `[${i.from}: ${i.name} (video)](${i.url})`} · ${i.at}${i.note ? ` · ${i.note}` : ''}`);
  }
  if (d.thread.length) {
    L.push('', '## Thread', '');
    for (const m of d.thread) L.push(`**${m.author}${m.is_author ? ' (author)' : ''}** · ${m.at}`, '', m.text || '(attachment)', '');
  }
  return L.join('\n');
}

// -----------------------------------------------------------------------------
// Images: the member's screenshots (post and thread) and what the sandbox captured (posted on the
// staff card). Read live from Discord, because Discord's file links expire after a day; the bytes
// are served through the bot so the reader needs no Discord login. Cached 10 minutes per report.
// -----------------------------------------------------------------------------

const SANDBOX_FILE = /^(tui|web|desktop|win|mac|cli-agent|agent)-/;
const MEDIA = /\.(png|jpe?g|gif|webp|mp4|webm|mov)$/i;
const imgCache = new Map(); // report id → { at, list }
const mimeOf = (a) => (a.contentType || '').split(';')[0] || ({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime' })[String(a.name || '').split('.').pop().toLowerCase()] || 'application/octet-stream';

async function recent(channel, max = 200) {
  const out = [];
  let before;
  while (channel?.messages?.fetch && out.length < max) {
    const page = await channel.messages.fetch({ limit: 100, ...(before ? { before } : {}) }).catch(() => null);
    if (!page?.size) break;
    out.push(...page.values());
    before = page.last()?.id;
    if (page.size < 100) break;
  }
  return out;
}

/** [{ n, source: 'member'|'sandbox', name, type, size, at, note, src }] (src is the fresh Discord link, never sent out). */
async function listImages(r, deps = {}) {
  const hit = imgCache.get(r.id);
  if (hit && Date.now() - hit.at < 10 * 60000 && !deps.fresh) return hit.list;
  const client = deps.client || require('../bot/client').getClient();
  const found = [];
  const add = (m, a, source) => {
    if (!MEDIA.test(a.name || '') && !/^(image|video)\//.test(a.contentType || '')) return;
    found.push({ source, name: a.name, type: mimeOf(a), size: a.size || 0, at: iso(m.createdTimestamp || m.created_at), note: scrub(clip(String(m.content || '').split('\n')[0].replace(/[*_`#>]/g, ''), 140)), from: source === 'member' ? (m.author?.id === r.author_id || m.author_id === r.author_id ? 'author' : 'other member') : 'sandbox', src: a.url });
  };
  if (client?.isReady?.()) {
    const thread = await client.channels.fetch(r.thread_id).catch(() => null);
    for (const m of (await recent(thread)).reverse()) if (!m.author?.bot) for (const a of m.attachments.values()) add(m, a, 'member');
    // The staff card's thread: only the sandbox's own files (relayed member pictures are already above).
    const card = r.triage_message_id ? await client.channels.fetch(r.triage_message_id).catch(() => null) : null;
    if (card?.isThread?.()) for (const m of (await recent(card)).reverse()) if (m.author?.id === client.user?.id) for (const a of m.attachments.values()) if (SANDBOX_FILE.test(a.name || '')) add(m, a, 'sandbox');
  } else {
    // Bot offline: what the archive kept of the member's thread (links may have expired).
    for (const m of db.getChannelMessages(r.thread_id, 200).sort((x, y) => x.created_at - y.created_at)) {
      for (const a of db.getAttachments(m.id)) add(m, { name: a.filename, url: a.url, size: a.size, contentType: a.content_type }, 'member');
    }
  }
  const list = found.slice(0, 60).map((x, i) => ({ n: i + 1, ...x }));
  imgCache.set(r.id, { at: Date.now(), list });
  for (const [k, v] of imgCache) if (Date.now() - v.at > 30 * 60000) imgCache.delete(k);
  return list;
}

const publicImage = (base, id) => ({ src, ...x }) => ({ ...x, url: `${base}/api/v1/reports/${id}/images/${x.n}` });

/** The bytes of image n (≤ 25 MB). */
async function imageBytes(r, n, deps = {}) {
  const img = (await listImages(r, deps)).find(x => x.n === Number(n));
  if (!img) return null;
  const res = await (deps.fetch || fetch)(img.src, { signal: AbortSignal.timeout(20000) }).catch(() => null);
  if (!res?.ok) return { img, error: `Discord answered ${res ? res.status : 'nothing'}` };
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > 25 * 1024 * 1024) return { img, error: 'over 25 MB' };
  return { img, buf };
}

function allReports() {
  return db.listForumReports({ limit: 1000 }).map(r => db.getForumReport(r.id)).filter(r => r && !/^\[TEST\]/i.test(r.title || ''));
}

/** Filters: status (open = not closed), category, area, severity, q, since, limit, offset. */
function listReports(q = {}) {
  let list = allReports();
  const st = String(q.status || '').toLowerCase();
  if (st === 'open') list = list.filter(r => !CLOSED.includes(r.status));
  else if (st === 'closed') list = list.filter(r => CLOSED.includes(r.status));
  else if (st) list = list.filter(r => r.status === st);
  for (const f of ['category', 'area', 'severity']) if (q[f]) list = list.filter(r => r[f] === String(q[f]));
  if (q.since) { const t = /^\d+$/.test(String(q.since)) ? Number(q.since) : Date.parse(q.since); if (t) list = list.filter(r => r.updated_at >= t); }
  if (q.reproduced === 'true' || q.reproduced === true) list = list.filter(r => r.analysis?.repro?.reproduced);
  if (q.q) {
    const words = String(q.q).toLowerCase().split(/\s+/).filter(w => w.length > 1);
    list = list.map(r => ({ r, score: words.filter(w => `${r.title} ${r.content} ${r.summary} ${r.analysis?.headline || ''}`.toLowerCase().includes(w)).length }))
      .filter(x => x.score > 0).sort((a, b) => b.score - a.score || b.r.created_at - a.r.created_at).map(x => x.r);
  }
  const total = list.length;
  const offset = Math.max(0, Number(q.offset) || 0);
  const limit = Math.min(200, Math.max(1, Number(q.limit) || 50));
  return { total, offset, limit, reports: list.slice(offset, offset + limit).map(summary) };
}

function findReport(id) {
  const r = db.getForumReport(Number(id));
  return r && !/^\[TEST\]/i.test(r.title || '') ? r : null;
}
function getReport(id) { const r = findReport(id); return r ? detail(r) : null; }

/** The full report plus its images (with links under `base`). */
async function getReportFull(id, base = '', deps = {}) {
  const r = findReport(id);
  if (!r) return null;
  const images = await listImages(r, deps).catch(() => []);
  return { ...detail(r), images: images.map(publicImage(base, r.id)) };
}

function knownIssues() {
  const { open, fixed } = require('../services/knownIssues').issues();
  return {
    open: open.map(({ r, affected: n, repro }) => ({ ...summary(r), affected: n, since: repro.firstBad || (repro.alreadyIn ? `${repro.alreadyIn} or earlier` : null), still_in: repro.stillIn || null, workaround: scrub(repro.workaround || '') || null })),
    fixed_this_week: fixed.map(r => ({ ...summary(r), fixed_in: r.analysis?.repro?.fixedIn || null }))
  };
}

/** A Markdown summary of the last `days` days. */
function digest(days = 7) {
  const d = Math.min(90, Math.max(1, Number(days) || 7));
  const from = Date.now() - d * 86400e3;
  const all = allReports();
  const fresh = all.filter(r => r.created_at >= from);
  const open = all.filter(r => !CLOSED.includes(r.status));
  const count = (list, f) => Object.entries(list.reduce((a, r) => (a[r[f] || 'other'] = (a[r[f] || 'other'] || 0) + 1, a), {})).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(' · ') || 'none';
  const L = [`# PerchBot help desk · last ${d} day${d === 1 ? '' : 's'}`, '', `Generated ${new Date().toISOString()}.`, '',
    `- **New posts:** ${fresh.length} (${count(fresh, 'category')})`, `- **By product:** ${count(fresh, 'area')}`,
    `- **Open now:** ${open.length} (${open.filter(r => r.status === 'needs_info').length} waiting for info, ${open.filter(r => r.analysis?.repro?.reproduced).length} reproduced by the bot)`,
    `- **Closed in the period:** ${all.filter(r => CLOSED.includes(r.status) && r.updated_at >= from).length}`];
  const top = open.filter(r => r.category === 'bug').sort((a, b) => affected(b) - affected(a) || b.created_at - a.created_at).slice(0, 10);
  if (top.length) { L.push('', '## Open bugs, most affected first', ''); for (const r of top) L.push(`- #${r.id} **${scrub(r.analysis?.headline || r.title)}** · ${r.area} · ${affected(r)} affected${r.analysis?.repro?.reproduced ? ' · reproduced' : ''}${r.analysis?.repro?.stillIn ? ` · still in ${r.analysis.repro.stillIn}` : ''} · ${threadUrl(r) || ''}`); }
  const ideas = all.filter(r => r.category === 'feature_request' && !CLOSED.includes(r.status)).sort((a, b) => affected(b) - affected(a)).slice(0, 8);
  if (ideas.length) { L.push('', '## Most wanted ideas', ''); for (const r of ideas) L.push(`- #${r.id} ${scrub(r.analysis?.headline || r.title)} · ${affected(r)} want it`); }
  const fixed = all.filter(r => r.status === 'fixed' && r.updated_at >= from);
  if (fixed.length) { L.push('', '## Fixed', ''); for (const r of fixed) L.push(`- #${r.id} ${scrub(r.analysis?.headline || r.title)}${r.analysis?.repro?.fixedIn ? ` (in ${r.analysis.repro.fixedIn})` : ''}`); }
  return L.join('\n');
}

function status() {
  return {
    perch: require('../services/statusWatch').snapshot(),
    bot: require('../services/selfCheck').snapshot(),
    signed_in_chat_check: db.kvGet('probe_chat_last') || null
  };
}

// -----------------------------------------------------------------------------
// Guide for AI agents
// -----------------------------------------------------------------------------

function llmsTxt(base) {
  return `# PerchBot reports API

PerchBot triages the Perch AI Discord help forum. Every post becomes a report with the bot's analysis
(category, severity, product area, likely cause, missing info, next steps), what its sandbox saw when
it tried to reproduce the bug on the real CLI / Perch Terminal / web (and in which release it started,
whether the newest one still has it, a workaround that worked), how many members have it, and the
whole thread. Read-only. Member emails and keys are hidden.

Auth: header "Authorization: Bearer <access key>" (from the PerchBot dashboard, Settings > API access).

## Endpoints
- GET ${base}/api/v1/reports?status=open&category=bug&area=cli&severity=high&q=resize&since=2026-11-01&limit=50&offset=0
  status: open | closed | open | needs_info | acknowledged | fixed | solved | shipped | planned | not_planned | moved
  category: bug | question | feature_request | account_billing | feedback | other
  area: desktop | cli | web | mobile | cloud_agents | remote_control | models_roost | flock | byok | billing_plans | account_login | discord | other
  reproduced=true: only bugs the bot reproduced
- GET ${base}/api/v1/reports/{id}            full report (JSON)
- GET ${base}/api/v1/reports/{id}?format=md  full report (Markdown, best for reading)
- GET ${base}/api/v1/reports/{id}/images     the member's screenshots and the sandbox's screenshots/videos
- GET ${base}/api/v1/reports/{id}/images/{n} one of them (the file itself, same Authorization header)
- GET ${base}/api/v1/known-issues            open bugs that were reproduced or that several people have
- GET ${base}/api/v1/digest?days=7           summary of the period (Markdown)
- GET ${base}/api/v1/releases/2.4.135        what changed in a CLI version, per npm, the release radar and the reports
- GET ${base}/api/v1/status                  Perch status checks and the bot's own health

## MCP
POST ${base}/mcp (Streamable HTTP, same Authorization header). Tools: list_reports, get_report (with the
screenshots), get_report_image, known_issues, digest, release_notes, perch_status.
Claude Code: claude mcp add --transport http perchbot ${base}/mcp --header "Authorization: Bearer <access key>"

## Tips
Start with the digest or known-issues, then open single reports with ?format=md. A report's "affected"
count includes the author. "repro" is what the bot's sandbox saw; "analysis" is the AI triage.
`;
}

// -----------------------------------------------------------------------------
// MCP (JSON-RPC 2.0 over Streamable HTTP, JSON responses only)
// -----------------------------------------------------------------------------

const S = (d, e) => ({ type: 'string', description: d, ...(e ? { enum: e } : {}) });
const TOOLS = [
  { name: 'list_reports', description: 'List PerchBot help-forum reports (newest first, or by relevance with q). Returns id, title, category, severity, area, status, summary, affected count, reproduced, link.',
    inputSchema: { type: 'object', properties: { status: S('open, closed, or one status (needs_info, acknowledged, fixed, solved, shipped, planned, not_planned, moved)'), category: S('bug, question, feature_request, account_billing, feedback, other'), area: S('Product area, e.g. cli, desktop, web, cloud_agents'), severity: S('low, medium, high, critical'), q: S('Words to search in titles and posts'), since: S('ISO date: only reports updated since'), reproduced: { type: 'boolean', description: 'Only bugs the bot reproduced' }, limit: { type: 'integer', description: '1-200 (default 50)' }, offset: { type: 'integer' } } } },
  { name: 'get_report', description: "One report in full, as Markdown: the post, the bot analysis (likely cause, missing info, next steps), what the sandbox reproduction saw (versions, keystrokes, workaround), duplicates and the whole thread. Also returns the screenshots themselves (the member's and the sandbox's), up to 6; get_report_image fetches any other one.",
    inputSchema: { type: 'object', properties: { id: { type: 'integer', description: 'Report id' }, images: { type: 'boolean', description: 'Include the screenshots (default true)' } }, required: ['id'] } },
  { name: 'get_report_image', description: 'One screenshot of a report, by its number in the report\'s "Screenshots and videos" list. Videos come back as a link only.',
    inputSchema: { type: 'object', properties: { id: { type: 'integer', description: 'Report id' }, n: { type: 'integer', description: 'Screenshot number' } }, required: ['id', 'n'] } },
  { name: 'known_issues', description: 'Open bugs the bot reproduced or that several members have, most affected first, with since-which-release, still-in, and workaround; plus what got fixed this week.', inputSchema: { type: 'object', properties: {} } },
  { name: 'digest', description: 'Markdown summary of the help desk for the last N days: new posts by category and product, open bugs by affected count, most wanted ideas, fixed.', inputSchema: { type: 'object', properties: { days: { type: 'integer', description: '1-90 (default 7)' } } } },
  { name: 'release_notes', description: 'What changed in a Perch CLI (perchai-cli) version: date, previous version, release-radar checks newly fixed or broken, reports fixed in it or still open in it.', inputSchema: { type: 'object', properties: { version: S('e.g. 2.4.135; empty for the newest') } } },
  { name: 'perch_status', description: "Perch's status checks (site, chat, API, downloads, signed-in AI answer) and PerchBot's own health.", inputSchema: { type: 'object', properties: {} } }
];

const INLINE = /^image\/(png|jpeg|gif|webp)$/;
const INLINE_MAX = 3 * 1024 * 1024;

async function imageBlock(r, img, deps) {
  const got = await imageBytes(r, img.n, deps).catch(e => ({ error: e.message }));
  if (!got?.buf) return { type: 'text', text: `(screenshot ${img.n} couldn't be fetched: ${got?.error || 'gone'})` };
  if (got.buf.length > INLINE_MAX) return { type: 'text', text: `(screenshot ${img.n} is over 3 MB: fetch it from the API)` };
  return { type: 'image', data: got.buf.toString('base64'), mimeType: img.type };
}

async function callTool(name, args = {}, { base = '', deps = {} } = {}) {
  const text = (v) => ({ content: [{ type: 'text', text: typeof v === 'string' ? v : JSON.stringify(v, null, 2) }] });
  if (name === 'list_reports') return text(listReports(args));
  if (name === 'get_report') {
    const d = await getReportFull(args.id, base, deps);
    if (!d) return { ...text(`No report #${args.id}.`), isError: true };
    const out = text(markdown(d));
    if (args.images !== false) {
      const r = findReport(args.id);
      // Sandbox captures first (newest last within each), then the member's, 6 at most.
      const pick = [...d.images.filter(i => i.source === 'sandbox').slice(-4), ...d.images.filter(i => i.source === 'member')].filter(i => INLINE.test(i.type)).slice(0, 6);
      for (const img of pick) { out.content.push({ type: 'text', text: `Screenshot ${img.n} (${img.from}: ${img.name})${img.note ? `: ${img.note}` : ''}` }, await imageBlock(r, img, deps)); }
    }
    return out;
  }
  if (name === 'get_report_image') {
    const r = findReport(args.id);
    if (!r) return { ...text(`No report #${args.id}.`), isError: true };
    const img = (await listImages(r, deps)).find(x => x.n === Number(args.n));
    if (!img) return { ...text(`Report #${args.id} has no screenshot ${args.n}.`), isError: true };
    if (!INLINE.test(img.type)) return text(`Screenshot ${img.n} is a ${img.type} file: ${base}/api/v1/reports/${r.id}/images/${img.n}`);
    return { content: [{ type: 'text', text: `Screenshot ${img.n} (${img.from}: ${img.name})${img.note ? `: ${img.note}` : ''}` }, await imageBlock(r, img, deps)] };
  }
  if (name === 'known_issues') return text(knownIssues());
  if (name === 'digest') return text(digest(args.days));
  if (name === 'release_notes') return text(await require('../services/releaseNotes').releaseNotes({ version: String(args.version || '') }));
  if (name === 'perch_status') return text(status());
  return { ...text(`Unknown tool ${name}`), isError: true };
}

const MCP_BATCH = 20;

async function mcp(body, ctx = {}) {
  const one = async (m) => {
    if (!m || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return { jsonrpc: '2.0', id: m?.id ?? null, error: { code: -32600, message: 'Invalid request' } };
    const reply = (result) => (m.id === undefined ? null : { jsonrpc: '2.0', id: m.id, result });
    if (m.method === 'initialize') return reply({ protocolVersion: m.params?.protocolVersion || '2025-06-18', capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'perchbot-reports', version: '1.0.0' }, instructions: 'Read-only access to the Perch AI Discord help-forum reports PerchBot triaged. Start with digest or known_issues, then get_report for details.' });
    if (m.method.startsWith('notifications/')) return null;
    if (m.method === 'ping') return reply({});
    if (m.method === 'tools/list') return reply({ tools: TOOLS });
    if (m.method === 'tools/call') {
      try { return reply(await callTool(m.params?.name, m.params?.arguments || {}, ctx)); } catch (e) { return reply({ content: [{ type: 'text', text: `Error: ${e.message}` }], isError: true }); }
    }
    return m.id === undefined ? null : { jsonrpc: '2.0', id: m.id, error: { code: -32601, message: `Method not found: ${m.method}` } };
  };
  if (Array.isArray(body)) {
    // A batch: at most MCP_BATCH calls, run one after another (each get_report reads Discord and
    // downloads screenshots), and each one counts against the key's limit (the route does that).
    if (body.length > MCP_BATCH) return { jsonrpc: '2.0', id: null, error: { code: -32600, message: `Batch too large (at most ${MCP_BATCH} calls)` } };
    const out = [];
    for (const m of body) { const r = await one(m); if (r) out.push(r); }
    return out.length ? out : null;
  }
  return one(body);
}

// -----------------------------------------------------------------------------
// Routes
// -----------------------------------------------------------------------------

function mount(app, { isAuthenticated, requireAuth }) {
  const guard = auth(isAuthenticated);
  const base = (req) => (config.dashboard?.publicUrl || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
  // Let other sites' tools (an MCP inspector, a notebook) call it with a key; no cookies cross over.
  const cors = (req, res, next) => { res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', 'Authorization, X-API-Key, Content-Type, Mcp-Session-Id, MCP-Protocol-Version'); res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS'); if (req.method === 'OPTIONS') return res.sendStatus(204); return next(); };

  app.get('/api/v1/llms.txt', cors, (req, res) => res.type('text/plain').send(llmsTxt(base(req))));
  app.use('/api/v1', cors, guard);
  app.get('/api/v1', (req, res) => res.json({ ok: true, guide: `${base(req)}/api/v1/llms.txt`, endpoints: ['/api/v1/reports', '/api/v1/reports/{id}', '/api/v1/reports/{id}/images', '/api/v1/known-issues', '/api/v1/digest', '/api/v1/releases/{version}', '/api/v1/status', '/mcp'] }));
  app.get('/api/v1/reports', (req, res) => res.json(listReports(req.query)));
  app.get('/api/v1/reports/:id/images', async (req, res) => {
    const r = findReport(req.params.id);
    if (!r) return res.status(404).json({ error: 'No such report' });
    return res.json({ id: r.id, images: (await listImages(r).catch(() => [])).map(publicImage(base(req), r.id)) });
  });
  app.get('/api/v1/reports/:id/images/:n', async (req, res) => {
    const r = findReport(req.params.id);
    if (!r) return res.status(404).json({ error: 'No such report' });
    const got = await imageBytes(r, req.params.n).catch(e => ({ error: e.message }));
    if (!got) return res.status(404).json({ error: 'No such image' });
    if (!got.buf) return res.status(502).json({ error: `Couldn't fetch it: ${got.error}` });
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader('Content-Disposition', `inline; filename="${String(got.img.name).replace(/[^\w.-]/g, '_')}"`);
    return res.type(got.img.type).send(got.buf);
  });
  app.get('/api/v1/reports/:id', async (req, res) => {
    const d = await getReportFull(req.params.id.replace(/\.md$/, ''), base(req));
    if (!d) return res.status(404).json({ error: 'No such report' });
    if (req.query.format === 'md' || /\.md$/.test(req.params.id)) return res.type('text/markdown').send(markdown(d));
    return res.json(d);
  });
  app.get('/api/v1/known-issues', (req, res) => res.json(knownIssues()));
  app.get('/api/v1/digest', (req, res) => res.type('text/markdown').send(digest(req.query.days)));
  app.get('/api/v1/releases/:version?', async (req, res) => res.json(await require('../services/releaseNotes').releaseNotes({ version: req.params.version || '' })));
  app.get('/api/v1/status', (req, res) => res.json(status()));

  app.options('/mcp', cors);
  app.get('/mcp', cors, (req, res) => res.status(405).set('Allow', 'POST').json({ error: 'Use POST (Streamable HTTP, JSON responses).' }));
  app.post('/mcp', cors, guard, async (req, res) => {
    // The guard counted one request; the rest of a batch counts too.
    const extra = Array.isArray(req.body) ? Math.min(req.body.length, MCP_BATCH) - 1 : 0;
    if (extra > 0 && !spend(req.apiKey, extra)) return res.status(429).json({ jsonrpc: '2.0', id: null, error: { code: -32000, message: `Over ${PER_MINUTE} calls a minute for this key` } });
    const out = await mcp(req.body, { base: base(req) });
    if (!out) return res.sendStatus(202);
    return res.json(out);
  });

  // Dashboard: manage keys (dashboard login only, never with a key).
  app.get('/api/api-keys', requireAuth, (req, res) => res.json({ keys: listKeys(), base: base(req) }));
  app.post('/api/api-keys', requireAuth, (req, res) => res.json(createKey(req.body?.name)));
  app.delete('/api/api-keys/:id', requireAuth, (req, res) => res.json({ ok: revokeKey(req.params.id) }));
}

module.exports = { mount, createKey, listKeys, revokeKey, checkKey, listReports, getReport, getReportFull, listImages, imageBytes, callTool, markdown, digest, knownIssues, mcp, llmsTxt, TOOLS };
