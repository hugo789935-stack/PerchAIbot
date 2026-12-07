'use strict';

/**
 * What the dashboard may change in the config, and how. One validator for every save (/api/config,
 * /api/moderation, /api/settings): a value keeps the type of the setting it replaces, numbers stay in
 * range, choices stay among their options, and nothing that decides who owns the bot, where it sends
 * data or what its secrets are can be written from here. SETTINGS is also what the Settings tab shows.
 */

const config = require('../config');

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const FORBIDDEN = ['owners', 'dashboard.publicUrl', 'web.searxngUrl', 'automod.phishingScam.feedUrls', 'helpForum.repro.runnerDir', 'helpForum.repro.github', 'helpForum.repro.sandbox'];
const SECRET = /(token|secret|api_?key|password|private_?key|credential)/i;
// Objects keyed by ids (servers, channels, routes, roles): any key, values keep their own types.
const MAPS = new Set(['guilds', 'helpForum.triageChannels', 'helpForum.triageRoutes', 'helpForum.categoryChannels', 'roles.panels', 'roles.definitions']);
const ACTIONS = ['delete', 'timeout', 'kick', 'ban'];
const ENUMS = [
  [/^honeypot\.action$/, ['ban', 'timeout']],
  [/^automod\.(.+\.)?(action|severeAction|raidJoinAction)$/, ACTIONS],
  [/^automod\.nsfw\.scanImages$/, ['off', 'new', 'all']],
  [/^(automod\.alertSeverity|helpForum\.triagePingSeverity)$/, ['low', 'medium', 'high', 'critical']],
  [/^presence\.status$/, ['online', 'idle', 'dnd', 'invisible']],
  [/^presence\.activityType$/, ['Playing', 'Listening', 'Competing', 'Watching']],
  [/^reddit\.mode$/, ['draft', 'live', 'off']]
];
const RANGES = [
  [/^retention\.(messages|answers|tickets|moderation|telemetry)Days$/, 1, 3650, true],
  [/^retention\.generatedImagesHours$/, 1, 8760, true],
  [/^ai\.temperature$/, 0, 2, false],
  [/^ai\.maxOutputTokens$/, 256, 65536, true],
  [/^ai\.timeoutMs$/, 5000, 300000, true],
  [/^ai\.maxToolTurns$/, 1, 12, true],
  [/^ai\.toolBudgetMs$/, 1000, 120000, true],
  [/^ai\.historyMessages$/, 0, 50, true],
  [/^ai\.imageDailyLimitPerUser$/, 0, 100, true]
];

