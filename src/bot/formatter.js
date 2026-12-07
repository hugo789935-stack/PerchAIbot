'use strict';

const { EmbedBuilder, AttachmentBuilder, MessageFlags } = require('discord.js');

/**
 * Extract image URLs (standard image extensions and X/Twitter media URLs)
 */
function extractImageUrls(text) {
  if (!text || typeof text !== 'string') return [];
  const urls = [];
  const imgRegex = /https?:\/\/[^\s<>()]+?\.(?:png|jpg|jpeg|gif|webp)(?:\?[^\s<>()]*)?/gi;
  let match;
  while ((match = imgRegex.exec(text)) !== null) {
    urls.push(match[0]);
  }
  const xRegex = /https?:\/\/pbs\.twimg\.com\/media\/[^\s<>()]+(?:\?[^\s<>()]*)?/gi;
  while ((match = xRegex.exec(text)) !== null) {
    urls.push(match[0]);
  }
  return [...new Set(urls)];
}

/** The cut at `at`, moved before a markdown link, <…> token or `code` span it would fall inside. */
function safeCut(text, at, maxLength) {
  const head = text.slice(0, at);
  const tail = text.slice(at, at + 600);
  const candidates = [];
  // [label](url): an opening "[" with no "](…)" closed before the cut.
  const lb = head.lastIndexOf('[');
  if (lb !== -1 && !/\]\([^)]*\)/.test(head.slice(lb)) && /^[^\n]*?\)/.test(tail) && /\]\(/.test(head.slice(lb) + tail.split(')')[0])) candidates.push(lb);
  // <https://…>, <@id>, <#id>, <t:…:R>, <:emoji:id>
  const lt = head.lastIndexOf('<');
  if (lt !== -1 && !head.slice(lt).includes('>') && /^[^\s<]*>/.test(tail)) candidates.push(lt);
  // An odd number of single backticks on the last line: inside `code`.
  const lastLine = head.slice(head.lastIndexOf('\n') + 1);
  if (((lastLine.replace(/```/g, '').match(/`/g) || []).length % 2) === 1) candidates.push(head.lastIndexOf('`'));
  const back = Math.min(...candidates.filter(i => i > 0), at);
  return back < at && back > maxLength * 0.3 ? back : at;
}

