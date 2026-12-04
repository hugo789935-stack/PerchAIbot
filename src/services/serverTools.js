'use strict';

/**
 * The AI's tools about this Discord server, for members (a guide to the channels, upcoming events, their
 * own tickets) and for staff and owners (server numbers, a member's record, roles, moderation, posting,
 * owner notes, feedback on the bot's answers). Every acting tool checks who is asking (from the verified
 * Discord account in ctx, never from the text), and the ones that act on a member or a channel only act on
 * one the asker named in their own message, so nothing quoted or read elsewhere can point them at someone.
 */

const config = require('../config');
const db = require('../db/sqlite');

const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const iso = (ms) => (ms ? new Date(ms).toISOString().slice(0, 16).replace('T', ' ') : null);
const DAY = 86400e3;
const CLOSED = ['fixed', 'solved', 'shipped', 'not_planned', 'moved'];

const isPublic = (id) => require('../tools').isPublicChannel(id);
const isStaffOnly = (id) => require('../tools').isStaffOnlyChannel(id);
// Permissions that make a role staff power: never handed out or renamed by a tool or a command.
const ELEVATED = ['Administrator', 'ManageGuild', 'ManageRoles', 'ManageChannels', 'ManageMessages', 'ManageThreads', 'ManageWebhooks', 'BanMembers', 'KickMembers', 'ModerateMembers', 'MentionEveryone'];
const getClient = (deps) => deps.client || require('../bot/client').getClient();
function guildOf(ctx, deps = {}) {
  const client = getClient(deps);
  return client?.guilds?.cache?.get(ctx.guildId) || null;
}
/** User ids the asker wrote in their own message (<@id> or a bare id). */
const idsInPrompt = (ctx) => [...String(ctx.prompt || '').matchAll(/<@!?(\d{15,22})>|\b(\d{17,22})\b/g)].map(m => m[1] || m[2]);
const userId = (v) => (String(v || '').match(/(\d{15,22})/) || [])[1] || '';
const refuse = (error) => ({ ok: false, refused: true, error });
/**
 * Every member: the cache when it already has them all, else asked of Discord for at most 10 s (its default
 * wait is 2 minutes, and the answer can fill the cache without the request ever finishing).
 */
async function allMembers(guild) {
  const cache = guild.members.cache;
  if (cache?.size && guild.memberCount && cache.size >= guild.memberCount) return cache;
  const got = await guild.members.fetch({ time: 10000 }).catch(() => null);
  return got?.values ? got : guild.members.cache;
}

// ----------------------------------------------------------------------------- members

/** Public channels by category, with their topics: "where do I post my project?". */
function serverGuide(args = {}, ctx = {}, deps = {}) {
  const guild = guildOf(ctx, deps);
  if (!guild) return { ok: false, error: 'Discord is not connected right now.' };
  const everyone = guild.roles?.everyone;
  const kinds = { 0: 'chat', 5: 'announcements', 15: 'forum' };
  const chans = [...guild.channels.cache.values()]
    .filter(c => kinds[c.type] !== undefined && (deps.isPublic ? deps.isPublic(c.id) : c.permissionsFor?.(everyone)?.has?.('ViewChannel')))
    .sort((a, b) => (a.parent?.rawPosition ?? -1) - (b.parent?.rawPosition ?? -1) || (a.rawPosition ?? 0) - (b.rawPosition ?? 0));
  const roles = Object.values(config.roles?.definitions || {}).filter(d => d.roleId).map(d => d.label);
  return {
    ok: true,
    server: guild.name,
    members: guild.memberCount || null,
    channels: chans.map(c => ({ channel: `<#${c.id}>`, name: c.name, kind: kinds[c.type], ...(c.parent?.name ? { category: c.parent.name } : {}), ...(c.topic ? { topic: clip(c.topic, 160) } : {}) })),
    ...(roles.length ? { self_roles: `Platform roles members pick themselves from the role panel: ${roles.join(', ')}` } : {}),
    note: 'Point to channels with their <#id> mention. Bugs and ideas go to the help forum.'
  };
}

