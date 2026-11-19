'use strict';

/**
 * Moderation log channel: plain-text incident cards (no embeds) with one-click staff buttons
 * (Remove mute / Kick / Ban), plus the member's "Ask for a review" button from the AutoMod DM.
 * Used by AutoMod and the raid guard.
 *
 * Button ids: am:<action>:<userId>[:<caseNo>] and am:appeal:<caseNo>.
 */

const { ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const config = require('../config');
const db = require('../db/sqlite');

function logChannelId() {
  return String(config.automod?.logChannelId || config.logChannelId || process.env.LOG_CHANNEL_ID || '');
}

const id = (action, userId, caseNo) => `am:${action}:${userId}${caseNo ? `:${caseNo}` : ''}`;
const BUTTONS = {
  untimeout: (userId, caseNo) => new ButtonBuilder().setCustomId(id('untimeout', userId, caseNo)).setLabel('Remove mute').setStyle(ButtonStyle.Secondary),
  keep: (userId, caseNo) => new ButtonBuilder().setCustomId(id('keep', userId, caseNo)).setLabel('Keep decision').setStyle(ButtonStyle.Secondary),
  kick: (userId, caseNo) => new ButtonBuilder().setCustomId(id('kick', userId, caseNo)).setLabel('Kick').setStyle(ButtonStyle.Secondary),
  ban: (userId, caseNo) => new ButtonBuilder().setCustomId(id('ban', userId, caseNo)).setLabel('Ban').setStyle(ButtonStyle.Danger),
  unban: (userId, caseNo) => new ButtonBuilder().setCustomId(id('unban', userId, caseNo)).setLabel('Unban').setStyle(ButtonStyle.Secondary)
};

const ACTIONS = {
  untimeout: { perm: PermissionFlagsBits.ModerateMembers, permName: 'Timeout Members', done: 'Mute removed' },
  keep: { perm: PermissionFlagsBits.ModerateMembers, permName: 'Timeout Members', done: 'Decision kept' },
  kick: { perm: PermissionFlagsBits.KickMembers, permName: 'Kick Members', done: 'Kicked' },
  ban: { perm: PermissionFlagsBits.BanMembers, permName: 'Ban Members', done: 'Banned' },
  unban: { perm: PermissionFlagsBits.BanMembers, permName: 'Ban Members', done: 'Unbanned' }
};

/** The button under the member's DM. */
function appealRow(caseNo, { disabled = false, label = 'Ask for a review' } = {}) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`am:appeal:${caseNo}`).setLabel(label).setStyle(ButtonStyle.Secondary).setDisabled(disabled)
  );
}

async function resolveChannel(guild) {
  const cid = logChannelId();
  if (!cid || !guild) return null;
  const ch = guild.channels?.cache?.get(cid) || await guild.client.channels.fetch(cid).catch(() => null);
  return ch && ch.isTextBased?.() ? ch : null;
}

/**
 * Post an incident to the mod log. Returns the sent message (or null).
 * @param {import('discord.js').Guild} guild
 * @param {string} content plain text (clipped to 2000 chars)
 * @param {{ userId?: string, caseNo?: number, buttons?: string[], mentions?: object }} opts
 */
async function send(guild, content, { userId = null, caseNo = null, buttons = ['kick', 'ban'], mentions = null } = {}) {
  const ch = await resolveChannel(guild);
  if (!ch) return null;
  const row = userId && buttons?.length
    ? [new ActionRowBuilder().addComponents(...buttons.filter(b => BUTTONS[b]).map(b => BUTTONS[b](userId, caseNo)))]
    : [];
  const text = content.length > 2000 ? `${content.slice(0, 1990)}…` : content;
  return ch.send({ content: text, components: row, allowedMentions: mentions || { parse: [] } })
    .catch(err => { console.warn('[MODLOG] send failed:', err.message); return null; });
}

function caseLink(c) {
  return c?.log_message_id && c.guild_id && c.log_channel_id ? `https://discord.com/channels/${c.guild_id}/${c.log_channel_id}/${c.log_message_id}` : '';
}

/** Tell the member the outcome of a review (best effort). */
async function dmMember(client, userId, content) {
  const user = await client.users.fetch(userId).catch(() => null);
  if (user) await user.send({ content, allowedMentions: { parse: [] } }).catch(() => {});
}

