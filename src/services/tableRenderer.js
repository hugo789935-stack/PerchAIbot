'use strict';

/**
 * Renders clean, on-brand PNG images (tables and info cards) with resvg.
 *
 * Palette from the official press kit (perchai.app/press):
 *   Ink #100d0b (background) · Paper #fff8f0 (text) · Patina #2f5e43 / #3d7a52 (primary)
 *   Copper #9a5228 (accent)
 *
 * Rendered at 2x for crisp text in Discord. Output: data/generated/*.png
 * (auto-cleaned after a few hours by cleanupGenerated()).
 */

const fs = require('fs');
const path = require('path');
const { Resvg } = require('@resvg/resvg-js');
const config = require('../config');

const OUTPUT_DIR = path.join(config.DATA_DIR, 'generated');
const SCALE = 2;

const C = {
  ink: '#100d0b',
  panel: '#1a1613',
  panelAlt: '#211c18',
  line: '#2e2722',
  paper: '#fff8f0',
  muted: '#b9ab9c',
  faint: '#7d7065',
  patina: '#2f5e43',
  patinaActive: '#3d7a52',
  patinaText: '#8fc7a3',
  copper: '#9a5228',
  copperText: '#d79a6e',
  yes: '#8fc7a3',
  no: '#e08a7a'
};

const SERIF = "'Libre Baskerville', 'DejaVu Serif', Georgia, 'Times New Roman', serif";
const SANS = "'Inter', 'DejaVu Sans', 'Liberation Sans', 'Helvetica Neue', Arial, sans-serif";

function ensureDir() {
  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

function esc(s) {
  // Control characters are not allowed in XML 1.0 (an ESC in a cell made resvg throw): dropped.
  return String(s ?? '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Rough text width for wrapping (average glyph widths for sans/serif at a given size). */
function textWidth(str, size, { bold = false, serif = false } = {}) {
  let w = 0;
  for (const ch of String(str)) {
    if (/[ilI.,:;'!|]/.test(ch)) w += 0.28;
    else if (/[mwMW@]/.test(ch)) w += 0.86;
    else if (/[A-Z0-9$%]/.test(ch)) w += 0.64;
    else if (/\s/.test(ch)) w += 0.28;
    else if (ch.codePointAt(0) > 0x2000) w += 0.95;
    else w += 0.53;
  }
  return w * size * (bold ? 1.06 : 1) * (serif ? 1.04 : 1);
}

function wrap(text, maxWidth, size, opts = {}) {
  const out = [];
  for (const para of String(text ?? '').split(/\n/)) {
    const words = para.split(/\s+/).filter(Boolean);
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (textWidth(test, size, opts) <= maxWidth || !line) {
        if (!line && textWidth(word, size, opts) > maxWidth) {
          // Hard-break very long tokens (URLs, model ids).
          let chunk = '';
          for (const ch of word) {
            if (textWidth(chunk + ch, size, opts) > maxWidth) { out.push(chunk); chunk = ch; } else chunk += ch;
          }
          line = chunk;
        } else {
          line = test;
        }
      } else {
        out.push(line);
        line = word;
      }
    }
    out.push(line);
  }
  return out.filter((l, i, arr) => l || (i > 0 && i < arr.length - 1));
}

function cellColor(text, highlight) {
  const t = String(text).trim();
  if (/^(✓|✔|yes\b|sí\b|si\b|included|incluido)/i.test(t)) return C.yes;
  if (/^(✗|✘|no\b|not included|no incluido|—$|-$)/i.test(t)) return C.no;
  return highlight ? C.paper : '#e9dfd3';
}

function toPng(svg, filenamePrefix) {
  ensureDir();
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'zoom', value: SCALE },
    font: { loadSystemFonts: true, defaultFontFamily: 'DejaVu Sans' },
    background: C.ink
  });
  const png = resvg.render().asPng();
  const filename = `${filenamePrefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.png`;
  const filePath = path.join(OUTPUT_DIR, filename);
  fs.writeFileSync(filePath, png);
  return { filePath, filename, bytes: png.length };
}

// -----------------------------------------------------------------------------
// Input normalisation
// -----------------------------------------------------------------------------

function parseMarkdownTable(md) {
  const lines = String(md || '').split('\n').map(l => l.trim()).filter(l => l.startsWith('|'));
  if (lines.length < 2) return null;
  const split = l => l.replace(/^\||\|$/g, '').split('|').map(c => c.trim().replace(/\*\*/g, ''));
  const columns = split(lines[0]);
  // Only a full separator row (|---|:--:|) is one: a row whose first cell is "--version" is data.
  const separator = (l) => { const cells = split(l); return cells.length > 0 && cells.every(c => /^:?-+:?$/.test(c)); };
  const rows = lines.slice(1).filter(l => !separator(l)).map(split);
  return { columns, rows };
}

function normalizeRows(rows, nCols) {
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => {
    let cells;
    if (Array.isArray(r)) cells = r;
    else if (r && typeof r === 'object') cells = Array.isArray(r.cells) ? r.cells : Object.values(r);
    else if (typeof r === 'string') cells = r.includes('|') ? r.replace(/^\||\|$/g, '').split('|') : r.split(/\s*[;,]\s*(?=[^)]*(?:\(|$))/);
    else cells = [String(r ?? '')];
    cells = cells.map(c => String(c ?? '').trim());
    while (cells.length < nCols) cells.push('');
    return cells.slice(0, nCols);
  });
}