/** Upcoming Discord events on this server. */
async function upcomingEvents(args = {}, ctx = {}, deps = {}) {
  const guild = guildOf(ctx, deps);
  if (!guild?.scheduledEvents?.fetch) return { ok: false, error: 'Discord is not connected right now.' };
  const all = await guild.scheduledEvents.fetch({ withUserCount: true }).catch(() => null);
  // An event in a channel members cannot see is never shown to them.
  const visible = (e) => !e.channelId || isPublic(e.channelId);
  const list = [...(all?.values?.() || [])].filter(e => [1, 2].includes(e.status) && visible(e)).sort((a, b) => a.scheduledStartTimestamp - b.scheduledStartTimestamp).slice(0, 8);
  return {
    ok: true,
    count: list.length,
    events: list.map(e => ({
      name: e.name,
      starts: `<t:${Math.floor(e.scheduledStartTimestamp / 1000)}:F>`,
      live_now: e.status === 2,
      where: e.channelId ? `<#${e.channelId}>` : clip(e.entityMetadata?.location, 80) || null,
      ...(e.description ? { about: clip(e.description, 300) } : {}),
      interested: e.userCount ?? null,
      link: e.url || null
    })),
    note: list.length ? 'Times render in each reader\'s own time zone.' : 'No events scheduled right now; announcements are in the announcements channel.'
  };
}

/** The asker's own tickets, and the ones they said they have too. */
function myTickets(args = {}, ctx = {}) {
  if (!ctx.userId) return { ok: false, error: 'No member.' };
  const tickets = require('./tickets');
  const here = ctx.channelId;
  const pub = isPublic(here);
  let rows = [];
  try {
    rows = db.getDb().prepare(`SELECT id FROM forum_reports WHERE author_id = ? OR analysis LIKE ? ORDER BY created_at DESC LIMIT 15`)
      .all(String(ctx.userId), `%"${String(ctx.userId)}"%`).map(r => db.getForumReport(r.id)).filter(Boolean);
  } catch (e) { rows = []; }
  const mine = rows.filter(r => !/^\[TEST\]/i.test(r.title || ''));
  // Account & billing posts that went private are only listed where nobody else can read them.
  const staffOnly = isStaffOnly(here);
  const show = mine.filter(r => !(r.analysis?.private_thread_id || r.status === 'moved') || staffOnly || r.analysis?.private_thread_id === here);
  return {
    ok: true,
    count: show.length,
    tickets: show.map(r => ({ ...tickets.publicView(r), yours: String(r.author_id) === String(ctx.userId) ? 'opened by you' : 'you said you have it too' })),
    ...(show.length < mine.length ? { note: 'Private (account & billing) tickets are only listed in a private channel.' } : {})
  };
}

// ----------------------------------------------------------------------------- staff

