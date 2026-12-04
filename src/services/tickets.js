'use strict';

/**
 * Tickets (forum_reports) for the AI: get_ticket looks one up by number or by words, and ticketFor
 * finds the ticket a Discord message belongs to (a help post, its staff card or the card's thread, or
 * a chat message logged as an idea: thread_id "channelId/messageId", see services/chatIdeas.js).
 *
 * Members get the public side: title, kind, status, link. Staff and owners asking in a staff-only
 * channel also get the team's notes and the repro results. Tickets moved to a private thread
 * (account & billing) are only ever shown there.
 */

const db = require('../db/sqlite');

const OPEN = new Set(['open', 'needs_info', 'acknowledged', 'planned']);
const KIND = { bug: 'bug report', question: 'question', feature_request: 'suggestion', account_billing: 'account & billing', feedback: 'feedback', other: 'other' };

const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const day = (ms) => (ms ? new Date(ms).toISOString().slice(0, 10) : null);

/** The ticket key of a chat message logged as an idea (also a valid message link after /channels/<guild>/). */
const chatKey = (channelId, messageId) => `${channelId}/${messageId}`;

/**
 * The ticket behind a message: { channelId, messageId } of the message (e.g. the one replied to), and/or
 * the channel the conversation is in (a help post's thread, or a staff card's thread).
 */
function ticketFor(msg, channelId = '') {
  if (msg?.channelId && msg?.messageId) {
    const r = db.getForumReportByThread(chatKey(msg.channelId, msg.messageId))
      || db.getForumReportByTriageMessage(msg.messageId)
      || db.getForumReportByThread(msg.channelId)
      || db.getForumReportByTriageMessage(msg.channelId);
    if (r) return r;
  }
  if (channelId) return db.getForumReportByThread(channelId) || db.getForumReportByTriageMessage(channelId);
  return null;
}

const link = (r) => (r.guild_id && r.thread_id ? `https://discord.com/channels/${r.guild_id}/${r.thread_id}` : null);
const statusText = (st) => String(require('./forumTriage').STATUS_META[st] || st || 'open').replace(/^\S+\s+/, '');
const isPrivate = (r) => r.status === 'moved' || Boolean(r.analysis?.private_thread_id);

function publicView(r) {
  const a = r.analysis || {};
  return {
    id: r.id,
    title: clip(a.headline || r.title, 120),
    kind: KIND[r.category] || r.category,
    status: statusText(r.status),
    open: OPEN.has(r.status),
    opened: day(r.created_at),
    updated: day(r.updated_at),
    ...(a.chat ? { from_chat: true } : {}),
    ...((a.affected_ids || []).length ? { others_affected: a.affected_ids.length } : {}),
    ...(r.category === 'bug' && a.repro ? { reproduced_by_the_bot: Boolean(a.repro.reproduced) } : {}),
    link: link(r)
  };
}

function staffView(r) {
  const a = r.analysis || {};
  const rp = a.repro || null;
  const cause = (a.hypotheses || []).find(h => h.likelihood === 'likely') || (a.hypotheses || [])[0];
  return {
    ...publicView(r),
    author: r.author_name || null,
    severity: r.severity,
    area: r.area,
    summary: clip(r.summary, 400),
    our_read: clip(a.verdict || r.verdict, 400),
    ...(cause ? { likely_cause: clip(cause.cause, 240) } : {}),
    ...((a.missing_info || []).length ? { missing_info: a.missing_info.slice(0, 4) } : {}),
    ...((a.staff_next_steps || []).length ? { next_steps: a.staff_next_steps.slice(0, 3).map(s => clip(s, 200)) } : {}),
    ...(rp ? {
      repro: {
        reproduced: Boolean(rp.reproduced),
        ...(rp.summary ? { summary: clip(rp.summary, 300) } : {}),
        ...(rp.at ? { checked: new Date(rp.at).toISOString().slice(0, 16).replace('T', ' ') } : {}),
        ...((rp.by || []).length ? { where: rp.by } : {}),
        ...(rp.firstBad ? { started_in: rp.firstBad } : {}),
        ...(rp.latestFixed ? { gone_in: rp.latestFixed } : {}),
        ...(rp.workaround ? { workaround: clip(rp.workaround, 160) } : {}),
        ...(rp.regressedIn ? { regressed_in: rp.regressedIn } : {})
      }
    } : {}),
    ...(a.duplicate_of ? { possible_duplicate_of: a.duplicate_of } : {}),
    ...(a.chat?.channelId ? { posted_in: `<#${a.chat.channelId}>` } : {}),
    ...(r.triage_channel_id && r.triage_message_id && r.guild_id ? { staff_card: `https://discord.com/channels/${r.guild_id}/${r.triage_channel_id}/${r.triage_message_id}` } : {}),
    updates: r.updates_count || 0
  };
}

/**
 * get_ticket. args: { id, query, status, limit }. ctx: { channelId, staff } (staff comes from the
 * verified Discord account, never from the message text).
 */
function lookup(args = {}, ctx = {}) {
  const staffHere = Boolean(ctx.staff) && (require('../tools').isStaffOnlyChannel(ctx.channelId) || !ctx.guildId);
  // A private ticket only in its own private thread (or a staff-only channel).
  const visible = (r) => r && (!isPrivate(r) || staffHere || r.analysis?.private_thread_id === ctx.channelId);
  const view = (r) => (staffHere ? staffView(r) : publicView(r));
  const note = staffHere ? 'Team notes are hypotheses for staff. Don\'t call a ticket fixed unless its status says so.'
    : `Public view. ${ctx.staff ? 'The team\'s notes and repro results are only shown in a staff-only channel.' : 'Don\'t guess what the team thinks or plans beyond the status.'}`;

  const id = parseInt(String(args.id ?? '').replace(/^#/, ''), 10);
  if (Number.isFinite(id) && id > 0) {
    const r = db.getForumReport(id);
    if (r && ctx.guildId && r.guild_id && String(r.guild_id) !== String(ctx.guildId)) return { ok: true, found: false, message: `Ticket #${id} is from another server.` };
    if (!visible(r)) return { ok: true, found: false, message: `No ticket #${id}${r ? ' that can be shown here' : ''}.` };
    return { ok: true, found: true, ticket: view(r), note };
  }

  const query = String(args.query || '').trim();
  const status = String(args.status || '').trim().toLowerCase().replace(/\s+/g, '_');
  const limit = Math.max(1, Math.min(parseInt(args.limit, 10) || 5, staffHere ? 15 : 8));
  const category = String(args.category || '').trim().toLowerCase().replace(/^(suggestions?|ideas?|features?)$/, 'feature_request').replace(/^bugs$/, 'bug').replace(/^questions$/, 'question');
  let rows = query
    ? db.findRelatedReports(query, { limit: 10 }).map(x => db.getForumReport(x.id))
    : db.listForumReports({ limit: 60 }).map(x => db.getForumReport(x.id));
  rows = rows.filter(r => visible(r) && !/^\[TEST\]/i.test(r.title || '') && !(ctx.guildId && r.guild_id && String(r.guild_id) !== String(ctx.guildId)))
    .filter(r => !status || r.status === status || (status === 'open' && OPEN.has(r.status)))
    .filter(r => !category || r.category === category);
  return { ok: true, count: Math.min(rows.length, limit), tickets: rows.slice(0, limit).map(view), note };
}

module.exports = { lookup, ticketFor, chatKey, publicView, staffView };
