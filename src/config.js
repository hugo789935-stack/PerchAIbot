'use strict';

/**
 * Runtime configuration.
 *
 * The exported object is a single, long-lived reference: every module that does
 * `require('./config')` sees dashboard changes immediately, because saveConfig()
 * mutates this object in place (deep merge) instead of replacing it.
 *
 * Secrets (tokens, API keys, passwords) live ONLY in .env and are never written
 * to data/config.json.
 */

require('dotenv').config();

const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.PERCH_DATA_DIR
  ? path.resolve(process.env.PERCH_DATA_DIR)
  : path.resolve(__dirname, '..', 'data');

const CONFIG_PATH = path.join(DATA_DIR, 'config.json');
const EPHEMERAL = () => process.env.PERCH_CONFIG_EPHEMERAL === '1';

const DEFAULT_CONFIG = {
  guildId: process.env.DISCORD_GUILD_ID || '',
  logChannelId: process.env.LOG_CHANNEL_ID || '',
  alertRoleId: process.env.ALERT_ROLE_ID || '',
  timezone: 'UTC',
  guilds: {},
  honeypot: {
    enabled: process.env.HONEYPOT_ENABLED === 'true',
    channelId: process.env.HONEYPOT_CHANNEL_ID || '',
    action: process.env.HONEYPOT_ACTION || 'ban',
    timeoutDays: parseInt(process.env.HONEYPOT_TIMEOUT_DAYS || '7', 10),
    purgeHours: 24
  },
  helpForum: {
    enabled: process.env.HELP_FORUM_ENABLED === 'true',
    channelId: process.env.HELP_FORUM_CHANNEL_ID || '',
    solvedTagId: process.env.HELP_FORUM_SOLVED_TAG_ID || '',
    solvedTagName: 'solved',
    questionTagId: process.env.HELP_FORUM_QUESTION_TAG_ID || '',
    questionTagName: process.env.HELP_FORUM_QUESTION_TAG_NAME || 'question',
    requireQuestionTag: false,
    autoReply: true,
    replyWithAi: true,
    autoTag: true,
    // Forums the bot manages (empty = channelId above, or any forum if that is empty too).
    channelIds: [],
    // Staff channel that receives full triage reports (per-forum overrides in triageChannels).
    triageChannelId: '',
    triageChannels: {},
    // Per-forum, per-category staff channels, e.g. { "<forumId>": { "feature_request": "<suggestionsChannelId>" } }.
    triageRoutes: {},
    // Per-category staff channels for every forum, e.g. { "feature_request": "<channelId>" }.
    categoryChannels: {},
    // Answer plain questions in the thread (bugs etc. only get an acknowledgement).
    answerQuestions: true,
    // Ping escalation user/role in the staff channel from this severity up: low|medium|high|critical|none.
    triagePingSeverity: 'critical',
    triagePingRoleId: '',
    followUpReanalyzeSeconds: 120,
    // Days of silence before PerchBot asks once whether a bug/question post is still happening (0 = off).
    checkInDays: 3,
    // Check-ins mention the server owner (the Perch AI account). Off: one ping per quiet post added up to dozens a night.
    checkInPingOwner: false,
    // Someone asking "is this still open?" pings the owner (once a day per ticket). Off: the bot answers instead.
    pingFounderOnAsks: false,
    // "Need info" posts with no reply this many days after the check-in are closed politely (0 = never).
    staleCloseDays: 7,
    // Private test forum where a "[TEST] ..." post made by the bot itself goes through the normal flow
    // (triage, repro sandbox, videos), so the whole pipeline can be watched live. '' = off.
    selfTestForumId: '1570770853057003530'
  },
  support: {
    email: 'support@perchai.app',
    // Discord user pinged when a bug is reported in a help-forum thread (once per thread).
    escalationUserId: '1525670633592193110',
    // Optional role to ping instead of (or as well as) the user.
    escalationRoleId: '',
    pingOnForumBugs: true
  },
  // Short welcome for new members. {user} = mention (never pinged), {name}, {server}, {count}, {bot}.
  welcome: {
    enabled: false,
    channelId: '', // empty = the server's system channel
    message: '',   // empty = the built-in default
    replyToJoinMessage: true,
    maxPerMinute: 5,
    deleteIfLeftWithinMinutes: 10
  },
  automod: {
    enabled: true,
    dryRun: false,
    // Incident cards go here (falls back to logChannelId / LOG_CHANNEL_ID).
    logChannelId: '',
    // Role pinged for incidents at or above alertSeverity (empty = no ping).
    alertRoleId: '',
    alertSeverity: 'critical',
    notifyUser: true,
    newAccountDays: 7,
    newMemberDays: 3,
    antiSpam: { enabled: true, maxMessages: 6, windowSeconds: 8, action: 'timeout', timeoutMinutes: 10 },
    duplicateSpam: { enabled: true, maxDuplicates: 4, windowSeconds: 60, action: 'timeout', timeoutMinutes: 10 },
    crossChannelSpam: { enabled: true, minChannels: 3, windowSeconds: 30, action: 'timeout', timeoutMinutes: 60 },
    massMention: { enabled: true, maxMentions: 6, action: 'delete', timeoutMinutes: 30 },
    inviteLinks: { enabled: true, action: 'delete', allowStaff: true, allowedCodes: ['FHZy8kbEpE'] },
    badWords: { enabled: true, action: 'delete', words: ['nigger', 'nigga', 'faggot', 'retard', 'kys', 'tranny', 'chink', 'spic', 'kike'] },
    phishingScam: {
      enabled: true,
      action: 'timeout',
      timeoutMinutes: 60,
      threshold: 60,
      // Public phishing-domain lists, refreshed every 6 hours (cached in data/phishing_domains.txt).
      useFeed: true,
      feedUrls: [],
      blockedDomains: [],
      allowedDomains: []
    },
    nsfw: {
      enabled: true,
      action: 'delete',
      severeAction: 'timeout',
      timeoutMinutes: 60,
      // Also remove sexual words without a link (off: people can ask about content policies).
      blockSexualText: false,
      // AI screening of images: 'new' (new / role-less members), 'all' or 'off'.
      scanImages: 'new',
      imageScansPerMinute: 12,
      imageMinConfidence: 0.7
    },
    attachments: { enabled: true, action: 'delete', timeoutMinutes: 60, blockExtensions: [] },
    // API keys / bot tokens / private keys: removed for everyone (staff too), the owner gets a DM. No strike.
    secretLeak: { enabled: true },
    threats: { enabled: true, action: 'timeout', timeoutMinutes: 60 },
    hateSpeech: { enabled: true, action: 'timeout', timeoutMinutes: 60 },
    doxxing: { enabled: true, action: 'timeout', timeoutMinutes: 60 },
    linkSpam: { enabled: true, maxLinks: 5, maxLinksNew: 3, maxLinksPerWindow: 8, windowSeconds: 60, action: 'delete', timeoutMinutes: 10 },
    emojiSpam: { enabled: true, maxEmojis: 20, action: 'delete' },
    // Noise rules (emoji, empty lines, caps, repeated characters, zalgo) skip code, links and
    // mentions, stay off in forum posts (noiseInForums) and for members who joined noiseTrustDays
    // ago or more (0 = check everyone). maxBlankLines = empty lines in a row.
    noiseInForums: false,
    noiseTrustDays: 14,
    newlineFlood: { enabled: true, maxBlankLines: 10, action: 'delete' },
    mentionFlood: { enabled: true, maxMentions: 10, windowSeconds: 60, action: 'timeout', timeoutMinutes: 10 },
    attachmentFlood: { enabled: true, maxFiles: 8, windowSeconds: 30, action: 'timeout', timeoutMinutes: 10 },
    capsSpam: { enabled: true, thresholdPercent: 85, minChars: 30, action: 'delete' },
    repeatSpam: { enabled: true, maxRepeats: 20, action: 'delete' },
    zalgo: { enabled: true, maxRatio: 0.5, action: 'delete' },
    raid: {
      enabled: true,
      joinThreshold: 10,
      joinWindowSeconds: 30,
      newAccountMaxAgeDays: 7,
      raidJoinAction: 'timeout',
      raidJoinTimeoutMinutes: 60,
      autoEndMinutes: 10,
      // Lockdown while a raid lasts (off by default; both are undone when it ends).
      raiseVerification: false,
      slowmodeSeconds: 0,
      lockdownChannelIds: [],
      // Kick accounts younger than this many days on join (0 = off).
      minAccountAgeDays: 0,
      watchNewMembers: true,
      watchAccountAgeDays: 1,
      timeoutSuspiciousNames: false,
      // Reset nicknames that impersonate staff or contain slurs, and log every flagged rename.
      nameChecks: true,
      resetBadNicknames: true,
      alertRoleId: '',
      messageWave: { enabled: true, minUsers: 4, windowSeconds: 45, timeoutMinutes: 60 }
    },
    // Auto-mute: strike N mutes for ladderMinutes[N-1] (0 = warning only). Low-level noise
    // (caps, emoji spam…) becomes a strike after noiseLimit removals in noiseWindowMinutes.
    autoEscalation: { enabled: true, windowHours: 72, ladderMinutes: [0, 10, 60, 360, 1440, 10080], noiseLimit: 3, noiseWindowMinutes: 10, noiseTimeoutMinutes: 5 },
    exemptRoleIds: [],
    exemptChannelIds: [],
    exemptPermissions: ['Administrator', 'ManageGuild', 'ModerateMembers']
  },
  // PerchBot on Reddit (src/services/reddit.js). Needs REDDIT_CLIENT_ID, REDDIT_CLIENT_SECRET and
  // REDDIT_REFRESH_TOKEN (scripts/reddit_auth.js) in .env; off until those are there.
  reddit: {
    enabled: true,
    // "draft": answers go to the staff channel and wait for an owner's `reddit send N`. "live": comments
    // directly. Owners can switch with `reddit live` / `reddit draft` / `reddit off` (saved).
    mode: 'draft',
    subreddits: (process.env.REDDIT_SUBREDDITS || '').split(',').map(s => s.trim()).filter(Boolean),
    everyMinutes: 3,
    // A new post waits this long first, so people can answer before the bot.
    delayMinutes: 5,
    maxRepliesPerHour: 6,
    answerPosts: true,
    // u/ mentions of the bot and replies to its comments, in the subreddits above (or anywhere).
    answerMentions: true,
    answerMentionsAnywhere: false,
    // Empty = the staff alerts channel.
    staffChannelId: ''
  },
  // PerchBot joining in without slash commands (see src/bot/autoAssist.js).
  autoAssist: {
    enabled: true,
    // "perchbot, how do I…" works like an @mention.
    nameTrigger: true,
    // Answer clear Perch AI questions nobody has answered after delaySeconds.
    answerUnanswered: true,
    answerStaff: false,
    delaySeconds: 45,
    // Empty = public channels whose name looks like chat/help (general, help, support, questions…).
    channelIds: [],
    ignoreChannelIds: [],
    channelCooldownSeconds: 120,
    maxPerHour: 20,
    maxPerUserPer10Min: 3,
    reactions: { welcome: true, thanks: true, solved: true }
  },
  media: {
    // Upload official videos (otherwise post their links).
    videoUploads: true,
    // Post the matching official video / plan card with answers about that feature.
    autoPost: true,
    // Override the server upload limit in MB (0 = from the server boost level).
    maxUploadMB: 0
  },
  presence: {
    status: 'online',
    activityType: 'Watching',
    activityText: 'perchai.app/docs · @mention me'
  },
  // PerchBot admins besides the founder (Discord user ids): they can moderate in plain words ("@PerchBot
  // mute @x 1h") and their word overrides the bot's rules. The founder (facts.support) is always one.
  owners: ['807332742626017311', '1372859981161828362'],
  ai: {
    enabled: true,
    provider: 'vertex',
    // Models are env-overridable. For a cheaper setup (e.g. on the owner's infrastructure) use
    // AI_MODEL_FAST=gemini-3.5-flash-lite AI_MODEL_DEEP=gemini-3.5-flash AI_MODEL_FALLBACKS=gemini-3.1-flash-lite
    fastModel: process.env.AI_MODEL_FAST || 'gemini-4-hydrogen',
    deepModel: process.env.AI_MODEL_DEEP || 'gemini-4-carbon',
    fallbackModels: (process.env.AI_MODEL_FALLBACKS || 'gemini-4-argon,gemini-3.5-flash').split(',').map(s => s.trim()).filter(Boolean),
    triageModel: process.env.AI_MODEL_TRIAGE || '',
    imageModel: process.env.AI_MODEL_IMAGE || 'gemini-3.1-flash-image',
    temperature: 0.4,
    maxOutputTokens: 6144,
    timeoutMs: 45000,
    maxToolTurns: 4,
    // After this long in the tool loop the model answers from what it has (0 = no limit).
    toolBudgetMs: 30000,
    historyMessages: 10,
    imageGeneration: true,
    imageDailyLimitPerUser: 3,
    systemPromptExtra: ''
  },
  retention: {
    messagesDays: parseInt(process.env.MESSAGE_RETENTION_DAYS || '90', 10),
    // The AI's questions and answers (and their 👍/👎), tickets, and moderation records.
    answersDays: 90,
    ticketsDays: 365,
    moderationDays: 365,
    telemetryDays: 30,
    generatedImagesHours: 48
  },
  docsSync: {
    enabled: true,
    intervalHours: 6
  },
  roles: {
    panels: {},
    definitions: {
      // Platform roles tell the team what a member runs when they report a bug.
      windows: { key: 'windows', label: 'Windows', emoji: '🪟', roleId: '', group: 'platform' },
      macos: { key: 'macos', label: 'macOS', emoji: '🍎', roleId: '', group: 'platform' },
      linux: { key: 'linux', label: 'Linux', emoji: '🐧', roleId: '', group: 'platform' },
      cli: { key: 'cli', label: 'CLI', emoji: '⌨️', roleId: '', group: 'platform' },
      mobile: { key: 'mobile', label: 'Mobile', emoji: '📱', roleId: '', group: 'platform' },
      // Ping roles: what the member wants to be notified about. Created mentionable so the
      // team (and the bot's release notes) can ping just the people who asked for it.
      news: { key: 'news', label: 'News', emoji: '📣', roleId: '', group: 'ping', mentionable: true },
      releases: { key: 'releases', label: 'Releases', emoji: '🆕', roleId: '', group: 'ping', mentionable: true },
      promos: { key: 'promos', label: 'Promos & free weekends', emoji: '🎉', roleId: '', group: 'ping', mentionable: true }
    }
  },
  triggers: { enabled: true, rules: [] },
  dashboard: { title: 'Perch AI Dashboard', accent: '#2f5e43' }
};