/** Numbers for staff: members, activity, tickets, the bot's answers and feedback, AutoMod. */
async function serverStats(args = {}, ctx = {}, deps = {}) {
  if (!ctx.staff && !ctx.owner) return refuse('Only staff and the bot\'s owners can see the server numbers.');
  const days = Math.min(Math.max(Number(args.days) || 7, 1), 90);
  const now = deps.now || Date.now();
  const since = now - days * DAY;
  const guild = guildOf(ctx, deps);
  const gid = ctx.guildId || guild?.id || '';
  const pub = !isStaffOnly(ctx.channelId);
  const q = (sql, ...p) => { try { return db.getDb().prepare(sql).all(...p); } catch (e) { return []; } };
  const one = (sql, ...p) => { try { return db.getDb().prepare(sql).get(...p) || {}; } catch (e) { return {}; } };
  let joined = null, humans = null;
  if (guild?.members?.fetch) {
    const all = await allMembers(guild);
    const list = [...(all?.values?.() || [])].filter(m => !m.user?.bot);
    humans = list.length;
    joined = list.filter(m => (m.joinedTimestamp || 0) >= since).length;
  }
  const msgs = one('SELECT COUNT(*) AS n, COUNT(DISTINCT author_id) AS a FROM messages WHERE guild_id = ? AND created_at >= ?', gid, since);
  const name = (id) => guild?.channels?.cache?.get(id)?.name || null;
  const top = q('SELECT channel_id, COUNT(*) AS n FROM messages WHERE guild_id = ? AND created_at >= ? GROUP BY channel_id ORDER BY n DESC LIMIT 15', gid, since)
    .filter(r => !pub || isPublic(r.channel_id)).slice(0, 6).map(r => ({ channel: name(r.channel_id) ? `#${name(r.channel_id)}` : r.channel_id, messages: r.n }));
  const reports = q('SELECT category, status, created_at, updated_at FROM forum_reports WHERE (guild_id = ? OR ? = \'\') AND title NOT LIKE \'[TEST]%\'', gid, gid);
  const byCat = (rows) => rows.reduce((o, r) => ({ ...o, [r.category || 'other']: (o[r.category || 'other'] || 0) + 1 }), {});
  const answers = one("SELECT COUNT(*) AS n, COUNT(DISTINCT user_id) AS u FROM ai_answers WHERE created_at >= ? AND status IN ('ok', 'cached')", since);
  const models = q("SELECT COALESCE(NULLIF(model, ''), 'unknown') AS model, COUNT(*) AS n FROM ai_answers WHERE created_at >= ? GROUP BY model ORDER BY n DESC LIMIT 4", since);
  const fb = one('SELECT COALESCE(SUM(up), 0) AS up, COALESCE(SUM(down), 0) AS down FROM answer_feedback WHERE created_at >= ?', since);
  const automod = q('SELECT action, COUNT(*) AS n FROM automod_logs WHERE created_at >= ? GROUP BY action ORDER BY n DESC', since);
  return {
    ok: true,
    period: `last ${days} day${days === 1 ? '' : 's'}`,
    members: { total: guild?.memberCount ?? null, people: humans, joined },
    messages: { total: msgs.n || 0, people_writing: msgs.a || 0, busiest_channels: top },
    tickets: {
      opened: byCat(reports.filter(r => r.created_at >= since)),
      closed: byCat(reports.filter(r => CLOSED.includes(r.status) && r.updated_at >= since)),
      open_now: byCat(reports.filter(r => !CLOSED.includes(r.status)))
    },
    bot_answers: { answers: answers.n || 0, people: answers.u || 0, models: models.map(m => `${m.model}: ${m.n}`), thumbs_up: fb.up || 0, thumbs_down: fb.down || 0 },
    automod: automod.map(a => `${a.action}: ${a.n}`),
    note: pub ? 'Public channel: only public channels are listed. Give the numbers, not names.' : ''
  };
}

