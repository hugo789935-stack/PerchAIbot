'use strict';

/**
 * Keeps PerchBot's knowledge in step with the live Perch AI website.
 *
 * - Downloads https://www.perchai.app/llms-full.txt (the official full docs +
 *   research, published by Perch for LLMs), splits it into page/section chunks
 *   and loads them into the knowledge_docs FTS index.
 * - Parses https://www.perchai.app/announcements into the announcements table.
 * - Mirrors the official plan cards (/cards/*.png) so the bot can attach them.
 *
 * Works offline: if the network is down, the last snapshot in data/perch_docs.md
 * is (re)indexed instead.
 *
 * Also indexes data/perch_app_ui.md, a hand-made map of the Perch Terminal desktop
 * app ("where is X?"), under its own source ('app_ui') so the official sync, which
 * only replaces 'official' rows, never wipes it.
 */

const fs = require('fs');
const path = require('path');
const cheerio = require('cheerio');
const config = require('../config');
const db = require('../db/sqlite');

const BASE = 'https://www.perchai.app';
const DATA_DIR = config.DATA_DIR;
const DOCS_PATH = path.join(DATA_DIR, 'perch_docs.md');
const PAGES_PATH = path.join(DATA_DIR, 'perch_pages.md');
const APP_UI_PATH = path.join(DATA_DIR, 'perch_app_ui.md');
const APP_UI_PAGE = 'Perch Terminal app';
// The same kind of hand-made map for the CLI's interactive screens (data/perch_cli_ui.md).
const CLI_UI_PATH = path.join(DATA_DIR, 'perch_cli_ui.md');
const CLI_UI_PAGE = 'Perch CLI';
// Product pages that aren't in llms-full.txt (Perch Code, Roost, CLI…), kept as a markdown snapshot.
const SITE_PATH = path.join(DATA_DIR, 'perch_site.md');
// Every other English page in perchai.app's sitemap (research articles, FAQ, pricing, Ultra, support,
// terms...), re-read once a day. The docs come from llms-full.txt and the product pages above.
const SITE_ALL_PATH = path.join(DATA_DIR, 'perch_site_all.md');
// The translated copies of the site (/es, /ja, /zh-tw…), by name: a pattern for "two letters" also dropped
// English routes like /ai, /ui or /vs-code.
const LOCALES = ['es', 'ja', 'vi', 'th', 'id', 'zh', 'zh-tw', 'zh-cn', 'zh-hk', 'ko', 'pt', 'pt-br', 'fr', 'de', 'it', 'nl', 'pl', 'ru', 'tr', 'ar', 'hi', 'uk', 'cs', 'sv'];
const LOCALE = new RegExp(`^/(?:${LOCALES.join('|')})(?:/|$)`, 'i');
const SITE_PAGES = ['/about', '/code', '/roost', '/cli', '/desktop', '/cloud-agents', '/remote-control', '/flock'];
const CARDS_DIR = path.resolve(__dirname, '..', '..', 'public', 'assets', 'cards');
const UA = 'PerchDiscordBot/2.0 (+https://www.perchai.app)';
const CARD_FILES = ['models.png', 'pro-model-usage.png', 'ultra-model-usage.png'];
const MAX_SECTION_CHARS = 3500;

function slug(s) {
  return String(s || '').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').slice(0, 80) || 'section';
}

