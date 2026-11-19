'use strict';

const config = require('../config');
const db = require('../db/sqlite');
const { isExempt } = require('./automod');

/**
 * Handle message posted in honeypot channel
 */
async function handleHoneypotMessage(message) {
  if (!config.honeypot?.enabled) return;
  if (!message.guild || !message.member) return;
  if (message.channel.id !== config.honeypot.channelId) return;

  // Staff and exempt members never trigger honeypot
  if (isExempt(message.member)) return;

  const user = message.author;
  const member = message.member;
  const action = config.honeypot.action || 'ban';
  const reason = 'Honeypot triggered: posted in forbidden channel';

  console.warn(`[HONEYPOT TRIGGERED] User ${user.tag} (${user.id}) in channel ${message.channel.name}`);

  try {
    // 1. Delete triggering message
    await message.delete().catch(() => {});

    // 2. Execute punitive action (Ban or Timeout)
    if (action === 'ban') {
      await member.ban({ reason, deleteMessageSeconds: 86400 }).catch(err => {
        console.error('Failed to ban honeypot violator:', err.message);
      });
    } else {
      const timeoutDays = Math.min(28, Math.max(1, Number(config.honeypot.timeoutDays) || 7)); // Discord caps timeouts at 28 days
      const timeoutMs = timeoutDays * 24 * 60 * 60 * 1000;
      await member.timeout(timeoutMs, reason).catch(err => {
        console.error('Failed to timeout honeypot violator:', err.message);
      });
    }

    // 3. Purge history across accessible text channels
    const fourteenDaysAgo = Date.now() - (14 * 24 * 60 * 60 * 1000);
    const channels = message.guild.channels.cache.filter(c => c.isTextBased() && c.permissionsFor(message.guild.members.me)?.has('ManageMessages'));

    for (const [, channel] of channels) {
      try {
        const fetched = await channel.messages.fetch({ limit: 50 });
        const userMsgs = fetched.filter(m => m.author.id === user.id);
        if (userMsgs.size === 0) continue;

        const bulkDeletable = userMsgs.filter(m => m.createdTimestamp > fourteenDaysAgo);
        const olderMsgs = userMsgs.filter(m => m.createdTimestamp <= fourteenDaysAgo);

        if (bulkDeletable.size > 0) {
          await channel.bulkDelete(bulkDeletable, true).catch(() => {});
        }

        // Delete older messages one-by-one without failing
        for (const [, oldMsg] of olderMsgs) {
          await oldMsg.delete().catch(() => {});
        }
      } catch (err) {
        // Continue silently on channels without permissions
      }
    }

    // 4. Record to database
    db.recordModAction({
      userId: user.id,
      moderatorId: 'honeypot',
      action,
      reason,
      details: { channelId: message.channel.id, tag: user.tag }
    });

    // 5. Tell staff in the mod log (the same channel automod uses), plain text with undo buttons.
    await require('./modLog').send(message.guild,
      `🍯 **Honeypot:** ${user.tag} (\`${user.id}\`) posted in <#${message.channel.id}> · **${action === 'ban' ? 'banned' : 'timed out'}**, their recent messages purged.`,
      { userId: user.id, buttons: action === 'ban' ? ['unban'] : ['untimeout', 'ban'] }).catch(() => {});
  } catch (err) {
    console.error('Honeypot handling error:', err.message);
  }
}

module.exports = {
  handleHoneypotMessage
};