/** A member's record for staff, only in a staff-only channel. */
async function memberInfo(args = {}, ctx = {}, deps = {}) {
  if (!ctx.staff && !ctx.owner) return refuse('Only staff and the bot\'s owners can look up members.');
  if (!isStaffOnly(ctx.channelId)) return refuse('Ask in a staff-only channel: a member\'s record isn\'t shown in public.');
  const guild = guildOf(ctx, deps);
  if (!guild) return { ok: false, error: 'Discord is not connected right now.' };
  let id = userId(args.user);
  if (!id && args.user) {
    const want = String(args.user).replace(/^@/, '').toLowerCase().trim();
    const found = await guild.members.fetch({ query: want, limit: 5 }).catch(() => null);
    const list = [...(found?.values?.() || [])];
    const exact = list.find(m => [m.user?.username, m.displayName, m.user?.globalName].some(n => String(n || '').toLowerCase() === want));
    if (!exact && list.length > 1) return { ok: false, error: `Several members match "${clip(args.user, 30)}": ${list.map(m => `${m.displayName} (@${m.user.username})`).join(', ')}. Mention the one you mean.` };
    id = (exact || list[0])?.id || '';
  }
  if (!id) return { ok: false, error: 'Who? Mention the member or give their name.' };
  const m = await guild.members.fetch(id).catch(() => null);
  const q = (sql, ...p) => { try { return db.getDb().prepare(sql).all(...p); } catch (e) { return []; } };
  const last = q('SELECT created_at FROM messages WHERE author_id = ? ORDER BY created_at DESC LIMIT 1', id)[0];
  const warnings = (db.getUserWarnings(id) || []).filter(w => w.active !== 0);
  const cases = db.getUserCases(id, { limit: 5 }) || [];
  const actions = q('SELECT action, reason, created_at FROM mod_actions WHERE user_id = ? ORDER BY created_at DESC LIMIT 5', id);
  const tickets = q("SELECT id, title, status, category FROM forum_reports WHERE author_id = ? AND title NOT LIKE '[TEST]%' ORDER BY created_at DESC LIMIT 6", id);
  return {
    ok: true,
    member: m ? {
      name: m.displayName,
      username: m.user?.username,
      id,
      bot: Boolean(m.user?.bot),
      joined: iso(m.joinedTimestamp),
      account_created: iso(m.user?.createdTimestamp),
      roles: [...(m.roles?.cache?.values?.() || [])].filter(r => r.id !== guild.id).map(r => r.name),
      ...(m.communicationDisabledUntilTimestamp > Date.now() ? { muted_until: iso(m.communicationDisabledUntilTimestamp) } : {})
    } : { id, in_server: false },
    messages: { archived: db.countUserMessages(id, guild.id), last: iso(last?.created_at) },
    warnings: { active: warnings.length, latest: warnings.slice(0, 3).map(w => ({ reason: clip(w.reason, 120), at: iso(w.created_at) })) },
    automod_cases: cases.map(c => ({ case: c.case_no ?? null, rule: c.rule, action: c.action, at: iso(c.created_at) })),
    mod_actions: actions.map(a => ({ action: a.action, reason: clip(a.reason, 120), at: iso(a.created_at) })),
    tickets: tickets.map(t => ({ id: t.id, title: clip(t.title, 80), status: t.status, kind: t.category })),
    note: 'Staff-only. Don\'t repeat any of this in public channels.'
  };
}

/** Owners, in a staff-only channel: the bot's answers that got 👎 (and the totals), to fix what's off. */
function answerFeedback(args = {}, ctx = {}) {
  if (!ctx.owner) return refuse('Only the bot\'s owners can review the feedback on its answers.');
  if (!isStaffOnly(ctx.channelId)) return refuse('Ask in a staff-only channel: it quotes members\' questions.');
  const days = Math.min(Math.max(Number(args.days) || 7, 1), 60);
  const rows = db.feedbackSince(Date.now() - days * DAY);
  const down = rows.filter(r => r.down > 0 && !r.removed).slice(-10).reverse();
  return {
    ok: true,
    period: `last ${days} days`,
    totals: { rated: rows.length, thumbs_up: rows.reduce((n, r) => n + (r.up || 0), 0), thumbs_down: rows.reduce((n, r) => n + (r.down || 0), 0) },
    thumbs_down: down.map(r => ({ at: iso(r.created_at), question: clip(r.query, 200), answer: clip(r.answer, 300), model: r.model || null, link: r.guild_id && r.channel_id ? `https://discord.com/channels/${r.guild_id}/${r.channel_id}/${r.message_id}` : null })),
    note: 'To fix a wrong fact for good, the owner can say "remember: …" (owner_notes).'
  };
}

// ----------------------------------------------------------------------------- acting

/** The asker as a guild member (for their permissions and highest role). */
async function asker(guild, ctx) {
  return ctx.userId ? guild.members.fetch(ctx.userId).catch(() => null) : null;
}

function findRole(guild, ref) {
  const roles = [...(guild.roles?.cache?.values?.() || [])];
  const id = (String(ref || '').match(/(\d{15,22})/) || [])[1];
  if (id) return roles.find(r => r.id === id) || null;
  const want = String(ref || '').replace(/^@/, '').toLowerCase().trim();
  if (!want) return null;
  return roles.find(r => r.name.toLowerCase() === want) || roles.find(r => r.name.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim() === want) || roles.find(r => r.name.toLowerCase().includes(want)) || null;
}

