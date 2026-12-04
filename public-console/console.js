'use strict';
// PerchBot Reports console. Talks to the same-origin API with the access key kept in sessionStorage.
// Everything from the API is rendered as text (or escaped Markdown); media is fetched with the key and shown from blob URLs.
(() => {
  const $ = (s) => document.querySelector(s);
  const KEY = 'perchbot.key';
  let key = sessionStorage.getItem(KEY) || '';
  let current = null;
  const blobs = [];

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) { if (k === 'text') n.textContent = v; else if (v !== false && v != null) n.setAttribute(k, v); }
    for (const c of kids) if (c) n.append(c);
    return n;
  };
  function md(text) {
    const lines = esc(text).split('\n');
    let html = '', list = false;
    const inline = (s) => s.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    for (const raw of lines) {
      const l = raw.trimEnd();
      const li = l.match(/^\s*[-*] (.*)/);
      if (li) { if (!list) { html += '<ul>'; list = true; } html += `<li>${inline(li[1])}</li>`; continue; }
      if (list) { html += '</ul>'; list = false; }
      const h = l.match(/^#{1,6} (.*)/);
      if (h) html += `<h4>${inline(h[1])}</h4>`;
      else if (l.trim()) html += `<p>${inline(l)}</p>`;
    }
    return html + (list ? '</ul>' : '');
  }

  async function api(path, { raw = false } = {}) {
    const res = await fetch(path, { headers: { Authorization: `Bearer ${key}` } });
    if (res.status === 401) { signOut('That key is not valid any more.'); throw new Error('unauthorized'); }
    if (res.status === 429) throw new Error('Too many requests: wait a minute.');
    if (!res.ok) throw new Error(`The API answered ${res.status}`);
    if (raw) return res;
    return (res.headers.get('content-type') || '').includes('json') ? res.json() : res.text();
  }

  function signOut(msg = '') {
    key = ''; sessionStorage.removeItem(KEY);
    for (const u of blobs.splice(0)) URL.revokeObjectURL(u);
    // Nothing of the session survives it: the next sign-in here must not see the previous report.
    current = null;
    listSeq += 1; // answers already on their way belong to the old session
    const det = $('#detail');
    if (det) det.replaceChildren();
    const list = $('#list');
    if (list) list.replaceChildren();
    $('#tabs').hidden = true;
    document.querySelectorAll('.view').forEach((v) => { v.hidden = true; });
    $('#gate').hidden = false;
    $('#keyerr').textContent = msg;
  }

  async function signIn(k) {
    key = k.trim();
    try { await api('/api/v1'); } catch (e) { if (e.message !== 'unauthorized') $('#keyerr').textContent = e.message; return; }
    sessionStorage.setItem(KEY, key);
    $('#gate').hidden = true; $('#tabs').hidden = false;
    show('reports');
  }

  function show(tab) {
    document.querySelectorAll('#tabs button[data-tab]').forEach((b) => b.toggleAttribute('aria-current', b.dataset.tab === tab));
    document.querySelectorAll('#tabs button[data-tab]').forEach((b) => { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); });
    document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== tab; });
    ({ reports: loadList, known: loadKnown, digest: loadDigest, health: loadStatus, connect: loadConnect })[tab]();
  }

  const pills = (r) => el('span', { class: 'meta' },
    el('span', { class: 'pill', text: `#${r.id}` }), el('span', { class: 'pill', text: r.status }), el('span', { class: 'pill', text: r.category || 'other' }),
    r.severity ? el('span', { class: `pill ${r.severity}`, text: r.severity }) : null, r.area ? el('span', { class: 'pill', text: r.area }) : null,
    r.reproduced ? el('span', { class: 'pill repro', text: 'reproduced' }) : null, r.affected > 1 ? el('span', { class: 'pill', text: `${r.affected} affected` }) : null);

  let listTimer = null;
  let listSeq = 0;
  async function loadList() {
    const seq = ++listSeq;
    const p = new URLSearchParams({ limit: '200', status: $('#status').value, category: $('#category').value, severity: $('#severity').value, area: $('#area').value, q: $('#q').value.trim() });
    if ($('#reproduced').checked) p.set('reproduced', 'true');
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    const list = $('#list');
    list.replaceChildren(el('li', {}, el('p', { class: 'empty pad', text: 'Loading…' })));
    api('/api/v1/stats').then((st) => {
      const strip = $('#statsstrip');
      if (!strip) return;
      const sev = ['critical', 'high', 'medium', 'low'].filter((k) => (st.open_by_severity || {})[k] > 0).map((k) => `${st.open_by_severity[k]} ${k}`);
      strip.replaceChildren(document.createTextNode(
        `${st.open} open${sev.length ? ` (${sev.join(', ')})` : ''} · ${st.open_reproduced || 0} reproduced · ${st.new_last_7_days || 0} new in 7 days`));
      strip.hidden = false;
    }).catch(() => { const strip = $('#statsstrip'); if (strip) strip.hidden = true; });
    try {
      const data = await api(`/api/v1/reports?${p}`);
      if (seq !== listSeq) return; // a newer filter (or a sign-out) already owns the list
      list.replaceChildren(...data.reports.map((r) => el('li', {}, el('button', { type: 'button', 'data-id': r.id, 'aria-current': String(current === r.id) },
        el('span', { class: 't', text: r.title }), pills(r)))));
      if (!data.reports.length) list.replaceChildren(el('li', {}, el('p', { class: 'empty pad', text: 'No reports match.' })));
    } catch (e) { if (seq === listSeq) list.replaceChildren(el('li', {}, el('p', { class: 'error pad', text: e.message }))); }
  }

  // The signed link is same-origin whatever host the console is opened on: only its path+query is used.
  const linkSrc = (link) => { try { const u = new URL(link); return u.pathname + u.search; } catch (e) { return null; } };

  function mediaEl(img, src) {
    return /^video\//.test(img.type) ? el('video', { src, controls: '', preload: 'metadata' }) : el('img', { src, alt: img.note || img.name, loading: 'lazy' });
  }

  function addMedia(fig, img, id) {
    const direct = img.link ? linkSrc(img.link) : null;
    if (direct) { fig.prepend(mediaEl(img, direct)); return; }
    api(`/api/v1/reports/${id}/images/${img.n}`, { raw: true }).then((res) => res.blob()).then((b) => {
      const u = URL.createObjectURL(b); blobs.push(u);
      fig.prepend(mediaEl(img, u));
    }).catch(() => fig.prepend(el('p', { class: 'error pad', text: 'Could not load this file.' })));
  }

  const kbdRow = (steps) => steps.length ? el('p', { class: 'keystrokes' }, ...steps.flatMap((k, x) => (x ? [document.createTextNode(' '), el('kbd', { text: k })] : [el('kbd', { text: k })]))) : null;

  function reproBlock(rep, id) {
    const rows = [];
    rows.push(el('p', {}, el('strong', { text: rep.reproduced ? 'Reproduced' : 'Not reproduced' }),
      document.createTextNode(rep.tested_on ? ` · tested on ${rep.tested_on}` : '')));
    if (rep.summary) rows.push(el('p', { text: rep.summary }));
    const ver = [['Started in', rep.started_in], ['Still in', rep.still_in], ['Fixed in', rep.fixed_in]].filter(([, v]) => v);
    if (ver.length) rows.push(el('p', { class: 'meta', text: ver.map(([k, v]) => `${k}: ${v}`).join(' · ') }));
    if (rep.workaround) rows.push(el('p', {}, el('strong', { text: 'Workaround: ' }), document.createTextNode(rep.workaround)));
    if (rep.keystrokes?.length) rows.push(el('div', {}, el('strong', { text: 'Keystrokes: ' }), kbdRow(rep.keystrokes)));
    if (rep.rechecks?.length) {
      rows.push(el('ul', {}, ...rep.rechecks.map((c) => el('li', { text: `${c.version}: ${({ still_there: 'still there', gone: 'gone', unclear: 'unclear' })[c.result] || (c.still_there ? 'still there' : 'gone')}${c.at ? ` · ${String(c.at).slice(0, 10)}` : ''}` }))));
    }
    const media = el('div', { class: 'media' });
    const files = (rep.media || []).slice().sort((a, b) => (/^video\//.test(b.type) ? 1 : 0) - (/^video\//.test(a.type) ? 1 : 0)).slice(0, 12);
    for (const img of files) {
      const fig = el('figure', {}, el('figcaption', {}, el('span', { class: 'src', text: 'Sandbox' }), document.createTextNode(` · ${img.note || img.name}`)));
      media.append(fig);
      addMedia(fig, img, id);
    }
    if (files.length) rows.push(media);
    return el('div', { class: 'card reproblock' }, el('h3', { text: 'Reproduction' }), ...rows);
  }

  async function openReport(id) {
    current = Number(id);
    document.querySelectorAll('#list button').forEach((b) => b.setAttribute('aria-current', String(Number(b.dataset.id) === current)));
    const box = $('#detail');
    for (const u of blobs.splice(0)) URL.revokeObjectURL(u);
    box.replaceChildren(el('p', { class: 'empty', text: 'Loading the report…' }));
    try {
      const [d, mdText, imgs] = await Promise.all([api(`/api/v1/reports/${id}`), api(`/api/v1/reports/${id}?format=md`), api(`/api/v1/reports/${id}/images`).catch(() => ({ images: [] }))]);
      if (current !== Number(id)) return;
      const copy = el('button', { type: 'button', text: 'Copy for Claude' });
      copy.addEventListener('click', async () => { await navigator.clipboard.writeText(mdText); copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy for Claude'; }, 1500); });
      const media = el('div', { class: 'media' });
      const body = el('div', { class: 'md' }); body.innerHTML = md(mdText);
      const hasRepro = d.repro && typeof d.repro === 'object';
      const rep = hasRepro ? await api(`/api/v1/reports/${id}/reproduction`).catch(() => null) : null;
      if (current !== Number(id)) return;
      // Member screenshots stay in the general grid; the sandbox's files show in the reproduction block.
      const gridImages = rep ? imgs.images.filter((x) => x.source !== 'sandbox') : imgs.images;
      box.replaceChildren(el('h2', { text: d.title }), pills(d),
        el('div', { class: 'actions' }, copy, d.url ? el('a', { href: d.url, target: '_blank', rel: 'noopener noreferrer', text: 'Open in Discord' }) : null),
        ...(rep ? [reproBlock(rep, id)] : []),
        el('h3', { text: `Screenshots and videos (${gridImages.length})` }), gridImages.length ? media : el('p', { class: 'empty', text: rep ? 'Only the sandbox\'s, above.' : 'None.' }),
        el('h3', { text: 'Full report' }), body);
      for (const img of gridImages.slice(0, 24)) {
        const fig = el('figure', {}, el('figcaption', {}, el('span', { class: 'src', text: img.source === 'sandbox' ? 'Sandbox' : 'Member' }), document.createTextNode(` · ${img.note || img.name}`)));
        media.append(fig);
        addMedia(fig, img, id);
      }
    } catch (e) { box.replaceChildren(el('p', { class: 'error', text: e.message })); }
  }

  async function loadKnown() {
    const v = $('#known');
    v.replaceChildren(el('h2', { text: 'Known issues' }), el('p', { class: 'empty pad', text: 'Loading…' }));
    const card = (r) => {
      const c = el('div', { class: 'card' }, el('strong', { text: r.title }), el('div', {}, pills(r)), r.summary ? el('p', { text: r.summary }) : null);
      c.classList.add('clickable'); c.addEventListener('click', () => { show('reports'); openReport(r.id); }); return c;
    };
    const group = (title, items) => items.length ? [el('h3', { text: title }), ...items.map(card)] : [];
    try {
      const d = await api('/api/v1/known-issues');
      const open = Array.isArray(d.open) ? d.open : [];
      const fixed = Array.isArray(d.fixed_this_week) ? d.fixed_this_week : [];
      const parts = [...group('Open', open), ...group('Fixed this week', fixed)];
      v.replaceChildren(el('h2', { text: 'Known issues' }), ...(parts.length ? parts : [el('p', { class: 'empty', text: 'No known issues right now.' })]));
    } catch (e) { v.replaceChildren(el('h2', { text: 'Known issues' }), el('p', { class: 'error', text: e.message })); }
  }

  // The last 24 hours, from /api/v1/changes: nothing shows when nothing happened.
  async function whatsNew() {
    try {
      const c = await api('/api/v1/changes?since=24h');
      const open = (id) => () => { show('reports'); openReport(id); };
      const row = (r, extra) => { const b = el('button', { type: 'button', class: 'linkrow' }, el('span', { class: 'pill', text: `#${r.id}` }), document.createTextNode(` ${r.title}${extra ? ` · ${extra}` : ''}`)); b.addEventListener('click', open(r.id)); return el('li', {}, b); };
      const WORD = { still_there: 'still there', gone: 'gone', unclear: 'unclear' };
      const groups = [['New', c.new, () => '', 'new'], ['Reproduced by the sandbox', c.reproduced, () => '', 'reproduced'], ['Re-checked on a newer release', c.rechecked, (r) => `${r.version || ''}: ${WORD[r.result] || r.result}`, 'rechecked'], ['Closed', c.closed, (r) => r.status, 'closed']]
        .filter(([, list]) => Array.isArray(list) && list.length);
      if (!groups.length) return null;
      return el('div', { class: 'card' }, el('strong', { text: 'Last 24 hours' }),
        el('p', { class: 'meta', text: groups.map(([name, list, , key]) => `${(c.counts || {})[key] ?? list.length} ${name.toLowerCase()}`).join(' · ') }),
        ...groups.flatMap(([name, list, extra]) => [el('h4', { text: name }), el('ul', { class: 'plainlist' }, ...list.slice(0, 12).map((r) => row(r, extra(r))))]));
    } catch (e) { return null; }
  }

  async function loadDigest() {
    const v = $('#digest');
    const fresh = await whatsNew();
    try { const t = await api('/api/v1/digest?days=7'); const b = el('div', { class: 'card md' }); b.innerHTML = md(t); v.replaceChildren(el('h2', { text: 'Last 7 days' }), ...(fresh ? [fresh] : []), b); } catch (e) { v.replaceChildren(el('h2', { text: 'Last 7 days' }), el('p', { class: 'error', text: e.message })); }
  }

  const upDown = (ok) => el('span', { class: `pill ${ok ? 'repro' : 'high'}`, text: ok ? 'Up' : 'Down' });
  const when = (ts) => { const d = new Date(typeof ts === 'number' ? ts : ts); return Number.isNaN(d.getTime()) ? String(ts) : d.toISOString().slice(0, 16).replace('T', ' ') + ' UTC'; };

  async function loadStatus() {
    const v = $('#health');
    v.replaceChildren(el('h2', { text: 'Status' }), el('p', { class: 'empty pad', text: 'Loading…' }));
    try {
      const d = await api('/api/v1/status');
      const parts = [el('h2', { text: 'Status' })];
      const checks = Array.isArray(d.perch) ? d.perch : [];
      if (checks.length) {
        parts.push(el('h3', { text: 'Perch' }), el('ul', { class: 'healthlist' }, ...checks.map((c) => el('li', {},
          el('span', { class: 't', text: c.name || c.id }), ' ', upDown(c.ok),
          document.createTextNode(`${c.ms != null ? ` · ${c.ms} ms` : ''}${c.ok === false && c.downSince ? ` · down since ${when(c.downSince)}` : ''}`)))));
      }
      const bot = Array.isArray(d.bot) ? d.bot : [];
      if (bot.length) {
        parts.push(el('h3', { text: 'The bot itself' }), el('dl', { class: 'healthdl' }, ...bot.flatMap((b) => [
          el('dt', {}, upDown(b.ok), document.createTextNode(` ${b.name || b.id}`)),
          el('dd', { text: `${b.detail || ''}${b.since ? ` · since ${when(b.since)}` : ''}` })
        ])));
      }
      if (d.signed_in_chat_check) parts.push(el('p', { class: 'meta', text: `Signed-in chat check: ${typeof d.signed_in_chat_check === 'string' ? d.signed_in_chat_check : JSON.stringify(d.signed_in_chat_check)}` }));
      const raw = el('details', {}, el('summary', { text: 'Raw' }), el('pre', { class: 'block', text: JSON.stringify(d, null, 2) }));
      parts.push(raw);
      v.replaceChildren(...parts);
    } catch (e) { v.replaceChildren(el('h2', { text: 'Status' }), el('p', { class: 'error', text: e.message })); }
  }

  async function keyCard() {
    try {
      const me = await api('/api/v1/me');
      if (!me.key) return null;
      return el('div', { class: 'card' }, el('strong', { text: `Your key: ${me.key.name}` }),
        el('p', { class: 'meta', text: `${me.key.prefix}… · last used ${me.key.last_used ? `${String(me.key.last_used).slice(0, 16).replace('T', ' ')} UTC` : 'never'} · ${me.key.expires ? `expires ${String(me.key.expires).slice(0, 10)}` : 'no expiry'} · ${me.left_this_minute} of ${me.per_minute} requests left this minute` }));
    } catch (e) { return null; }
  }

  async function loadConnect() {
    const o = location.origin;
    const kc = await keyCard();
    $('#connect').replaceChildren(el('h2', { text: 'Connect Claude or any agent' }),
      ...(kc ? [kc] : []),
      el('div', { class: 'card' }, el('strong', { text: 'Claude Code (MCP)' }), el('pre', { class: 'block', text: `claude mcp add --transport http perchbot ${o}/mcp --header "Authorization: Bearer <your access key>"` })),
      el('div', { class: 'card' }, el('strong', { text: 'Claude Desktop / claude.ai' }), el('p', { text: `Add a custom connector with the URL ${o}/mcp. Then, under Advanced → Request headers, add the header Authorization with the value Bearer <your access key>.` })),
      el('div', { class: 'card' }, el('strong', { text: 'REST' }), el('pre', { class: 'block', text: `curl -H "Authorization: Bearer <your access key>" ${o}/api/v1/reports?status=open\ncurl -H "Authorization: Bearer <your access key>" "${o}/api/v1/reports/62?format=md"` }),
        el('p', {}, el('a', { href: '/api/v1/openapi.json', target: '_blank', rel: 'noopener', text: 'OpenAPI spec' }), document.createTextNode(' · '), el('a', { href: '/api/v1/llms.txt', target: '_blank', rel: 'noopener', text: 'Guide for AI agents (llms.txt)' }))),
      el('p', { class: 'empty', text: 'Keys are read-only, limited to 120 requests a minute, and every use is logged. Never paste a key in a public place.' }));
  }

  $('#keyform').addEventListener('submit', (e) => { e.preventDefault(); $('#keyerr').textContent = ''; signIn($('#key').value); $('#key').value = ''; });
  $('#signout').addEventListener('click', () => signOut());
  $('#tabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-tab]'); if (b) show(b.dataset.tab); });
  $('#list').addEventListener('click', (e) => { const b = e.target.closest('button[data-id]'); if (b) openReport(b.dataset.id); });
  $('#filters').addEventListener('input', (e) => { if (e.target.id !== 'q') return; clearTimeout(listTimer); listTimer = setTimeout(loadList, 250); });
  $('#filters').addEventListener('change', (e) => { if (e.target.id !== 'q') loadList(); });
  $('#filters').addEventListener('submit', (e) => e.preventDefault());
  if (key) signIn(key);
})();