/** The member pressed "Ask for a review" in their AutoMod DM. */
async function handleAppeal(interaction, caseNo) {
  const c = db.getAutoModCase(caseNo);
  if (!c || c.user_id !== interaction.user.id) {
    await interaction.reply({ content: "This review button isn't for your account.", ephemeral: true }).catch(() => {});
    return true;
  }
  if (c.appeal_status) {
    await interaction.reply({ content: `You already asked for a review of case #${caseNo}. A moderator will look at it.`, ephemeral: true }).catch(() => {});
    return true;
  }
  const guild = interaction.client.guilds.cache.get(c.guild_id);
  if (!guild) {
    await interaction.reply({ content: "I can't reach that server any more, so I can't send this for review.", ephemeral: true }).catch(() => {});
    return true;
  }
  db.updateAutoModCase(caseNo, { appeal_status: 'requested' });
  const buttons = c.action === 'timeout' ? ['untimeout', 'keep'] : c.action === 'ban' ? ['unban', 'keep'] : ['keep'];
  const link = caseLink(c);
  await send(guild, [
    `📨 **Review requested · Case #${caseNo}** by ${interaction.user.tag || interaction.user.username} (\`${c.user_id}\`)`,
    `**Rule:** ${c.rule} · **Action:** ${c.outcome || c.action}`,
    `**Reason:** ${require('../services/linkSafety').defang(c.reason || 'none')}`,
    link ? `-# Original case: ${link}` : ''
  ].filter(Boolean).join('\n'), { userId: c.user_id, caseNo, buttons });
  db.recordModAction({ userId: c.user_id, moderatorId: c.user_id, action: 'appeal', reason: `Review requested for case #${caseNo}` });
  await interaction.update({
    content: `${interaction.message.content}\n-# Review requested · a moderator will look at case #${caseNo}.`.slice(0, 2000),
    components: [appealRow(caseNo, { disabled: true, label: 'Review requested' })]
  }).catch(async () => {
    await interaction.reply({ content: `Sent. A moderator will review case #${caseNo}.`, ephemeral: true }).catch(() => {});
  });
  return true;
}

/** Handle the log and DM buttons. Returns true when the interaction was ours. */
async function handleButton(interaction) {
  const cid = interaction.customId || '';
  if (!cid.startsWith('am:')) return false;
  const [, action, target, caseRaw] = cid.split(':');
  if (action === 'appeal') return handleAppeal(interaction, Number(target));

  const userId = target;
  const caseNo = Number(caseRaw) || null;
  const spec = ACTIONS[action];
  if (!spec || !/^\d{15,22}$/.test(userId || '')) {
    await interaction.reply({ content: 'Unknown action.', ephemeral: true });
    return true;
  }
  if (!interaction.memberPermissions?.has(spec.perm)) {
    await interaction.reply({ content: `You need the **${spec.permName}** permission for that.`, ephemeral: true });
    return true;
  }
  const guild = interaction.guild;
  const reason = `AutoMod log: ${spec.done.toLowerCase()} by ${interaction.user.tag}${caseNo ? ` (case #${caseNo})` : ''}`;
  const c = caseNo ? db.getAutoModCase(caseNo) : null;
  let extra = '';
  try {
    if (action === 'ban') {
      await guild.members.ban(userId, { reason, deleteMessageSeconds: 3600 });
    } else if (action === 'unban') {
      await guild.members.unban(userId, reason);
    } else if (action === 'keep') {
      // No Discord action: the review is closed and the member is told.
    } else {
      const member = await guild.members.fetch(userId).catch(() => null);
      if (!member) {
        await interaction.reply({ content: 'That member is no longer in the server.', ephemeral: true });
        return true;
      }
      if (action === 'kick') await member.kick(reason);
      else await member.timeout(null, reason);
    }
  } catch (err) {
    await interaction.reply({ content: `Couldn't do that: ${err.message}. Check that my role is above theirs.`, ephemeral: true });
    return true;
  }

  // Lifting a mute (or unbanning) means the strike was wrong: remove it too.
  if (c && (action === 'untimeout' || action === 'unban')) {
    if (c.warning_id) db.deactivateWarning(c.warning_id);
    db.updateAutoModCase(caseNo, { status: 'reverted', appeal_status: c.appeal_status ? 'accepted' : c.appeal_status });
    extra = ' · strike removed';
    if (c.appeal_status) await dmMember(interaction.client, userId, `A moderator reviewed **case #${caseNo}** in **${guild.name}** and ${action === 'unban' ? 'lifted your ban' : 'lifted your mute'}. Sorry about that.`);
  } else if (c && action === 'keep') {
    db.updateAutoModCase(caseNo, { appeal_status: 'denied' });
    if (c.appeal_status) await dmMember(interaction.client, userId, `A moderator reviewed **case #${caseNo}** in **${guild.name}** and kept the decision.`);
  } else if (c && (action === 'kick' || action === 'ban')) {
    db.updateAutoModCase(caseNo, { status: action === 'ban' ? 'banned' : 'kicked' });
  }

  db.recordModAction({ userId, moderatorId: interaction.user.id, action: `log_${action}`, reason, details: { caseNo } });
  const stamp = `\n-# ✔ ${spec.done} by ${interaction.user.tag}${extra} · <t:${Math.floor(Date.now() / 1000)}:R>`;
  const content = `${interaction.message.content}${stamp}`.slice(0, 2000);
  const keep = action === 'untimeout' && !c?.appeal_status ? interaction.message.components : [];
  await interaction.update({ content, components: keep, allowedMentions: { parse: [] } }).catch(async () => {
    await interaction.reply({ content: `${spec.done}.`, ephemeral: true }).catch(() => {});
  });
  return true;
}

module.exports = { send, handleButton, handleAppeal, appealRow, logChannelId, resolveChannel };
