'use strict';

/**
 * Catch-up: "what did I miss here?". A member asks PerchBot (mention, reply or its name) to catch
 * them up or sum up the channel; the chat AI calls the summarize_thread tool, which reads the
 * current channel from the bot's message archive since the member's last message there (or the
 * hours they asked for) and hands the model numbered messages with links, plus the replies and
 * mentions aimed at that member. The model then writes a TL;DR, the topics, news and the questions
 * nobody answered, each with a jump link. Only the channel the member is talking in, which they can
 * read; emails and links never reach the model.
 */

const db = require('../db/sqlite');

const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const name = (tag) => String(tag || 'someone').replace(/#0$/, '');
const scrub = (t) => String(t || '')
  .replace(/https?:\/\/\S+/g, '(link)')
  .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '(email)')
  .replace(/<#\d+>/g, '#channel').replace(/<@&\d+>/g, '@role');

/** Parses "last 3 hours", "today", "this week", "since yesterday" into hours, or null. */
function hoursFrom(text) {
  const t = String(text || '').toLowerCase();
  const m = t.match(/(\d{1,3})\s*(h|hours?|horas?|d|days?|d[ií]as?)\b/);
  if (m) return Math.min(24 * 14, Number(m[1]) * (/^d/.test(m[2]) ? 24 : 1));
  if (/\b(week|semana)\b/.test(t)) return 24 * 7;
  if (/\b(yesterday|ayer)\b/.test(t)) return 48;
  if (/\b(today|hoy)\b/.test(t)) return 24;
  return null;
}

/**
 * The tool's data. opts: { channelId, guildId, userId, hours, limit, now }.
 * Window: the hours asked for, else since the member's last message here (within 7 days), else 24 h.
 */
function catchUp({ channelId, guildId = '', userId = '', hours = null, limit = 120, now = Date.now() } = {}) {
  if (!channelId) return { ok: false, error: 'No channel context available.' };
  const rows = db.getChannelMessages(channelId, 200).sort((a, b) => a.created_at - b.created_at);
  // The member's own question that triggered this is not news to them.
  const recent = rows.filter(m => now - m.created_at < 7 * 86400e3);
  let since, window;
  if (hours) { since = now - hours * 3600e3; window = `the last ${hours >= 48 && hours % 24 === 0 ? `${hours / 24} days` : `${hours} hour${hours === 1 ? '' : 's'}`}`; }
  else {
    // Their last message before the one asking (the asking one is the newest of theirs).
    const mine = recent.filter(m => m.author_id === userId);
    const before = mine.length >= 2 ? mine.at(-2) : null;
    if (before) { since = before.created_at + 1; window = 'since your last message here'; }
    else { since = now - 86400e3; window = 'the last 24 hours'; }
  }
  const asking = recent.filter(m => m.author_id === userId).at(-1);
  const msgs = recent.filter(m => m.created_at >= since && m !== asking && String(m.content || '').trim()).slice(-Math.max(5, Math.min(200, limit)));
  const link = (m) => (guildId ? `https://discord.com/channels/${guildId}/${m.channel_id}/${m.id}` : null);
  const forYou = msgs.filter(m => m.author_id !== userId && userId && new RegExp(`<@!?${userId}>`).test(m.content || '')).slice(-4);
  const people = new Set(msgs.map(m => m.author_id)).size;
  return {
    ok: true,
    window,
    messages_found: msgs.length,
    people,
    messages: msgs.map((m, i) => ({ n: i + 1, author: name(m.author_tag), time: new Date(m.created_at).toISOString().slice(5, 16).replace('T', ' '), text: clip(scrub(m.content).replace(/<@!?\d+>/g, '@someone'), 350), link: link(m) })),
    for_you: forYou.map(m => ({ author: name(m.author_tag), text: clip(scrub(m.content).replace(/<@!?\d+>/g, '@you'), 140), link: link(m) })),
    format: msgs.length < 3
      ? `Say it has been quiet: only ${msgs.length} message${msgs.length === 1 ? '' : 's'} (${window}). Mention them briefly if any.`
      : [
        `Catch the member up on this channel (${window}: ${msgs.length} messages from ${people} people).`,
        'Write: one or two TL;DR sentences, most important first; then "For you" with each for_you item and its link (only if there are any);',
        'then up to 4 bullets of what was talked about (merge related messages; name who when it helps);',
        'then "News" for announcements, releases or decisions (only if any), and "Still unanswered" for real questions nobody answered later (only if any).',
        'End each bullet with the link of the message that shows it, written as [jump](<link>). Only what the messages say; no guesses. Short.'
      ].join(' ')
  };
}

module.exports = { catchUp, hoursFrom };
