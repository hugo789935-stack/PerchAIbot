'use strict';

const config = require('../config');
const db = require('../db/sqlite');
const { isExempt } = require('./automod');

const RUNNING = new Set();

/**
 * Handle message posted in honeypot channel
 */
async function handleHoneypotMessage(message) {
  if (!config.honeypot?.enabled) return;
  if (!message.guild || !message.member) return;
  if (message.channel.id !== config.honeypot.channelId) return;

  // Staff, owners, moderators and exempt members never trigger honeypot
  if (isExempt(message.member)) return;
  if (require('./adminCommands').isOwner(message.author.id)) return;
  if (['ManageMessages', 'ManageThreads', 'KickMembers', 'BanMembers'].some(f => message.member.permissions?.has?.(f))) return;

  const user = message.author;
  const member = message.member;
  const action = config.honeypot.action || 'ban';
  const reason = 'Honeypot triggered: posted in forbidden channel';

  console.warn(`[HONEYPOT TRIGGERED] User ${user.tag} (${user.id}) in channel ${message.channel.name}`);

  const runKey = `${message.guild.id}:${user.id}`;
  if (RUNNING.has(runKey)) { await message.delete().catch(() => {}); return; }
  RUNNING.add(runKey);

  try {
    const me = message.guild.members.me;
    const need = action === 'ban' ? 'BanMembers' : 'ModerateMembers';
    let impossible = '';
    if (!me) impossible = 'the bot has no member object in this server';
    else if (user.id === message.guild.ownerId) impossible = 'they own the server';
    else if (user.id === me.id || user.id === message.client?.user?.id) impossible = 'it is the bot itself';
    else if (member.roles?.highest && me.roles?.highest && member.roles.highest.comparePositionTo(me.roles.highest) >= 0) impossible = 'their role is at or above the bot\'s';
    else if (!me.permissions?.has(need)) impossible = `the bot lacks ${need}`;
    if (impossible) {
      await message.delete().catch(() => {});
      await require('./modLog').send(message.guild,
        `🍯 **Honeypot:** ${user.tag} (\`${user.id}\`) posted in <#${message.channel.id}>, but no action was taken: ${impossible}.`,
        { userId: user.id }).catch(() => {});
      return;
    }

    // 1. Delete triggering message
    await message.delete().catch(() => {});

    // 2. Execute punitive action (Ban or Timeout); when it fails the history purge is skipped too.
    let acted = false;
    if (action === 'ban') {
      acted = await member.ban({ reason, deleteMessageSeconds: 86400 }).then(() => true).catch(err => {
        console.error('Failed to ban honeypot violator:', err.message);
        return false;
      });
    } else {
      const timeoutDays = Math.min(28, Math.max(1, Number(config.honeypot.timeoutDays) || 7)); // Discord caps timeouts at 28 days
      const timeoutMs = timeoutDays * 24 * 60 * 60 * 1000;
      acted = await member.timeout(timeoutMs, reason).then(() => true).catch(err => {
        console.error('Failed to timeout honeypot violator:', err.message);
        return false;
      });
    }
    if (!acted) {
      await require('./modLog').send(message.guild,
        `🍯 **Honeypot:** ${user.tag} (\`${user.id}\`) posted in <#${message.channel.id}>, but the ${action} failed and no messages were purged.`,
        { userId: user.id }).catch(() => {});
      return;
    }

    // 3. Purge history across accessible text channels. The channel cache is partial, so fetch
    // the full list first; inside each channel keep paging while their messages turn up (a spammer
    // posts more than 50).
    const fourteenDaysAgo = Date.now() - (14 * 24 * 60 * 60 * 1000);
    const all = await message.guild.channels.fetch().catch(() => null) || message.guild.channels.cache;
    const channels = all.filter(c => c && c.isTextBased() && c.permissionsFor(message.guild.members.me)?.has('ManageMessages'));

    for (const [, channel] of channels) {
      try {
        const userMsgs = new Map();
        let before;
        for (let page = 0; page < 5; page++) {
          const fetched = await channel.messages.fetch({ limit: 100, ...(before ? { before } : {}) }).catch(() => null);
          if (!fetched || fetched.size === 0) break;
          for (const [mid, m] of fetched) if (m.author.id === user.id) userMsgs.set(mid, m);
          const oldest = fetched.last();
          if (!oldest || oldest.createdTimestamp <= fourteenDaysAgo || fetched.size < 100) break;
          before = oldest.id;
        }
        if (userMsgs.size === 0) continue;

        const bulkDeletable = userMsgs.filter(m => m.createdTimestamp > fourteenDaysAgo);
        const olderMsgs = userMsgs.filter(m => m.createdTimestamp <= fourteenDaysAgo);

        if (bulkDeletable.size > 0) {
          await channel.bulkDelete([...bulkDeletable.values()], true).catch(() => {});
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
  } finally {
    RUNNING.delete(runKey);
  }
}

module.exports = {
  handleHoneypotMessage
};