/** Accepts {columns, rows} | {sections:[{category, rows}]} | {markdown}. */
function normalizeTableData(input = {}) {
  let columns = Array.isArray(input.columns) ? input.columns.map(String) : null;
  let groups = [];

  if (!columns && input.markdown) {
    const parsed = parseMarkdownTable(input.markdown);
    if (parsed) {
      columns = parsed.columns;
      groups.push({ title: '', rows: parsed.rows });
    }
  }

  let sections = input.sections;
  if (typeof sections === 'string') { try { sections = JSON.parse(sections); } catch (e) { sections = null; } }
  if (Array.isArray(sections) && sections.length) {
    for (const s of sections) {
      if (!s) continue;
      if (typeof s === 'string') { try { const p = JSON.parse(s); if (p) groups.push({ title: p.category || p.title || '', rows: p.rows || [] }); } catch (e) { /* skip */ } continue; }
      groups.push({ title: s.category || s.title || '', rows: s.rows || [] });
    }
  }

  let rows = input.rows;
  if (typeof rows === 'string') { try { rows = JSON.parse(rows); } catch (e) { rows = [rows]; } }
  if (Array.isArray(rows) && rows.length) groups.push({ title: '', rows });

  if (!columns || columns.length === 0) {
    const first = groups.find(g => g.rows.length)?.rows?.[0];
    const n = Array.isArray(first) ? first.length : (typeof first === 'string' ? first.split(/[|;,]/).length : 2);
    columns = Array.from({ length: Math.max(2, n) }, (_, i) => (i === 0 ? 'Item' : `Column ${i}`));
  }
  columns = columns.slice(0, 5);
  groups = groups.map(g => ({ title: String(g.title || ''), rows: normalizeRows(g.rows, columns.length) })).filter(g => g.rows.length);
  // A model-made table can't exhaust memory: 60 rows in total, the overflow noted as a last row.
  let total = 0;
  groups = groups.map(g => {
    if (total >= 60) return { title: g.title, rows: [] };
    const keep = g.rows.slice(0, 60 - total);
    const dropped = g.rows.length - keep.length;
    total += keep.length;
    if (dropped > 0) { total += 1; keep.push([`… ${dropped} more rows`, ...Array(Math.max(0, columns.length - 1)).fill('')].slice(0, columns.length)); }
    return { title: g.title, rows: keep };
  }).filter(g => g.rows.length);
  if (groups.length === 0) throw new Error('Table has no rows');
  return { columns, groups };
}

