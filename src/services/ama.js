'use strict';

const { MessageFlags } = require('discord.js');

/**
 * AMA / Q&A sessions. Staff run `/ama start topic:… [minutes] [host]` in a channel: the bot posts the
 * session with an "Ask a question" button. Each question becomes a message in the session's thread
 * with a 👍 to vote. A question that means the same as one already asked (embeddings, or close word
 * overlap without NVIDIA) isn't posted again: the asker's vote is added to the earlier one.
 * `/ama questions` shows staff the ranking (ephemeral); `/ama stop` (or the timer) closes it and posts
 * the final ranking in the thread. One session per server at a time; state lives in kv.
 */

const { ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
const db = require('../db/sqlite');

const KEY = (guildId) => `ama_${guildId}`;
const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const get = (guildId) => db.kvGet(KEY(guildId)) || null;
const save = (guildId, s) => db.kvSet(KEY(guildId), s);
let timer = null;

const askRow = (guildId, disabled = false) => [new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId(`ama:ask:${guildId}`).setLabel(disabled ? 'Questions closed' : 'Ask a question').setEmoji('🎤').setStyle(ButtonStyle.Primary).setDisabled(disabled))];

function words(s) { return new Set((String(s).toLowerCase().match(/[a-z0-9]{3,}/g) || []).filter(w => !/^(the|and|for|you|are|can|how|what|will|does|with|this|that|perch)$/.test(w))); }
function overlap(a, b) { const A = words(a), B = words(b); if (!A.size || !B.size) return 0; let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.min(A.size, B.size); }

/** The ranking: votes = 👍 reactions (minus the bot's own) + merged duplicate askers. */
async function ranking(client, s) {
  const thread = await client.channels.fetch(s.threadId).catch(() => null);
  const out = [];
  for (const q of s.questions) {
    let reacts = 0;
    const msg = thread ? await thread.messages.fetch(q.messageId).catch(() => null) : null;
    const r = msg?.reactions?.cache?.find(x => x.emoji.name === '👍');
    if (r) reacts = Math.max(0, (r.count || 0) - (r.me ? 1 : 0));
    const votes = new Set([...(q.voters || [])]).size + reacts;
    out.push({ ...q, votes, url: msg?.url || null });
  }
  return out.sort((a, b) => b.votes - a.votes || a.at - b.at);
}

const rankText = (list, n = 10) => list.slice(0, n).map((q, i) => `**${i + 1}.** ${clip(q.text, 180)} · 👍 ${q.votes}${q.url ? ` · [link](<${q.url}>)` : ''}`).join('\n') || 'No questions yet.';