// Keys that must never be persisted to config.json (they belong in .env).
const SECRET_PATHS = [['ai', 'apiKey']];

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

/** Deep merge `source` into `target` in place. Arrays are replaced, not merged. */
function deepMerge(target, source) {
  if (!isPlainObject(source)) return target;
  for (const [key, value] of Object.entries(source)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    if (isPlainObject(value)) {
      if (!isPlainObject(target[key])) target[key] = {};
      deepMerge(target[key], value);
    } else {
      target[key] = value;
    }
  }
  return target;
}

function clone(v) {
  return JSON.parse(JSON.stringify(v));
}

function stripSecrets(obj) {
  const copy = clone(obj);
  for (const p of SECRET_PATHS) {
    let node = copy;
    for (let i = 0; i < p.length - 1; i++) node = node?.[p[i]];
    if (node && p[p.length - 1] in node) delete node[p[p.length - 1]];
  }
  return copy;
}

// The one and only config object.
const config = clone(DEFAULT_CONFIG);

/**
 * config.json as { cfg, state }: 'missing' (a first start), 'ok', 'restored' or 'corrupt'. A file that exists but
 * can't be read is not a first start: it is kept aside (config.json.corrupt-<stamp>), and the newest nightly copy
 * that parses (backups/config-YYYY-MM-DD.json) takes its place. With none, the bot runs on the defaults and writes
 * nothing at start, so every channel id and owner is still there to recover by hand.
 */