// -----------------------------------------------------------------------------
// Table image
// -----------------------------------------------------------------------------

function renderComparisonTable(options = {}) {
  const title = String(options.title || 'Perch AI').slice(0, 90);
  const subtitle = String(options.subtitle || '').slice(0, 160);
  const { columns, groups } = normalizeTableData(options);
  const highlightIdx = columns.findIndex(c => /perch/i.test(c));

  const width = 1200;
  const pad = 48;
  const tableW = width - pad * 2;
  const firstColW = Math.round(tableW * (columns.length > 3 ? 0.22 : 0.28));
  const otherW = (tableW - firstColW) / Math.max(1, columns.length - 1);
  const colW = columns.map((_, i) => (i === 0 ? firstColW : otherW));
  const colX = colW.reduce((acc, w, i) => { acc.push(i === 0 ? pad : acc[i - 1] + colW[i - 1]); return acc; }, []);
  const cellPad = 16;
  const fs1 = 15;
  const lh = 21;

  let y = pad;
  let body = '';

  // Header
  body += `<text x="${pad}" y="${y + 14}" font-family="${SANS}" font-size="13" font-weight="700" letter-spacing="2" fill="${C.patinaText}">PERCH AI</text>`;
  y += 30;
  const titleLines = wrap(title, tableW, 34, { serif: true, bold: true }).slice(0, 2);
  for (const l of titleLines) {
    y += 40;
    body += `<text x="${pad}" y="${y}" font-family="${SERIF}" font-size="34" font-weight="700" fill="${C.paper}">${esc(l)}</text>`;
  }
  if (subtitle) {
    for (const l of wrap(subtitle, tableW, 17).slice(0, 2)) {
      y += 26;
      body += `<text x="${pad}" y="${y}" font-family="${SANS}" font-size="17" fill="${C.muted}">${esc(l)}</text>`;
    }
  }
  y += 28;

  // Column header row
  const headH = 52;
  body += `<rect x="${pad}" y="${y}" width="${tableW}" height="${headH}" rx="10" fill="${C.panelAlt}"/>`;
  if (highlightIdx > 0) {
    body += `<rect x="${colX[highlightIdx]}" y="${y}" width="${colW[highlightIdx]}" height="${headH}" rx="10" fill="${C.patina}"/>`;
  }
  columns.forEach((col, i) => {
    const lines = wrap(col, colW[i] - cellPad * 2, 15, { bold: true }).slice(0, 2);
    const baseY = y + (lines.length > 1 ? 22 : 32);
    lines.forEach((l, j) => {
      body += `<text x="${colX[i] + cellPad}" y="${baseY + j * 18}" font-family="${SANS}" font-size="15" font-weight="700" fill="${i === highlightIdx ? C.paper : (i === 0 ? C.muted : C.paper)}">${esc(l)}</text>`;
    });
  });
  y += headH + 10;

  // Rows
  let rowIndex = 0;
  for (const g of groups) {
    if (g.title) {
      y += 8;
      body += `<rect x="${pad}" y="${y}" width="4" height="22" rx="2" fill="${C.copper}"/>`;
      body += `<text x="${pad + 14}" y="${y + 17}" font-family="${SANS}" font-size="13" font-weight="700" letter-spacing="1.5" fill="${C.copperText}">${esc(g.title.toUpperCase())}</text>`;
      y += 34;
    }
    for (const row of g.rows) {
      const wrapped = row.map((cell, i) => wrap(cell, colW[i] - cellPad * 2, fs1, { bold: i === 0 }).slice(0, 6));
      const nLines = Math.max(1, ...wrapped.map(w => w.length));
      const rowH = nLines * lh + cellPad * 1.4;
      const bg = rowIndex % 2 === 0 ? C.panel : C.ink;
      body += `<rect x="${pad}" y="${y}" width="${tableW}" height="${rowH}" rx="8" fill="${bg}"/>`;
      if (highlightIdx > 0) {
        body += `<rect x="${colX[highlightIdx]}" y="${y}" width="${colW[highlightIdx]}" height="${rowH}" fill="${C.patina}" fill-opacity="0.16"/>`;
      }
      wrapped.forEach((lines, i) => {
        const color = i === 0 ? C.muted : cellColor(row[i], i === highlightIdx);
        lines.forEach((l, j) => {
          body += `<text x="${colX[i] + cellPad}" y="${y + cellPad + 12 + j * lh}" font-family="${SANS}" font-size="${fs1}" font-weight="${i === 0 ? 700 : 400}" fill="${color}">${esc(l)}</text>`;
        });
      });
      y += rowH + 4;
      rowIndex++;
    }
  }

  // Footer
  y += 24;
  body += `<line x1="${pad}" y1="${y}" x2="${width - pad}" y2="${y}" stroke="${C.line}" stroke-width="1"/>`;
  y += 28;
  const footLeft = options.footer || `Source: perchai.app · ${new Date().toISOString().slice(0, 10)}`;
  body += `<text x="${pad}" y="${y}" font-family="${SANS}" font-size="13" fill="${C.faint}">${esc(footLeft)}</text>`;
  body += `<text x="${width - pad}" y="${y}" font-family="${SERIF}" font-size="14" font-style="italic" fill="${C.patinaText}" text-anchor="end">A team of agents that finishes the work.</text>`;
  const height = Math.round(y + pad - 8);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="${width}" height="${height}" fill="${C.ink}"/>
    <rect x="0" y="0" width="${width}" height="6" fill="${C.patina}"/>
    ${body}
  </svg>`;

  const out = toPng(svg, 'table');
  return { ...out, width: width * SCALE, height: height * SCALE };
}

/**
 * A bar chart in the house style: one row per provider, a bar per plan with its label above
 * ("15x", "∞") and its price and plan name below. Like the "what $1 of plan fee buys" charts.
 *   groups: [{ name, sub, highlight, bars: [{ label, value, price, tier, highlight, infinite }] }]
 * value is the bar height (any unit, scaled to the largest); infinite draws a full bar that fades out.
 */
function renderBarChart(options = {}) {
  const title = String(options.title || 'Perch AI').slice(0, 90);
  const subtitle = String(options.subtitle || '').slice(0, 180);
  const isObj = (x) => x && typeof x === 'object';
  const groups = (Array.isArray(options.groups) ? options.groups : []).filter(isObj).slice(0, 8).map(g => ({
    name: String(g.name || '').slice(0, 40), sub: String(g.sub || '').slice(0, 50), highlight: Boolean(g.highlight),
    bars: (Array.isArray(g.bars) ? g.bars : []).filter(isObj).slice(0, 6).map(b => ({
      label: String(b.label ?? '').slice(0, 14), value: Number(b.value) || 0, price: String(b.price ?? '').slice(0, 16),
      tier: String(b.tier ?? '').slice(0, 18), highlight: Boolean(b.highlight), infinite: Boolean(b.infinite)
    }))
  })).filter(g => g.bars.length);
  const width = 1200, pad = 48, nameW = 300;
  const slots = Math.max(4, ...groups.map(g => g.bars.length));
  const areaX = pad + nameW, areaW = width - pad - areaX;
  const slotW = areaW / slots, barW = Math.min(84, slotW * 0.62);
  const max = Math.max(1, ...groups.flatMap(g => g.bars.filter(b => !b.infinite).map(b => b.value)));
  const BAR_MAX = 74, ROW = 168;
  let body = '';
  let y = pad;
  body += `<text x="${pad}" y="${y + 14}" font-family="${SANS}" font-size="13" font-weight="700" letter-spacing="2" fill="${C.patinaText}">PERCH AI</text>`;
  y += 34;
  for (const l of wrap(title, width - pad * 2, 34, { serif: true }).slice(0, 2)) { y += 40; body += `<text x="${pad}" y="${y}" font-family="${SERIF}" font-size="34" font-weight="700" fill="${C.paper}">${esc(l)}</text>`; }
  if (subtitle) for (const l of wrap(subtitle, width - pad * 2, 17).slice(0, 2)) { y += 28; body += `<text x="${pad}" y="${y}" font-family="${SANS}" font-size="17" fill="${C.muted}">${esc(l)}</text>`; }
  y += 26;
  let defs = '';
  groups.forEach((g, gi) => {
    const top = y, axis = top + 108;
    if (g.highlight) {
      body += `<rect x="${pad - 12}" y="${top + 4}" width="${width - pad * 2 + 24}" height="${ROW - 8}" rx="14" fill="${C.panelAlt}" stroke="${C.patina}" stroke-width="1"/>`;
      body += `<rect x="${pad - 12}" y="${top + 4}" width="6" height="${ROW - 8}" rx="3" fill="${C.copper}"/>`;
    } else if (gi) body += `<line x1="${pad}" y1="${top}" x2="${width - pad}" y2="${top}" stroke="${C.line}" stroke-width="1"/>`;
    body += `<text x="${pad + 8}" y="${top + 72}" font-family="${SANS}" font-size="24" font-weight="700" fill="${g.highlight ? C.patinaText : C.paper}">${esc(g.name)}</text>`;
    if (g.sub) body += `<text x="${pad + 8}" y="${top + 98}" font-family="${SANS}" font-size="15" fill="${g.highlight ? C.copperText : C.muted}">${esc(g.sub)}</text>`;
    body += `<line x1="${areaX}" y1="${axis}" x2="${width - pad}" y2="${axis}" stroke="${C.faint}" stroke-width="1.5"/>`;
    g.bars.forEach((b, bi) => {
      const cx = areaX + slotW * (bi + 0.5), x = cx - barW / 2;
      const strong = b.highlight;
      const fill = strong ? (g.highlight ? C.patinaActive : C.paper) : '#5a4f47';
      let h = b.infinite ? BAR_MAX : (b.value > 0 ? Math.max(4, Math.round((b.value / max) * BAR_MAX)) : 0);
      if (b.infinite) {
        const id = `fade${gi}_${bi}`;
        defs += `<linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${fill}" stop-opacity="1"/><stop offset="0.55" stop-color="${fill}" stop-opacity="0.85"/><stop offset="1" stop-color="${fill}" stop-opacity="0.1"/></linearGradient>`;
        body += `<rect x="${x}" y="${axis - h}" width="${barW}" height="${h}" fill="url(#${id})"/>`;
      } else if (h) body += `<rect x="${x}" y="${axis - h}" width="${barW}" height="${h}" fill="${fill}"/>`;
      const labelCol = strong ? (g.highlight ? (b.infinite || /^\$|free/i.test(b.label) ? C.copperText : C.patinaText) : C.paper) : C.muted;
      body += `<text x="${cx}" y="${axis - h - 9}" font-family="${SANS}" font-size="${strong ? 21 : 18}" font-weight="${strong ? 700 : 400}" fill="${labelCol}" text-anchor="middle">${esc(b.label)}</text>`;
      body += `<text x="${cx}" y="${axis + 25}" font-family="${SANS}" font-size="17" font-weight="${strong ? 700 : 400}" fill="${strong ? C.paper : C.muted}" text-anchor="middle">${esc(b.price)}</text>`;
      body += `<text x="${cx}" y="${axis + 46}" font-family="${SANS}" font-size="14" fill="${strong ? '#e9dfd3' : C.faint}" text-anchor="middle">${esc(b.tier)}</text>`;
    });
    y += ROW;
  });
  const notes = (Array.isArray(options.notes) ? options.notes : []).slice(0, 8);
  if (notes.length) {
    y += 8;
    body += `<line x1="${pad}" y1="${y}" x2="${width - pad}" y2="${y}" stroke="${C.line}" stroke-width="1"/>`;
    y += 10;
    for (const n of notes) for (const l of wrap(String(n), width - pad * 2, 14)) { y += 21; body += `<text x="${pad}" y="${y}" font-family="${SANS}" font-size="14" fill="${C.faint}">${esc(l)}</text>`; }
  }
  y += 34;
  body += `<line x1="${pad}" y1="${y}" x2="${width - pad}" y2="${y}" stroke="${C.line}" stroke-width="1"/>`;
  y += 28;
  body += `<text x="${pad}" y="${y}" font-family="${SANS}" font-size="13" fill="${C.faint}">${esc(options.footer || `Source: each provider's official pages · ${new Date().toISOString().slice(0, 10)}`)}</text>`;
  body += `<text x="${width - pad}" y="${y}" font-family="${SERIF}" font-size="14" font-style="italic" fill="${C.patinaText}" text-anchor="end">perchai.app</text>`;
  const height = Math.round(y + pad - 8);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs>${defs}</defs>
    <rect width="${width}" height="${height}" fill="${C.ink}"/>
    <rect x="0" y="0" width="${width}" height="6" fill="${C.patina}"/>
    ${body}
  </svg>`;
  const out = toPng(svg, 'chart');
  return { ...out, width: width * SCALE, height: height * SCALE };
}

function renderMarkdownTableToImage(markdown, options = {}) {
  return renderComparisonTable({ ...options, markdown });
}

// -----------------------------------------------------------------------------
// Info card (fallback when image generation is unavailable)
// -----------------------------------------------------------------------------

function renderInfoCard(options = {}) {
  const width = 1200;
  const pad = 64;
  const title = String(options.title || 'Perch AI').slice(0, 100);
  const subtitle = String(options.subtitle || '').slice(0, 220);
  const category = String(options.category || 'PERCH AI').toUpperCase().slice(0, 40);
  const highlights = (Array.isArray(options.highlights) ? options.highlights : []).map(String).filter(Boolean).slice(0, 4);

  let y = pad;
  let body = '';
  const badgeW = Math.max(120, textWidth(category, 13, { bold: true }) + 36);
  body += `<rect x="${pad}" y="${y}" width="${badgeW}" height="30" rx="15" fill="${C.patina}"/>`;
  body += `<text x="${pad + badgeW / 2}" y="${y + 20}" font-family="${SANS}" font-size="13" font-weight="700" letter-spacing="1.5" fill="${C.paper}" text-anchor="middle">${esc(category)}</text>`;
  y += 54;
  for (const l of wrap(title, width - pad * 2, 46, { serif: true, bold: true }).slice(0, 3)) {
    y += 54;
    body += `<text x="${pad}" y="${y}" font-family="${SERIF}" font-size="46" font-weight="700" fill="${C.paper}">${esc(l)}</text>`;
  }
  if (subtitle) {
    y += 14;
    for (const l of wrap(subtitle, width - pad * 2, 20).slice(0, 3)) {
      y += 30;
      body += `<text x="${pad}" y="${y}" font-family="${SANS}" font-size="20" fill="${C.muted}">${esc(l)}</text>`;
    }
  }
  if (highlights.length) {
    y += 36;
    const gap = 18;
    const cols = highlights.length > 2 ? 2 : highlights.length;
    const cardW = (width - pad * 2 - gap * (cols - 1)) / cols;
    const rowsOfCards = Math.ceil(highlights.length / cols);
    for (let r = 0; r < rowsOfCards; r++) {
      const items = highlights.slice(r * cols, r * cols + cols).map((h) => {
        const [head, ...rest] = h.split(':');
        const desc = rest.join(':').trim();
        return { head: desc ? head.trim() : '', desc: desc || head.trim() };
      });
      const heights = items.map(it => 44 + (it.head ? 26 : 0) + wrap(it.desc, cardW - 48, 17).slice(0, 4).length * 24);
      const cardH = Math.max(...heights);
      items.forEach((it, i) => {
        const x = pad + i * (cardW + gap);
        body += `<rect x="${x}" y="${y}" width="${cardW}" height="${cardH}" rx="14" fill="${C.panel}" stroke="${C.line}"/>`;
        body += `<rect x="${x}" y="${y + 18}" width="4" height="${cardH - 36}" rx="2" fill="${i % 2 ? C.copper : C.patinaActive}"/>`;
        let cy = y + 38;
        if (it.head) {
          body += `<text x="${x + 24}" y="${cy}" font-family="${SANS}" font-size="18" font-weight="700" fill="${C.paper}">${esc(it.head.slice(0, 48))}</text>`;
          cy += 26;
        }
        for (const l of wrap(it.desc, cardW - 48, 17).slice(0, 4)) {
          body += `<text x="${x + 24}" y="${cy}" font-family="${SANS}" font-size="17" fill="${C.muted}">${esc(l)}</text>`;
          cy += 24;
        }
      });
      y += cardH + gap;
    }
  }
  y += 40;
  body += `<text x="${pad}" y="${y}" font-family="${SERIF}" font-size="16" font-style="italic" fill="${C.patinaText}">A team of agents that finishes the work.</text>`;
  body += `<text x="${width - pad}" y="${y}" font-family="${SANS}" font-size="15" font-weight="700" fill="${C.faint}" text-anchor="end">perchai.app</text>`;
  const height = Math.max(630, Math.round(y + pad - 16));

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <defs>
      <radialGradient id="glow" cx="85%" cy="0%" r="70%">
        <stop offset="0%" stop-color="${C.patina}" stop-opacity="0.55"/>
        <stop offset="100%" stop-color="${C.ink}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${width}" height="${height}" fill="${C.ink}"/>
    <rect width="${width}" height="${height}" fill="url(#glow)"/>
    ${body}
  </svg>`;
  const out = toPng(svg, 'card');
  return { ...out, width: width * SCALE, height: height * SCALE };
}