// The Settings tab. type: boolean | number | choice | text | channel. restart: the change applies after a restart.
const SETTINGS = [
  { group: 'Bug checks', items: [
    { path: 'helpForum.repro.enabled', type: 'boolean', default: true, label: 'Bug checks', help: "Repeat the steps of bug reports in the sandbox and post what happened." },
    { path: 'helpForum.repro.video', type: 'boolean', default: true, label: 'Record the screen', help: 'Attach a recording of each check when something moves on screen.' },
    { path: 'helpForum.repro.bisect', type: 'boolean', default: true, label: 'Find the version that broke it', help: 'When a CLI bug reproduces, try older versions to find where it started.' },
    { path: 'helpForum.repro.maxCliVersions', type: 'number', min: 1, max: 5, default: 2, label: 'CLI versions per check', help: 'How many perchai-cli versions one check tries.' },
    { path: 'helpForum.repro.tellMember', type: 'boolean', default: true, label: 'Tell members', help: 'Tell the member in their post when a check finds their bug or when updating fixes it.' },
    { path: 'helpForum.repro.watch', type: 'boolean', default: true, label: 'Re-check on new releases', help: 'On every new CLI or Perch Terminal release, re-check the bugs of open posts.' },
    { path: 'helpForum.repro.watchMinutes', type: 'number', min: 10, max: 1440, default: 30, restart: true, label: 'Look for new releases every (minutes)', help: 'How often PerchBot looks for a new release.' },
    { path: 'helpForum.repro.watchMax', type: 'number', min: 1, max: 50, default: 8, label: 'Open bugs re-checked per release', help: 'The newest open bug reports re-checked on each release.' },
    { path: 'helpForum.repro.regressionMax', type: 'number', min: 1, max: 50, default: 5, label: 'Fixed bugs watched for regressions', help: 'Fixed bugs with a saved replay that are tried again on each release.' },
    { path: 'helpForum.repro.autoCloseFixed', type: 'boolean', default: true, label: 'Close fixed posts', help: 'Close a post when two re-checks in a row show the bug is gone.' },
    { path: 'helpForum.repro.recheckSignedIn', type: 'boolean', default: false, label: 'Re-checks may sign in', help: 'Let re-checks use the staff test account. Off: re-checks stay signed out.' }
  ] },
  { group: 'Help forum', items: [
    { path: 'helpForum.answerQuestions', type: 'boolean', label: 'Answer questions', help: 'Reply to new question posts in #help with an answer.' },
    { path: 'helpForum.closeOnFixed', type: 'boolean', default: true, label: 'Close posts marked Fixed', help: 'Archive a post when its ticket is marked Fixed.' },
    { path: 'helpForum.checkInDays', type: 'number', min: 0, max: 30, label: 'Check in after (days)', help: 'Ask the author whether it is solved after this many quiet days. 0: never.' },
    { path: 'helpForum.repro.autoSignedIn', type: 'boolean', default: false, label: 'Retry CLI bugs signed in', help: 'A CLI report that needs an account is checked again with the test account, once per ticket.' },
    { path: 'helpForum.checkInPingOwner', type: 'boolean', default: false, label: 'Ping the owner on check-ins', help: 'Mention the server owner in every check-in. Off by default: it added up to dozens of pings a night.' },
    { path: 'helpForum.pingFounderOnAsks', type: 'boolean', default: false, label: 'Ping the owner when asked "still open?"', help: 'Mention the owner when a member asks whether a ticket is still open (once a day per ticket). Off: the bot answers instead.' },
    { path: 'helpForum.staleCloseDays', type: 'number', min: 1, max: 90, label: 'Close quiet posts after (days)', help: 'Close a post nobody answered after the check-in.' },
    { path: 'helpForum.followUpReanalyzeSeconds', type: 'number', min: 30, max: 3600, label: 'Re-read a post after new details (seconds)', help: 'Wait this long after the author adds details before analysing the post again.' }
  ] },
  { group: 'Release radar and status', items: [
    { path: 'radar.enabled', type: 'boolean', default: true, label: 'Release radar', help: 'Run the smoke checks on every new release and post the result for staff.' },
    { path: 'radar.windows', type: 'boolean', default: true, label: 'Include Windows', help: 'Also install and start the CLI on the Windows test machine.' },
    { path: 'radar.signedIn', type: 'boolean', default: true, label: 'Include the signed-in checks', help: 'Chat, file and skill checks with the staff test account.' },
    { path: 'radar.video', type: 'boolean', default: true, label: 'Recording of a failing run', help: 'Attach the screen recording when a check fails twice.' },
    { path: 'status.enabled', type: 'boolean', default: true, label: "Watch Perch's sites", help: 'Check the website, the web app, the API and the downloads.' },
    { path: 'status.everyMinutes', type: 'number', min: 1, max: 60, default: 5, restart: true, label: 'Check every (minutes)', help: 'How often the sites are checked.' },
    { path: 'status.failures', type: 'number', min: 2, max: 10, default: 3, label: 'Failures before an outage', help: 'Failed checks in a row before staff are told about an outage.' },
    { path: 'status.channelId', type: 'channel', default: '', label: 'Public outage channel', help: 'Also announce outages in this channel. Empty: staff only.' },
    { path: 'probe.enabled', type: 'boolean', default: true, label: "Signed-in check of Perch's AI", help: 'Ask Perch a question through the CLI, signed in, to see that it answers.' },
    { path: 'probe.everyMinutes', type: 'number', min: 15, max: 1440, default: 60, restart: true, label: 'AI check every (minutes)', help: 'How often that check runs.' },
    { path: 'probe.links', type: 'boolean', default: true, label: "Check the docs' links", help: 'Once a day, look for broken links in the Perch docs.' }
  ] },
  { group: 'Answers', items: [
    { path: 'ai.maxOutputTokens', type: 'number', min: 256, max: 65536, label: 'Longest answer (tokens)', help: 'The most the AI may write in one answer.' },
    { path: 'ai.timeoutMs', type: 'number', min: 5000, max: 300000, label: 'Time limit per AI call (ms)', help: 'An AI call that takes longer moves on to the next model.' },
    { path: 'ai.maxToolTurns', type: 'number', min: 1, max: 12, label: 'Tool rounds per answer', help: 'How many rounds of tools (docs, tickets, web) one answer may use.' },
    { path: 'ai.toolBudgetMs', type: 'number', min: 1000, max: 120000, label: 'Time for tools per answer (ms)', help: 'Total time the tools of one answer may take.' },
    { path: 'ai.historyMessages', type: 'number', min: 0, max: 50, label: 'Earlier messages read', help: 'How many earlier messages of the conversation go with a question.' },
    { path: 'ai.imageDailyLimitPerUser', type: 'number', min: 0, max: 100, label: 'Images per member per day', help: 'Generated images each member may ask for in a day. 0: none.' },
    { path: 'answerCache.enabled', type: 'boolean', default: true, label: 'Reuse recent answers', help: 'Send the same answer again to the same public question for a while.' },
    { path: 'answerCache.hours', type: 'number', min: 1, max: 72, default: 6, label: 'Reuse for (hours)', help: 'How long an answer can be reused.' },
    { path: 'solutions.enabled', type: 'boolean', default: true, label: 'Learn from solved posts', help: 'Keep a short note of how each solved post was fixed, to suggest it next time.' },
    { path: 'knownIssues.enabled', type: 'boolean', default: true, label: 'Known-issues board', help: 'Keep the pinned list of known issues up to date.' },
    { path: 'knownIssues.max', type: 'number', min: 1, max: 25, default: 12, label: 'Issues on the board', help: 'The most issues the board lists.' },
    { path: 'autoAssist.answerStaff', type: 'boolean', label: "Answer staff's questions", help: 'Also step in when a staff member asks something nobody answered.' },
    { path: 'autoAssist.channelCooldownSeconds', type: 'number', min: 0, max: 3600, label: 'Quiet time per channel (seconds)', help: 'Wait at least this long between two unprompted answers in one channel.' }
  ] },
  { group: 'Data kept', items: [
    { path: 'retention.answersDays', type: 'number', min: 1, max: 3650, label: 'Answers (days)', help: 'Questions to PerchBot, its answers and the ratings.' },
    { path: 'retention.ticketsDays', type: 'number', min: 1, max: 3650, label: 'Tickets (days)', help: 'Help-forum tickets, counted from their last update.' },
    { path: 'retention.moderationDays', type: 'number', min: 1, max: 3650, label: 'Moderation records (days)', help: 'Warnings, mutes, AutoMod cases and appeals.' },
    { path: 'retention.telemetryDays', type: 'number', min: 1, max: 3650, label: 'Technical logs (days)', help: 'Tool runs, events and the record of dashboard changes.' },
    { path: 'retention.generatedImagesHours', type: 'number', min: 1, max: 8760, label: 'Generated images (hours)', help: 'Images the bot drew or rendered.' },
    { path: 'backups.enabled', type: 'boolean', default: true, label: 'Nightly backup', help: 'A copy of the database every night, kept on the server.' },
    { path: 'backups.hour', type: 'number', min: 0, max: 23, default: 4, restart: true, label: 'Backup hour', help: 'The hour of the night backup, server time.' },
    { path: 'backups.keepDays', type: 'number', min: 3, max: 60, default: 14, label: 'Daily backups kept', help: 'How many daily backups are kept (weekly ones are kept longer).' },
    { path: 'docsSync.enabled', type: 'boolean', label: 'Sync the Perch docs', help: 'Read perchai.app/docs again regularly so answers follow the docs.' },
    { path: 'docsSync.intervalHours', type: 'number', min: 1, max: 48, restart: true, label: 'Sync every (hours)', help: 'How often the docs are read again.' }
  ] },
  { group: 'Welcome and media', items: [
    { path: 'welcome.replyToJoinMessage', type: 'boolean', label: "Reply to Discord's join message", help: 'Post the welcome as a reply to the join message instead of a new message.' },
    { path: 'welcome.maxPerMinute', type: 'number', min: 1, max: 60, label: 'Welcomes per minute', help: 'During a wave of joins, welcome at most this many people a minute.' },
    { path: 'welcome.deleteIfLeftWithinMinutes', type: 'number', min: 0, max: 1440, label: 'Remove the welcome if they leave within (minutes)', help: '0: keep it.' },
    { path: 'media.videoUploads', type: 'boolean', label: 'Upload videos', help: 'Upload official videos as files instead of only linking them.' },
    { path: 'media.maxUploadMB', type: 'number', min: 0, max: 500, label: 'Largest upload (MB)', help: "0: Discord's own limit for the server." }
  ] },
  { group: 'Reddit', items: [
    { path: 'reddit.enabled', type: 'boolean', label: 'Reddit', help: 'Answer Perch AI questions on the subreddits set in the server.' },
    { path: 'reddit.mode', type: 'choice', options: ['draft', 'live', 'off'], label: 'Mode', help: 'draft: staff approve each reply in Discord. live: replies go out on their own. off: nothing.' },
    { path: 'reddit.everyMinutes', type: 'number', min: 1, max: 60, restart: true, label: 'Look for posts every (minutes)', help: 'How often the subreddits are read.' },
    { path: 'reddit.delayMinutes', type: 'number', min: 0, max: 120, label: 'Wait before replying (minutes)', help: 'Give people time to answer first.' },
    { path: 'reddit.maxRepliesPerHour', type: 'number', min: 0, max: 60, label: 'Replies per hour', help: 'The most replies PerchBot posts on Reddit in an hour.' },
    { path: 'reddit.answerPosts', type: 'boolean', label: 'Answer new posts', help: 'Reply to new posts that ask about Perch AI.' },
    { path: 'reddit.answerMentions', type: 'boolean', label: 'Answer mentions', help: 'Reply when someone mentions the bot on the subreddits.' },
    { path: 'reddit.answerMentionsAnywhere', type: 'boolean', label: 'Answer mentions anywhere', help: 'Also reply to mentions outside the subreddits.' }
  ] }
];
const SETTING = new Map(SETTINGS.flatMap(g => g.items).map(s => [s.path, s]));

