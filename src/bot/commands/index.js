'use strict';

const { MessageFlags } = require('discord.js');

/**
 * Slash commands are for staff only (each one needs a moderation permission, so members never
 * see them). Members talk to PerchBot by @mentioning it, replying to it or saying its name.
 */

const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ChannelType } = require('discord.js');
const config = require('../../config');
const db = require('../../db/sqlite');
const autorole = require('../autorole');

const GREEN = 0x2f5e43;

const commands = [
  new SlashCommandBuilder()
    .setName('ama')
    .setDescription('AMA / Q&A session: members ask with a button, vote with 👍, repeats are merged')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addSubcommand(sc => sc.setName('start').setDescription('Start an AMA in this channel')
      .addStringOption(o => o.setName('topic').setDescription('What it is about').setRequired(true).setMaxLength(120))
      .addIntegerOption(o => o.setName('minutes').setDescription('How long questions stay open (default 60)').setMinValue(5).setMaxValue(1440))
      .addUserOption(o => o.setName('host').setDescription('Who answers (default: you)')))
    .addSubcommand(sc => sc.setName('questions').setDescription('The current ranking (only you see it)'))
    .addSubcommand(sc => sc.setName('stop').setDescription('Close questions and post the final ranking')),

  new SlashCommandBuilder()
    .setName('purge')
    .setDescription('Delete recent messages in this channel')
    .addIntegerOption(o => o.setName('amount').setDescription('Number of messages (1-100)').setRequired(true).setMinValue(1).setMaxValue(100))
    .addUserOption(o => o.setName('user').setDescription('Only messages from this user'))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  new SlashCommandBuilder()
    .setName('embed')
    .setDescription('Post a branded embed')
    .addStringOption(o => o.setName('title').setDescription('Title').setRequired(true).setMaxLength(256))
    .addStringOption(o => o.setName('description').setDescription('Text (use \\n for new lines)').setRequired(true).setMaxLength(4000))
    .addStringOption(o => o.setName('color').setDescription('Hex color, e.g. #2f5e43'))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  new SlashCommandBuilder()
    .setName('setup-roles')
    .setDescription('Create platform roles and post the role panel')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

  new SlashCommandBuilder()
    .setName('announce')
    .setDescription('Post an announcement: preview first, optional poll, ping and schedule')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand(sc => sc.setName('new').setDescription('Write an announcement (a form opens), preview it, then post or schedule it')
      .addChannelOption(o => o.setName('channel').setDescription('Where to post (default: here)').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
      .addStringOption(o => o.setName('ping').setDescription('Who to notify').addChoices(
        { name: 'Nobody', value: 'none' }, { name: '@here', value: 'here' }, { name: '@everyone', value: 'everyone' }, { name: 'A role', value: 'role' }))
      .addRoleOption(o => o.setName('role').setDescription('Role to ping (with ping: A role)'))
      .addStringOption(o => o.setName('when').setDescription('Schedule it: 30m, 2h, 1d, 18:30 or 2026-11-20 18:00 (default: now)').setMaxLength(40))
      .addIntegerOption(o => o.setName('poll_hours').setDescription('Poll length in hours (default 24)').setMinValue(1).setMaxValue(768))
      .addBooleanOption(o => o.setName('poll_multi').setDescription('Allow several answers in the poll')))
    .addSubcommand(sc => sc.setName('scheduled').setDescription('Scheduled announcements, with a button to cancel each')),

  new SlashCommandBuilder()
    .setName('setup-forum')
    .setDescription('Create the triage tags (Bug, Question, Feature request...) on a help forum')
    .addChannelOption(o => o.setName('forum').setDescription('Forum channel (default: this post\'s forum)').addChannelTypes(ChannelType.GuildForum))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  new SlashCommandBuilder()
    .setName('automod')
    .setDescription('AutoMod: status, raid mode, test a message, set up Discord\'s built-in filters')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand(sc => sc.setName('status').setDescription('Which protections are on, phishing list size and raid status'))
    .addSubcommand(sc => sc.setName('raid').setDescription('Turn raid mode on or off by hand')
      .addStringOption(o => o.setName('mode').setDescription('on or off').setRequired(true).addChoices({ name: 'on', value: 'on' }, { name: 'off', value: 'off' })))
    .addSubcommand(sc => sc.setName('test').setDescription('Check a message against AutoMod without posting it')
      .addStringOption(o => o.setName('text').setDescription('Message to check').setRequired(true).setMaxLength(1800))
      .addBooleanOption(o => o.setName('new_account').setDescription('Pretend it comes from a brand-new account')))
    .addSubcommand(sc => sc.setName('cases').setDescription('A member\'s AutoMod cases and active strikes')
      .addUserOption(o => o.setName('user').setDescription('Member').setRequired(true)))
    .addSubcommand(sc => sc.setName('pardon').setDescription('Clear a member\'s strikes and lift their mute')
      .addUserOption(o => o.setName('user').setDescription('Member').setRequired(true)))
    .addSubcommand(sc => sc.setName('setup-native').setDescription('Create Discord\'s built-in AutoMod rules (sexual content, slurs, spam, mention raids, scam phrases)')),

  new SlashCommandBuilder()
    .setName('sync')
    .setDescription('Re-index channel history and refresh the official docs')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
];

// -----------------------------------------------------------------------------
// Handlers
// -----------------------------------------------------------------------------

async function cmdPurge(interaction) {
  const amount = interaction.options.getInteger('amount');
  const user = interaction.options.getUser('user');
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const channel = interaction.channel;
  let messages = await channel.messages.fetch({ limit: 100 });
  if (user) messages = messages.filter(m => m.author.id === user.id);
  messages = [...messages.values()].slice(0, amount);
  const cutoff = Date.now() - 14 * 24 * 3600 * 1000 + 60000;
  const recent = messages.filter(m => m.createdTimestamp > cutoff);
  const old = messages.filter(m => m.createdTimestamp <= cutoff);
  let deleted = 0;
  if (recent.length) deleted += (await channel.bulkDelete(recent.map(m => m.id), true)).size;
  for (const m of old.slice(0, 20)) {
    if (await m.delete().then(() => true).catch(() => false)) deleted++;
  }
  db.recordModAction({ userId: user?.id || 'channel', moderatorId: interaction.user.id, action: 'purge', reason: `Purged ${deleted} messages in #${channel.name}` });
  const left = Math.max(0, old.length - 20);
  const none = !messages.length ? (user ? ` No recent messages from **${user.tag || user.username}** here.` : ' Nothing to delete here.') : '';
  await interaction.editReply({ content: `🧹 Deleted ${deleted} message${deleted === 1 ? '' : 's'}.${none}${left ? ` ${left} older than 14 days ${left === 1 ? 'was' : 'were'} left: Discord deletes those one at a time, so run it again for the rest.` : ''}` });
}

async function cmdEmbed(interaction) {
  const title = interaction.options.getString('title');
  const description = interaction.options.getString('description').replace(/\\n/g, '\n');
  const hex = (interaction.options.getString('color') || '#2f5e43').replace('#', '');
  const color = /^[0-9a-f]{6}$/i.test(hex) ? parseInt(hex, 16) : GREEN;
  const embed = new EmbedBuilder().setTitle(title).setDescription(description).setColor(color);
  await interaction.channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
  await interaction.reply({ content: 'Embed posted.', flags: MessageFlags.Ephemeral });
}

async function cmdSetupRoles(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  try {
    await autorole.setupRoles(interaction.guild);
  } catch (err) {
    return interaction.editReply({ content: `Not here: ${err.message}.` });
  }
  for (const panel of autorole.createRolePanels()) await interaction.channel.send(panel);
  await interaction.editReply({ content: 'Roles created and role panels posted.' });
}

/** /announce: a modal for the text, then an ephemeral preview with Post / Cancel. */
async function cmdAnnounce(interaction) {
  const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
  const announcer = require('../../services/announcer');
  const sub = interaction.options.getSubcommand();
  if (sub === 'scheduled') {
    const items = announcer.list().filter((i) => !i.guildId || String(i.guildId) === String(interaction.guildId || ''));
    if (!items.length) return interaction.reply({ content: 'Nothing is scheduled.', flags: MessageFlags.Ephemeral });
    const lines = items.slice(0, 5).map((i, n) => `**${n + 1}.** <t:${Math.floor(i.at / 1000)}:F> in <#${i.draft.channelId}> · ${(i.draft.title || i.draft.poll?.question || '(no title)').slice(0, 80)}${i.draft.ping !== 'none' ? ` · ping ${i.draft.ping}` : ''}`);
    const row = new ActionRowBuilder().addComponents(...items.slice(0, 5).map((i, n) => new ButtonBuilder().setCustomId(`ann:unq:${i.id}`).setLabel(`Cancel ${n + 1}`).setStyle(ButtonStyle.Secondary)));
    return interaction.reply({ content: `**Scheduled announcements**\n${lines.join('\n')}`, components: [row], flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
  }
  let at = null;
  try { at = announcer.parseWhen(interaction.options.getString('when')); } catch (err) {
    return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
  }
  const channel = interaction.options.getChannel('channel') || interaction.channel;
  const ping = interaction.options.getString('ping') || 'none';
  const needsMentionEveryone = ping === 'everyone' || ping === 'here' || (ping === 'role' && interaction.options.getRole('role')?.mentionable === false);
  if (needsMentionEveryone && !interaction.memberPermissions?.has('MentionEveryone')) {
    return interaction.reply({ content: 'Only staff who may ping everyone can schedule a pinging announcement.', flags: MessageFlags.Ephemeral });
  }
  if (!channel || String(channel.guildId) !== String(interaction.guildId)) {
    return interaction.reply({ content: 'Pick a channel of this server.', flags: MessageFlags.Ephemeral });
  }
  const me = interaction.guild?.members?.me;
  const botPerms = me && channel.permissionsFor?.(me);
  if (botPerms && (!botPerms.has('ViewChannel') || !botPerms.has('SendMessages'))) {
    return interaction.reply({ content: 'The bot cannot post in that channel.', flags: MessageFlags.Ephemeral });
  }
  const userPerms = channel.permissionsFor?.(interaction.member);
  if (userPerms && (!userPerms.has('ViewChannel') || !userPerms.has('SendMessages'))) {
    return interaction.reply({ content: 'You cannot announce in a channel you cannot post in yourself.', flags: MessageFlags.Ephemeral });
  }
  const id = announcer.stash({
    at,
    by: interaction.user.tag || interaction.user.username,
    userId: interaction.user.id,
    guildId: interaction.guildId,
    base: {
      channelId: channel.id,
      ping,
      roleId: interaction.options.getRole('role')?.id || '',
      poll: { hours: interaction.options.getInteger('poll_hours') || 24, multi: Boolean(interaction.options.getBoolean('poll_multi')) }
    }
  });
  const input = (cid, label, style, max, placeholder) => new ActionRowBuilder().addComponents(
    new TextInputBuilder().setCustomId(cid).setLabel(label).setStyle(style).setRequired(false).setMaxLength(max).setPlaceholder(placeholder));
  const modal = new ModalBuilder().setCustomId(`ann:modal:${id}`).setTitle('New announcement').addComponents(
    input('title', 'Title', TextInputStyle.Short, 200, 'Unlimited DeepSeek this weekend'),
    input('body', 'Message', TextInputStyle.Paragraph, 3500, 'What is new, who it is for, and any link.'),
    input('question', 'Poll question (optional)', TextInputStyle.Short, 300, 'Which model should be unlimited this weekend?'),
    input('options', 'Poll options, one per line (optional)', TextInputStyle.Paragraph, 600, 'DeepSeek V4.1 Flash\nQwen 3.8 Flash Next')
  );
  return interaction.showModal(modal);
}

/** Modal submit and Post / Cancel buttons of /announce. Returns true when the interaction was ours. */
async function handleAnnounceInteraction(interaction) {
  const cid = interaction.customId || '';
  if (!cid.startsWith('ann:')) return false;
  const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
  const announcer = require('../../services/announcer');
  const [, kind, id] = cid.split(':');
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
    await interaction.reply({ content: 'You need the **Manage Server** permission for announcements.', flags: MessageFlags.Ephemeral });
    return true;
  }
  if (kind === 'modal') {
    const entry = announcer.take(id);
    if (!entry) { await interaction.reply({ content: 'This draft expired. Run /announce new again.', flags: MessageFlags.Ephemeral }); return true; }
    const get = (k) => interaction.fields.getTextInputValue(k) || '';
    const draft = { ...entry.base, title: get('title'), body: get('body'), poll: { ...entry.base.poll, question: get('question'), options: get('options') } };
    let text;
    try { text = announcer.preview(draft); } catch (err) {
      await interaction.reply({ content: `Can't post this yet: ${err.message}`, flags: MessageFlags.Ephemeral });
      return true;
    }
    const nid = announcer.stash({ ...entry, draft });
    const where = `<#${draft.channelId}>`;
    const when = entry.at ? `scheduled for <t:${Math.floor(entry.at / 1000)}:F>` : 'posts now';
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`ann:post:${nid}`).setLabel(entry.at ? 'Schedule' : 'Post').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(`ann:cancel:${nid}`).setLabel('Cancel').setStyle(ButtonStyle.Secondary));
    const head = `-# Preview · ${where} · ${when}`;
    await interaction.reply({ content: require('../formatter').fitMessage(`${head}\n${text}`, 2000), components: [row], flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
    return true;
  }
  if (kind === 'post') {
    const entry = announcer.take(id);
    if (!entry) { await interaction.update({ content: 'This preview expired. Run /announce new again.', components: [] }); return true; }
    try {
      if (entry.at) {
        const item = announcer.schedule(entry.draft, entry.at, { by: entry.by, guildId: entry.guildId, userId: entry.userId });
        await interaction.update({ content: `Scheduled for <t:${Math.floor(item.at / 1000)}:F> in <#${entry.draft.channelId}>. See it with /announce scheduled.`, components: [], allowedMentions: { parse: [] } });
      } else {
        const msg = await announcer.post(interaction.client, entry.draft, { by: entry.by });
        await interaction.update({ content: `Posted: ${msg.url}`, components: [], allowedMentions: { parse: [] } });
      }
      db.recordModAction({ userId: entry.draft.channelId, moderatorId: interaction.user.id, action: 'announce', reason: (entry.draft.title || entry.draft.poll?.question || '').slice(0, 200) });
    } catch (err) {
      await interaction.update({ content: `Couldn't post it: ${err.message}`, components: [] }).catch(() => {});
    }
    return true;
  }
  if (kind === 'cancel') {
    announcer.take(id);
    await interaction.update({ content: 'Cancelled. Nothing was posted.', components: [] });
    return true;
  }
  if (kind === 'unq') {
    const item = announcer.list().find((i) => i.id === id);
    if (item?.guildId && String(item.guildId) !== String(interaction.guildId)) {
      await interaction.reply({ content: 'That announcement belongs to another server.', flags: MessageFlags.Ephemeral });
      return true;
    }
    const ok = announcer.cancel(id);
    await interaction.update({ content: ok ? 'That scheduled announcement was cancelled.' : 'It was already posted or cancelled.', components: [] });
    return true;
  }
  return false;
}

async function cmdSetupForum(interaction) {
  const forumCh = interaction.options.getChannel('forum') || interaction.channel?.parent;
  if (!forumCh || forumCh.type !== ChannelType.GuildForum) {
    return interaction.reply({ content: 'Pick a forum channel (or run this inside a forum post).', flags: MessageFlags.Ephemeral });
  }
  const { ensureForumTags } = require('../../services/forumTriage');
  // Editing a forum's tags is a Discord API call that can outlast the 3 s an interaction gets.
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const res = await ensureForumTags(forumCh).catch(e => ({ added: [], error: e.message }));
  await interaction.editReply({ content: res.error ? `Couldn't edit the tags: ${res.error}` : res.added.length ? `Added tags to <#${forumCh.id}>: ${res.added.join(', ')}` : `<#${forumCh.id}> already has all triage tags.` });
}

async function cmdSync(interaction) {
  await interaction.reply({ content: '🔄 Sync started: refreshing the official docs and re-indexing channel history. I\'ll post the result here when it finishes.', flags: MessageFlags.Ephemeral });
  const { deepCrawlAndEvaluateGuild } = require('../../services/chatSync');
  const { syncOfficialDocs } = require('../../services/docsSync');
  Promise.all([
    syncOfficialDocs().catch(e => ({ ok: false, errors: [e.message] })),
    deepCrawlAndEvaluateGuild(interaction.client, interaction.guild, { deep: true }).catch(e => ({ ok: false, error: e.message }))
  ]).then(async ([docs, crawl]) => {
    const text = `✅ **Sync finished**\n- Docs: ${docs.sections || 0} sections, ${docs.announcements || 0} announcements${docs.errors?.length ? ` (warnings: ${docs.errors.join('; ')})` : ''}\n- Channels: ${crawl.channelsProcessed || 0}, threads: ${crawl.threadsProcessed || 0}, new messages indexed: ${crawl.newMessagesArchived || 0}`;
    await interaction.followUp({ content: require('../formatter').fitMessage(text, 1900), flags: MessageFlags.Ephemeral }).catch(() => {});
  });
}

async function cmdAutomod(interaction) {
  const sub = interaction.options.getSubcommand();
  const automod = require('../automod');
  const raidGuard = require('../raidGuard');
  const linkSafety = require('../../services/linkSafety');
  const modLog = require('../modLog');
  const a = config.automod || {};

  if (sub === 'status') {
    const r = raidGuard.status(interaction.guildId);
    const on = (x) => (x?.enabled === false ? '❌' : '✅');
    const log = modLog.logChannelId();
    const lines = [
      `## AutoMod ${a.enabled === false ? 'is OFF' : 'is ON'}${a.dryRun ? ' (dry run: logs only)' : ''}`,
      `${on(a.phishingScam)} Phishing & scams · ${linkSafety.phishingFeedSize().toLocaleString('en-US')} known phishing domains + look-alike, IP-logger and masked-link checks`,
      `${on(a.nsfw)} Porn / NSFW links and text · image screening: **${a.nsfw?.scanImages || 'new'}**`,
      `${on(a.attachments)} Dangerous files (.exe, .scr, disguised executables…)`,
      `${on(a.raid)} Raids · ${r.active ? `🚨 **ACTIVE** since <t:${Math.floor(r.since / 1000)}:R> (${r.reason}) · ${r.joinsDuringRaid} joins, ${r.actioned} actioned` : `quiet · ${r.recentJoins}/${r.threshold} joins in the last ${r.windowSeconds}s`}`,
      `${on(a.crossChannelSpam)} Cross-channel spam (hacked accounts) · ${on(a.duplicateSpam)} repeats · ${on(a.antiSpam)} floods`,
      `${a.inviteLinks?.enabled ? '✅' : '❌'} Invites · ${a.badWords?.enabled ? '✅' : '❌'} slurs · ${on(a.hateSpeech)} hate · ${on(a.threats)} threats · ${on(a.doxxing)} doxxing`,
      `${on(a.secretLeak)} Leaked API keys (removed for everyone, no strike) · ${on(a.linkSpam)} link spam · ${on(a.mentionFlood)} ping floods · ${on(a.attachmentFlood)} file floods`,
      `${on(a.massMention)} Mass mentions · ${on(a.capsSpam)} caps · ${on(a.emojiSpam)} emoji spam · ${on(a.newlineFlood)} line floods · ${on(a.zalgo)} zalgo`,
      `**Auto-mute:** ${a.autoEscalation?.enabled === false ? 'off' : `strike ladder ${automod.ladderFor(a.autoEscalation).map(m => m ? automod.fmtMinutes(m) : 'warn').join(' → ')} (strikes count for ${a.autoEscalation?.windowHours || 72} h)`} · DMs ${a.notifyUser === false ? 'off' : 'on, with a review button'}`,
      `**Log channel:** ${log ? `<#${log}>` : 'not set (dashboard → AutoMod)'}${a.alertRoleId ? ` · alerts ping <@&${a.alertRoleId}>` : ''}`
    ];
    return interaction.reply({ content: lines.join('\n'), flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
  }

  if (sub === 'raid') {
    const mode = interaction.options.getString('mode');
    if (mode === 'on') {
      await raidGuard.trigger(interaction.guild, 'started by hand', { manual: true, by: interaction.user.tag });
      return interaction.reply({ content: '🚨 Raid mode is **on**. Run `/automod raid mode:off` when it\'s over.', flags: MessageFlags.Ephemeral });
    }
    const ended = await raidGuard.end(interaction.guild, { by: interaction.user.tag });
    return interaction.reply({ content: ended ? '✅ Raid mode is **off** and the lockdown was undone.' : 'Raid mode wasn\'t on.', flags: MessageFlags.Ephemeral });
  }

  if (sub === 'test') {
    const text = interaction.options.getString('text');
    const young = Boolean(interaction.options.getBoolean('new_account'));
    const findings = automod.evaluateContent(text, { newAccount: young, newMember: young, accountDays: young ? 1 : 400 });
    if (!findings.length) return interaction.reply({ content: 'Clean: AutoMod would leave this message alone.', flags: MessageFlags.Ephemeral });
    const f = findings[0];
    const lines = [
      `**${automod.RULE_LABEL[f.rule] || f.rule}** · ${f.severity} → **${f.protective ? 'remove (no strike)' : f.action === 'timeout' ? `mute ${automod.fmtMinutes(f.timeoutMinutes)}` : f.action}**`,
      `**Why:** ${f.reason}${f.signals?.length ? ` · ${require('../../services/linkSafety').defang(f.signals.join(' · '))}` : ''}`
    ];
    if (findings.length > 1) lines.push(`-# Also matched: ${findings.slice(1).map(x => automod.RULE_LABEL[x.rule] || x.rule).join(', ')}`);
    return interaction.reply({ content: lines.join('\n'), flags: MessageFlags.Ephemeral });
  }

  if (sub === 'cases') {
    const user = interaction.options.getUser('user');
    const cases = db.getUserCases(user.id, { limit: 10 });
    const esc = a.autoEscalation || {};
    const strikes = db.getUserWarnings(user.id, { sinceMs: (esc.windowHours || 72) * 3600000 }).length;
    if (!cases.length) return interaction.reply({ content: `**${user.tag || user.username}** has no AutoMod cases.`, flags: MessageFlags.Ephemeral });
    const lines = [`**AutoMod cases for ${user.tag || user.username}** (\`${user.id}\`) · ${strikes} active strike${strikes === 1 ? '' : 's'}`];
    for (const c of cases) {
      const when = `<t:${Math.floor(c.created_at / 1000)}:R>`;
      const state = [c.status && c.status !== 'active' ? c.status : '', c.appeal_status ? `review ${c.appeal_status}` : ''].filter(Boolean).join(', ');
      lines.push(`- **#${c.case_no || '?'}** ${when} · ${automod.RULE_LABEL[c.rule] || c.rule} · ${c.outcome || c.action}${state ? ` · ${state}` : ''}`);
    }
    return interaction.reply({ content: require('../formatter').fitMessage(lines.join('\n'), 1900), flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
  }

  if (sub === 'pardon') {
    const user = interaction.options.getUser('user');
    const cleared = db.clearUserWarnings(user.id);
    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    let unmuted = false;
    if (member?.isCommunicationDisabled?.()) unmuted = await member.timeout(null, `Pardoned by ${interaction.user.tag}`).then(() => true).catch(() => false);
    db.recordModAction({ userId: user.id, moderatorId: interaction.user.id, action: 'pardon', reason: `Cleared ${cleared} strike${cleared === 1 ? '' : 's'}` });
    await modLog.send(interaction.guild, `**Pardon** · ${user.tag || user.username} (\`${user.id}\`) by ${interaction.user.tag} · ${cleared} strike${cleared === 1 ? '' : 's'} cleared${unmuted ? ' · mute lifted' : ''}`, { buttons: [] });
    return interaction.reply({ content: `Cleared ${cleared} strike${cleared === 1 ? '' : 's'} for **${user.tag || user.username}**${unmuted ? ' and lifted the mute' : ''}.`, flags: MessageFlags.Ephemeral });
  }

  if (sub === 'setup-native') {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const res = await setupNativeAutomod(interaction.guild);
    return interaction.editReply({ content: require('../formatter').fitMessage(res.join('\n'), 1900) });
  }
  return interaction.reply({ content: 'Unknown option.', flags: MessageFlags.Ephemeral });
}

/** Create Discord's own AutoMod rules (they block messages before anyone sees them). */
async function setupNativeAutomod(guild) {
  const { AutoModerationRuleTriggerType: T, AutoModerationRuleEventType, AutoModerationActionType: A, AutoModerationRuleKeywordPresetType: P } = require('discord.js');
  const modLog = require('../modLog');
  const logId = modLog.logChannelId();
  const existing = await guild.autoModerationRules.fetch().catch(() => null);
  if (!existing) return ['❌ I need the **Manage Server** permission to read and create AutoMod rules.'];
  const alert = logId ? [{ type: A.SendAlertMessage, metadata: { channel: logId } }] : [];
  const exemptRoles = (config.automod?.exemptRoleIds || []).slice(0, 20);
  const nsfwChannels = guild.channels.cache.filter(c => c.nsfw).map(c => c.id).slice(0, 50);
  const has = (type) => existing.some(r => r.triggerType === type);
  const rules = [
    {
      skip: has(T.KeywordPreset),
      name: 'PerchBot · sexual content & slurs',
      triggerType: T.KeywordPreset,
      triggerMetadata: { presets: [P.SexualContent, P.Slurs] },
      actions: [{ type: A.BlockMessage, metadata: { customMessage: 'Blocked by AutoMod: sexual content or slurs.' } }, ...alert],
      exemptChannels: nsfwChannels
    },
    {
      skip: has(T.Spam),
      name: 'PerchBot · suspected spam',
      triggerType: T.Spam,
      actions: [{ type: A.BlockMessage }, ...alert]
    },
    {
      skip: has(T.MentionSpam),
      name: 'PerchBot · mention raids',
      triggerType: T.MentionSpam,
      triggerMetadata: { mentionTotalLimit: Math.max(5, config.automod?.massMention?.maxMentions || 6), mentionRaidProtectionEnabled: true },
      actions: [{ type: A.BlockMessage }, { type: A.Timeout, metadata: { durationSeconds: 600 } }, ...alert]
    },
    {
      skip: existing.some(r => r.name === 'PerchBot · scam phrases'),
      name: 'PerchBot · scam phrases',
      triggerType: T.Keyword,
      triggerMetadata: {
        keywordFilter: ['*free nitro*', '*nitro giveaway*', '*nitro for free*', '*steam gift*', '*accidentally reported you*', '*accidentally reported your account*', '*free robux*', '*crypto giveaway*', '*double your crypto*', '*seed phrase*', 'dlscord*', 'discorcl*', 'disc0rd*', '*discord-nitro*', '*steamcommunlty*', 'grabify*', 'iplogger*'],
        regexPatterns: ['(?i)(free|claim)\\W{0,3}(discord\\W{0,3})?nitro', '(?i)disc[o0]rd\\W?(gift|nitro)s?\\.(?:com|gift|xyz|ru|co)']
      },
      actions: [{ type: A.BlockMessage, metadata: { customMessage: 'Blocked by AutoMod: this looks like a scam.' } }, ...alert]
    }
  ];
  const out = [];
  for (const r of rules) {
    if (r.skip) { out.push(`⏭️ ${r.name}: a rule of this type already exists.`); continue; }
    try {
      await guild.autoModerationRules.create({
        name: r.name,
        eventType: AutoModerationRuleEventType.MessageSend,
        triggerType: r.triggerType,
        triggerMetadata: r.triggerMetadata,
        actions: r.actions,
        enabled: true,
        exemptRoles,
        exemptChannels: r.exemptChannels || [],
        reason: 'PerchBot /automod setup-native'
      });
      out.push(`✅ ${r.name}`);
    } catch (err) {
      out.push(`❌ ${r.name}: ${err.message}`);
    }
  }
  out.push(logId ? `-# Alerts go to <#${logId}>.` : '-# Set a log channel in the dashboard so Discord can send alerts.');
  return out;
}

const handlers = {
  ama: (interaction) => require('../../services/ama').handleCommand(interaction),
  purge: cmdPurge,
  embed: cmdEmbed,
  'setup-roles': cmdSetupRoles,
  'setup-forum': cmdSetupForum,
  announce: cmdAnnounce,
  automod: cmdAutomod,
  sync: cmdSync
};

async function handleCommand(interaction) {
  const fn = handlers[interaction.commandName];
  if (!fn) return interaction.reply({ content: 'Unknown command.', flags: MessageFlags.Ephemeral });
  try {
    await fn(interaction);
  } catch (err) {
    console.error(`[COMMAND /${interaction.commandName}]`, err);
    const payload = { content: 'Something went wrong running that command. Please try again.', flags: MessageFlags.Ephemeral };
    if (interaction.deferred || interaction.replied) await interaction.editReply(payload).catch(() => {});
    else await interaction.reply(payload).catch(() => {});
  }
}

module.exports = { commands, handleCommand, handleAnnounceInteraction };