// Back-compat alias used by older code paths.
const renderNanoBananaCard = renderInfoCard;

/** Save raw image bytes (e.g. from the image model) into the generated folder. */
function saveImageBuffer(buffer, mimeType = 'image/png', prefix = 'image') {
  ensureDir();
  const ext = /jpe?g/.test(mimeType) ? 'jpg' : (/webp/.test(mimeType) ? 'webp' : 'png');
  const filename = `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const filePath = path.join(OUTPUT_DIR, filename);
  fs.writeFileSync(filePath, buffer);
  return { filePath, filename, bytes: buffer.length };
}

/** Delete generated images older than `maxAgeHours`. */
function cleanupGenerated(maxAgeHours = config.retention?.generatedImagesHours || 48) {
  if (!fs.existsSync(OUTPUT_DIR)) return 0;
  const cutoff = Date.now() - maxAgeHours * 3600000;
  let removed = 0;
  for (const f of fs.readdirSync(OUTPUT_DIR)) {
    const p = path.join(OUTPUT_DIR, f);
    try {
      const st = fs.statSync(p);
      if (st.isFile() && st.mtimeMs < cutoff) { fs.unlinkSync(p); removed++; }
    } catch (e) { /* ignore */ }
  }
  return removed;
}


// -----------------------------------------------------------------------------
// Large image splitting (Discord shrinks very tall/wide images until unreadable)
// -----------------------------------------------------------------------------

/** Read width/height from PNG, JPEG or WebP bytes without decoding. */
function imageSize(buf) {
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), type: 'image/png' };
  }
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i < buf.length - 9) {
      if (buf[i] !== 0xff) { i++; continue; }
      const marker = buf[i + 1];
      const len = buf.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5), type: 'image/jpeg' };
      }
      i += 2 + len;
    }
  }
  if (buf.length > 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8X') return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3), type: 'image/webp' };
    if (chunk === 'VP8 ') return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff, type: 'image/webp' };
  }
  return null;
}

/**
 * Find the calmest line (plain background between rows/blocks) near the middle,
 * so the cut doesn't slice through text. Searches the central 40% of the image.
 */
function findCleanCut(href, w, h, tall) {
  const len = tall ? h : w;
  const mid = Math.floor(len / 2);
  try {
    const img = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}"><image width="${w}" height="${h}" xlink:href="${href}"/></svg>`, { fitTo: { mode: 'original' } }).render();
    const px = img.pixels;
    const W = img.width;
    const lum = (x, y) => { const i = (y * W + x) * 4; return 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; };
    const across = tall ? w : h;
    const step = Math.max(1, Math.floor(across / 400));
    const busy = (k) => {
      let sum = 0; let sq = 0; let n = 0;
      for (let a = 0; a < across; a += step) {
        const v = tall ? lum(a, k) : lum(k, a);
        sum += v; sq += v * v; n++;
      }
      const mean = sum / n;
      return sq / n - mean * mean; // variance along the line
    };
    let best = mid;
    let bestScore = Infinity;
    const from = Math.floor(len * 0.3);
    const to = Math.floor(len * 0.7);
    for (let k = from; k < to; k += 2) {
      // Prefer a calm band (3 lines) and stay close to the middle.
      const score = busy(k) + busy(Math.min(len - 1, k + 3)) + busy(Math.max(0, k - 3)) + Math.abs(k - mid) * 0.02;
      if (score < bestScore) { bestScore = score; best = k; }
    }
    return best;
  } catch (e) {
    return mid;
  }
}

