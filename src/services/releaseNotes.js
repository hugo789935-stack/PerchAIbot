'use strict';

/**
 * "What's new in 2.4.135?" Perch doesn't publish notes for every CLI build, so the bot puts together
 * what it knows from its own sources, and says where each fact comes from:
 *   - npm: when the version came out, which one came before, whether it is the newest;
 *   - the release radar: which of its checks newly pass or newly fail compared with the build before
 *     (the radar runs on every new build in the sandbox);
 *   - help posts: bugs the re-checks saw fixed in that version, and bugs still open in it;
 *   - Perch's announcements (website, Discord, X) from around the release.
 */

const db = require('../db/sqlite');

const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const VERSION = /\b(\d+\.\d+\.\d+(?:-[\w.]+)?)\b/;
let npmCache = { at: 0, data: null };

async function npm(fetchImpl = fetch) {
  const real = fetchImpl === fetch;
  if (real && npmCache.data && Date.now() - npmCache.at < 10 * 60e3) return npmCache.data;
  const r = await fetchImpl('https://registry.npmjs.org/perchai-cli', { signal: AbortSignal.timeout(15000) }).catch(() => null);
  if (!r?.ok) return real ? npmCache.data : null;
  const j = await r.json().catch(() => null);
  if (!j) return real ? npmCache.data : null;
  const versions = Object.keys(j.versions || {}).filter(v => !/-/.test(v)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const data = { latest: j['dist-tags']?.latest || versions.at(-1), versions, time: j.time || {} };
  if (real) npmCache = { at: Date.now(), data };
  return data;
}

const radarKey = (v) => `radar_cli_${String(v).replace(/[^\w.-]/g, '_').slice(0, 80)}`;

/** The tool's data. args: { version } (default the newest). */
async function releaseNotes({ version = '' } = {}, { fetchImpl = fetch } = {}) {
  const info = await npm(fetchImpl);
  const want = (String(version).match(VERSION) || [])[1] || info?.latest || '';
  if (!want) return { ok: false, error: 'Could not read the perchai-cli versions from npm right now.' };
  const versions = info?.versions || [];
  if (info && !versions.includes(want)) return { ok: false, error: `perchai-cli ${want} doesn't exist on npm. Newest: ${info.latest}.`, latest: info.latest };
  const idx = versions.indexOf(want);
  const previous = idx > 0 ? versions[idx - 1] : null;
  const published = Date.parse(info?.time?.[want]) || null;
  const nextAt = idx >= 0 && versions[idx + 1] ? Date.parse(info.time[versions[idx + 1]]) : Date.now();

  // Release radar: what changed between the two builds in its checks.
  const now = db.kvGet(radarKey(want))?.checks || null;
  const before = previous ? db.kvGet(radarKey(previous))?.checks || null : null;
  let radar = null;
  if (now) {
    const d = require('./releaseRadar').diff(now, before);
    const show = (list) => list.map(c => clip(`${c.label || c.id}${c.detail ? `: ${c.detail}` : ''}`, 160));
    radar = { compared_with: before ? previous : null, passing: now.filter(c => c.ok).length, total: now.length, newly_fixed: show(d.fixed), newly_broken: show([...d.broke, ...d.fresh]) };
  }

  // Help posts: fixed in this version, and open ones still seen in it.
  const reports = db.listForumReports({ limit: 300 }).map(r => db.getForumReport(r.id)).filter(r => r && !/^\[TEST\]/i.test(r.title || ''));
  const url = (r) => (r.guild_id && r.thread_id ? `https://discord.com/channels/${r.guild_id}/${r.thread_id}` : null);
  // Whole versions only: "2.4.1" must not match a build labelled 2.4.10 or 2.4.142.
  const versionOf = (x) => (String(x || '').match(/\d+\.\d+\.\d+(?:-[\w.]+)?/) || [null])[0];
  const fixedIn = reports.filter(r => versionOf(r.analysis?.repro?.fixedIn) === want)
    .map(r => ({ id: r.id, title: clip(r.analysis?.headline || r.title, 90), link: url(r) })).slice(0, 6);
  const stillIn = reports.filter(r => !['fixed', 'solved', 'shipped', 'not_planned', 'moved'].includes(r.status) && versionOf(r.analysis?.repro?.stillIn) === want)
    .map(r => ({ id: r.id, title: clip(r.analysis?.headline || r.title, 90), link: url(r) })).slice(0, 6);

  // Perch's own news from the days around the release.
  const from = (published || Date.now()) - 2 * 86400e3, to = (nextAt || Date.now()) + 86400e3;
  const news = db.getRecentAnnouncements(50)
    .filter(a => String(`${a.title} ${a.content}`).includes(want) || (a.created_at >= from && a.created_at <= to))
    .slice(0, 5).map(a => ({ source: a.source, title: clip(a.title, 100), text: clip(a.content, 300), link: a.post_url || null, date: new Date(a.created_at).toISOString().slice(0, 10) }));

  return {
    ok: true,
    product: 'perchai-cli (the Perch CLI)',
    version: want,
    is_latest: want === info?.latest,
    latest: info?.latest || null,
    previous,
    published: published ? new Date(published).toISOString().slice(0, 10) : null,
    radar,
    fixed_in_this_version: fixedIn,
    still_open_in_this_version: stillIn,
    news,
    update_command: 'npm install -g perchai-cli@latest (or perch update)',
    note: 'Perch does not publish notes for every CLI build. Say what these sources show and where each fact comes from (the radar checks, the help posts, Perch\'s announcements). Never invent features. If there is little, say so and give the update command.'
  };
}

module.exports = { releaseNotes, VERSION };