function categorize(url = '') {
  if (/\/docs\/plans\//.test(url) || /\/pricing|\/ultra/.test(url)) return 'pricing';
  if (/\/docs\/concepts\//.test(url)) return 'concepts';
  if (/\/docs\/using-perch\//.test(url)) return 'guides';
  if (/\/docs\/getting-started\//.test(url) || /\/docs$/.test(url)) return 'getting-started';
  if (/\/research\//.test(url)) return 'research';
  return 'general';
}

/** Split long text into ≤ max-char chunks on paragraph boundaries. */
function chunk(text, max = MAX_SECTION_CHARS) {
  if (text.length <= max) return [text];
  const paras = text.split(/\n\s*\n/);
  const out = [];
  let cur = '';
  for (const p of paras) {
    if ((cur + '\n\n' + p).length > max && cur) {
      out.push(cur.trim());
      cur = p;
    } else {
      cur = cur ? `${cur}\n\n${p}` : p;
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out.flatMap(c => (c.length > max * 1.5 ? c.match(new RegExp(`[\\s\\S]{1,${max}}`, 'g')) : [c]));
}

/**
 * Parse llms-full.txt into sections:
 *   # Page title
 *   URL: https://...
 *   > summary
 *   ## Section ...
 * Headings inside fenced code blocks are ignored.
 */
function parseLlmsFull(text) {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  const pages = [];
  let page = null;
  let inFence = false;

  for (const line of lines) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    if (!inFence && /^# (?!#)/.test(line)) {
      page = { title: line.slice(2).trim(), url: '', summary: '', lines: [] };
      pages.push(page);
      continue;
    }
    if (!page) continue;
    if (!page.url && /^URL:\s*(https?:\/\/\S+)/.test(line)) {
      page.url = line.match(/^URL:\s*(\S+)/)[1];
      continue;
    }
    if (!page.summary && /^>\s+/.test(line) && page.lines.every(l => !l.trim())) {
      page.summary = line.replace(/^>\s+/, '').trim();
      continue;
    }
    page.lines.push(line);
  }

  const sections = [];
  const seen = new Set();
  for (const p of pages) {
    if (!p.url && p.title === 'Perch AI') continue; // the file header
    const pageSlug = slug(p.title);
    const parts = [];
    let cur = { heading: 'Overview', lines: [] };
    let fence = false;
    for (const l of p.lines) {
      if (/^\s*```/.test(l)) fence = !fence;
      if (!fence && /^## (?!#)/.test(l)) {
        parts.push(cur);
        cur = { heading: l.slice(3).trim(), lines: [] };
      } else {
        cur.lines.push(l);
      }
    }
    parts.push(cur);

    for (const part of parts) {
      const body = part.lines.join('\n').replace(/\n?---\s*$/, '').trim();
      if (!body || body.length < 30) continue;
      const pieces = chunk(body);
      pieces.forEach((piece, i) => {
        let id = `${pageSlug}--${slug(part.heading)}${pieces.length > 1 ? `-${i + 1}` : ''}`;
        while (seen.has(id)) id += '-x';
        seen.add(id);
        const title = part.heading === 'Overview' ? p.title : `${p.title} — ${part.heading}`;
        const anchor = part.heading === 'Overview' ? '' : `#${slug(part.heading)}`;
        const content = (p.summary && i === 0 ? `${p.summary}\n\n` : '') + piece;
        sections.push({
          id,
          title,
          page: p.title,
          url: p.url ? p.url + anchor : '',
          category: categorize(p.url),
          content,
          snippet: content.replace(/\s+/g, ' ').slice(0, 600)
        });
      });
    }
  }
  return sections;
}

/**
 * Parse data/perch_app_ui.md: one section per "## " heading (one per screen).
 * A "Docs: <url>" line inside a section sets the official page to cite and is
 * dropped from the indexed text. Text before the first "## " and HTML comments
 * are notes for maintainers and are not indexed.
 */
function parseAppUi(text, { page = APP_UI_PAGE, prefix = 'app-ui', category = 'app-ui' } = {}) {
  const lines = String(text || '').replace(/\r\n/g, '\n').replace(/<!--[\s\S]*?-->/g, '').split('\n');
  const parts = [];
  let cur = null;
  let fence = false;
  for (const line of lines) {
    if (/^\s*```/.test(line)) fence = !fence;
    if (!fence && /^## (?!#)/.test(line)) {
      cur = { heading: line.slice(3).trim(), lines: [] };
      parts.push(cur);
    } else if (cur) {
      cur.lines.push(line);
    }
  }

  const sections = [];
  const seen = new Set();
  for (const part of parts) {
    let url = '';
    const body = part.lines.filter((l) => {
      const m = !url && l.match(/^Docs:\s*(https?:\/\/\S+)\s*$/);
      if (m) url = m[1];
      return !m;
    }).join('\n').trim();
    if (body.length < 30) continue;
    const pieces = chunk(body);
    pieces.forEach((piece, i) => {
      let id = `${prefix}--${slug(part.heading)}${pieces.length > 1 ? `-${i + 1}` : ''}`;
      while (seen.has(id)) id += '-x';
      seen.add(id);
      sections.push({
        id,
        title: `${page} — ${part.heading}`,
        page,
        url,
        category,
        content: piece,
        snippet: piece.replace(/\s+/g, ' ').slice(0, 600)
      });
    });
  }
  return sections;
}

/** (Re)index the desktop app map. Returns the number of sections indexed. */
/** One product page's <main> as markdown: "# Title", "URL:", then "## " sections. */
function htmlToSiteMarkdown(html, url) {
  const $ = cheerio.load(html);
  $('script, style, noscript, svg, nav, header, footer, button').remove();
  const main = $('main').first().length ? $('main').first() : $('body');
  const title = $('title').first().text().replace(/\s*\|\s*Perch AI\s*$/, '').replace(/\s+/g, ' ').trim() || url;
  const lines = [`# ${title}`, '', `URL: ${url}`, ''];
  let last = '';
  main.find('h1, h2, h3, h4, p, li, pre').each((_, el) => {
    const tag = el.tagName.toLowerCase();
    // A list item's text is taken once, as the item: its own <p> (and nested items) are part of it.
    if ((tag === 'p' || tag === 'li') && $(el).parents('li, pre').length) return;
    // A list item built from separate parts (a date and a line, a label and a value) keeps
    // them apart instead of gluing "Nov 6 to 8First free…".
    const kids = $(el).children();
    const directText = $(el).contents().filter((_, n) => n.type === 'text' && n.data.trim()).length;
    const raw = tag === 'li' && !directText && kids.length >= 2
      ? kids.map((_, k) => $(k).text().replace(/\s+/g, ' ').trim()).get().filter(Boolean).join(': ')
      : $(el).text();
    const text = raw.replace(/\s+/g, ' ').trim();
    if (!text || text === last || text.length < 2) return;
    last = text;
    if (tag === 'h1') lines.push('', `> ${text}`, '');
    else if (tag === 'h2') lines.push('', `## ${text}`, '');
    else if (tag === 'h3' || tag === 'h4') lines.push('', `**${text}**`);
    else if (tag === 'li') lines.push(`- ${text}`);
    else if (tag === 'pre') lines.push('```', $(el).text().trim(), '```');
    else lines.push(text);
  });
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Splits markdown at lines that start with `mark` ("# " or "## "), never inside a ``` fence (a code sample's
 * "# comment" is not a heading). Like text.split(/^# /m): the first piece is what comes before the first heading.
 */
function splitHeadings(text, mark) {
  const out = [[]];
  let fence = false;
  for (const line of String(text || '').split('\n')) {
    if (/^\s*```/.test(line)) fence = !fence;
    if (!fence && line.startsWith(mark)) out.push([line.slice(mark.length)]);
    else out[out.length - 1].push(line);
  }
  return out.map(l => l.join('\n'));
}

/** perch_site.md → knowledge sections ("Perch Code — Git and GitHub", …). */
function parseSite(text) {
  const sections = [];
  const seen = new Set();
  for (const page of splitHeadings(text, '# ').slice(1)) {
    const title = page.split('\n')[0].trim();
    const url = (page.match(/^URL:\s*(\S+)/m) || [])[1] || '';
    const name = title.split(':')[0].trim();
    const parts = splitHeadings(page, '## ');
    const intro = parts[0].split('\n').slice(1).filter(l => !/^URL:/.test(l)).join('\n').trim();
    const blocks = [{ heading: 'Overview', body: intro }, ...parts.slice(1).map(p => ({ heading: p.split('\n')[0].trim(), body: p.split('\n').slice(1).join('\n').trim() }))];
    for (const b of blocks) {
      if (b.body.length < 40) continue;
      chunk(b.body).forEach((piece, i, all) => {
        let id = `site--${slug(name)}--${slug(b.heading)}${all.length > 1 ? `-${i + 1}` : ''}`;
        while (seen.has(id)) id += '-x';
        seen.add(id);
        sections.push({ id, title: `${name} — ${b.heading}`, page: name, url, category: 'product', content: `${b.heading}\n\n${piece}` });
      });
    }
  }
  return sections;
}

function indexSite() {
  if (!fs.existsSync(SITE_PATH)) return 0;
  return db.syncKnowledgeBaseToDb(parseSite(fs.readFileSync(SITE_PATH, 'utf8')), { source: 'site' });
}

/** Fetch the product pages and refresh the snapshot. Keeps the old snapshot if most pages fail. */
async function syncSitePages() {
  const out = [];
  let ok = 0;
  for (const p of SITE_PAGES) {
    try {
      const html = await fetchText(`${BASE}${p}`);
      out.push(htmlToSiteMarkdown(html, `${BASE}${p}`));
      ok++;
    } catch (err) {
      console.warn(`[DOCS] ${p}: ${err.message}`);
    }
  }
  if (ok >= Math.ceil(SITE_PAGES.length / 2)) {
    const header = '<!-- Product pages from perchai.app, refreshed by the docs sync (src/services/docsSync.js → syncSitePages). -->\n\n';
    fs.writeFileSync(`${SITE_PATH}.tmp`, header + out.join('\n\n'), 'utf8');
    fs.renameSync(`${SITE_PATH}.tmp`, SITE_PATH);
  }
  return { pages: ok, sections: indexSite() };
}

/** English, non-docs page paths from the sitemap (minus the product pages synced every 6 h). */
async function sitemapPaths(fetchImpl = null) {
  const xml = fetchImpl ? await (await fetchImpl(`${BASE}/sitemap.xml`)).text() : await fetchText(`${BASE}/sitemap.xml`);
  const paths = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(m => { try { return new URL(m[1]).pathname.replace(/\/+$/, '') || '/'; } catch (e) { return null; } })
    .filter(p => p && !LOCALE.test(p) && !/^\/docs(\/|$)/.test(p) && !SITE_PAGES.includes(p));
  return [...new Set(paths)].slice(0, 80);
}

function indexSiteAll() {
  if (!fs.existsSync(SITE_ALL_PATH)) return 0;
  return db.syncKnowledgeBaseToDb(parseSite(fs.readFileSync(SITE_ALL_PATH, 'utf8')), { source: 'site_all' });
}

/**
 * The whole English site once a day: every sitemap page that isn't docs or a product page. Pages that
 * disappeared from the sitemap drop out of the knowledge base. Slow and polite (one page at a time).
 */
async function syncWholeSite({ force = false, fetchImpl = null } = {}) {
  const last = db.kvGet('site_all_last')?.at || 0;
  if (!force && Date.now() - last < 23 * 3600e3) return { skipped: true, sections: 0 };
  const paths = await sitemapPaths(fetchImpl);
  const out = [];
  const failed = [];
  for (const p of paths) {
    try {
      const html = fetchImpl ? await (await fetchImpl(`${BASE}${p}`)).text() : await fetchText(`${BASE}${p}`);
      const md = htmlToSiteMarkdown(html, `${BASE}${p}`);
      if (md.replace(/\s+/g, ' ').length > 200) out.push(md);
    } catch (err) { failed.push(p); }
    await new Promise(r => setTimeout(r, fetchImpl ? 0 : 700));
  }
  // Keep yesterday's copy if most pages failed (the site was down, not changed).
  if (out.length && out.length >= Math.ceil(paths.length / 2)) {
    fs.writeFileSync(`${SITE_ALL_PATH}.tmp`, `<!-- Every other perchai.app page, from the sitemap (docsSync.syncWholeSite). -->\n\n${out.join('\n\n')}`, 'utf8');
    fs.renameSync(`${SITE_ALL_PATH}.tmp`, SITE_ALL_PATH);
  }
  const sections = indexSiteAll();
  db.kvSet('site_all_last', { at: Date.now(), pages: out.length, failed, sections });
  console.log(`[DOCS] Whole site: ${out.length}/${paths.length} pages, ${sections} sections${failed.length ? ` (failed: ${failed.slice(0, 5).join(', ')})` : ''}`);
  return { pages: out.length, failed, sections };
}

function indexAppUi() {
  const sections = [
    ...(fs.existsSync(APP_UI_PATH) ? parseAppUi(fs.readFileSync(APP_UI_PATH, 'utf8')) : []),
    ...(fs.existsSync(CLI_UI_PATH) ? parseAppUi(fs.readFileSync(CLI_UI_PATH, 'utf8'), { page: CLI_UI_PAGE, prefix: 'cli-ui', category: 'cli-ui' }) : [])
  ];
  if (!sections.length) return 0;
  return db.syncKnowledgeBaseToDb(sections, { source: 'app_ui' });
}

async function fetchText(url, timeoutMs = 30000) {
  const res = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

/** Parse the /announcements page (each post is an element with id="YYYY-MM-DD-slug"). */
function parseAnnouncements(html) {
  const $ = cheerio.load(html);
  $('script, style, noscript, svg').remove();
  const items = [];
  $('[id^="20"]').each((_, el) => {
    const id = $(el).attr('id') || '';
    if (!/^\d{4}-\d{2}-\d{2}-/.test(id) || /-promo$/.test(id)) return;
    const title = $(el).find('h1, h2, h3').first().text().replace(/\s+/g, ' ').trim();
    const paragraphs = $(el).find('p').map((__, p) => $(p).text().replace(/\s+/g, ' ').trim()).get().filter(Boolean);
    const content = paragraphs.join('\n\n').slice(0, 3000);
    if (!title || !content) return;
    let img = $(el).find('img').first().attr('src') || null;
    if (img && !/^https?:/.test(img)) img = `${BASE}${img.startsWith('/') ? '' : '/'}${img}`;
    if (img && /opengraph|\.svg(\?|$)/i.test(img)) img = null;
    items.push({
      id: `web-${id}`,
      source: 'perch_web',
      author: 'Perch AI',
      title,
      content,
      imageUrl: img,
      postUrl: `${BASE}/announcements#${id}`,
      createdAt: Date.parse(`${id.slice(0, 10)}T12:00:00Z`) || Date.now()
    });
  });
  return items;
}

async function mirrorCards() {
  if (!fs.existsSync(CARDS_DIR)) fs.mkdirSync(CARDS_DIR, { recursive: true });
  let saved = 0;
  for (const file of CARD_FILES) {
    try {
      const res = await fetch(`${BASE}/cards/${file}`, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(30000) });
      const type = res.headers.get('content-type') || '';
      if (!res.ok || !type.startsWith('image/')) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 1000 || buf.length > 15 * 1024 * 1024) continue;
      fs.writeFileSync(path.join(CARDS_DIR, file), buf);
      saved++;
    } catch (e) { /* keep the previous copy */ }
  }
  return saved;
}

/** Index whatever snapshot is on disk (used offline and on first boot). */
function indexLocalSnapshot() {
  if (!fs.existsSync(DOCS_PATH)) return 0;
  const sections = parseLlmsFull(fs.readFileSync(DOCS_PATH, 'utf8'));
  return db.syncKnowledgeBaseToDb(sections, { source: 'official' });
}

let running = null;

async function syncOfficialDocs({ verbose = false, includeCards = true } = {}) {
  if (running) return running;
  running = (async () => {
    const result = { ok: false, sections: 0, appUiSections: 0, announcements: 0, cards: 0, source: 'live', errors: [] };
    const log = (...a) => verbose && console.log('[DOCS]', ...a);

    try {
      const full = await fetchText(`${BASE}/llms-full.txt`);
      if (full.length < 10000 || !/URL:\s*https:\/\/www\.perchai\.app/.test(full)) {
        throw new Error('llms-full.txt looks incomplete');
      }
      const sections = parseLlmsFull(full);
      if (sections.length < 50) throw new Error(`only ${sections.length} sections parsed`);
      fs.writeFileSync(`${DOCS_PATH}.tmp`, full, 'utf8');
      fs.renameSync(`${DOCS_PATH}.tmp`, DOCS_PATH);
      result.sections = db.syncKnowledgeBaseToDb(sections, { source: 'official' });
      log(`Indexed ${result.sections} sections from llms-full.txt`);
    } catch (err) {
      result.errors.push(`docs: ${err.message}`);
      result.source = 'snapshot';
      result.sections = indexLocalSnapshot();
      log(`Live docs unavailable (${err.message}); indexed ${result.sections} sections from snapshot`);
    }

    try {
      result.appUiSections = indexAppUi();
      log(`Indexed ${result.appUiSections} Perch Terminal app sections`);
    } catch (err) {
      result.errors.push(`app ui: ${err.message}`);
    }

    try {
      const site = await syncSitePages();
      result.siteSections = site.sections;
      log(`Indexed ${site.sections} product-page sections from ${site.pages} pages`);
    } catch (err) {
      result.errors.push(`site: ${err.message}`);
    }

    try {
      const all = await syncWholeSite();
      if (!all.skipped) result.wholeSite = { pages: all.pages, sections: all.sections, failed: all.failed.length };
    } catch (err) {
      result.errors.push(`whole site: ${err.message}`);
    }

    try {
      const pages = await fetchText(`${BASE}/llms.txt`);
      fs.writeFileSync(PAGES_PATH, pages, 'utf8');
    } catch (err) {
      result.errors.push(`pages: ${err.message}`);
    }

    try {
      const html = await fetchText(`${BASE}/announcements`);
      const items = parseAnnouncements(html);
      for (const it of items) db.recordAnnouncement(it);
      result.announcements = items.length;
      log(`Stored ${items.length} announcements`);
    } catch (err) {
      result.errors.push(`announcements: ${err.message}`);
    }

    if (includeCards) {
      result.cards = await mirrorCards();
      log(`Mirrored ${result.cards} official cards`);
      // Official demo videos the bot uploads itself (cached, refreshed weekly). Background job.
      require('./videos').prefetchAll()
        .then(r => log(`Cached ${r.cached || 0} official videos`))
        .catch(err => console.warn('[DOCS] video prefetch failed:', err.message));
    }

    result.ok = result.sections > 0;
    db.kvSet('docs_sync_last', { ...result, at: Date.now() });
    db.recordBotEvent({
      type: 'docs_sync',
      title: `Docs sync: ${result.sections} sections, ${result.announcements} announcements`,
      details: result
    });
    return result;
  })().finally(() => { running = null; });
  return running;
}

let timer = null;

function startDocsSyncScheduler() {
  if (timer || config.docsSync?.enabled === false) return;
  // First sync shortly after boot, then every N hours.
  setTimeout(() => syncOfficialDocs().catch(() => {}), 10000).unref?.();
  const hours = Math.max(1, Number(config.docsSync?.intervalHours || 6));
  timer = setInterval(() => syncOfficialDocs().catch(() => {}), hours * 3600000);
  timer.unref?.();
}

/** Make sure the KB is populated before the first question is answered. */
function ensureKnowledgeBase() {
  try {
    if (db.countKnowledgeDocs({ source: 'official' }) === 0) {
      const n = indexLocalSnapshot();
      if (n > 0) console.log(`[DOCS] Indexed ${n} sections from local snapshot.`);
    }
  } catch (e) {
    console.warn('[DOCS] Could not index local snapshot:', e.message);
  }
  // Cheap and local: refresh on every boot so edits to the files take effect.
  try {
    const n = indexSite();
    if (n > 0) console.log(`[DOCS] Indexed ${n} product-page sections (Perch Code, Roost, CLI…).`);
  } catch (e) {
    console.warn('[DOCS] Could not index the product pages:', e.message);
  }
  try {
    const n = indexAppUi();
    if (n > 0) console.log(`[DOCS] Indexed ${n} Perch Terminal app sections.`);
  } catch (e) {
    console.warn('[DOCS] Could not index the Perch Terminal app map:', e.message);
  }
}

module.exports = {
  syncWholeSite,
  sitemapPaths,
  syncOfficialDocs,
  startDocsSyncScheduler,
  ensureKnowledgeBase,
  parseLlmsFull,
  parseAppUi,
  indexAppUi,
  parseSite,
  htmlToSiteMarkdown,
  syncSitePages,
  parseAnnouncements,
  DOCS_PATH,
  APP_UI_PATH
};