const SPLIT_RULES = { tallRatio: 1.35, minTall: 1800, wideRatio: 2.6, minWide: 2600 };

/**
 * If an image is very tall (or very wide), cut it into two halves so each part is
 * readable in Discord. Returns the list of files to send (the original if no split).
 * Halves are cached in data/generated by source size+mtime.
 */
function splitImageIfLarge(filePath) {
  try {
    const st = fs.statSync(filePath);
    const buf = fs.readFileSync(filePath);
    const size = imageSize(buf);
    if (!size || !size.width || !size.height) return [filePath];
    const { width: w, height: h } = size;
    if (w * h > 40e6) return [filePath]; // huge images go as they are: splitting would exhaust memory
    const tall = h >= SPLIT_RULES.minTall && h / w >= SPLIT_RULES.tallRatio;
    const wide = w >= SPLIT_RULES.minWide && w / h >= SPLIT_RULES.wideRatio;
    if (!tall && !wide) return [filePath];

    ensureDir();
    const base = path.basename(filePath).replace(/\.[^.]+$/, '');
    const key = `${base}_${st.size}_${Math.round(st.mtimeMs)}`;
    const out = [1, 2].map(n => path.join(OUTPUT_DIR, `split_${key}_part${n}.png`));
    if (out.every(f => fs.existsSync(f))) return out;

    const href = `data:${size.type};base64,${buf.toString('base64')}`;
    const cut = findCleanCut(href, w, h, tall);
    const parts = tall
      ? [{ x: 0, y: 0, cw: w, ch: cut }, { x: 0, y: cut, cw: w, ch: h - cut }]
      : [{ x: 0, y: 0, cw: cut, ch: h }, { x: cut, y: 0, cw: w - cut, ch: h }];
    parts.forEach((pt, i) => {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${pt.cw}" height="${pt.ch}" viewBox="${pt.x} ${pt.y} ${pt.cw} ${pt.ch}"><image x="0" y="0" width="${w}" height="${h}" xlink:href="${href}"/></svg>`;
      const png = new Resvg(svg, { fitTo: { mode: 'original' } }).render().asPng();
      fs.writeFileSync(out[i], png);
    });
    return out;
  } catch (err) {
    console.warn('[IMAGES] Could not split image:', err.message);
    return [filePath];
  }
}

module.exports = {
  renderComparisonTable,
  renderBarChart,
  splitImageIfLarge,
  imageSize,
  renderMarkdownTableToImage,
  renderInfoCard,
  renderNanoBananaCard,
  saveImageBuffer,
  cleanupGenerated,
  normalizeTableData,
  OUTPUT_DIR,
  COLORS: C
};