/**
 * Roles: give / take a role (owners, or staff with Manage Roles below their own top role), list the
 * roles with how many have each (staff), rename a role (owners). Never admin, bot or managed roles.
 */
async function manageRole(args = {}, ctx = {}, deps = {}) {
  if (!ctx.staff && !ctx.owner) return refuse('Only staff and the bot\'s owners can manage roles.');
  const guild = guildOf(ctx, deps);
  if (!guild) return { ok: false, error: 'Discord is not connected right now.' };
  const action = String(args.action || '').toLowerCase().trim();
  if (action === 'list') {
    await allMembers(guild);
    const roles = [...guild.roles.cache.values()].filter(r => r.id !== guild.id).sort((a, b) => b.position - a.position);
    return { ok: true, roles: roles.map(r => ({ name: r.name, members: r.members?.size ?? null, ...(r.managed ? { managed: true } : {}), ...(r.permissions?.has?.('Administrator') ? { admin: true } : {}), bot_can_assign: Boolean(r.editable && !r.managed && !ELEVATED.some(f => r.permissions?.has?.(f))) })) };
  }
  const role = findRole(guild, args.role);
  if (!role) return { ok: false, error: `I can't find a role called "${clip(args.role, 40)}".` };
  if (role.id === guild.id || role.managed || ELEVATED.some(f => role.permissions?.has?.(f))) return refuse(`**${role.name}** is an admin, moderator, bot or managed role: change it in Server Settings.`);
  if (ctx.quoted) return refuse('I only change roles when you ask in your own message, not from text I was shown.');
  if (!role.editable) return { ok: false, error: `**${role.name}** is above my own role, so Discord won't let me change it. Move my role above it in Server Settings → Roles.` };
  const me = await asker(guild, ctx);
  if (!ctx.owner) {
    if (!me?.permissions?.has?.('ManageRoles')) return refuse('You need the Manage Roles permission for that.');
    if (me.roles?.highest && role.position >= me.roles.highest.position) return refuse(`**${role.name}** is at or above your own top role.`);
  }
  const by = `${clip(ctx.authorName || 'staff', 40)} via PerchBot`;
  if (action === 'rename') {
    if (!ctx.owner) return refuse('Only the bot\'s owners can rename roles.');
    const name = clip(args.new_name, 90);
    if (!name) return { ok: false, error: 'Rename it to what?' };
    const old = role.name;
    await role.setName(name, `Renamed by ${by}`);
    db.recordModAction({ userId: 'role', moderatorId: ctx.userId || 'owner', action: 'role_rename', reason: `${old} → ${name}` });
    return { ok: true, renamed: `${old} → ${name}` };
  }
  if (!['give', 'take'].includes(action)) return { ok: false, error: 'Action: give, take, list or rename.' };
  const id = userId(args.user);
  if (!id) return { ok: false, error: 'Who? Mention the member.' };
  if (!idsInPrompt(ctx).includes(id)) return refuse('Mention the member in your own message (I only change roles for someone you named).');
  const member = await guild.members.fetch(id).catch(() => null);
  if (!member) return { ok: false, error: 'That member isn\'t on the server.' };
  const has = member.roles.cache.has(role.id);
  if (action === 'give' && has) return { ok: true, unchanged: true, note: `${member.displayName} already has ${role.name}.` };
  if (action === 'take' && !has) return { ok: true, unchanged: true, note: `${member.displayName} doesn't have ${role.name}.` };
  if (action === 'give') await member.roles.add(role, `Given by ${by}`); else await member.roles.remove(role, `Taken by ${by}`);
  db.recordModAction({ userId: id, moderatorId: ctx.userId || 'staff', action: action === 'give' ? 'role_add' : 'role_remove', reason: role.name });
  return { ok: true, done: `${action === 'give' ? 'gave' : 'took'} ${role.name} ${action === 'give' ? 'to' : 'from'} ${member.displayName}` };
}

/**
 * Moderation for owners, like their plain commands: timeout (mute) with a duration, unmute, warn,
 * pardon, unban. Kick and ban stay as typed commands ("ban @name reason"), never an AI's choice.
 */
