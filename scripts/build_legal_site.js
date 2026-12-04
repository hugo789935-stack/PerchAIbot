#!/usr/bin/env node
'use strict';

/**
 * Builds PerchBot's website into a static site in legal/site/, served by Cloudflare Pages at perchaibot.com:
 * the home page from legal/home.html and one page per Markdown file in PAGES (/privacy, /terms, /your-data...).
 * Only the Markdown those files use is supported: headings, paragraphs, one-level lists, tables, **bold**,
 * _italic_, `code` and [links](url) (absolute, or a path on this site).
 *
 *   node scripts/build_legal_site.js
 *   npx wrangler pages deploy legal/site --project-name perchbot --branch main
 */

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', 'legal');
const out = path.join(root, 'site');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function inline(s) {
  return esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/)[^)\s]*)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])_([^_]+)_(?=[\s).,;:]|$)/g, '$1<em>$2</em>')
    .replace(/\b([\w.+-]+@[\w-]+\.[\w.]+[a-z])\b/g, '<a href="mailto:$1">$1</a>')
    .replace(/(^|[\s(])((?:www\.)?perchai\.app\/[\w\-/]+)/g, '$1<a href="https://$2">$2</a>');
}

function render(md) {
  const lines = md.replace(/\r/g, '').split('\n');
  const html = [];
  let title = '';
  let para = [];
  const flush = () => { if (para.length) { html.push(`<p>${inline(para.join(' '))}</p>`); para = []; } };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) { flush(); continue; }
    const h = line.match(/^(#{1,3}) (.+)$/);
    if (h) {
      flush();
      if (h[1] === '#') title = h[2];
      const id = h[2].toLowerCase().replace(/^\d+\.\s*/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      html.push(`<h${h[1].length} id="${id}">${inline(h[2])}</h${h[1].length}>`);
      continue;
    }
    if (/^- /.test(line)) {
      flush();
      const items = [];
      while (i < lines.length && /^- /.test(lines[i])) items.push(lines[i++].slice(2));
      i--;
      html.push(`<ul>${items.map(t => `<li>${inline(t)}</li>`).join('')}</ul>`);
      continue;
    }
    if (/^\|/.test(line)) {
      flush();
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
      i--;
      const cells = (r) => r.replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      const [head, , ...body] = rows;
      html.push(`<div class="table"><table><thead><tr>${cells(head).map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body.map(r => `<tr>${cells(r).map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    para.push(line.trim());
  }
  flush();
  return { title, body: html.join('\n') };
}

/** The copper pixel branch under the hero: thick near the trunk, thin at the tip, with two twigs. */
function branch() {
  const rects = [];
  const seg = 2;
  for (let i = 0; i < 48; i++) {
    const thick = i < 8 ? 16 : 8;
    rects.push(`<rect x="${i * seg}%" y="${40 - 8 - thick}" width="${seg + 0.3}%" height="${thick}"/>`);
    if (i === 23 || i === 37) rects.push(`<rect x="${i * seg}%" y="16" width="${seg}%" height="8"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" height="40" shape-rendering="crispEdges">${rects.join('')}</svg>`;
}

// Every page of the site, in the order the footer lists them. The header shows the first three.
const PAGES = [
  ['privacy', 'Privacy'],
  ['terms', 'Terms'],
  ['your-data', 'Your data'],
  ['acceptable-use', 'Using PerchBot'],
  ['security', 'Security'],
  ['providers', 'Providers']
];

function page({ title, description, body, current = '', main = 'doc' }) {
  const link = ([href, label]) => `<a href="/${href}"${href === current ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="icon" href="/assets/favicon.png">
<link rel="preload" href="/assets/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css">
</head>
<body class="light-ok">
<header class="bar">
  <a class="brand" href="/"><img src="/assets/perch-mark.png" alt="" width="30" height="30">PerchBot</a>
  <nav aria-label="Site">${PAGES.slice(0, 3).map(link).join('')}</nav>
</header>
<main class="${main}">
${body}
</main>
<footer class="site-foot">
  <p>PerchBot is run by Perch AI. Questions: <a href="mailto:support@perchai.app">support@perchai.app</a></p>
  <nav aria-label="All pages">${PAGES.map(link).join('')}<a href="https://app.perchaibot.com/">Reports console</a><a href="https://www.perchai.app">perchai.app</a></nav>
</footer>
</body>
</html>
`;
}

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const [name] of PAGES) {
  const { title, body } = render(fs.readFileSync(path.join(root, `${name}.md`), 'utf8'));
  fs.writeFileSync(path.join(out, `${name}.html`), page({ title, description: `${title}: PerchBot, the AI assistant of the Perch AI Discord community.`, body, current: name }));
}
const home = fs.readFileSync(path.join(root, 'home.html'), 'utf8').replace('<!--branch-->', branch());
fs.writeFileSync(path.join(out, 'index.html'), page({
  title: 'PerchBot: the AI assistant of the Perch AI Discord',
  description: 'PerchBot answers questions in the Perch AI Discord from the official docs, keeps a ticket for every bug in #help and checks bugs on test machines.',
  body: home,
  main: 'home'
}));

fs.cpSync(path.join(root, 'assets'), path.join(out, 'assets'), { recursive: true });
// Short addresses for the team's tools; everything else is a page of this site.
fs.writeFileSync(path.join(out, '_redirects'), '/console https://app.perchaibot.com/ 302\n/admin https://admin.perchaibot.com/ 302\n');
fs.writeFileSync(path.join(out, '_headers'), `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Frame-Options: DENY
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  Content-Security-Policy: default-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
  Cross-Origin-Opener-Policy: same-origin
  Permissions-Policy: interest-cohort=()
/.well-known/security.txt
  Content-Type: text/plain; charset=utf-8
`);
fs.writeFileSync(path.join(out, 'robots.txt'), 'User-agent: *\nAllow: /\n');
// RFC 9116: where to report a vulnerability. Expires a year after the build, so a stale file is noticed.
fs.mkdirSync(path.join(out, '.well-known'), { recursive: true });
fs.writeFileSync(path.join(out, '.well-known', 'security.txt'), [
  'Contact: mailto:support@perchai.app',
  `Expires: ${new Date(Date.now() + 365 * 86400000).toISOString().replace(/\.\d+Z$/, '.000Z')}`,
  'Preferred-Languages: en, es',
  'Canonical: https://perchaibot.com/.well-known/security.txt',
  'Policy: https://perchaibot.com/security',
  ''
].join('\n'));
console.log(`Built ${fs.readdirSync(out).length} files in ${path.relative(process.cwd(), out) || out}`);