function readFileConfig() {
  if (!fs.existsSync(CONFIG_PATH)) return { cfg: null, state: 'missing' };
  try {
    const cfg = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    if (isPlainObject(cfg)) return { cfg, state: 'ok' };
    throw new Error('it is not a JSON object');
  } catch (err) {
    console.error(`[CONFIG] config.json can't be read (${err.message}): it is kept aside and not overwritten with defaults`);
    if (EPHEMERAL()) return { cfg: null, state: 'corrupt' };
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const aside = `${CONFIG_PATH}.corrupt-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
    try { fs.copyFileSync(CONFIG_PATH, aside); fs.chmodSync(aside, 0o600); } catch (e) { console.error('[CONFIG] could not keep the unreadable config aside:', e.message); }
    const bdir = path.join(DATA_DIR, 'backups');
    const copies = fs.existsSync(bdir) ? fs.readdirSync(bdir).filter(n => /^config-\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort().reverse() : [];
    for (const n of copies) {
      try {
        const text = fs.readFileSync(path.join(bdir, n), 'utf8');
        const cfg = JSON.parse(text);
        if (!isPlainObject(cfg)) continue;
        const tmp = `${CONFIG_PATH}.tmp`;
        fs.writeFileSync(tmp, text, { encoding: 'utf8', mode: 0o600 });
        fs.renameSync(tmp, CONFIG_PATH);
        console.error(`[CONFIG] restored config.json from backups/${n}`);
        return { cfg, state: 'restored' };
      } catch (e) { /* the next older copy */ }
    }
    console.error('[CONFIG] no readable backup of config.json: running on the defaults until someone fixes it');
    return { cfg: null, state: 'corrupt' };
  }
}

function migrateLegacy(fileCfg) {
  if (!fileCfg || !fileCfg.ai) return fileCfg;
  // Old builds stored a single `model` / `maxTokens` / `apiKey` and a fixed effort.
  const ai = fileCfg.ai;
  delete ai.apiKey;
  delete ai.baseUrl;
  delete ai.model;
  delete ai.effort;
  delete ai.keywordTriggers;
  delete ai.historyTurns;
  if (ai.maxTokens && !ai.maxOutputTokens) ai.maxOutputTokens = Math.min(ai.maxTokens, 4096);
  delete ai.maxTokens;
  if (ai.provider === 'gemini') ai.provider = 'vertex';
  if (fileCfg.dashboard?.accent === '#2E7D47') fileCfg.dashboard.accent = '#2f5e43';
  return fileCfg;
}

function loadConfig() {
  const read = readFileConfig();
  const fileCfg = migrateLegacy(read.cfg);
  // Reset to defaults, then layer the file on top — in place, same reference.
  for (const k of Object.keys(config)) {
    if (!(k in DEFAULT_CONFIG)) delete config[k];
  }
  deepMerge(config, clone(DEFAULT_CONFIG));
  if (fileCfg) deepMerge(config, fileCfg);
  // config.json stores every default, so a model set in .env would never win again after the first
  // start: explicitly set AI model variables beat the file (channels and the rest stay dashboard-owned).
  const env = (k) => String(process.env[k] || '').trim();
  if (env('AI_MODEL_FAST')) config.ai.fastModel = env('AI_MODEL_FAST');
  if (env('AI_MODEL_DEEP')) config.ai.deepModel = env('AI_MODEL_DEEP');
  if (env('AI_MODEL_FALLBACKS')) config.ai.fallbackModels = env('AI_MODEL_FALLBACKS').split(',').map(x => x.trim()).filter(Boolean);
  if (env('AI_MODEL_TRIAGE')) config.ai.triageModel = env('AI_MODEL_TRIAGE');
  if (env('AI_MODEL_IMAGE')) config.ai.imageModel = env('AI_MODEL_IMAGE');
  // Only a first start writes the defaults: an unreadable file is never replaced at load.
  if (read.state === 'missing' && !EPHEMERAL()) persist();
  return config;
}

function persist() {
  if (EPHEMERAL()) return;
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${CONFIG_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(stripSecrets(config), null, 2), 'utf8');
    fs.renameSync(tmp, CONFIG_PATH); // atomic replace: no half-written config on crash
  } catch (err) {
    console.error('[CONFIG] Failed to save config.json:', err.message);
  }
}

/**
 * Apply a (partial, nested) update and persist it.
 * Pass nothing to just persist in-place mutations.
 */
function saveConfig(updates) {
  if (updates && isPlainObject(updates)) {
    deepMerge(config, stripSecrets(updates));
  }
  persist();
  return config;
}

/** Public, secret-free view of the config for the dashboard. */
function publicConfig() {
  return stripSecrets(config);
}

loadConfig();

// Non-enumerable helpers so they never end up serialized into config.json.
const helpers = {
  loadConfig,
  saveConfig,
  publicConfig,
  deepMerge,
  DEFAULT_CONFIG,
  CONFIG_PATH,
  DATA_DIR
};
for (const [k, v] of Object.entries(helpers)) {
  Object.defineProperty(config, k, { value: v, enumerable: false, writable: false });
}

module.exports = config;