const get = (obj, path) => path.split('.').reduce((o, k) => (isObj(o) && Object.hasOwn(o, k) ? o[k] : undefined), obj);
const forbidden = (path) => FORBIDDEN.some(f => path === f || path.startsWith(`${f}.`)) || path.split('.').some(k => SECRET.test(k));

/** The type a value must have at this path, from the schema, the defaults or what is set now. */
function reference(path) {
  const s = SETTING.get(path);
  if (s) return s.type === 'boolean' ? false : s.type === 'number' ? 0 : '';
  const d = get(config.DEFAULT_CONFIG, path);
  return d !== undefined ? d : get(config, path);
}

function checkScalar(path, value, ref) {
  const s = SETTING.get(path);
  if (value === null || value === undefined) return `${path} can't be empty.`;
  if (typeof ref === 'boolean') return typeof value === 'boolean' ? '' : `${path} must be on or off.`;
  if (typeof ref === 'number') {
    if (typeof value !== 'number' || !Number.isFinite(value)) return `${path} must be a number.`;
    const r = RANGES.find(([re]) => re.test(path)) || (s ? [null, s.min, s.max, true] : null);
    const [min, max, int] = r ? [r[1], r[2], r[3]] : [0, 1e9, false];
    if (int && !Number.isInteger(value)) return `${path} must be a whole number.`;
    if (value < min || value > max) return `${path} must be between ${min} and ${max}.`;
    return '';
  }
  if (typeof ref === 'string') {
    if (typeof value !== 'string') return `${path} must be text.`;
    const options = s?.options || ENUMS.find(([re]) => re.test(path))?.[1];
    if (options && !options.includes(value)) return `${path} must be one of: ${options.join(', ')}.`;
    if (s?.type === 'channel' && value && !/^\d{15,22}$/.test(value)) return `${path} must be a channel id.`;
    return value.length > 6000 ? `${path} is too long.` : '';
  }
  return `${path} can't be set from the dashboard.`;
}

