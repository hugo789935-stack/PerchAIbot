'use strict';

/**
 * When a help post is closed as resolved (fixed / solved / shipped), the bot pings its author once
 * and asks two things, one tap each:
 *   1. the Perch team: how well they sorted it out;
 *   2. PerchBot: how much the bot helped.
 * Plus an optional comment (a modal). Only the author can answer; they can change a rating. The
 * answers go to the ticket's staff card and into the weekly feedback report.
 * Stored in kv `survey:<ticket>`; `survey_log` keeps the last 500 ticket ids for the report.
 */

const { ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags } = require('discord.js');
const config = require('../config');
const db = require('../db/sqlite');

const SCORES = [[1, '😞', 'Poor'], [2, '😐', 'OK'], [3, '🙂', 'Good'], [4, '😍', 'Great']];
const WHO = { team: '1. Perch team', bot: '2. PerchBot' };
const LABEL = Object.fromEntries(SCORES.map(([n, e, l]) => [n, `${e} ${l}`]));
const enabled = () => config.helpForum?.closingSurvey !== false;

function rows(id) {
  const row = (who) => new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`survey:${id}:label:${who}`).setLabel(WHO[who]).setStyle(ButtonStyle.Secondary).setDisabled(true),
    ...SCORES.map(([n, emoji, label]) => new ButtonBuilder().setCustomId(`survey:${id}:${who}:${n}`).setEmoji(emoji).setLabel(label).setStyle(ButtonStyle.Secondary)));
  return [row('team'), row('bot'), new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`survey:${id}:comment`).setEmoji('💬').setLabel('Add a comment').setStyle(ButtonStyle.Secondary))];
}

/** Ask once per ticket, in its thread, before it's archived. Returns the message or null. */
async function ask(report, thread) {
  if (!enabled() || !report?.id || !report.author_id || !thread?.send) return null;
  if (/^\s*\[TEST\]/i.test(report.title || '') || db.kvGet(`survey:${report.id}`)) return null;
  db.kvSet(`survey:${report.id}`, { askedAt: Date.now(), author: report.author_id });
  const msg = await thread.send({
    content: [
      `<@${report.author_id}> this post is closed. Mind rating how it went? One tap per row, and you can change it later.`,
      '**1. The Perch team:** how well did they sort it out?',
      '**2. PerchBot:** how much did the bot help?'
    ].join('\n'),
    components: rows(report.id),
    allowedMentions: { parse: [], users: [report.author_id] }
  }).catch(err => { console.warn(`[SURVEY] #${report.id} ask failed:`, err.message); return null; });
  if (!msg) { db.kvSet(`survey:${report.id}`, null); return null; }
  db.kvSet(`survey:${report.id}`, { ...db.kvGet(`survey:${report.id}`), messageId: msg.id });
  const log = (db.kvGet('survey_log') || []).filter(n => n !== report.id);
  db.kvSet('survey_log', [...log, report.id].slice(-500));
  return msg;
}

/** "team Great · bot OK · "comment"" for staff. */
function summary(s) {
  return [s.team ? `team ${LABEL[s.team]}` : null, s.bot ? `bot ${LABEL[s.bot]}` : null, s.comment ? `"${String(s.comment).slice(0, 300)}"` : null].filter(Boolean).join(' · ');
}

async function tellStaff(client, id, s) {
  const report = db.getForumReport(id);
  if (report) await require('./forumTriage').postUpdate(client, report, `⭐ **Member feedback:** ${summary(s)}`).catch(() => {});
}

/** survey:* buttons and the comment modal. Returns true when it handled the interaction. */
async function handleInteraction(interaction) {
  const id = String(interaction.customId || '');
  if (!id.startsWith('survey:')) return false;
  const [, ticket, what, score] = id.split(':');
  const key = `survey:${ticket}`;
  const s = db.kvGet(key);
  const eph = (content) => interaction.reply({ content, flags: MessageFlags.Ephemeral }).catch(() => {});
  if (!s) return eph('This survey has expired, thanks anyway!'), true;
  if (interaction.user.id !== s.author) return eph('Only the person who opened this post can answer it.'), true;

  if (interaction.isModalSubmit?.()) {
    const comment = require('./linkSafety').redactSecrets(interaction.fields.getTextInputValue('comment').trim().slice(0, 1000));
    const next = { ...s, comment, at: Date.now() };
    db.kvSet(key, next);
    await eph('Thanks, the team will read it. 🙏');
    await tellStaff(interaction.client, Number(ticket), next);
    return true;
  }
  if (what === 'comment') {
    await interaction.showModal(new ModalBuilder().setCustomId(`survey:${ticket}:commentmodal`).setTitle('How did it go?').addComponents(
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('comment').setLabel('Anything the team or the bot could do better?')
        .setStyle(TextInputStyle.Paragraph).setMaxLength(1000).setRequired(true).setValue(s.comment || ''))));
    return true;
  }
  if (!['team', 'bot'].includes(what) || !LABEL[score]) return eph('That button is out of date.'), true;
  const next = { ...s, [what]: Number(score), at: Date.now() };
  db.kvSet(key, next);
  const other = what === 'team' ? 'bot' : 'team';
  await eph(`Got it: ${WHO[what].slice(3)} ${LABEL[score]}.${next[other] ? ' Thanks for the feedback!' : ` One more row: ${WHO[other].slice(3)}.`}`);
  // Staff hear once both rows are in (and again if a rating changes afterwards).
  if (next.team && next.bot) await tellStaff(interaction.client, Number(ticket), next);
  return true;
}

/** Averages since `since` (for the weekly report). */
function stats(since = Date.now() - 7 * 86400e3) {
  const all = (db.kvGet('survey_log') || []).map(id => db.kvGet(`survey:${id}`)).filter(s => s && s.askedAt >= since);
  const avg = (k) => { const v = all.map(s => s[k]).filter(Boolean); return v.length ? { n: v.length, avg: v.reduce((a, b) => a + b, 0) / v.length } : null; };
  return { asked: all.length, answered: all.filter(s => s.team || s.bot).length, team: avg('team'), bot: avg('bot'), comments: all.filter(s => s.comment).map(s => s.comment) };
}

module.exports = { ask, handleInteraction, stats, summary, rows, SCORES };