async function start(interaction) {
  const guildId = interaction.guildId;
  const cur = get(guildId);
  if (cur?.open) return interaction.reply({ content: `An AMA is already running: ${cur.topic}. Stop it first with \`/ama stop\`.`, flags: MessageFlags.Ephemeral });
  const topic = clip(interaction.options.getString('topic', true), 120);
  const minutes = interaction.options.getInteger('minutes') || 60;
  const host = interaction.options.getUser('host') || interaction.user;
  const endsAt = Date.now() + minutes * 60000;
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const msg = await interaction.channel.send({
    content: `## 🎤 AMA: ${topic}\nWith **${host.globalName || host.username}** · questions close <t:${Math.floor(endsAt / 1000)}:R>\nPress **Ask a question**, then vote with 👍 on the ones you want answered. The same question asked twice is merged, so vote instead of repeating.`,
    components: askRow(guildId), allowedMentions: { parse: [] }
  });
  const thread = await msg.startThread({ name: clip(`Questions · ${topic}`, 90), autoArchiveDuration: 1440 }).catch(() => null);
  save(guildId, { open: true, topic, hostId: host.id, channelId: msg.channelId, messageId: msg.id, threadId: thread?.id || msg.channelId, endsAt, questions: [], startedBy: interaction.user.id });
  await interaction.editReply({ content: `AMA started. Questions go to ${thread ? `<#${thread.id}>` : 'this channel'}. \`/ama questions\` shows the ranking any time; \`/ama stop\` closes it.` });
}

async function stop(client, guildId, { by = null } = {}) {
  const s = get(guildId);
  if (!s?.open) return null;
  s.open = false;
  save(guildId, s);
  const ch = await client.channels.fetch(s.channelId).catch(() => null);
  const msg = ch ? await ch.messages.fetch(s.messageId).catch(() => null) : null;
  if (msg) await msg.edit({ components: askRow(guildId, true) }).catch(() => {});
  const list = await ranking(client, s);
  const thread = await client.channels.fetch(s.threadId).catch(() => null);
  if (thread?.send) await thread.send({ content: require('../bot/formatter').fitMessage(`🏁 **Questions closed**${by ? ` by ${by}` : ''}. Final ranking:\n${rankText(list, 15)}`), allowedMentions: { parse: [] } }).catch(() => {});
  return list;
}

/** Slash command /ama start|questions|stop (staff). */
async function handleCommand(interaction) {
  const sub = interaction.options.getSubcommand();
  if (sub === 'start') return start(interaction);
  const s = get(interaction.guildId);
  if (!s) return interaction.reply({ content: 'No AMA has been run here yet. Start one with `/ama start`.', flags: MessageFlags.Ephemeral });
  if (sub === 'questions') {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const list = await ranking(interaction.client, s);
    return interaction.editReply({ content: require('../bot/formatter').fitMessage(`**${s.topic}** · ${list.length} question${list.length === 1 ? '' : 's'}${s.open ? '' : ' · closed'}\n${rankText(list, 15)}`) });
  }
  if (sub === 'stop') {
    if (!s.open) return interaction.reply({ content: 'That AMA is already closed.', flags: MessageFlags.Ephemeral });
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const list = await stop(interaction.client, interaction.guildId, { by: interaction.member?.displayName || interaction.user.username });
    return interaction.editReply({ content: `Closed. ${list?.length || 0} questions; the ranking is posted in the thread.` });
  }
  return interaction.reply({ content: 'Unknown subcommand.', flags: MessageFlags.Ephemeral });
}

/** Buttons and the question form. Returns true when the interaction was ours. */
async function handleInteraction(interaction, deps = {}) {
  const id = interaction.customId || '';
  if (!id.startsWith('ama:')) return false;
  const guildId = interaction.guildId;
  const s = get(guildId);
  if (interaction.isButton?.()) {
    if (!s?.open) { await interaction.reply({ content: 'Questions for this AMA are closed.', flags: MessageFlags.Ephemeral }); return true; }
    const modal = new ModalBuilder().setCustomId(`ama:q:${guildId}`).setTitle(clip(`Ask: ${s.topic}`, 45))
      .addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('q').setLabel('Your question').setStyle(TextInputStyle.Paragraph).setMinLength(8).setMaxLength(300).setRequired(true)));
    await interaction.showModal(modal);
    return true;
  }
  // Modal submit
  if (!s?.open) { await interaction.reply({ content: 'Questions for this AMA just closed, sorry.', flags: MessageFlags.Ephemeral }); return true; }
  const check = require('../bot/automod').checkText(interaction.fields.getTextInputValue('q'), { member: interaction.member, channel: interaction.channel });
  if (!check.ok) { await interaction.reply({ content: "I can't post that: it looks like it breaks the server rules.", flags: MessageFlags.Ephemeral }); return true; }
  const text = clip(check.text, 300);
  const uid = interaction.user.id;
  if (s.questions.filter(q => q.by === uid).length >= 3) { await interaction.reply({ content: 'You can ask up to 3 questions per AMA. Vote with 👍 on the others!', flags: MessageFlags.Ephemeral }); return true; }
  // Discord gives an interaction 3 s: acknowledge now, the duplicate check below can take longer.
  if (typeof interaction.deferReply === 'function') await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => {});
  const answer = (content) => (interaction.deferred || interaction.replied
    ? interaction.editReply({ content })
    : interaction.reply({ content, flags: MessageFlags.Ephemeral }));
  // Same question already asked? Merge it into that one as a vote.
  let dup = null;
  const sol = deps.solutions || require('./solutions');
  // NVIDIA's embeddings sometimes take 20 s; past 2.5 s word overlap decides instead.
  const vecs = await sol.embed([text, ...s.questions.map(q => q.text)], 'query', undefined, 2500).catch(() => null);
  s.questions.forEach((q, i) => {
    const score = vecs ? sol.cosine(vecs[0], vecs[i + 1]) : overlap(text, q.text);
    if (score >= (vecs ? 0.8 : 0.6) && (!dup || score > dup.score)) dup = { q, score };
  });
  if (dup) {
    dup.q.voters = [...new Set([...(dup.q.voters || []), uid])];
    save(guildId, s);
    await answer(`Someone already asked that: "${clip(dup.q.text, 150)}". Your vote was added to it.`);
    return true;
  }
  const thread = await interaction.client.channels.fetch(s.threadId).catch(() => null);
  const posted = thread?.send ? await thread.send({ content: `❓ ${text}\n-# asked by ${interaction.member?.displayName || interaction.user.username} · 👍 to vote`, allowedMentions: { parse: [] } }).catch(() => null) : null;
  if (!posted) { await answer("Couldn't post your question, please try again."); return true; }
  await posted.react('👍').catch(() => {});
  s.questions.push({ messageId: posted.id, text, by: uid, voters: [], at: Date.now() });
  save(guildId, s);
  await answer('Posted! Others can vote on it with 👍.');
  return true;
}

/** Close sessions whose time is up. */
function watch(client) {
  if (timer) return;
  timer = setInterval(async () => {
    for (const g of client.guilds?.cache?.values?.() || []) {
      const s = get(g.id);
      if (s?.open && Date.now() >= s.endsAt) await stop(client, g.id).catch(() => {});
    }
  }, 60000);
  timer.unref?.();
}

module.exports = { handleCommand, handleInteraction, stop, ranking, watch, overlap };