/**
 * Check a nested update. Returns { ok: true } or { ok: false, error, path }; nothing is ever saved by
 * this function, so the caller saves only after a full pass.
 */
function validateUpdate(updates, prefix = '') {
  if (!isObj(updates)) return { ok: false, error: 'The update must be an object.', path: prefix };
  for (const key of Object.keys(updates)) {
    const path = prefix ? `${prefix}.${key}` : key;
    const value = updates[key];
    if (BAD_KEYS.has(key)) return { ok: false, error: `${path} is not a setting.`, path };
    if (forbidden(path)) return { ok: false, error: `${path} can't be changed from the dashboard.`, path };
    const inMap = prefix && [...MAPS].some(m => prefix === m || prefix.startsWith(`${m}.`));
    const ref = reference(path);
    if (ref === undefined && !inMap) return { ok: false, error: `Unknown setting: ${path}.`, path };
    if (value === null || value === undefined) return { ok: false, error: `${path} can't be empty.`, path };
    if (isObj(ref) || (ref === undefined && isObj(value))) {
      if (!isObj(value)) return { ok: false, error: `${path} must be a group of settings.`, path };
      const inner = validateUpdate(value, path);
      if (!inner.ok) return inner;
      continue;
    }
    if (Array.isArray(ref) || (ref === undefined && Array.isArray(value))) {
      if (!Array.isArray(value)) return { ok: false, error: `${path} must be a list.`, path };
      if (value.length > 500) return { ok: false, error: `${path} has too many items.`, path };
      const want = Array.isArray(ref) && ref.length ? typeof ref[0] : null;
      for (const item of value) {
        if (isObj(item)) continue; // rule objects (triggers, panels): checked by their own routes
        const t = typeof item;
        if ((want && t !== want) || !['string', 'number'].includes(t) || (t === 'string' && item.length > 300) || (t === 'number' && !Number.isFinite(item))) return { ok: false, error: `${path} has an item that doesn't fit.`, path };
      }
      continue;
    }
    if (ref === undefined) { if (!['string', 'number', 'boolean'].includes(typeof value)) return { ok: false, error: `${path} doesn't fit.`, path }; continue; }
    const err = checkScalar(path, value, ref);
    if (err) return { ok: false, error: err, path };
  }
  return { ok: true };
}