async function moderate(args = {}, ctx = {}, deps = {}) {
  if (!ctx.owner) return refuse('Only the bot\'s owners can moderate through me (staff: use Discord\'s own tools or /automod).');
  const action = String(args.action || '').toLowerCase().trim().replace(/^timeout$/, 'mute');
  if (['kick', 'ban'].includes(action)) return refuse(`For a ${action}, type it as a command so it's exactly what you mean: "${action} @name reason".`);
  if (!['mute', 'unmute', 'warn', 'pardon', 'unban'].includes(action)) return { ok: false, error: 'Action: mute, unmute, warn, pardon or unban.' };
  const id = userId(args.user);
  if (!id) return { ok: false, error: 'Who? Mention the member.' };
  if (!idsInPrompt(ctx).includes(id)) return refuse('Mention the member (or their id) in your own message: I only act on someone you named.');
  { const { asked, notAsked } = require('../tools'); if (ctx.quoted || !asked(ctx, 'moderate')) return notAsked('"mute @name 10m"'); }
  const admin = require('../bot/adminCommands');
  const client = getClient(deps);
  if (['mute', 'warn'].includes(action) && (admin.isOwner(id) || id === client?.user?.id)) return refuse('Not on an owner or on me.');
  const guild = guildOf(ctx, deps);
  if (!guild) return { ok: false, error: 'Discord is not connected right now.' };
  const reason = `${clip(args.reason, 200) || 'no reason given'} (by ${clip(ctx.authorName || 'an owner', 40)} via PerchBot)`;
  const log = () => db.recordModAction({ userId: id, moderatorId: ctx.userId || 'owner', action: `owner_${action}`, reason: clip(args.reason, 200) });
  if (action === 'unban') { await guild.members.unban(id, reason); log(); return { ok: true, done: `unbanned ${id}` }; }
  if (action === 'warn') {
    db.addUserWarning({ userId: id, guildId: guild.id, reason: clip(args.reason, 200) || 'Warned by an owner', moderatorId: ctx.userId || 'owner' });
    log();
    return { ok: true, done: 'warned', active_warnings: (db.getUserWarnings(id) || []).filter(w => w.active !== 0).length };
  }
  const m = await guild.members.fetch(id).catch(() => null);
  if (!m) return { ok: false, error: 'That member isn\'t on the server.' };
  if (action === 'pardon') {
    const cleared = db.clearUserWarnings(id);
    if (m.isCommunicationDisabled?.()) await m.timeout(null, reason).catch(() => {});
    log();
    return { ok: true, done: `pardoned ${m.displayName}`, warnings_cleared: cleared || 0 };
  }
  if (action === 'unmute') { await m.timeout(null, reason); log(); return { ok: true, done: `unmuted ${m.displayName}` }; }
  const ms = admin.duration(String(args.duration || ''), 10 * 60000);
  await m.timeout(ms, reason);
  log();
  return { ok: true, done: `muted ${m.displayName} for ${Math.round(ms / 60000)} min` };
}