/** A message for Discord's 2000-character limit: cut at a line end (or a space), code fences closed, "…" when cut. */
function fitMessage(text, max = 1990) {
  const t = String(text ?? '');
  if (t.length <= max) return t;
  let cut = t.lastIndexOf('\n', max - 4);
  if (cut < max * 0.5) cut = t.lastIndexOf(' ', max - 4);
  if (cut < max * 0.5) cut = max - 4;
  cut = safeCut(t, cut, max);
  let out = t.slice(0, cut).trimEnd();
  if (((out.match(/```/g) || []).length % 2) === 1) out = `${out.slice(0, max - 8)}\n\`\`\``;
  return `${out}\n…`.slice(0, max);
}

/**
 * Intelligently split long messages into clean Discord chunks (max 1900 chars each)
 * respecting code blocks, paragraphs, and sentence boundaries.
 */
function splitMessage(text, { maxLength = 1900 } = {}) {
  if (!text || typeof text !== 'string') return [''];
  if (text.length <= maxLength) return [text];

  const chunks = [];
  let remaining = text;

  while (remaining.length > 0) {
    if (remaining.length <= maxLength) {
      chunks.push(remaining);
      break;
    }

    let splitIndex = -1;

    // 1. Try to split at paragraph boundary (\n\n)
    const doubleNewlineIndex = remaining.lastIndexOf('\n\n', maxLength);
    if (doubleNewlineIndex > maxLength * 0.35) {
      splitIndex = doubleNewlineIndex;
    }

    // 2. Try to split at single newline (\n)
    if (splitIndex === -1) {
      const singleNewlineIndex = remaining.lastIndexOf('\n', maxLength);
      if (singleNewlineIndex > maxLength * 0.35) {
        splitIndex = singleNewlineIndex;
      }
    }

    // 3. Try to split at sentence boundary (. ! ?)
    if (splitIndex === -1) {
      const sentenceRegex = /[.!?]\s+/g;
      let match;
      let lastSentenceIndex = -1;
      while ((match = sentenceRegex.exec(remaining.slice(0, maxLength))) !== null) {
        lastSentenceIndex = match.index + 1;
      }
      if (lastSentenceIndex > maxLength * 0.35) {
        splitIndex = lastSentenceIndex;
      }
    }

    // 4. Try to split at whitespace
    if (splitIndex === -1) {
      const spaceIndex = remaining.lastIndexOf(' ', maxLength);
      if (spaceIndex > maxLength * 0.3) {
        splitIndex = spaceIndex;
      }
    }

    // 5. Fallback hard split if no whitespace found
    if (splitIndex <= 0) {
      splitIndex = maxLength;
    }

    // Never cut inside a markdown link, a <…> link/mention/timestamp or an inline code span: move the
    // cut back to just before it (when that still leaves a real chunk).
    splitIndex = safeCut(remaining, splitIndex, maxLength);

    let chunk = remaining.slice(0, splitIndex).trim();
    remaining = remaining.slice(splitIndex).trim();

    // A code fence left open by the cut is closed first and reopened in the next chunk: a bold marker added
    // after that lands outside the code, never inside it.
    let reopenedFence = false;
    const codeBlockCount = (chunk.match(/```/g) || []).length;
    if (codeBlockCount % 2 !== 0) {
      // Find open language if any
      const lastFence = chunk.lastIndexOf('```');
      const fenceMatch = chunk.slice(lastFence).match(/^```([a-zA-Z0-9_-]*)/);
      const lang = fenceMatch ? fenceMatch[1] : '';
      chunk += '\n```';
      remaining = '```' + lang + '\n' + remaining;
      reopenedFence = true;
    }

    // Bold left open by the cut (outside code): closed here, reopened in the next chunk (not in front of a
    // reopened code fence, which must start its line).
    const bare = chunk.replace(/```[\s\S]*?(```|$)/g, '').replace(/`[^`\n]*`/g, '');
    if (((bare.match(/\*\*/g) || []).length % 2) === 1) {
      chunk += '**';
      if (!reopenedFence) remaining = `**${remaining}`;
    }

    if (chunk) {
      chunks.push(chunk);
    }
  }

  return chunks.length > 0 ? chunks : [text];
}

// One emoji "unit": a pictograph (with optional variation selector, skin tone and ZWJ parts),
// a flag pair or a keycap. Plain symbols such as ✔ → © ™ are left alone.
const EMOJI_RE = /(?:[\u{1F1E6}-\u{1F1FF}]{2}|[#*0-9]\uFE0F?\u20E3|(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F)[\u{1F3FB}-\u{1F3FF}]?(?:\u200D(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F?)[\u{1F3FB}-\u{1F3FF}]?)*)/gu;

/**
 * Keep answers almost emoji-free: emojis used as bullet or heading decoration are removed,
 * and at most `max` emojis survive elsewhere. Code blocks and inline code are untouched.
 */
function limitEmojis(text, { max = 1 } = {}) {
  if (!text) return text;
  const code = [];
  let t = String(text).replace(/(```[\s\S]*?```|`[^`\n]+?`)/g, (m) => { code.push(m); return `\u0000${code.length - 1}\u0000`; });
  // Decorative emojis at the start of a line, a bullet or a heading.
  t = t.replace(new RegExp(`^([ \\t]*(?:[-*]\\s+|\\d+[.)]\\s+|#{1,3}\\s+|>\\s+|-#\\s+)?(?:\\*\\*)?)(?:${EMOJI_RE.source}\\s*)+`, 'gmu'), '$1');
  // Emojis glued to the end of a heading or a bullet line: a scan from the end of the line, not a
  // nested regex (that one took seconds on repeated ZWJ emojis).
  const emojiEnd = new RegExp(`${EMOJI_RE.source}\\s*$`, 'u');
  t = t.split('\n').map((line) => {
    if (!/^(?:#{1,3}|[-*])\s+\S/.test(line)) return line;
    let out = line.replace(/\s+$/, '');
    for (;;) {
      const m = out.match(emojiEnd);
      if (!m) break;
      const before = out.slice(0, m.index).replace(/\s+$/, '');
      if (!/^(?:#{1,3}|[-*])\s+\S/.test(before)) break;
      out = before;
    }
    return out;
  }).join('\n');
  let kept = 0;
  t = t.replace(EMOJI_RE, (m) => (kept++ < max ? m : ''));
  t = t.replace(/[ \t]+([.,!?:;])/g, '$1').replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+$/gm, '');
  return t.replace(/\u0000(\d+)\u0000/g, (_, i) => code[Number(i)]);
}

/**
 * Format answer into clean message chunks for Discord.
 * Cleans up spacing artifacts, converts unsupported Discord markdown (e.g. #### -> ###),
 * ensures "Perch AI" brand consistency, strips trailing incomplete tables, and prevents provider leakages.
 */
function formatAnswerChunks(result) {
  let cleanAnswer = (result?.answer || '').trim();

  // House style: no lightning bolts, and emojis kept to a minimum.
  cleanAnswer = cleanAnswer.replace(/\s*⚡\uFE0F?/g, '');
  // Typographic look-alikes some models write ("GLM‑5.3" with a non-breaking hyphen, narrow spaces):
  // plain characters, so names can be searched and commands copied.
  cleanAnswer = cleanAnswer.replace(/[\u2010\u2011]/g, '-').replace(/[\u00A0\u2007\u202F]/g, ' ').replace(/[\u200B\u2060\uFEFF]/g, '');
  // "$10 /mo", "$20 / month" → "$10/mo".
  cleanAnswer = cleanAnswer.replace(/(\$\s?\d[\d,.]*|€\s?\d[\d,.]*|\d[\d,.]*\s?€)\s+\/\s*(mo|month|yr|year|week|day)\b/g, '$1/$2');
  // Never post a leftover raw tool call ("<tool_call><function=…>…") to Discord.
  cleanAnswer = cleanAnswer.replace(/<tool_call>[\s\S]*?(<\/tool_call>|$)/gi, '').replace(/<function=[\w.-]+>[\s\S]*?(<\/function>|$)/gi, '').trim();
  // ...or a model's thinking channel ("<|channel>thought … <channel|>").
  cleanAnswer = cleanAnswer.replace(/<\|channel\|?>[\s\S]*?<\|?channel\|>/gi, '').replace(/<\|?channel\|?>/gi, '').trim();
  // ...or a tool written as its own tag (<search_docs query="ACP"></search_docs>).
  const toolNames = (() => { try { return require('../tools').toolNames || []; } catch (e) { return []; } })();
  const names = Array.isArray(toolNames) ? toolNames : typeof toolNames === 'function' ? toolNames() : [];
  if (names.length) cleanAnswer = cleanAnswer.replace(new RegExp(`<(${names.join('|')})\\b[^>]*?(\\/>|>[\\s\\S]*?<\\/\\1\\s*>)`, 'gi'), '').trim();
  // ...or as a command line on its own ("!search_docs ACP support", "search_docs(query=\"ACP\")").
  if (names.length) cleanAnswer = cleanAnswer.replace(new RegExp(`^[ \\t]*[!/]?(${names.join('|')})(\\([^)\\n]*\\)|[ \\t]+[^\\n]*)?[ \\t]*$`, 'gim'), (m, n, rest) => (/^[ \t]*[!/]|\(/.test(m) || !rest ? '' : m)).trim();
  // "*-# Source: …*": Discord only renders small text when the line starts with "-#", so drop the wrapper.
  cleanAnswer = cleanAnswer.replace(/^[ \t]*(\*{1,2}|_{1,2})(-# [^\n]*?)\1[ \t]*$/gm, '$2');
  // The source line goes last (smaller models sometimes open with it); one copy only.
  {
    const lines = cleanAnswer.split('\n');
    const src = [];
    const rest = lines.filter(l => (/^-# Source\b/i.test(l.trim()) ? (src.includes(l.trim()) || src.push(l.trim()), false) : true));
    if (src.length && rest.some(l => l.trim())) cleanAnswer = `${rest.join('\n').trim()}\n\n${src.join('\n')}`;
  }
  // Smaller models misspell Perch's router ("Roast routing").
  cleanAnswer = cleanAnswer.replace(/\bRoast(?=\s+(?:routing|router|picks|auto|mode)\b)/g, 'Roost');
  cleanAnswer = limitEmojis(cleanAnswer, { max: result?.maxEmojis ?? 1 });

  // Strip internal tags, thoughts, or raw provider leakages
  cleanAnswer = cleanAnswer.replace(/^\[(Low|Medium|High) effort.*?\]\s*/i, '');
  cleanAnswer = cleanAnswer.replace(/^([🧠⚡🔬].*?\n\n)/, '');
  cleanAnswer = cleanAnswer.replace(/\n\n> \*Answer generated by.*?\*$/i, '');
  cleanAnswer = cleanAnswer.replace(/\n\n> \*?Gemini 4 (Argon|Carbon|Hydrogen).*?\*?$/i, '');
  cleanAnswer = cleanAnswer.replace(/\n\n-# \*?Gemini 4 (Argon|Carbon|Hydrogen).*?\*?$/i, '');
  // Strip any occurrence of "via Perch AI's Roost router" or "powered through Perch AI's intelligent Roost multi-model router"
  cleanAnswer = cleanAnswer.replace(/\s*(?:,\s*)?(?:powered\s+through\s+Perch\s+AI(?:'s)?\s+intelligent\s+Roost\s+multi-model\s+router\.?|powered\s+(?:through|by)\s+Perch\s+AI(?:'s)?\s+Roost\s+router\.?|via\s+Perch\s+AI(?:'s)?\s+Roost\s+router!?\.?)/gi, '');
  cleanAnswer = cleanAnswer.replace(/\s*via\s+Perch\s+AI(?:'s)?\s+Roost\s+router!?/gi, '');
  // Strip any accidental claim that Gemini is Perch AI's model (it is developed by Google)
  cleanAnswer = cleanAnswer.replace(/\bPerch\s+AI(?:'s)?\s+(?:ultra-low\s+latency\s+model|deep\s+reasoning\s+model|model\s+for\s+sub-second\s+responses)\b/gi, "Google's model");
  cleanAnswer = cleanAnswer.replace(/\bPerch\s+AI(?:'s)?\s+Gemini\b/gi, "Google's Gemini");
  // Strip any accidental opengraph-image links in text to avoid Discord 25KB file cards
  cleanAnswer = cleanAnswer.replace(/https?:\/\/[^\s<>()]+opengraph[^\s<>()]*/gi, '');
  // Strip any trailing signoff or footer (e.g. "\n\n*Perch*", "\n\nPerch AI", "\n\n-# *Perch AI*")
  cleanAnswer = cleanAnswer.replace(/\n+\s*(?:-#\s*)?[*_~]*\s*Perch(?:\s*AI)?(?:\s*Bot)?\s*[*_~]*\s*$/i, '');

  // Email addresses read better as plain text than as `code`.
  cleanAnswer = cleanAnswer.replace(/`([\w.+-]+@[\w-]+(?:\.[\w-]+)+)`/g, '$1');

  // Protect code blocks and inline code spans from regex interference
  const codeSnippets = [];
  // The placeholder carries a random part: a model that prints "__PERCH_CODE_TOKEN_0__" itself can't
  // collide with it, and a token that isn't ours is left as it was.
  const nonce = Math.random().toString(36).slice(2, 8).toUpperCase();
  let protectedText = cleanAnswer.replace(/(```[\s\S]*?```|`[^`\n]+?`)/g, (match) => {
    codeSnippets.push(match);
    return `__PERCH_CODE_${nonce}_${codeSnippets.length - 1}__`;
  });

  // 0. Headings only make sense in long answers: in short ones, the model's ##/### become bold lines.
  if (protectedText.length < 900) protectedText = protectedText.replace(/^[ \t]*#{1,3}[ \t]+(.+?)[ \t]*$/gm, '**$1**');

  // 1. Convert #### (H4) or deeper to ### (H3) because Discord only supports H1, H2, and H3
  protectedText = protectedText.replace(/^[ \t]*#{4,}\s+(.+)$/gm, '### $1');

  // 2. Convert Unicode bullets (• or ●) to native Discord markdown list items (- )
  protectedText = protectedText.replace(/^[ \t]*[•●]\s+/gm, '- ');

  // 3. Wrap bare slash commands inside parentheses with backticks: e.g. "(/model laguna-s)" -> "(`/model laguna-s`)"
  protectedText = protectedText.replace(/\((\/[a-zA-Z0-9_-]+(?:\s+[\w.-]+)*)\)/g, '(`$1`)');

  // 4. Fix missing space before opening parenthesis: e.g. "2.1(" -> "2.1 (" (avoiding markdown links "[text](url)")
  // (never inside a link: "wiki/Rust_(programming_language)" keeps its parenthesis)
  protectedText = protectedText.replace(/(?:https?:\/\/|<https?:\/\/)\S+|([a-zA-Z0-9.,:;!])\((?!\))/g, (m, ch) => (ch === undefined ? m : `${ch} (`));

  // 5. Fix spaces inside parentheses and brackets: e.g. "( foo )" -> "(foo)"
  protectedText = protectedText.replace(/\(\s+/g, '(');
  protectedText = protectedText.replace(/\s+\)/g, ')');
  protectedText = protectedText.replace(/\[\s+/g, '[');
  protectedText = protectedText.replace(/\s+\]/g, ']');

  // 6. Clean extra spaces before punctuation
  protectedText = protectedText.replace(/ +([.,!?:;])/g, '$1');

  // 7. Ensure strict brand name: always "Perch AI" (never just "in Perch" or "with Perch")
  protectedText = protectedText.replace(/\b([Ii]n|[Ww]ith|[Oo]n|[Ff]rom|[Uu]sing|[Tt]o|[Ii]nto|[Aa]bout|[Ee]n|[Cc]on|[Dd]e|[Pp]ara|[Ss]obre)\s+perch\b(?!\s*ai\b)/gi, '$1 Perch AI');
  protectedText = protectedText.replace(/\bPerch\b(?!\s*(?:AI|Bot|Terminal|Roost|Web|Desktop|CLI|Flock|Code|Cloud|Remote|Writing|Pro|Ultra|Starter|Token|Tokens|Data|team|Team)\b)(?![\w.-]*\.(?:app|com)\b)/g, 'Perch AI');

  // 8. Convert any markdown pipe tables to clean Discord nested bullet sections
  const tableRegex = /((?:^[ \t]*\|[^\n]+\|[ \t]*\n)(?:^[ \t]*\|(?:\s*:?-+:?\s*\|)+[ \t]*\n)(?:^[ \t]*\|[^\n]+\|[ \t]*(?:\n|$))+)/gm;
  protectedText = protectedText.replace(tableRegex, (match) => {
    const lines = match.trim().split('\n').filter(l => l.trim().startsWith('|'));
    if (lines.length < 3) return match;

    const headers = lines[0].split('|').slice(1, -1).map(h => h.trim());
    const rows = lines.slice(2);

    let output = '';
    for (const row of rows) {
      const cells = row.split('|').slice(1, -1).map(c => c.trim());
      if (cells.length === 0 || cells.every(c => !c)) continue;

      const rowTitle = cells[0];
      output += protectedText.length < 900 ? `\n**${rowTitle.replace(/^\*\*(.*)\*\*$/, '$1')}**\n` : `\n### ${rowTitle}\n`;
      for (let i = 1; i < headers.length; i++) {
        const header = headers[i];
        let val = cells[i] || 'N/A';
        val = val.replace(/<br\s*\/?>/gi, '\n  • ');
        output += `- **${header}**: ${val}\n`;
      }
    }
    return output + '\n';
  });

  // 8b. House style: no em dashes (use a comma), no headings in short answers,
  //     and links wrapped in <> so Discord doesn't add big previews.
  const dash = (m, a) => (/[,:;(]/.test(a) ? `${a} ` : `${a}, `);
  protectedText = protectedText.replace(/(\S)[ \t]*—[ \t]*(?=\S)/g, dash).replace(/(\S)[ \t]+–[ \t]+(?=\S)/g, dash).replace(/,\s*,/g, ',').replace(/([:;])(\*{1,2}|_)?, /g, '$1$2 ');
  // Home-made currency conversions ("€250 (~$270)"): the
  // model isn't given exchange rates, so the converted number is invented. Keep the original currency.
  protectedText = protectedText.replace(/(€\s?\d[\d,.]*\+?)\s*\((?:~|≈|about |approx\.?\s?|roughly )\s?(?:US)?\$\s?\d[\d,.]*\+?\)/gi, '$1');
  // Em dashes the rule above can't reach: "— point" opening a line is a bullet, one closing a line goes.
  protectedText = protectedText.replace(/^([ \t]*)—[ \t]*/gm, '$1- ').replace(/[ \t]*—[ \t]*$/gm, '').replace(/—/g, ', ');
  // A URL may hold balanced parentheses (Wikipedia): they stay part of it.
  protectedText = protectedText.replace(/(?<!\]\()(?<!<)\b(https?:\/\/(?:[^\s<>()]|\([^\s<>()]*\))*(?:[^\s<>().,;:!?'"*_\]]|\([^\s<>()]*\)))/g, '<$1>');

  // 9. Replace any remaining stray <br> tags with newlines
  protectedText = protectedText.replace(/<br\s*\/?>/gi, '\n');

  // 9b. Bold inside a bold line ("**Cursor Pro (now called **Plus**):**") breaks Discord's rendering:
  //     the inner markers go, the line stays bold.
  protectedText = protectedText.replace(/^([ \t]*(?:[-*][ \t]+)?)\*\*(.+)\*\*(:?)[ \t]*$/gm, (m, lead, inner, colon) => (/\*\*/.test(inner) ? `${lead}**${inner.replace(/\*\*/g, '')}**${colon}` : m));
  // 9c. Attachments show under the text in Discord, never above it.
  protectedText = protectedText.replace(/\b(attached|shown|included)\s+above\b/gi, '$1');
  // 9d. "1 M context", "128 K tokens" → "1M", "128K".
  protectedText = protectedText.replace(/\b(\d+(?:\.\d+)?)\s(K|M)\b(?=[- ]?(?:tokens?|context|output|window))/g, '$1$2');

  // 12. Turn "Note: ..." into Discord subtext (-# ...)
  protectedText = protectedText.replace(/^(Note:\s*.+)$/gm, '-# $1');

  // 13. Strip trailing incomplete markdown tables or dangling table headers
  protectedText = protectedText.replace(/\n+[ \t]*\|[^\n]+\|[ \t]*\n[ \t]*\|(?:\s*:?-+:?\s*\|)+[ \t]*$/g, '');
  protectedText = protectedText.replace(/\n+[ \t]*\|[^\n]+\|[ \t]*$/g, '');

  // 14. Final pass: strip any trailing signoff or footer that may have been formed after replacements
  protectedText = protectedText.replace(/\n+\s*(?:-#\s*)?[*_~]*\s*Perch(?:\s*AI)?(?:\s*Bot)?\s*[*_~]*\s*$/i, '');

  // Restore protected code snippets with internal trimming for single inline backticks
  cleanAnswer = protectedText.replace(new RegExp(`__PERCH_CODE_${nonce}_(\\d+)__`, 'g'), (m, idx) => {
    let code = codeSnippets[Number(idx)];
    if (code === undefined) return m;
    if (code.startsWith('`') && !code.startsWith('```')) {
      code = code.replace(/^`\s+/, '`').replace(/\s+`$/, '`');
    }
    return code;
  });

  cleanAnswer = cleanAnswer.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').replace(/\*\*\*\*/g, '').trim();

  const targetMax = 1900;
  const chunks = splitMessage(cleanAnswer, { maxLength: targetMax });

  return chunks;
}

/**
 * Full formatted answer text (joined chunks).
 */
function formatAnswerText(result) {
  const chunks = formatAnswerChunks(result);
  return chunks.join('\n\n');
}

/** Embed version of an answer (used by the dashboard preview and staff tools). */
function createAnswerEmbed(result) {
  const text = formatAnswerText(result);
  return new EmbedBuilder()
    .setColor(0x2f5e43)
    .setDescription(text.length > 4000 ? `${text.slice(0, 3990)}…` : text);
}

const fs = require('fs');
const path = require('path');
const ALLOWED_IMAGE_DIRS = [
  path.resolve(__dirname, '..', '..', 'public', 'assets'),
  path.resolve(require('../config').DATA_DIR, 'generated')
];

/** Only attach local images produced by our tools or shipped in public/assets. */
function buildFiles(images, max = 4) {
  const files = [];
  const expanded = [];
  const { splitImageIfLarge } = require('../services/tableRenderer');
  const allowed = (f) => {
    let abs;
    try { abs = fs.realpathSync(f); } catch (e) { abs = path.resolve(f); }
    return ALLOWED_IMAGE_DIRS.some(d => abs.startsWith(d + path.sep) || abs === d);
  };
  for (const img of Array.isArray(images) ? images : []) {
    // The split writes halves into data/generated, so the allowed-dirs check runs before it, not after.
    if (typeof img === 'string' && !/^https?:/i.test(img) && allowed(path.resolve(img))) expanded.push(...splitImageIfLarge(path.resolve(img)));
    else expanded.push(img);
  }
  for (const img of expanded) {
    if (typeof img !== 'string' || /^https?:/i.test(img)) continue;
    const abs = path.resolve(img);
    if (!ALLOWED_IMAGE_DIRS.some(d => abs.startsWith(d + path.sep))) continue;
    if (!/\.(png|jpe?g|webp|gif)$/i.test(abs)) continue;
    try {
      const st = fs.statSync(abs);
      if (!st.isFile() || st.size > 24 * 1024 * 1024) continue;
    } catch (e) { continue; }
    files.push(new AttachmentBuilder(abs, { name: path.basename(abs).replace(/^split_(.+?)_\d+_\d+_part(\d)/, '$1_part$2').replace(/_\d{10,}_[a-z0-9]+(?=\.)/, '') }));
    if (files.length >= max) break;
  }
  return files;
}

/**
 * Images (local paths) plus official videos requested by tools ({ video: key }).
 * Videos are uploaded when they fit the server's limit; the rest come back as `links`
 * to post bare on their own line, so Discord shows its inline player.
 */
async function buildMedia(result, guild) {
  const items = Array.isArray(result?.images) ? result.images : [];
  const files = buildFiles(items.filter(x => typeof x === 'string'));
  const requests = items.filter(x => x && typeof x === 'object' && x.video);
  if (!requests.length) return { files, links: [], videoNames: [] };
  let used = 0;
  for (const f of files) {
    try { used += fs.statSync(f.attachment).size; } catch (e) { /* buffer or gone */ }
  }
  const videos = require('../services/videos');
  const prepared = await videos.prepare(requests, guild, { usedBytes: used }).catch(() => ({ files: [], links: [] }));
  for (const v of prepared.files) files.push(new AttachmentBuilder(v.path, { name: v.name, description: String(v.title || '').slice(0, 1000) }));
  return { files, links: prepared.links, videoNames: prepared.files.map(v => ({ name: v.name, title: v.title, url: videos.byKey(v.name.replace(/\.mp4$/, ''))?.mp4 })) };
}

function videoLinkMessage(links) {
  // One message: Discord refuses more than 2000 characters.
  return fitMessage(links.map(l => `**${l.title}**\n${l.url}`).join('\n\n'));
}

function mentionsFor(result) {
  // Never ping anyone unless the router explicitly asked for it (staff escalation).
  return {
    parse: [],
    repliedUser: false,
    users: result?.mentions?.users || [],
    roles: result?.mentions?.roles || []
  };
}

/**
 * Send an answer to a message (as a reply) or a channel/thread.
 * Long answers are split into several messages; images go on the first one.
 */
async function sendAnswer({ target, result, isReply = true }) {
  const chunks = formatAnswerChunks(result).filter(c => c && c.trim());
  if (chunks.length === 0) chunks.push('…');
  const destination = target.channel || target;
  const { files, links, videoNames } = await buildMedia(result, target.guild || destination.guild);
  let firstSent = null;
  const all = [];

  for (let i = 0; i < chunks.length; i++) {
    const payload = { content: chunks[i], allowedMentions: mentionsFor(result) };
    if (i === 0 && files.length) payload.files = files;
    const send = async (p) => {
      if (i === 0 && isReply && typeof target.reply === 'function') {
        try {
          return await target.reply({ ...p, failIfNotExists: false });
        } catch (e) {
          if (typeof destination.send !== 'function') throw e;
        }
      }
      return destination.send(p);
    };
    try {
      const msg = await send(payload);
      if (i === 0) firstSent = msg;
      if (msg) all.push(msg);
    } catch (err) {
      console.warn(`[FORMATTER] Delivery error on chunk ${i}: ${err.message}. Retrying without files...`);
      // An upload that was too big still reaches the user as a playable link.
      if (payload.files) for (const v of videoNames) if (v.url) links.push({ title: v.title, url: v.url });
      delete payload.files;
      try {
        const msg = await send(payload);
        if (i === 0) firstSent = msg;
        if (msg) all.push(msg);
      } catch (retryErr) {
        console.error(`[FORMATTER] Failed to send chunk ${i}:`, retryErr.message);
      }
    }
    if (i < chunks.length - 1) await new Promise(r => setTimeout(r, 300));
  }
  if (links.length) {
    const m = await destination.send({ content: videoLinkMessage(links), allowedMentions: { parse: [] } }).catch(err => { console.warn('[FORMATTER] video link failed:', err.message); return null; });
    if (m) all.push(m);
  }
  // Every message of the answer (a long one is several), for whoever needs to remove it again.
  if (firstSent && typeof firstSent === 'object') Object.defineProperty(firstSent, 'perchParts', { value: all, enumerable: false, configurable: true });
  return firstSent;
}

/** Send an answer as the response to a (deferred) slash command. */
async function sendInteractionAnswer(interaction, result, { ephemeral = false } = {}) {
  const eph = ephemeral ? { flags: MessageFlags.Ephemeral } : {};
  const chunks = formatAnswerChunks(result).filter(c => c && c.trim());
  if (chunks.length === 0) chunks.push('…');
  const { files, links, videoNames } = await buildMedia(result, interaction.guild);
  const allowedMentions = mentionsFor(result);
  const first = { content: chunks[0], allowedMentions, ...(files.length ? { files } : {}) };
  const sendFirst = async (p) => {
    if (interaction.deferred || interaction.replied) return interaction.editReply(p);
    return interaction.reply({ ...p, ...eph });
  };
  try {
    await sendFirst(first);
  } catch (err) {
    if (!first.files) throw err;
    console.warn(`[FORMATTER] Interaction upload failed (${err.message}); sending video links instead.`);
    for (const v of videoNames) if (v.url) links.push({ title: v.title, url: v.url });
    delete first.files;
    await sendFirst(first);
  }
  for (let i = 1; i < chunks.length; i++) {
    await new Promise(r => setTimeout(r, 250));
    await interaction.followUp({ content: chunks[i], allowedMentions, ...eph });
  }
  if (links.length) await interaction.followUp({ content: videoLinkMessage(links), allowedMentions: { parse: [] }, ...eph });
}

module.exports = {
  extractImageUrls,
  splitMessage,
  fitMessage,
  safeCut,
  limitEmojis,
  formatAnswerChunks,
  formatAnswerText,
  createAnswerEmbed,
  buildFiles,
  buildMedia,
  sendAnswer,
  sendInteractionAnswer,
  videoLinkMessage
};
