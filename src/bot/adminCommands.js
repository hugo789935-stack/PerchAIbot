'use strict';

/**
 * Plain-language moderation for the bot's owners (the founder and the bot's admins), when they address
 * the bot: "@PerchBot mute @x 1h spamming", "unmute @x", "kick @x", "ban @x scam links", "unban 1234…",
 * "purge 20", "purge 10 @x", "slowmode 10s" / "slowmode off", "lock" / "unlock" (this channel or thread).
 * Spanish works too: silencia/mutea, desmutea, expulsa, banea, desbanea, borra, modo lento, cierra/abre.
 *
 * Owners: the founder (facts.support.founderDiscordId) plus config.owners (Discord user ids). Nobody else
 * can use these, whatever their roles. Every action is recorded as a mod action.
 */

const config = require('../config');
const db = require('../db/sqlite');

const VERBS = {
  mute: /^(mute|timeout|time ?out|silence|silencia|mutea|mutear|aisla)\b/i,
  unmute: /^(unmute|untimeout|un-?mute|desmutea|desilencia|quita (el )?(mute|silencio))\b/i,
  kick: /^(kick|expulsa|echa)\b/i,
  warn: /^(warn|avisa|advierte|amonesta)\b/i,
  pardon: /^(pardon|forgive|perdona|clear warnings)\b/i,
  // "fixed #17", "seen #20", "need info #21", "not planned #9", "reopen #17", "solved #3"
  ticket: /^(fixed|arreglado|solved|resuelto|shipped|seen|visto|acknowledged|need info|needs info|planned|not planned|not a bug|reopen|reabre|open)\s+(ticket\s+)?#?\d+\b/i,
  // "private #12" / "privado #12": the help post moves to a private thread with its author.
  private: /^(private|privado|privada|make (it |this )?private|move (it |this )?to private|pasa(r)?(lo|la)? a privado|hazlo privado)(\s+(ticket\s+)?#?\d+)?\s*[.!]*$/i,
  giverole: /^(give|add role|dale|da el rol|añade el rol|anade el rol)\b/i,
  takerole: /^(take|remove role|quita el rol|quitale)\b/i,
  ban: /^(ban|banea|banear)\b/i,
  unban: /^(unban|desbanea|quita (el )?ban)\b/i,
  purge: /^(purge|clear|delete|borra|elimina)\s+\d{1,3}\b(?!\s*(s|m|h|d|min|seg|sem)\b)/i,
  slowmode: /^(slowmode|slow ?mode|modo lento)\b/i,
  lock: /^(lock|cierra|bloquea)\b/i,
  unlock: /^(unlock|abre|desbloquea)\b/i,
  help: /^(admin|owner|mod)\s+(help|commands)\b|^(ayuda|comandos)\s+(admin|de admin|de moderaci[oó]n)\b/i,
  // "remember: Pro stays $10 for Early Access", "recuerda que …" (not "remember me", the member memory).
  remember: /^(remember|recuerda|note|apunta)\s*(:|that\b|que\b|-)\s*/i,
  notes: /^(notes|owner notes|notas|list notes)\s*[?!.]*$/i,
  // "say <#channel> text" / "di en <#canal>: texto": the bot posts it (no pings).
  say: /^(say|post|di|publica|escribe)\b/i,
  status: /^(status|estado|health|salud|how are you doing)\s*[?!.]*$/i,
  // "logs", "logs 50", "logs repro", "logs errors", "logs #51" (a question ending in "?" goes to the AI).
  logs: /^(logs|registros)\b(?![^?]*\?\s*$)/i,
  forgetnote: /^(forget|olvida|borra|delete|remove)\s+(the\s+|la\s+)?(note|nota)\s*#?\s*\d+/i
};

const HELP = [
  '**Owner commands** (only the founder and PerchBot admins; mention me or reply to me):',
  '- `mute @name 1h reason` · `unmute @name` (10 min if no time is given, 28 days at most)',
  '- `warn @name reason` · `pardon @name` (clears warnings and the mute) · `kick @name reason` · `ban @name reason` · `unban <user id>`',
  '- `give @name Tester` · `take @name Tester` (any role except admin or bot roles)',
  '- `purge 20` · `purge 10 @name` (recent messages in this channel)',
  '- `slowmode 10s` · `slowmode off` · `lock` · `unlock` (this channel or thread)',
  '- `fixed #17` · `seen #20` · `need info #21` · `not planned #9` · `reopen #17` (like the card buttons, from anywhere)',
  '- `private #17`, or just `private` inside the help post (it moves to a private thread with its author; account & billing posts about money move on their own)',
  '- `say <#channel> text` (I post it, no pings) · `status` (my health and AI providers)',
  '- `logs` · `logs 50` · `logs repro` · `logs errors` · `logs #51` (my recent log lines; or just ask me "what do the logs say about…?")',
  '- reply to any message with `log this` (it becomes a ticket for the team) · ask me "status of #51?" for a ticket',
  '- ask me to **test** anything in words: "test perchai-cli 2.4.142 and check the welcome screen, compare with 2.4.141", "try #46 on Windows", "open chat.perchai.app signed in and check Settings → Memory", "run the release checks" (results with screens here) · "mark #45 planned", "rename #52 to …", "close this post", "what can you test right now?"',
  '- `remember: <fact or rule>` (I always follow it, over the docs) · `notes` · `forget note 3`',
  '- or just ask: "give @name Pro", "rename the Utra role to Ultra", "server stats this week", "remind me in 2h to…", "post in #announcements: …"',
  '- `reddit` (status) · `reddit send 3` · `reddit edit 3 <text>` · `reddit drop 3` · `reddit live` / `reddit draft` / `reddit off`',
  '-# Spanish works too: silencia, desmutea, expulsa, banea, borra, modo lento, cierra, abre. Your corrections to my answers also override my rules.'
].join('\n');

/** The founder and config.owners. */
function owners() {
  const founder = String(require('../knowledge/facts').getFacts().support?.founderDiscordId || '');
  return new Set([founder, ...(config.owners || [])].map(String).filter(id => /^\d{15,22}$/.test(id)));
}
const isOwner = (userId) => owners().has(String(userId || ''));
/** "the founder of Perch AI" / "a PerchBot admin", or '' for everyone else. */
function roleOf(userId) {
  const id = String(userId || '');
  if (!isOwner(id)) return '';
  return id === String(require('../knowledge/facts').getFacts().support?.founderDiscordId || '') ? 'the founder and owner of Perch AI' : 'an admin of PerchBot';
}

/** "1h", "30 min", "2 days", "10s" → ms (Discord allows a timeout of at most 28 days). */
function duration(text, dflt = 10 * 60000) {
  const m = String(text || '').match(/\b(\d+)\s*(s|sec|secs|seconds?|segundos?|m|min|mins|minutes?|minutos?|h|hr|hrs|hours?|horas?|d|days?|d[ií]as?|w|weeks?|semanas?)\b/i);
  if (!m) return dflt;
  const n = Number(m[1]);
  const u = m[2].toLowerCase();
  const unit = /^(w|sem)/.test(u) ? 7 * 86400e3 : /^s/.test(u) ? 1000 : /^(m|min)/.test(u) && !/^mes/.test(u) ? 60000 : /^h/.test(u) ? 3600e3 : /^d/.test(u) ? 86400e3 : 7 * 86400e3;
  return Math.min(n * unit, 28 * 86400e3);
}
const human = (ms) => (ms >= 86400e3 ? `${Math.round(ms / 86400e3)} d` : ms >= 3600e3 ? `${Math.round(ms / 3600e3)} h` : ms >= 60000 ? `${Math.round(ms / 60000)} min` : `${Math.round(ms / 1000)} s`);

/** The bot's health for owners: self-check results, AI providers, uptime. */
function statusText(now = Date.now()) {
  const checks = require('../services/selfCheck').snapshot();
  const oai = require('../ai/openaiCompat');
  const up = Math.round(process.uptime() / 60);
  const lines = [`🩺 **PerchBot status** · up ${up >= 120 ? `${Math.round(up / 60)} h` : `${up} min`} · Node ${process.version}`];
  lines.push(checks.length ? checks.map(c => `${c.ok ? '✅' : '⚠️'} ${c.name}: ${c.detail}`).join('\n') : '-# The self-check hasn\'t run yet (3 minutes after a start).');
  const prov = oai.stats().providers.map(p => `${p.label}: ${p.today} today${p.daily ? `/${p.daily}` : ''}, ${p.lastMinute}/min${p.cooling ? ` · ⏸️ ${p.cooling}` : ''}`);
  if (prov.length) lines.push('', `**AI providers** · ${prov.join(' · ')}`);
  const gone = oai.retiredModels();
  if (gone.length) lines.push(`⚠️ Retired models still configured: ${gone.map(m => m.label).join(', ')}`);
  return require('./formatter').fitMessage(lines.join('\n'), 1900);
}

/** The bot's recent log lines for an owner ("logs repro 30"): newest last, as many as fit in one message. */
function logsText({ query = '', level = '', limit = 0 } = {}) {
  const logs = require('../services/logBuffer');
  const r = logs.search({ query, level, limit: limit || 25 });
  const what = `${query ? ` with "${query.replace(/[`*_~|]/g, '')}"` : ''}${level ? ` (${level === 'error' ? 'errors' : 'warnings and errors'})` : ''}`;
  if (!r.lines.length) return `No log lines${what} since ${r.oldest || 'my last start'}.`;
  const rows = r.lines.map(l => logs.format(l).replace(/```/g, "'''").slice(0, 300));
  const head = (shown) => `**Logs**${what} · last ${shown} of ${r.total} · UTC, kept since ${r.oldest}`;
  while (rows.length > 1 && `${head(rows.length)}\n\`\`\`\n${rows.join('\n')}\n\`\`\``.length > 1990) rows.shift();
  return `${head(rows.length)}\n\`\`\`\n${rows.join('\n')}\n\`\`\``;
}

/**
 * Owner notes live with the founder's Discord answers in the facts (fromDiscord.notes), which every AI
 * answer sees and which win over the docs. "remember: …" adds one, "notes" lists them, "forget note 3" drops one.
 */
function notesCommand(cmd, userId) {
  const factsMod = require('../knowledge/facts');
  const facts = JSON.parse(JSON.stringify(factsMod.getFacts()));
  facts.fromDiscord = facts.fromDiscord || {};
  const notes = facts.fromDiscord.notes = facts.fromDiscord.notes || [];
  if (cmd.action === 'notes') {
    if (!notes.length) return 'No notes yet. Add one with `remember: …`.';
    // Newest last; when they don't all fit in one message, the oldest are summarised.
    const lines = notes.map((n, i) => `${i + 1}. ${String(n.text).slice(0, 110)}${String(n.text).length > 110 ? '…' : ''}${n.said ? ` · ${n.said}` : ''}`);
    let skipped = 0;
    while (lines.length > 1 && ['x', ...lines].join('\n').length > 1850) { lines.shift(); skipped++; }
    return ['**What I always follow** (newest last):', ...(skipped ? [`-# …and ${skipped} older note${skipped === 1 ? '' : 's'}`] : []), ...lines].join('\n');
  }
  if (cmd.action === 'forgetnote') {
    if (!cmd.n || cmd.n < 1 || cmd.n > notes.length) return `There's no note ${cmd.n || ''}. See them with \`notes\`.`;
    const [gone] = notes.splice(cmd.n - 1, 1);
    factsMod.saveFacts(facts);
    return `🗑️ Forgot note ${cmd.n}: "${String(gone.text).slice(0, 150)}"`;
  }
  if (!cmd.text || cmd.text.length < 5) return 'What should I remember? e.g. `remember: Pro stays at $10 for Early Access members`.';
  const founder = String(facts.support?.founderDiscordId || '');
  notes.push({ tags: ['owner'], said: new Date().toISOString().slice(0, 10), text: userId === founder ? cmd.text : `${cmd.text} (a PerchBot admin's note)`, by: userId });
  factsMod.saveFacts(facts);
  return `📌 Got it, I'll always go by this: "${cmd.text.slice(0, 200)}" (note ${notes.length}; \`forget note ${notes.length}\` removes it).`;
}

/** What the owner asked for, or null when it isn't a moderation command. `text` has the bot mention removed. */
function parse(text, { botId = '' } = {}) {
  const t = String(text || '').trim().replace(/^(please|pls|porfa|por favor)[,\s]+/i, '');
  const action = Object.keys(VERBS).find(k => VERBS[k].test(t));
  if (!action) return null;
  // lock/unlock is only ever "this channel": "cierra el ticket 5" is a ticket command for the AI, not a lock.
  if ((action === 'lock' || action === 'unlock') && !/^(lock|bloquea|cierra|unlock|abre|desbloquea)(\s+(this|the|el|este|la|esta)?\s*(channel|canal|thread|hilo|post))?(\s+(here|aqu[ií]))?\s*[.!]*$/i.test(t)) return null;
  const noOtherIds = t.replace(/<#\d+>/g, '').replace(/<@&\d+>/g, '');
  const ids = [...noOtherIds.matchAll(/<@!?(\d{15,22})>|\b(\d{17,22})\b/g)].map(m => m[1] || m[2]).filter(id => id !== botId);
  const target = ids[0] || '';
  // The reason: whatever is left after the verb, the target and the duration.
  const reason = t.replace(VERBS[action], '').replace(/<@!?\d+>|\b\d{17,22}\b/g, '')
    .replace(/\b(for|por|durante)?\s*\d+\s*(s|sec|secs|seconds?|segundos?|m|min|mins|minutes?|minutos?|h|hr|hrs|hours?|horas?|d|days?|d[ií]as?|w|weeks?|semanas?)\b/i, '')
    .replace(/^[\s,:-]+|[\s,.]+$/g, '').slice(0, 300);
  if (action === 'remember') return { action, text: t.replace(VERBS.remember, '').trim().slice(0, 500) };
  if (action === 'notes' || action === 'status') return { action };
  if (action === 'logs') {
    let rest = t.replace(VERBS.logs, '').trim();
    const level = /\b(errors?|errores?)\b/i.test(rest) ? 'error' : /\b(warn(ings?)?|avisos?)\b/i.test(rest) ? 'warn' : '';
    const n = Number((rest.match(/(?:^|\s)(\d{1,3})(?=\s|$)/) || [])[1]) || 0;
    rest = rest.replace(/\b(errors?|errores?|warn(ings?)?|avisos?)\b/gi, '').replace(/(?:^|\s)\d{1,3}(?=\s|$)/, ' ').replace(/\s+/g, ' ').trim();
    return { action, level, limit: n, query: rest.slice(0, 80) };
  }
  if (action === 'ticket') {
    const word = t.toLowerCase();
    const status = /^(fixed|arreglado)/.test(word) ? 'fixed' : /^(solved|resuelto)/.test(word) ? 'solved' : /^shipped/.test(word) ? 'shipped'
      : /^(seen|visto|acknowledged)/.test(word) ? 'acknowledged' : /^needs? info/.test(word) ? 'needs_info' : /^(not planned|not a bug)/.test(word) ? 'not_planned'
        : /^planned/.test(word) ? 'planned' : 'open';
    return { action, status, id: Number((t.match(/#?(\d+)/) || [])[1]) };
  }
  if (action === 'private') return { action, id: Number((t.match(/#?(\d+)\s*$/) || t.match(/#?(\d+)/) || [])[1]) };
  if (action === 'say') {
    const channelId = (t.match(/<#(\d{15,22})>/) || [])[1] || '';
    if (!channelId) return null;
    const body = t.replace(VERBS.say, '').replace(/^\s*(in|en)\s+/i, '').replace(/<#\d{15,22}>\s*[:,-]?/, '').replace(/^\s*[:,-]\s*/, '').trim().slice(0, 1900);
    return body ? { action, channelId, text: body } : { action, missing: 'text' };
  }
  if (action === 'forgetnote') return { action, n: Number((t.match(/(\d+)\s*$/) || t.match(/(\d+)/) || [])[1]) };
  const out = { action, target, reason };
  if (action === 'mute') out.ms = duration(t);
  if (action === 'purge') out.count = Math.max(1, Math.min(100, Number((t.match(/\b(\d{1,3})\b(?!\s*(s|m|h|d|min))/i) || [])[1]) || 10));
  if (action === 'slowmode') out.seconds = /\b(off|0|quita|desactiva)\b/i.test(t) ? 0 : Math.min(21600, Math.round(duration(t, 10000) / 1000));
  if (['giverole', 'takerole'].includes(action)) {
    // "give @x Tester", "give @x the Tester role", "dale a @x el rol Tester", or a <@&role> mention.
    out.roleId = (t.match(/<@&(\d{15,22})>/) || [])[1] || '';
    out.roleName = out.roleId ? '' : out.reason.replace(/^(to|a|al|the|el)\s+/i, '').replace(/\b(the|el|rol|role|de)\b/gi, ' ').replace(/\s+/g, ' ').trim();
    if (!out.roleId && !out.roleName) out.missing = 'role';
  }
  // "give me a summary" is a conversation, not a role command: without a member mention the AI answers it.
  if (['giverole', 'takerole'].includes(action) && !target) return null;
  if (['mute', 'unmute', 'kick', 'ban', 'unban', 'warn', 'pardon'].includes(action) && !target) out.missing = 'who';
  return out;
}

/**
 * Runs an owner's command. Returns true when the message was a command (handled, refused or failed),
 * false when it isn't one (the caller answers it normally).
 */
async function handle(message, text) {
  if (!isOwner(message.author?.id)) return false;
  // "reddit", "reddit send 3", "reddit live"… (src/services/reddit.js).
  const redditReply = await require('../services/reddit').command(text).catch(e => `⚠️ ${e.message}`);
  if (redditReply !== null) { await message.reply({ content: redditReply, allowedMentions: { parse: [], repliedUser: false } }).catch(() => null); return true; }
  const cmd = parse(text, { botId: message.client?.user?.id });
  if (!cmd) return false;
  const say = (content) => message.reply({ content, allowedMentions: { parse: [], repliedUser: false } }).catch(() => null);
  if (cmd.action === 'help') { await say(HELP); return true; }
  if (['remember', 'notes', 'forgetnote'].includes(cmd.action)) { await say(notesCommand(cmd, message.author.id)); return true; }
  if (cmd.action === 'status') { await say(statusText()); return true; }
  if (cmd.action === 'logs') { await say(logsText(cmd)); return true; }
  if (cmd.action === 'ticket') {
    const triage = require('../services/forumTriage');
    const report = db.getForumReport(cmd.id);
    if (!report) { await say(`There's no ticket #${cmd.id}.`); return true; }
    await triage.applyStatus(message.client, report, cmd.status, { who: message.member?.displayName || message.author.username, moderatorId: message.author.id });
    await say(`✅ Ticket #${report.id} (${String(report.title).slice(0, 60)}) → **${String(triage.STATUS_META[cmd.status] || cmd.status).replace(/^\W+\s*/, '')}**. The member was told ${report.analysis?.chat ? 'in a reply to their message' : 'in their thread'}.`);
    return true;
  }
  if (cmd.action === 'private') {
    // No number: the help post this was said in.
    const report = cmd.id ? db.getForumReport(cmd.id) : db.getForumReportByThread(message.channel?.id);
    if (!report) { await say(cmd.id ? `There's no ticket #${cmd.id}.` : 'Say which ticket (`private #12`), or say `private` inside its help post.'); return true; }
    if (report.status === 'moved' && report.analysis?.private_thread_id) { await say(`Ticket #${report.id} is already in <#${report.analysis.private_thread_id}>.`); return true; }
    const thread = await message.client.channels.fetch(report.thread_id).catch(() => null);
    if (!thread?.isThread?.()) { await say(`I can't find the post of ticket #${report.id}.`); return true; }
    const starter = await thread.fetchStarterMessage().catch(() => null);
    const pt = await require('../services/privateHelp').moveToPrivate(message.client, thread, report, { starter, who: message.member?.displayName || message.author.username }).catch(err => { console.warn('[PRIVATE] move failed:', err.message); return null; });
    await say(pt ? `🔒 Ticket #${report.id} is now private: <#${pt.id}> (only the author and staff). The public post is locked.` : `⚠️ I couldn't move ticket #${report.id} to a private thread.`);
    return true;
  }
  if (cmd.action === 'say') {
    if (cmd.missing) { await say('What should I say? e.g. `say <#channel> Maintenance tonight at 22:00`.'); return true; }
    const ch = cmd.channelId ? await message.client.channels.fetch(cmd.channelId).catch(() => null) : message.channel;
    if (cmd.channelId && ch?.guildId && message.guildId && ch.guildId !== message.guildId) { await say('That channel is on another server.'); return true; }
    const sent = ch?.send ? await ch.send({ content: cmd.text, allowedMentions: { parse: [] } }).catch(() => null) : null;
    db.recordModAction({ userId: 'channel', moderatorId: message.author.id, action: 'owner_say', reason: cmd.text.slice(0, 200) });
    if (cmd.channelId || !sent) await say(sent ? `✅ Posted in <#${ch.id}>.` : "⚠️ I couldn't post there.");
    return true;
  }
  if (cmd.missing === 'role') { await say('Which role? e.g. `give @name Tester`.'); return true; }
  if (cmd.missing) { await say(`Who should I ${cmd.action.replace('giverole', 'give a role to').replace('takerole', 'take a role from')}? Mention them, e.g. \`${cmd.action === 'giverole' ? 'give' : cmd.action === 'takerole' ? 'take' : cmd.action} @name\`.`); return true; }
  const guild = message.guild;
  const reason = `${cmd.reason || 'no reason given'} (by ${message.author.username} via PerchBot)`;
  // Punishments never hit an owner or the bot itself; a role, an unmute or a pardon is fine.
  const punitive = ['mute', 'kick', 'ban', 'warn'].includes(cmd.action);
  if (cmd.target && ((punitive && isOwner(cmd.target)) || cmd.target === message.client?.user?.id)) { await say("I won't do that to an owner or to myself."); return true; }
  const log = (action) => db.recordModAction({ userId: cmd.target || 'channel', moderatorId: message.author.id, action: `owner_${action}`, reason: cmd.reason || '' });
  try {
    switch (cmd.action) {
      case 'mute': {
        const m = await guild.members.fetch(cmd.target);
        await m.timeout(cmd.ms, reason);
        log('mute');
        await say(`🔇 Muted **${m.displayName}** for ${human(cmd.ms)}${cmd.reason ? ` (${cmd.reason})` : ''}.`);
        break;
      }
      case 'unmute': {
        const m = await guild.members.fetch(cmd.target);
        if (typeof m.isCommunicationDisabled === 'function' && !m.isCommunicationDisabled()) { await say(`**${m.displayName}** isn't muted.`); break; }
        await m.timeout(null, reason);
        log('unmute');
        await say(`🔊 Unmuted **${m.displayName}**.`);
        break;
      }
      case 'warn': {
        // A strike like AutoMod's (it counts toward its escalation), and a short note in the channel.
        db.addUserWarning({ userId: cmd.target, guildId: guild?.id, reason: cmd.reason || 'Warned by an owner', moderatorId: message.author.id });
        const n = (db.getUserWarnings(cmd.target) || []).filter(w => w.active !== 0).length;
        log('warn');
        await say(`⚠️ Warned <@${cmd.target}>${cmd.reason ? ` (${cmd.reason})` : ''}. Active warnings: ${n}.`);
        break;
      }
      case 'pardon': {
        // Like /automod pardon: every active strike cleared, and the mute lifted if there is one.
        const cleared = db.clearUserWarnings(cmd.target);
        const m = await guild.members.fetch(cmd.target).catch(() => null);
        let unmuted = false;
        if (m?.isCommunicationDisabled?.()) unmuted = await m.timeout(null, reason).then(() => true).catch(() => false);
        log('pardon');
        await say(`🕊️ Pardoned <@${cmd.target}>: ${cleared || 0} warning${cleared === 1 ? '' : 's'} cleared${unmuted ? ', mute lifted' : ''}.`);
        break;
      }
      case 'giverole':
      case 'takerole': {
        const roles = guild.roles.cache || new Map();
        const role = cmd.roleId ? roles.get(cmd.roleId)
          : [...roles.values()].find(r => r.name.toLowerCase() === cmd.roleName.toLowerCase())
            || [...roles.values()].find(r => r.name.toLowerCase().includes(cmd.roleName.toLowerCase()));
        if (!role) { await say(`I couldn't find a role called "${cmd.roleName}".`); break; }
        if (role.managed || require('../services/serverTools').ELEVATED.some(f => role.permissions?.has?.(f))) { await say(`I won't hand out **${role.name}** by command (staff, admin or bot role): do that in Server Settings.`); break; }
        if (cmd.action === 'takerole' && cmd.target === String(require('../knowledge/facts').getFacts().support?.founderDiscordId || '') && message.author.id !== cmd.target) { await say("I won't take a role from the founder."); break; }
        const m = await guild.members.fetch(cmd.target);
        if (cmd.action === 'giverole') await m.roles.add(role, reason); else await m.roles.remove(role, reason);
        log(cmd.action);
        await say(cmd.action === 'giverole' ? `✅ Gave **${role.name}** to **${m.displayName}**.` : `✅ Took **${role.name}** from **${m.displayName}**.`);
        break;
      }
      case 'kick': {
        const m = await guild.members.fetch(cmd.target);
        await m.kick(reason);
        log('kick');
        await say(`👢 Kicked **${m.displayName}**${cmd.reason ? ` (${cmd.reason})` : ''}.`);
        break;
      }
      case 'ban': {
        await guild.members.ban(cmd.target, { reason });
        log('ban');
        await say(`⛔ Banned <@${cmd.target}>${cmd.reason ? ` (${cmd.reason})` : ''}.`);
        break;
      }
      case 'unban': {
        await guild.members.unban(cmd.target, reason);
        log('unban');
        await say(`✅ Unbanned <@${cmd.target}>.`);
        break;
      }
      case 'purge': {
        const ch = message.channel;
        const fetched = await ch.messages.fetch({ limit: 100, before: message.id });
        const pick = [...fetched.values()].filter(m => !cmd.target || m.author.id === cmd.target).slice(0, cmd.count);
        const deleted = await ch.bulkDelete(pick, true);
        log('purge');
        await say(`🧹 Deleted ${deleted.size} message${deleted.size === 1 ? '' : 's'}${cmd.target ? ` from <@${cmd.target}>` : ''}.`);
        break;
      }
      case 'slowmode': {
        await message.channel.setRateLimitPerUser(cmd.seconds, reason);
        log('slowmode');
        await say(cmd.seconds ? `🐢 Slowmode on: one message every ${human(cmd.seconds * 1000)}.` : '🐇 Slowmode off.');
        break;
      }
      case 'lock':
      case 'unlock': {
        const ch = message.channel;
        const lock = cmd.action === 'lock';
        if (ch.isThread?.()) await ch.setLocked(lock, reason);
        else await ch.permissionOverwrites.edit(guild.roles.everyone, { SendMessages: lock ? false : null, SendMessagesInThreads: lock ? false : null, CreatePublicThreads: lock ? false : null }, { reason });
        log(cmd.action);
        await say(lock ? '🔒 Locked: only staff can write here now.' : '🔓 Unlocked.');
        break;
      }
      default: return false;
    }
  } catch (e) {
    await say(`⚠️ Couldn't ${cmd.action}${cmd.target ? ` <@${cmd.target}>` : ''}: ${String(e.message || e).slice(0, 160)}`);
  }
  return true;
}

module.exports = { owners, isOwner, roleOf, parse, duration, handle, logsText, notesCommand, statusText };