/** Owners: the bot posts a message in a channel they named (no pings), or replies to a message link. */
async function postMessage(args = {}, ctx = {}, deps = {}) {
  if (!ctx.owner) return refuse('Only the bot\'s owners can have me post messages.');
  const text = String(args.text || '').trim().slice(0, 1900);
  if (!text) return { ok: false, error: 'What should I post?' };
  const client = getClient(deps);
  const guild = guildOf(ctx, deps);
  if (!client || !guild) return { ok: false, error: 'Discord is not connected right now.' };
  const link = require('./conversations').target(String(args.reply_to || ''));
  let channelId = link?.channelId || (String(args.channel || '').match(/(\d{15,22})/) || [])[1] || '';
  if (!channelId && args.channel) {
    const want = String(args.channel).replace(/^#/, '').toLowerCase().trim();
    const c = [...guild.channels.cache.values()].find(x => x.name?.toLowerCase() === want) || [...guild.channels.cache.values()].find(x => x.name?.toLowerCase().replace(/[^a-z0-9-]/g, '').includes(want.replace(/[^a-z0-9-]/g, '')) && want.length >= 3);
    channelId = c?.id || '';
  }
  if (!channelId) channelId = ctx.channelId;
  const ch = await client.channels.fetch(channelId).catch(() => null);
  if (!ch?.send || !ch.guildId || ch.guildId !== guild.id) return { ok: false, error: 'I can\'t post in that channel.' };
  { const { asked, notAsked } = require('../tools'); if (ctx.quoted || !asked(ctx, 'post')) return notAsked('"post in #channel: …"'); }
  // Only a channel the owner named in their own words (or this one). An emoji-only name normalizes to
  // nothing and never counts (an empty substring matches everything).
  const said = String(ctx.prompt || '').toLowerCase();
  const chName = String(ch.name || '').toLowerCase().replace(/^[^a-z0-9]+/, '').slice(0, 12);
  if (ch.id !== ctx.channelId && !said.includes(ch.id) && !(chName.length >= 3 && said.includes(chName)) && !(link && said.includes(link.messageId || '~'))) {
    return refuse(`Name the channel (<#${ch.id}>) in your own message and I'll post there.`);
  }
  const sent = await ch.send({ content: text, allowedMentions: { parse: [] }, ...(link?.messageId ? { reply: { messageReference: link.messageId, failIfNotExists: false } } : {}) }).catch(err => ({ error: err.message }));
  if (sent?.error) return { ok: false, error: `Discord refused: ${clip(sent.error, 120)}` };
  db.recordModAction({ userId: 'channel', moderatorId: ctx.userId || 'owner', action: 'owner_say', reason: clip(text, 200) });
  return { ok: true, posted_in: `<#${ch.id}>`, link: sent?.url || null };
}

/** Owners: the notes the bot always follows over the docs (same as "remember: …", "notes", "forget note 3"). */
function ownerNotes(args = {}, ctx = {}) {
  if (!ctx.owner) return refuse('Only the bot\'s owners can change what I always follow.');
  const { asked, notAsked } = require('../tools');
  const action = String(args.action || 'list').toLowerCase();
  if ((action === 'add' || action === 'forget') && (ctx.quoted || !asked(ctx, 'remember'))) return notAsked('"remember …" / "forget note …"');
  const admin = require('../bot/adminCommands');
  const cmd = action === 'add' ? { action: 'remember', text: clip(args.text, 500) }
    : action === 'forget' ? { action: 'forgetnote', n: Number(args.number) }
      : { action: 'notes' };
  return { ok: true, result: admin.notesCommand(cmd, ctx.userId) };
}

/** set_reminder: add / list / cancel. Staff and owners. */
function reminder(args = {}, ctx = {}) {
  if (!ctx.staff && !ctx.owner) return refuse('Reminders are for staff and the bot\'s owners.');
  const r = require('./reminders');
  const action = String(args.action || 'add').toLowerCase();
  if (action === 'list') return { ok: true, reminders: r.listFor(ctx.userId).map((x, i) => ({ n: i + 1, when: r.stamp(x.at), text: x.text, where: `<#${x.channelId}>` })) };
  const { asked, notAsked } = require('../tools');
  if (ctx.quoted || !asked(ctx, 'remind')) return notAsked('"remind me …" / "cancel reminder …"');
  if (action === 'cancel') return r.cancel(ctx.userId, args.which);
  const text = clip(args.text, 500);
  if (!text) return { ok: false, error: 'What should I remind you of?' };
  const due = r.dueAt(args);
  if (due.error) return { ok: false, error: due.error };
  const out = r.add({ userId: ctx.userId, channelId: ctx.channelId, guildId: ctx.guildId, text, at: due.at });
  return out.ok ? { ok: true, when: r.stamp(due.at), where: 'here, with a ping for you', text } : out;
}

module.exports = { serverGuide, upcomingEvents, myTickets, serverStats, memberInfo, answerFeedback, manageRole, moderate, postMessage, ownerNotes, reminder, idsInPrompt, findRole, ELEVATED };
