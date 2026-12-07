'use strict';

const { MessageFlags } = require('discord.js');

/**
 * "Draft reply" on a staff card: the AI writes the reply a staff member would post in the member's
 * thread, using the docs, solved posts and everything the bot knows about the report (likely cause,
 * what the sandbox reproduction saw, a workaround that worked, what the member still has to tell).
 * Staff see it privately with "Post as PerchBot"; or they copy it and post it themselves.
 * Drafts live 30 minutes in memory.
 */

const crypto = require('crypto');
const db = require('../db/sqlite');

const drafts = new Map(); // id → { reportId, text, at }
const clip = (s, n) => { const t = String(s ?? '').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

/** The prompt: the post, the thread so far and the bot's notes. */
function promptFor(report) {
  const a = report.analysis || {};
  const r = a.repro || {};
  const thread = db.getChannelMessages(report.thread_id, 30).sort((x, y) => x.created_at - y.created_at)
    .filter(m => m.id !== report.thread_id).map(m => `${String(m.author_tag || '').replace(/#0$/, '')}${m.author_id === report.author_id ? ' (author)' : ''}: ${clip(m.content, 400)}`).join('\n');
  const notes = [
    a.verdict || report.verdict ? `Likely cause: ${a.verdict || report.verdict}` : '',
    r.summary ? `Our sandbox reproduction saw: ${r.summary}${r.version ? ` (on ${r.version})` : ''}` : '',
    r.firstBad ? `It started in ${r.firstBad}.` : '',
    r.fixedIn ? `Fixed in ${r.fixedIn}.` : r.stillIn ? `Still in ${r.stillIn}.` : '',
    r.workaround ? `A workaround that worked in the sandbox: ${r.workaround}` : '',
    a.past_solution ? `Solved before (#${a.past_solution.id}): ${a.past_solution.solution}` : '',
    a.missing_info?.length ? `Still missing from the member: ${a.missing_info.join('; ')}` : '',
    (a.affected_ids || []).length ? `${a.affected_ids.length + 1} members have this.` : ''
  ].filter(Boolean).join('\n');
  const profile = require('./memberMemory').profileFor(report.author_id);
  return `Write the reply a Perch AI staff member will post in this help-forum thread, speaking for the Perch team, to the member who opened it.
Be warm, short and concrete: answer or give the fix/workaround first; if something is missing, ask only for that; never promise dates or fixes nobody announced; no greetings longer than a few words; no sign-off.

POST #${report.id}: ${report.title}
${clip(report.content, 2500)}
${thread ? `\nTHREAD SO FAR:\n${thread}\n` : ''}
${notes ? `\nWHAT THE TEAM KNOWS (use it, don't quote it as notes):\n${notes}` : ''}
${profile ? `\nABOUT THE MEMBER (from their public messages; use it to skip questions they already answered, don't recite it):\n${profile}` : ''}`.slice(0, 6500);
}

async function handle(interaction, action, report, { isStaff = false, who = 'staff', deps = {} } = {}) {
  const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
  if (!isStaff) { await interaction.reply({ content: 'Only staff can do that.', flags: MessageFlags.Ephemeral }); return true; }
  if (action === 'postdraft') {
    const id = String(interaction.customId || '').split(':')[3];
    // Taken out before anything waits: a double click finds nothing and posts nothing twice.
    const found = drafts.get(id);
    drafts.delete(id);
    // A draft is only ever posted in the post it was written for.
    const d = found && String(found.reportId) === String(report.id) ? found : null;
    if (!d) { await interaction.update({ content: 'That draft expired (30 minutes). Press Draft reply again.', components: [] }).catch(() => {}); return true; }
    const thread = await interaction.client.channels.fetch(report.analysis?.private_thread_id || report.thread_id).catch(() => null);
    if (thread?.archived) await thread.setArchived(false, 'Staff reply').catch(() => {});
    const sent = thread?.send ? await thread.send({ content: require('../bot/formatter').fitMessage(d.text), allowedMentions: { parse: [] } }).catch(() => null) : null;
    // Not posted: the draft is back, so pressing the button again can still post it.
    if (!sent) drafts.set(id, d);
    await interaction.update({ content: sent ? `✅ Posted in the thread: ${sent.url}` : "⚠️ I couldn't post it (thread gone or locked). Copy it from above.", components: [] }).catch(() => {});
    if (sent) {
      // A staff reply: the AI-down retry must not answer this thread again.
      const cur = db.getForumReport(report.id);
      if (cur) db.updateForumReport(report.id, { analysis: { ...(cur.analysis || {}), staff_replied: true } });
      const triage = require('./forumTriage');
      await triage.postUpdate(interaction.client, report, `✍️ **${who}** posted a reply drafted by the bot.`).catch(() => {});
    }
    return true;
  }
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  let text = '';
  try {
    const router = deps.router || require('../ai/router');
    const out = await router.answerQuestion({ prompt: promptFor(report), userId: `staff-draft-${interaction.user.id}`, channelId: report.thread_id, guildId: report.guild_id, isForum: true, trigger: 'staff_draft' });
    text = String(out?.answer || '').replace(/\n*-# .*$/gm, '').trim();
  } catch (e) { text = ''; }
  if (!text) { await interaction.editReply({ content: "I couldn't write a draft right now (the AI didn't answer). Try again in a minute." }); return true; }
  const id = crypto.randomBytes(5).toString('hex');
  drafts.set(id, { reportId: report.id, text, at: Date.now() });
  for (const [k, v] of drafts) if (Date.now() - v.at > 30 * 60000) drafts.delete(k);
  await interaction.editReply({
    content: require('../bot/formatter').fitMessage(`**Draft reply for #${report.id}** (only you see this)\n\n${text}`),
    components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(`tr:postdraft:${report.id}:${id}`).setLabel('Post as PerchBot').setEmoji('📨').setStyle(ButtonStyle.Primary))]
  });
  return true;
}

module.exports = { handle, promptFor };