/** The Settings tab: every setting with its current value. */
function settingsView() {
  return SETTINGS.map(g => ({
    group: g.group,
    items: g.items.map(s => {
      const now = get(config, s.path);
      return { ...s, value: now !== undefined ? now : (s.default !== undefined ? s.default : get(config.DEFAULT_CONFIG, s.path)) };
    })
  }));
}

/** { 'a.b': 1 } -> { a: { b: 1 } }, only for paths in SETTINGS. Returns { ok, update, restart } or { ok: false, error }. */
function settingsUpdate(values) {
  if (!isObj(values)) return { ok: false, error: 'Nothing to save.' };
  const update = {};
  let restart = false;
  for (const [path, value] of Object.entries(values)) {
    const s = SETTING.get(path);
    if (!s) return { ok: false, error: `Unknown setting: ${path}.` };
    const err = checkScalar(path, value, s.type === 'boolean' ? false : s.type === 'number' ? 0 : '');
    if (err) return { ok: false, error: err };
    const keys = path.split('.');
    let o = update;
    for (const k of keys.slice(0, -1)) o = (o[k] = isObj(o[k]) ? o[k] : {});
    o[keys.at(-1)] = value;
    if (s.restart) restart = true;
  }
  return { ok: true, update, restart };
}

/** A trigger's pattern: short, compiles, and no nested repetition that can stall the process. */
function safePattern(p) {
  const s = String(p || '');
  if (!s || s.length > 200) return 'A pattern must have 1 to 200 characters.';
  if (/\((?:[^()\\]|\\.)*[+*}](?:[^()\\]|\\.)*\)\s*[+*{]|\((?:[^()|\\]|\\.)+\|(?:[^()|\\]|\\.)+\)\s*[+*{]/.test(s)) return 'That pattern repeats a repetition (like (a+)+), which can freeze the bot. Simplify it.';
  try { new RegExp(s, 'i'); } catch (e) { return `That pattern is not valid: ${e.message}`; }
  return '';
}

module.exports = { validateUpdate, settingsView, settingsUpdate, safePattern, SETTINGS };
