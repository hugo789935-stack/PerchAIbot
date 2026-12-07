'use strict';

const express = require('express');
const cookieParser = require('cookie-parser');
const path = require('path');
const fs = require('fs');
const config = require('../config');
const db = require('../db/sqlite');
const tools = require('../tools');
const botClient = require('../bot/client');
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const autorole = require('../bot/autorole');
const automod = require('../bot/automod');
const forumService = require('../bot/forum');

const app = express();
// Express 4 does not catch a rejected promise: every route handler is wrapped so an async failure reaches
// the error handler below instead of leaving the request hanging (reportsApi's routes included).
const wrapAsync = (fn) => (typeof fn !== 'function' || fn.length === 4 ? fn : function wrapped(req, res, next) {
  try { const r = fn(req, res, next); if (r && typeof r.catch === 'function') r.catch(next); } catch (err) { next(err); }
});
for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
  const register = app[method].bind(app);
  app[method] = (...args) => (args.length < 2 ? register(...args) : register(...args.map(wrapAsync)));
}
const PORT = parseInt(process.env.DASHBOARD_PORT || '3000', 10);
const HOST = process.env.DASHBOARD_HOST || '0.0.0.0';
const crypto = require('crypto');
const dashboardAuth = require('./dashboardAuth');
const access = require('./dashboardAccess');
const configGuard = require('./configGuard');

if (!dashboardAuth.isConfigured()) {
  console.warn('[DASHBOARD] DASHBOARD_PASSWORD is missing or still the default. Set a strong one in .env (or run scripts/dashboard_password.js); logins are disabled until then.');
}

app.disable('x-powered-by');
// Who may set X-Forwarded-For: loopback by default. Behind a reverse proxy on the host, requests reach
// the container from Docker's bridge gateway, so set DASHBOARD_TRUST_PROXY (e.g. "loopback, 172.16.0.0/12")
// or every visitor shares one login-attempt bucket.
function trustProxySetting(raw = process.env.DASHBOARD_TRUST_PROXY) {
  const v = String(raw || '').trim();
  if (!v) return 'loopback';
  if (/^(true|false)$/i.test(v)) return v.toLowerCase() === 'true';
  if (/^\d+$/.test(v)) return Number(v);
  return v.split(',').map(x => x.trim()).filter(Boolean);
}
app.set('trust proxy', trustProxySetting());
app.use(access.hostCheck);
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self'; connect-src 'self'; frame-ancestors 'none'");
  if (access.hostKind(req) === 'public') res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
  next();
});
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
app.use('/api', access.guardWrites);
// The page itself is never cached and asks for styles.css / app.js with this start's version, so a
// deploy shows up at once instead of mixing an old cached script with new markup for an hour.
const BUILD = Date.now().toString(36);
const PUBLIC_DIR = path.resolve(__dirname, '..', '..', 'public');
let indexHtml = null;
app.get(['/', '/index.html'], (req, res) => {
  if (!indexHtml) {
    indexHtml = require('fs').readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8')
      .replace('href="/styles.css"', `href="/styles.css?v=${BUILD}"`)
      .replace('src="/app.js"', `src="/app.js?v=${BUILD}"`);
  }
  res.set('Cache-Control', 'no-cache').type('html').send(indexHtml);
});
app.use(express.static(PUBLIC_DIR, { index: false, maxAge: '1h' }));

function isAuthenticated(req) {
  return Boolean(access.sessionOf(req));
}

function requireAuth(req, res, next) {
  const session = access.sessionOf(req);
  if (!session) return res.status(401).json({ error: 'Unauthorized' });
  req.dashboardUser = session;
  access.recordChange(req, session);
  return next();
}

// Brute-force protection: 8 attempts per 15 minutes per IP.
const loginAttempts = new Map();
function tooManyAttempts(ip) {
  const now = Date.now();
  const list = (loginAttempts.get(ip) || []).filter(t => now - t < 15 * 60 * 1000);
  if (list.length) loginAttempts.set(ip, list); else loginAttempts.delete(ip);
  if (loginAttempts.size > 1000) for (const [k, v] of loginAttempts) if (!v.some(t => now - t < 15 * 60 * 1000)) loginAttempts.delete(k);
  return list.length >= 8;
}
const failedAttempt = (ip) => loginAttempts.set(ip, [...(loginAttempts.get(ip) || []), Date.now()]);

// -----------------------------------------------------------------------------
// Healthcheck & Operational Probes
// -----------------------------------------------------------------------------

// Public (Docker's health check): up or not, nothing else. The details are in /api/system/health.
app.get('/healthz', (req, res) => {
  const client = botClient.getClient();
  const isReady = Boolean(client && client.isReady());
  res.status(isReady ? 200 : 503).json({ status: isReady ? 'healthy' : 'degraded', uptime_seconds: Math.floor(process.uptime()) });
});

app.get('/api/system/health', requireAuth, (req, res) => {
  const client = botClient.getClient();
  const dbStart = Date.now();
  let dbOk = false;
  let dbStats = null;
  try {
    dbStats = db.getStats();
    dbOk = true;
  } catch (e) {}
  const dbLatencyMs = Date.now() - dbStart;

  res.json({
    ok: true,
    status: (client?.isReady() && dbOk) ? 'operational' : 'degraded',
    uptime: process.uptime(),
    bot: {
      online: Boolean(client && client.isReady()),
      tag: client?.user?.tag || 'Disconnected',
      ws_ping: client?.ws?.ping || 0,
      guilds: client?.guilds?.cache?.size || 0
    },
    database: {
      healthy: dbOk,
      latency_ms: dbLatencyMs,
      stats: dbStats
    },
    memory: process.memoryUsage()
  });
});

// -----------------------------------------------------------------------------
// Backup & Broadcast Endpoints
// -----------------------------------------------------------------------------

app.get('/api/backup/export', requireAuth, (req, res) => {
  try {
    const { getFacts } = require('../knowledge/facts');
    const bundle = {
      version: '2.0.0',
      exported_at: new Date().toISOString(),
      configuration: config.publicConfig(),
      facts: getFacts(),
      comparisons: db.getAllToolComparisons(),
      faqs: db.getFaqs(),
      database_summary: db.getStats()
    };
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="perch_backup_${Date.now()}.json"`);
    res.send(JSON.stringify(bundle, null, 2));
  } catch (err) {
    res.status(500).json({ error: `Backup failed: ${err.message}` });
  }
});

app.get('/api/backup/db', requireAuth, (req, res) => {
  // Consistent snapshot of the live WAL database.
  const os = require('os');
  const tmp = path.join(os.tmpdir(), `perch_backup_${Date.now()}.sqlite`);
  try {
    db.getDb().exec(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
    res.download(tmp, `perch_database_${new Date().toISOString().slice(0, 10)}.sqlite`, () => fs.unlink(tmp, () => {}));
  } catch (err) {
    fs.unlink(tmp, () => {});
    res.status(500).json({ error: `Backup failed: ${err.message}` });
  }
});

app.post('/api/broadcast', requireAuth, async (req, res) => {
  const { level, title, message, channelId } = req.body;
  if (!title || !message) {
    return res.status(400).json({ error: 'Title and message are required.' });
  }

  const client = botClient.getClient();
  if (!client || !client.isReady()) {
    return res.status(503).json({ error: 'Discord bot client is not connected.' });
  }

  const targetId = channelId || config.announcementsChannelId || config.helpForum?.channelId;
  const channel = client.channels.cache.get(targetId);
  if (!channel) {
    return res.status(404).json({ error: `Discord channel not found: ${targetId}` });
  }
  if (!channel.isTextBased?.() || typeof channel.send !== 'function') {
    return res.status(400).json({ error: 'That channel cannot receive messages: pick a text channel.' });
  }

  const levelConfigs = {
    notice: { color: 0x2E7D47, label: 'Official Notice' },
    maintenance: { color: 0xEAB308, label: 'Scheduled Maintenance' },
    incident: { color: 0xEF4444, label: 'Incident / Service Alert' },
    resolved: { color: 0x3B82F6, label: 'Service Operational / Resolved' }
  };

  const cfg = levelConfigs[level] || levelConfigs.notice;
  const icons = { notice: '📢', maintenance: '🛠️', incident: '🚨', resolved: '✅' };
  const text = `## ${icons[level] || icons.notice} ${cfg.label}: ${title}\n${message}\n-# Perch AI · <t:${Math.floor(Date.now() / 1000)}:f>`;

  try {
    const { splitMessage } = require('../bot/formatter');
    for (const chunk of splitMessage(text)) await channel.send({ content: chunk, allowedMentions: { parse: [] } });
    db.recordModAction({
      userId: channel.id,
      moderatorId: 'dashboard_admin',
      action: 'broadcast',
      reason: `[${level}] ${title}`
    });
    res.json({ ok: true, channelId: channel.id, message: 'Broadcast dispatched successfully.' });
  } catch (err) {
    res.status(500).json({ error: `Broadcast dispatch failed: ${err.message}` });
  }
});

// -----------------------------------------------------------------------------
// Auth Endpoints
// -----------------------------------------------------------------------------

app.post('/api/auth/login', async (req, res) => {
  const ip = access.clientIp(req);
  if (!access.passwordAllowed(req)) return res.status(403).json({ ok: false, error: 'Sign in with Discord on this address.' });
  if (tooManyAttempts(ip)) return res.status(429).json({ ok: false, error: 'Too many attempts. Try again in 15 minutes.' });
  const { password } = req.body || {};
  if (!dashboardAuth.isConfigured()) {
    return res.status(503).json({ ok: false, error: 'Set a strong DASHBOARD_PASSWORD in .env to enable the dashboard.' });
  }
  if (!(await dashboardAuth.verify(password))) {
    failedAttempt(ip);
    return res.status(401).json({ ok: false, error: 'Incorrect password' });
  }
  loginAttempts.delete(ip);
  access.startSession(req, res, { via: 'password', name: 'password sign-in' });
  access.audit('dashboard_signin', { title: 'Dashboard sign-in', details: { via: 'password', ip } });
  return res.json({ ok: true });
});

app.post('/api/auth/logout', (req, res) => {
  access.endSession(req, res);
  res.json({ ok: true });
});

app.get('/api/auth/check', (req, res) => {
  const session = access.sessionOf(req);
  res.json({
    ok: true,
    authenticated: Boolean(session),
    user: session ? { name: session.name, via: session.via } : null,
    methods: { discord: access.discordReady(), password: access.passwordAllowed(req) && dashboardAuth.isConfigured() }
  });
});

// Sign in with Discord: only the bot's owners get in (src/web/dashboardAccess.js).
app.get('/auth/discord', (req, res) => access.beginDiscord(req, res));
app.get('/auth/discord/callback', (req, res) => access.finishDiscord(req, res));

// Change the dashboard password (stored as a scrypt hash in data/dashboard_auth.json).
app.get('/api/auth/password', requireAuth, (req, res) => res.json({ ok: true, ...dashboardAuth.info() }));

app.post('/api/auth/password', requireAuth, async (req, res) => {
  const ip = access.clientIp(req);
  if (tooManyAttempts(ip)) return res.status(429).json({ ok: false, error: 'Too many attempts. Try again in 15 minutes.' });
  const { current, next } = req.body || {};
  // The new one is checked first: no hashing for input that can't be a password.
  const problem = dashboardAuth.validateNew(next);
  if (problem) return res.status(400).json({ ok: false, error: problem });
  if (!(await dashboardAuth.verify(current))) {
    failedAttempt(ip);
    return res.status(401).json({ ok: false, error: 'Your current password is not right.' });
  }
  if (await dashboardAuth.verify(next)) {
    return res.status(400).json({ ok: false, error: 'The new password is the same as the current one.' });
  }
  try {
    const { updatedAt } = await dashboardAuth.setPassword(next);
    // Everyone else signs in again with the new password; this browser stays signed in.
    access.endOtherSessions(req);
    db.recordBotEvent?.({ type: 'dashboard_password', title: 'Dashboard password changed', details: {} });
    return res.json({ ok: true, updatedAt });
  } catch (err) {
    return res.status(500).json({ ok: false, error: `Could not save the new password: ${err.message}` });
  }
});

// -----------------------------------------------------------------------------
// 1. Overview Endpoints
// -----------------------------------------------------------------------------

app.get('/api/overview', requireAuth, (req, res) => {
  const client = botClient.getClient();
  const dbStats = db.getStats();

  const docs = db.getAllKnowledgeDocs(5000);
  const kbWords = docs.reduce((n, d) => n + (d.word_count || 0), 0);
  const lastSync = db.kvGet('docs_sync_last');

  res.json({
    bot: {
      online: Boolean(client && client.isReady()),
      tag: client?.user?.tag || 'PerchBot (Offline)',
      ping: client?.ws?.ping ?? -1,
      guildsCount: client?.guilds?.cache?.size || 0,
      usersCount: client?.guilds?.cache?.reduce((acc, g) => acc + g.memberCount, 0) || 0,
      uptimeSeconds: client ? Math.floor(client.uptime / 1000) : 0
    },
    ai: {
      provider: require('../ai/gemini').primary() === 'free' ? 'free models' : 'vertex',
      model: config.ai?.fastModel,
      deepModel: config.ai?.deepModel,
      enabled: config.ai?.enabled !== false
    },
    kb: {
      sections: docs.length,
      words: kbWords,
      source: 'perchai.app/llms-full.txt',
      lastSyncAt: lastSync?.at || null
    },
    db: dbStats
  });
});

/**
 * Everything the bot does on its own, in one call for the overview: the AI chain and its use today,
 * Perch's status checks, the help desk, the last release radar, news it learned and Discord events.
 */
app.get('/api/pulse', requireAuth, async (req, res) => {
  const gemini = require('../ai/gemini');
  const oai = require('../ai/openaiCompat');
  const client = botClient.getClient();
  const slots = gemini.slotStats();
  const models = [config.ai?.fastModel, ...(config.ai?.fallbackModels || [])].filter(Boolean);
  const chain = gemini.buildChain(models, { contents: [{ role: 'user', parts: [{ text: 'hi' }] }] });
  const usage = new Map((slots.text.providers || []).map(p => [p.name, p]));
  const ai = chain.slice(0, 10).map((m) => {
    const provider = gemini.providerOf(m);
    const u = usage.get(provider);
    return { model: gemini.modelLabel(m), provider: oai.isOai(m) ? oai.providerLabel(m) : 'Google', today: u ? u.today : null, daily: u ? u.daily : null, cooling: u ? u.cooling : '', vision: oai.isOai(m) ? oai.canSee(m) : true };
  });
  const reports = db.listForumReports({ limit: 300 }).map(r => db.getForumReport(r.id)).filter(Boolean);
  const week = Date.now() - 7 * 86400e3;
  const open = reports.filter(r => !['solved', 'fixed', 'shipped', 'not_planned', 'moved'].includes(r.status));
  const desk = {
    open: open.length,
    needsInfo: open.filter(r => r.status === 'needs_info').length,
    reproduced: open.filter(r => r.analysis?.repro?.reproduced).length,
    closedThisWeek: reports.filter(r => ['solved', 'fixed', 'shipped'].includes(r.status) && r.updated_at >= week).length,
    newThisWeek: reports.filter(r => r.created_at >= week).length,
    latest: reports.slice(0, 6).map(r => ({ id: r.id, title: r.title, category: r.category, status: r.status, severity: r.severity, reproduced: Boolean(r.analysis?.repro?.reproduced), affected: (r.analysis?.affected_ids || []).length, url: r.guild_id && r.thread_id ? `https://discord.com/channels/${r.guild_id}/${r.thread_id}` : null, at: r.created_at }))
  };
  const cliSeen = db.kvGet('repro_watch_cli');
  const radar = cliSeen ? db.kvGet(`radar_cli_${String(cliSeen).replace(/[^\w.-]/g, '_')}`) : null;
  const news = db.getRecentAnnouncements(6).map(a => ({ title: a.title, source: a.source, url: a.post_url || null, at: a.created_at }));
  let events = [];
  try {
    const g = client?.isReady?.() ? (client.guilds.cache.get(config.guildId) || client.guilds.cache.first()) : null;
    const list = g ? await g.scheduledEvents.fetch() : null;
    events = list ? [...list.values()].sort((a, b) => a.scheduledStartTimestamp - b.scheduledStartTimestamp).slice(0, 4).map(e => ({ name: e.name, start: e.scheduledStartTimestamp, end: e.scheduledEndTimestamp, url: e.url })) : [];
  } catch (e) { /* bot offline */ }
  res.json({
    ok: true,
    ai: { chain: ai, primary: gemini.primary(), gemini: slots.gemini },
    status: require('../services/statusWatch').snapshot(),
    self: require('../services/selfCheck').snapshot(),
    probe: { chat: db.kvGet('probe_chat_last') || null, links: (({ at, checked, broken } = {}) => (at ? { at, checked, broken: (broken || []).length } : null))(db.kvGet('probe_links_last') || {}) },
    site: db.kvGet('site_all_last') || null,
    // Open posts no staff button was pressed on for 2+ days, most affected first.
    attention: open.filter(r => r.status === 'open' && Date.now() - r.created_at > 2 * 86400e3 && !/^\[TEST\]/i.test(r.title || ''))
      .map(r => ({ id: r.id, title: String(r.analysis?.headline || r.title).slice(0, 90), category: r.category, area: r.area, severity: r.severity, affected: (r.analysis?.affected_ids || []).length + 1, created: r.created_at, url: r.guild_id && r.thread_id ? `https://discord.com/channels/${r.guild_id}/${r.thread_id}` : null }))
      .sort((a, b) => b.affected - a.affected || a.created - b.created).slice(0, 8),
    desk,
    radar: radar ? { version: cliSeen, at: radar.at, checks: radar.checks } : null,
    news,
    events,
    changelogQueue: (db.kvGet('changelog_queue', []) || []).map(i => ({ kind: i.kind, version: i.version, due: i.due }))
  });
});

// Pull @PerchTerminal's newest posts now (normally every 5 minutes).
app.post('/api/x/sync', requireAuth, async (req, res) => {
  try {
    const fresh = await require('../services/xSync').syncNow(botClient.getClient());
    res.json({ ok: true, added: fresh.length, titles: fresh.map(p => p.title) });
  } catch (err) {
    res.status(502).json({ ok: false, error: String(err.message).slice(0, 200) });
  }
});

// -----------------------------------------------------------------------------
// 2. Send Message / Embed Endpoints & Guild Data
// -----------------------------------------------------------------------------

app.get('/api/guild/channels', requireAuth, async (req, res) => {
  const client = botClient.getClient();
  if (!client || !client.isReady()) {
    return res.status(503).json({ error: 'Discord bot is currently offline.' });
  }

  const channels = [];
  for (const [, guild] of client.guilds.cache) {
    try {
      const fetched = await guild.channels.fetch();
      for (const [, ch] of fetched) {
        if (!ch) continue;
        // Text (0), Announcement (5), Forum (15)
        if ([0, 5, 15].includes(ch.type)) {
          channels.push({
            id: ch.id,
            name: ch.name,
            type: ch.type === 15 ? 'forum' : (ch.type === 5 ? 'announcement' : 'text'),
            guildName: guild.name,
            guildId: guild.id
          });
        }
      }
    } catch (err) {
      console.error('[API] Error fetching guild channels:', err.message);
    }
  }

  res.json({ ok: true, channels });
});

app.get('/api/guild/roles', requireAuth, async (req, res) => {
  const client = botClient.getClient();
  if (!client || !client.isReady()) {
    return res.status(503).json({ error: 'Discord bot is currently offline.' });
  }

  const roles = [];
  for (const [, guild] of client.guilds.cache) {
    try {
      const fetchedRoles = await guild.roles.fetch();
      for (const [, r] of fetchedRoles) {
        if (!r || r.name === '@everyone') continue;
        roles.push({
          id: r.id,
          name: r.name,
          color: r.hexColor,
          membersCount: r.members?.size || 0,
          guildId: guild.id,
          guildName: guild.name
        });
      }
    } catch (e) {}
  }
  res.json({ ok: true, roles });
});

app.get('/api/triggers', requireAuth, (req, res) => {
  res.json({ ok: true, triggers: config.triggers || { enabled: true, rules: [] } });
});

app.post('/api/triggers', requireAuth, (req, res) => {
  const { rule } = req.body;
  if (!rule || !rule.trigger) {
    return res.status(400).json({ error: 'Trigger text is required' });
  }
  if (!config.triggers) config.triggers = { enabled: true, rules: [] };
  if (!Array.isArray(config.triggers.rules)) config.triggers.rules = [];

  const matchType = ['contains', 'exact', 'regex'].includes(rule.matchType) ? rule.matchType : 'contains';
  const trigger = String(rule.trigger).trim();
  if (trigger.length > 200) return res.status(400).json({ error: 'Keep the trigger under 200 characters.' });
  if (matchType === 'regex') {
    const bad = configGuard.safePattern(trigger);
    if (bad) return res.status(400).json({ error: bad });
  }
  const id = typeof rule.id === 'string' && /^[\w-]{1,60}$/.test(rule.id) ? rule.id : `trig-${Date.now()}`;
  const existingIdx = config.triggers.rules.findIndex(r => r.id === id);
  const newRule = {
    id,
    trigger,
    matchType,
    replyText: String(rule.replyText || '').slice(0, 2000),
    replyEmbed: rule.replyEmbed || null,
    // The channels a rule is limited to are part of the rule: an edit must not drop them.
    channels: (Array.isArray(rule.channels) ? rule.channels : (existingIdx >= 0 ? config.triggers.rules[existingIdx].channels || [] : [])).map(String).filter(x => /^\d{15,22}$/.test(x)).slice(0, 50),
    enabled: rule.enabled !== false,
    updatedAt: Date.now()
  };

  if (existingIdx >= 0) {
    config.triggers.rules[existingIdx] = newRule;
  } else {
    config.triggers.rules.push(newRule);
  }

  config.saveConfig({ triggers: config.triggers });
  res.json({ ok: true, rule: newRule, triggers: config.triggers });
});

app.delete('/api/triggers/:id', requireAuth, (req, res) => {
  if (!config.triggers?.rules) return res.json({ ok: true });
  config.triggers.rules = config.triggers.rules.filter(r => r.id !== req.params.id);
  config.saveConfig({ triggers: config.triggers });
  res.json({ ok: true, triggers: config.triggers });
});

app.post('/api/presence', requireAuth, (req, res) => {
  const { status, activityType, activityText } = req.body;
  const newPresence = {
    status: status || 'online',
    activityType: activityType || 'Watching',
    activityText: activityText || 'perchai.app/docs | Ask me anything'
  };
  config.saveConfig({ presence: newPresence });
  botClient.applyPresence(newPresence);
  res.json({ ok: true, presence: newPresence });
});

app.get('/api/forum', requireAuth, (req, res) => {
  res.json({ ok: true, helpForum: config.helpForum || {} });
});

app.post('/api/forum', requireAuth, (req, res) => {
  const { channelId, questionTagName, solvedTagName, requireQuestionTag, autoReply, autoTag, replyWithAi, triageChannel, ideasChannel } = req.body;
  const isId = (v) => /^\d{15,22}$/.test(String(v || ''));
  const forumId = channelId || config.helpForum?.channelId || '';
  const updatedForum = {
    channelId: forumId,
    questionTagName: questionTagName || config.helpForum?.questionTagName || 'question',
    solvedTagName: solvedTagName || config.helpForum?.solvedTagName || 'solved',
    requireQuestionTag: requireQuestionTag !== undefined ? Boolean(requireQuestionTag) : false,
    autoReply: autoReply !== undefined ? Boolean(autoReply) : true,
    autoTag: autoTag !== undefined ? Boolean(autoTag) : config.helpForum?.autoTag !== false,
    replyWithAi: replyWithAi !== undefined ? Boolean(replyWithAi) : true
  };
  if (isId(forumId)) {
    // Keep the selected forum in the managed list, and store its staff channels.
    const ids = new Set((config.helpForum?.channelIds || []).map(String));
    if (ids.size) { ids.add(String(forumId)); updatedForum.channelIds = [...ids]; }
    if (triageChannel !== undefined) updatedForum.triageChannels = { [forumId]: isId(triageChannel) ? String(triageChannel) : '' };
    if (ideasChannel !== undefined) {
      const ideas = isId(ideasChannel) ? String(ideasChannel) : '';
      updatedForum.triageRoutes = { [forumId]: { feature_request: ideas, feedback: ideas } };
    }
  }
  config.saveConfig({ helpForum: updatedForum });
  res.json({ ok: true, helpForum: config.helpForum });
});

app.get('/api/forum/tags', requireAuth, async (req, res) => {
  const client = botClient.getClient();
  if (!client || !client.isReady()) return res.json({ ok: false, error: 'Bot offline' });
  const tags = await forumService.getAvailableTags(client, req.query.channelId);
  res.json({ ok: true, tags });
});

app.get('/api/forum/threads', requireAuth, async (req, res) => {
  const client = botClient.getClient();
  if (!client || !client.isReady()) return res.json({ ok: false, error: 'Bot offline' });
  const result = await forumService.fetchThreads(client, req.query.channelId, parseInt(req.query.limit, 10) || 50);
  res.json(result);
});

app.post('/api/forum/threads/:id/solve', requireAuth, async (req, res) => {
  const client = botClient.getClient();
  if (!client || !client.isReady()) return res.status(503).json({ error: 'Bot offline' });
  try {
    const archive = req.body.archive === true;
    const result = await forumService.solveThread(client, req.params.id, req.body.resolvedBy || 'Dashboard Staff', archive);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// A ticket's status, exactly like the staff card buttons and the owners' "fixed #17" (the member is told in their thread).
app.post('/api/forum/reports/:id/status', requireAuth, async (req, res) => {
  const client = botClient.getClient();
  if (!client || !client.isReady()) return res.status(503).json({ error: 'Bot offline' });
  const triage = require('../services/forumTriage');
  const status = String(req.body.status || '');
  if (!Object.hasOwn(triage.STATUS_META, status)) return res.status(400).json({ error: `Unknown status (one of: ${Object.keys(triage.STATUS_META).join(', ')})` });
  const report = db.getForumReport(Number(req.params.id));
  if (!report) return res.status(404).json({ error: 'No such ticket' });
  try {
    const updated = await triage.applyStatus(client, report, status, { who: String(req.body.who || 'Dashboard Staff').slice(0, 60), moderatorId: 'dashboard' });
    res.json({ ok: true, id: updated.id, status: updated.status });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/forum/threads/:id/reopen', requireAuth, async (req, res) => {
  const client = botClient.getClient();
  if (!client || !client.isReady()) return res.status(503).json({ error: 'Bot offline' });
  try {
    const result = await forumService.reopenThread(client, req.params.id);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/forum/threads/:id/reply', requireAuth, async (req, res) => {
  const client = botClient.getClient();
  if (!client || !client.isReady()) return res.status(503).json({ error: 'Bot offline' });
  const { content, staffName } = req.body;
  if (!content || !content.trim()) return res.status(400).json({ error: 'Reply content required' });
  try {
    const result = await forumService.replyThread(client, req.params.id, content.trim(), staffName || 'Staff Moderator');
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/forum/reports', requireAuth, (req, res) => {
  const items = db.listForumReports({ limit: parseInt(req.query.limit || '50', 10), status: req.query.status || null })
    .map(r => ({ id: r.id, thread_id: r.thread_id, guild_id: r.guild_id, title: r.title, category: r.category, severity: r.severity, area: r.area, status: r.status, verdict: r.verdict, author_name: r.author_name, updates: r.updates_count, created_at: r.created_at }));
  res.json({ ok: true, count: items.length, reports: items });
});

app.post('/api/forum/reap', requireAuth, async (req, res) => {
  const client = botClient.getClient();
  if (!client || !client.isReady()) return res.status(503).json({ error: 'Bot offline' });
  const raw = req.body?.days;
  const days = raw === undefined || raw === null || raw === '' ? 3 : Number(raw);
  if (!Number.isInteger(days) || days < 1 || days > 365) return res.status(400).json({ error: 'days must be a whole number between 1 and 365' });
  try {
    const result = await forumService.reapStaleThreads(client, days);
    res.json({ ok: true, reapedCount: result.reapedCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/automod/pardon', requireAuth, async (req, res) => {
  const { userId, guildId } = req.body;
  if (!userId) return res.status(400).json({ error: 'userId is required' });

  db.clearUserWarnings(userId);

  const client = botClient.getClient();
  if (client && client.isReady() && guildId) {
    try {
      const guild = client.guilds.cache.get(guildId);
      const member = await guild?.members.fetch(userId).catch(() => null);
      if (member && member.isCommunicationDisabled()) {
        await member.timeout(null, 'Pardoned by Staff via Web Dashboard');
      }
    } catch (e) {}
  }

  res.json({ ok: true, message: `Cleared strikes and removed timeout for ${userId}` });
});

// -----------------------------------------------------------------------------
// Announcements (plain text, optional poll / ping, post now or schedule)
// -----------------------------------------------------------------------------
const announcer = require('../services/announcer');

app.post('/api/announcements/preview', requireAuth, (req, res) => {
  try { res.json({ ok: true, text: announcer.preview(req.body?.draft || {}) }); } catch (err) { res.status(400).json({ ok: false, error: err.message }); }
});

app.post('/api/announcements', requireAuth, async (req, res) => {
  const draft = req.body?.draft || {};
  const rawAt = req.body?.at;
  const at = rawAt === undefined || rawAt === null || rawAt === '' ? null : Number(rawAt);
  if (at !== null && !(Number.isFinite(at) && at > 0)) return res.status(400).json({ ok: false, error: 'Pick a valid date and time for the announcement.' });
  try {
    if (at) return res.json({ ok: true, scheduled: announcer.schedule(draft, at, { by: 'dashboard' }) });
    const client = botClient.getClient();
    if (!client || !client.isReady()) return res.status(503).json({ ok: false, error: 'The bot is offline.' });
    const msg = await announcer.post(client, draft, { by: 'dashboard' });
    res.json({ ok: true, url: msg.url });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.get('/api/announcements/scheduled', requireAuth, (req, res) => res.json({ ok: true, items: announcer.list() }));

app.delete('/api/announcements/scheduled/:id', requireAuth, (req, res) => res.json({ ok: announcer.cancel(String(req.params.id)) }));

app.post('/api/messages/send', requireAuth, async (req, res) => {
  const client = botClient.getClient();
  if (!client || !client.isReady()) {
    return res.status(503).json({ error: 'Discord bot is currently offline.' });
  }

  const { channelId, content, embed, buttons } = req.body;
  if (!channelId) {
    return res.status(400).json({ error: 'channelId is required' });
  }

  try {
    const channel = await client.channels.fetch(channelId);
    if (!channel || !channel.isTextBased()) {
      return res.status(404).json({ error: 'Channel not found or is not text-based.' });
    }

    const payload = {};
    if (content) payload.content = content;

    if (embed && (embed.title || embed.description)) {
      const eb = new EmbedBuilder();
      if (embed.title) eb.setTitle(embed.title);
      if (embed.description) eb.setDescription(embed.description);
      if (embed.color) { const c = parseInt(String(embed.color).replace('#', ''), 16); eb.setColor(Number.isFinite(c) ? c : 0x2E7D47); }
      if (embed.footer) eb.setFooter({ text: embed.footer });
      if (embed.thumbnail) eb.setThumbnail(embed.thumbnail);
      if (embed.image) eb.setImage(embed.image);
      if (Array.isArray(embed.fields)) {
        for (const f of embed.fields) {
          if (f.name && f.value) eb.addFields(f);
        }
      }
      payload.embeds = [eb];
    }

    if (Array.isArray(buttons) && buttons.length > 0) {
      const row = new ActionRowBuilder();
      for (const [i, btn] of buttons.slice(0, 5).entries()) {
        const b = new ButtonBuilder()
          .setCustomId(btn.id || `btn_${Date.now().toString(36)}_${i}`)
          .setLabel(btn.label || 'Button')
          .setStyle(btn.style === 'primary' ? ButtonStyle.Primary : (btn.style === 'danger' ? ButtonStyle.Danger : ButtonStyle.Secondary));
        if (btn.emoji) b.setEmoji(btn.emoji);
        row.addComponents(b);
      }
      payload.components = [row];
    }

    const sent = await channel.send(payload);
    res.json({ ok: true, messageId: sent.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// -----------------------------------------------------------------------------
// 3. Knowledge Base Endpoints
// -----------------------------------------------------------------------------

app.get('/api/kb', requireAuth, (req, res) => {
  const docs = db.getAllKnowledgeDocs(2000);
  const last = db.kvGet('docs_sync_last');
  res.json({ ok: true, count: docs.length, sections: docs, lastSync: last });
});

app.post('/api/kb', requireAuth, (req, res) => {
  res.status(410).json({ error: 'The knowledge base now comes from the official docs (llms-full.txt). Use POST /api/docs/sync to refresh it, or edit data/perch_facts.json via /api/facts.' });
});

app.post('/api/kb/test-search', requireAuth, async (req, res) => {
  const { query, limit } = req.body || {};
  res.json(await tools.runTool('search_docs', { query, limit: limit || 5 }));
});

app.post('/api/docs/sync', requireAuth, async (req, res) => {
  try {
    const { syncOfficialDocs } = require('../services/docsSync');
    res.json(await syncOfficialDocs({ includeCards: true }));
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/facts', requireAuth, (req, res) => {
  const { getFacts } = require('../knowledge/facts');
  res.json({ ok: true, facts: getFacts() });
});

app.post('/api/facts', requireAuth, (req, res) => {
  try {
    const { saveFacts } = require('../knowledge/facts');
    const next = req.body?.facts;
    if (!next || typeof next !== 'object' || !next.plans) return res.status(400).json({ error: 'facts object with plans is required' });
    res.json({ ok: true, facts: saveFacts(next) });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/xposts', requireAuth, (req, res) => {
  const { title, content, url, date } = req.body || {};
  if (!title || !content) return res.status(400).json({ error: 'title and content are required' });
  const { addXPost } = require('../services/announcements');
  res.json({ ok: true, post: addXPost({ title: String(title).slice(0, 200), content: String(content).slice(0, 3000), url, date }) });
});

// -----------------------------------------------------------------------------
// 4. Configuration Endpoints
// -----------------------------------------------------------------------------

app.get('/api/config', requireAuth, (req, res) => {
  res.json(config.publicConfig());
});

app.post('/api/config', requireAuth, (req, res) => {
  const updates = req.body;
  if (!updates || typeof updates !== 'object') {
    return res.status(400).json({ error: 'Invalid updates body' });
  }
  const check = configGuard.validateUpdate(updates);
  if (!check.ok) return res.status(400).json({ ok: false, error: check.error });

  config.saveConfig(updates);
  res.json({ ok: true, config: config.publicConfig() });
});

// The Settings tab: every setting with its current value, and saves checked against the same schema.
app.get('/api/settings', requireAuth, (req, res) => res.json({ ok: true, groups: configGuard.settingsView() }));

app.post('/api/settings', requireAuth, (req, res) => {
  const r = configGuard.settingsUpdate(req.body?.values);
  if (!r.ok) return res.status(400).json({ ok: false, error: r.error });
  config.saveConfig(r.update);
  res.json({ ok: true, restart: r.restart, message: r.restart ? 'Saved. Some of these take effect after a restart.' : 'Saved. Takes effect now.' });
});

// Preview the welcome message in the (private) mod-log channel, with PerchBot standing in for the new member.
app.post('/api/welcome/test', requireAuth, async (req, res) => {
  const client = botClient.getClient();
  if (!client || !client.isReady()) return res.status(503).json({ ok: false, error: 'Discord bot is currently offline.' });
  const logId = require('../bot/modLog').logChannelId();
  if (!logId) return res.status(400).json({ ok: false, error: 'Set the mod-log channel first.' });
  try {
    const welcome = require('../bot/welcome');
    const channel = await client.channels.fetch(logId);
    const guild = channel.guild;
    const me = guild.members.me || await guild.members.fetchMe();
    const template = typeof req.body?.message === 'string' && req.body.message.trim() ? req.body.message : config.welcome?.message;
    const content = welcome.render(template, me, client.user.id);
    await channel.send({ content: `-# Welcome message test (PerchBot stands in for the new member):\n${content}`.slice(0, 2000), allowedMentions: { parse: [] } });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: `Could not send the test: ${err.message}` });
  }
});

// -----------------------------------------------------------------------------
// 5. Moderation & AutoMod Endpoints
// -----------------------------------------------------------------------------

app.get('/api/moderation', requireAuth, (req, res) => {
  res.json({
    automod: config.automod,
    honeypot: config.honeypot
  });
});

app.post('/api/moderation', requireAuth, (req, res) => {
  const { automod: newAutoMod, honeypot: newHoneypot } = req.body;
  const updates = {};
  if (newAutoMod) updates.automod = newAutoMod;
  if (newHoneypot) updates.honeypot = newHoneypot;
  const check = configGuard.validateUpdate(updates);
  if (!check.ok) return res.status(400).json({ ok: false, error: check.error });

  config.saveConfig(updates);
  res.json({ ok: true, message: 'Moderation rules updated.' });
});

app.post('/api/moderation/test', requireAuth, async (req, res) => {
  const message = String(req.body?.message || '');
  if (!message.trim()) return res.json({ violated: false, message: 'Empty message' });
  const automod = require('../bot/automod');
  const young = Boolean(req.body?.newAccount);
  const findings = automod.evaluateContent(message, { newAccount: young, newMember: young, accountDays: young ? 1 : 400 });
  if (!findings.length) return res.json({ violated: false });
  const f = findings[0];
  res.json({
    violated: true,
    rule: f.rule,
    label: automod.RULE_LABEL[f.rule] || f.rule,
    severity: f.severity,
    action: f.action === 'timeout' ? `timeout ${f.timeoutMinutes}m` : f.action,
    reason: `${f.reason}${f.signals?.length ? ` — ${f.signals.join(' · ')}` : ''}`,
    matched: f.signals?.[0] || '',
    also: findings.slice(1).map(x => x.rule)
  });
});

// -----------------------------------------------------------------------------
// 6. Roles & Setup Endpoints
// -----------------------------------------------------------------------------

app.get('/api/roles', requireAuth, (req, res) => {
  res.json(config.roles || {});
});

app.post('/api/roles/deploy', requireAuth, async (req, res) => {
  const client = botClient.getClient();
  if (!client || !client.isReady()) {
    return res.status(503).json({ error: 'Discord bot is offline' });
  }

  const { channelId } = req.body;
  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel || !channel.isTextBased()) {
    return res.status(404).json({ error: 'Target channel not found' });
  }

  try {
    await autorole.setupRoles(channel.guild);
    const panel = autorole.createRolePanel();
    await channel.send(panel);
  } catch (err) {
    // Express 4 doesn't catch rejected promises: answer here or the request hangs.
    return res.status(500).json({ error: `Discord refused it: ${String(err.message).slice(0, 200)}` });
  }

  res.json({ ok: true, message: 'Platform role panel deployed successfully!' });
});

// -----------------------------------------------------------------------------
// 7. Message Archive & SQLite Endpoints
// -----------------------------------------------------------------------------

app.get('/api/archive/search', requireAuth, (req, res) => {
  const query = req.query.q || '';
  const limit = parseInt(req.query.limit || '50', 10);
  const results = db.searchMessages(query, limit);
  res.json({ ok: true, count: results.length, results });
});

app.get('/api/archive/stats', requireAuth, (req, res) => {
  const stats = db.getStats();
  res.json(stats);
});

// -----------------------------------------------------------------------------
// 8. Tool Execution & AI Simulation Endpoints
// -----------------------------------------------------------------------------

app.post('/api/tools/execute', requireAuth, async (req, res) => {
  const { toolName, args } = req.body;
  if (!toolName) return res.status(400).json({ error: 'toolName is required' });

  const t0 = Date.now();
  try {
    const result = await tools.runTool(toolName, args || {});
    const dur = Date.now() - t0;
    db.recordToolExecution({
      toolName,
      args: args || {},
      result,
      durationMs: dur,
      status: result?.ok !== false ? 'success' : 'error'
    });
    res.json({ ok: true, toolName, result, durationMs: dur });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/ai/test', requireAuth, async (req, res) => {
  const { prompt } = req.body;
  if (!prompt) return res.status(400).json({ error: 'prompt is required' });

  const aiRouter = require('../ai/router');
  try {
    const response = await aiRouter.answerQuestion({
      prompt: String(prompt).slice(0, 4000),
      userId: 'dashboard-admin',
      authorName: 'Staff (dashboard)',
      channelId: 'dashboard-preview',
      trigger: 'dashboard'
    });
    const assetsDir = path.resolve(__dirname, '..', '..', 'public', 'assets');
    const imageUrls = (response.images || []).filter(p => typeof p === 'string').map(p => (p.startsWith(assetsDir) ? '/assets/' + path.relative(assetsDir, p).split(path.sep).join('/') : '/api/generated/' + path.basename(p)));
    res.json({ ok: true, ...response, images: undefined, imageUrls });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/tool-executions', requireAuth, (req, res) => {
  const limit = parseInt(req.query.limit || '40', 10);
  const items = db.getRecentToolExecutions(limit);
  res.json({ ok: true, items });
});

app.get('/api/events', requireAuth, (req, res) => {
  const limit = parseInt(req.query.limit || '40', 10);
  const events = db.getRecentBotEvents(limit);
  res.json({ ok: true, events });
});

// -----------------------------------------------------------------------------
// 8. Logs & Diagnostics Endpoints
// -----------------------------------------------------------------------------

app.get('/api/logs', requireAuth, (req, res) => {
  const { getLines } = require('../services/logBuffer');
  const limit = parseInt(req.query.limit || '200', 10);
  const items = getLines(limit, { level: req.query.level || null });
  res.json({ ok: true, items, logs: items.map(l => `[${l.ts}] ${l.level.toUpperCase().padEnd(5)} ${l.text}`) });
});

// Background re-index of channel history (all guilds).
app.post('/api/sync/chats', requireAuth, (req, res) => {
  const client = botClient.getClient();
  if (!client || !client.isReady()) return res.status(503).json({ ok: false, error: 'Bot is offline' });
  const { syncGuildChats } = require('../services/chatSync');
  syncGuildChats(client, { deep: Boolean(req.body?.deep) }).catch(err => console.error('[SYNC] Chat sync failed:', err.message));
  res.json({ ok: true, started: true });
});

// Generated images (tables/cards/AI images) for the dashboard preview.
app.get('/api/generated/:name', requireAuth, (req, res) => {
  const name = path.basename(String(req.params.name || ''));
  if (!/^[\w.-]+\.(png|jpe?g|webp)$/i.test(name)) return res.status(400).end();
  const file = path.join(config.DATA_DIR, 'generated', name);
  if (!fs.existsSync(file)) return res.status(404).end();
  res.sendFile(file);
});

// -----------------------------------------------------------------------------
// Advanced Dashboard APIs: Analytics, Knowledge Base, AutoMod, Playground
// -----------------------------------------------------------------------------

app.get('/api/analytics', requireAuth, (req, res) => {
  try {
    const analytics = db.getDashboardAnalytics();
    res.json({ ok: true, ...analytics });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/kb/search', requireAuth, (req, res) => {
  try {
    const query = req.query.q || '';
    const limit = parseInt(req.query.limit || '10', 10);
    const results = db.searchKnowledgeDocsFts(query, limit);
    res.json({ ok: true, count: results.length, results });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/kb/docs', requireAuth, (req, res) => {
  try {
    const limit = parseInt(req.query.limit || '100', 10);
    const docs = db.getAllKnowledgeDocs(limit);
    res.json({ ok: true, count: docs.length, docs });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/kb/sync', requireAuth, async (req, res) => {
  try {
    const { syncOfficialDocs } = require('../services/docsSync');
    const r = await syncOfficialDocs({ includeCards: false });
    res.json({ ok: r.ok, synced: r.sections, ...r });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/automod/logs', requireAuth, (req, res) => {
  try {
    const limit = parseInt(req.query.limit || '50', 10);
    const logs = db.getRecentAutoModLogs(limit);
    res.json({ ok: true, count: logs.length, logs });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/automod/toggle', requireAuth, (req, res) => {
  try {
    const { rule, enabled } = req.body || {};
    if (!config.automod) config.automod = {};
    // Only a rule the config really has (its own key holding a plain object): "__proto__" and friends
    // would otherwise write into every object in the process.
    const own = typeof rule === 'string' && !['__proto__', 'constructor', 'prototype'].includes(rule) && Object.hasOwn(config.automod, rule);
    const target = own ? config.automod[rule] : null;
    if (rule === 'master') {
      config.automod.enabled = Boolean(enabled);
    } else if (target && typeof target === 'object' && !Array.isArray(target)) {
      target.enabled = Boolean(enabled);
    } else {
      return res.status(400).json({ ok: false, error: 'Unknown AutoMod rule' });
    }
    config.saveConfig(config);
    res.json({ ok: true, automod: config.automod });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/announcements', requireAuth, (req, res) => {
  try {
    const limit = parseInt(req.query.limit || '20', 10);
    const items = db.getRecentAnnouncements(limit);
    res.json({ ok: true, count: items.length, announcements: items });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/announcements/post', requireAuth, async (req, res) => {
  const client = botClient.getClient();
  if (!client || !client.isReady()) {
    return res.status(503).json({ error: 'Discord bot is currently offline.' });
  }

  const { channelId, title, content, imageUrl, source } = req.body;
  if (!channelId || !title || !content) {
    return res.status(400).json({ error: 'channelId, title, and content are required' });
  }

  try {
    const ch = await client.channels.fetch(channelId).catch(() => null);
    if (!ch || !ch.isTextBased()) {
      return res.status(404).json({ error: 'Channel not found or not text-based' });
    }

    const { splitMessage } = require('../bot/formatter');
    const text = `## 📢 ${title}\n${content}${/^https:\/\//.test(imageUrl || '') ? `\n${imageUrl}` : ''}\n-# ${source || 'Perch AI'} · <https://www.perchai.app/announcements>`;
    let sent = null;
    for (const chunk of splitMessage(text)) {
      const m = await ch.send({ content: chunk, allowedMentions: { parse: [] } });
      if (!sent) sent = m;
    }

    // Record to SQLite
    db.recordAnnouncement({
      id: sent.id,
      source: source || 'Dashboard',
      title,
      content,
      imageUrl,
      postUrl: `https://discord.com/channels/${ch.guildId}/${ch.id}/${sent.id}`
    });

    res.json({ ok: true, messageId: sent.id });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/faqs', requireAuth, (req, res) => {
  try {
    const faqs = db.getFaqs();
    res.json({ ok: true, faqs });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/faqs', requireAuth, (req, res) => {
  try {
    const id = db.saveFaq(req.body);
    if (!id) return res.status(500).json({ ok: false, error: 'The FAQ was not saved.' });
    res.json({ ok: true, id });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete('/api/faqs/:id', requireAuth, (req, res) => {
  try {
    const success = db.deleteFaq(req.params.id);
    res.json({ ok: success });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/ai/playground', requireAuth, async (req, res) => {
  const { prompt, model, effort, conversationHistory } = req.body;
  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'Prompt is required' });
  }

  const aiRouter = require('../ai/router');
  const t0 = Date.now();

  try {
    const result = await aiRouter.answerQuestion({
      prompt,
      userId: 'web-dashboard',
      channelId: 'web-console',
      conversationHistory: conversationHistory || []
    });

    res.json({
      ok: true,
      durationMs: Date.now() - t0,
      answer: result.answer,
      model: result.model,
      effort: result.effort,
      tools: result.tools,
      images: (result.images || []).filter(p => typeof p === 'string').map(p => `/api/generated/${path.basename(p)}`)
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/diagnostics', requireAuth, async (req, res) => {
  const client = botClient.getClient();
  const gemini = require('../ai/gemini');
  const s = gemini.settings();
  let discordReachable = false;
  try {
    const r = await fetch('https://discord.com/api/v10/gateway', { signal: AbortSignal.timeout(5000) });
    discordReachable = r.ok;
  } catch (e) { /* offline */ }

  let ai = { ok: false };
  if (req.query.ai !== '0') {
    const t0 = Date.now();
    try {
      // The same model order the bot uses (free models first when they lead), so this shows what really answers.
      const r = await gemini.generateWithFallback([config.ai.fastModel, ...(config.ai.fallbackModels || [])], { contents: [{ role: 'user', parts: [{ text: 'Reply with: ok' }] }], generationConfig: { maxOutputTokens: 256, thinkingConfig: { thinkingLevel: 'LOW' } } }, { timeoutMs: 30000, retries: 0 });
      ai = { ok: true, model: gemini.modelLabel(r.model), provider: gemini.providerOf(r.model), latencyMs: Date.now() - t0 };
    } catch (err) {
      ai = { ok: false, error: err.message.slice(0, 300), latencyMs: Date.now() - t0 };
    }
  }

  res.json({
    env: {
      DISCORD_TOKEN: process.env.DISCORD_TOKEN ? 'CONFIGURED' : 'MISSING',
      AI_API_KEY: s.apiKey ? 'CONFIGURED' : 'MISSING',
      GCP_PROJECT_ID: s.project || 'MISSING',
      GCP_LOCATION: s.location,
      NVIDIA_API_KEY: process.env.NVIDIA_API_KEY ? 'CONFIGURED' : 'not set',
      OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY ? 'CONFIGURED' : 'not set',
      AI_PRIMARY: gemini.primary(),
      DASHBOARD_PASSWORD: ({ dashboard: 'CHANGED IN DASHBOARD', env: 'CONFIGURED', none: 'WEAK/DEFAULT' })[dashboardAuth.source()]
    },
    models: { fast: config.ai.fastModel, deep: config.ai.deepModel, image: config.ai.imageModel },
    network: { discordGateway: discordReachable ? 'CONNECTED' : 'FAILED', vertexAi: ai.ok ? 'CONNECTED' : 'FAILED' },
    ai,
    // Free / OpenAI-compatible providers: today's use against their limits, and any cooldown.
    providers: gemini.slotStats().text.providers,
    gemini: gemini.slotStats().gemini,
    docsSync: db.kvGet('docs_sync_last'),
    botState: client && client.isReady() ? 'READY' : 'OFFLINE'
  });
});

// Read-only reports API + MCP for the Perch team's tools (access keys from Settings > API access).
// The links the API access page hands out (MCP, curl, the agent guide) point at the public API (PUBLIC_API_URL,
// api.perchaibot.com), not at the dashboard's own host.
require('./reportsApi').mount(app, { isAuthenticated, requireAuth, baseUrl: (req) => (process.env.PUBLIC_API_URL || config.dashboard?.publicUrl || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '') });

// JSON 404 for unknown API routes, and a last-resort error handler (no stack traces to clients).
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  console.error('[DASHBOARD] Unhandled error:', err.message);
  return res.status(err.status || 500).json({ error: err.type === 'entity.too.large' ? 'Payload too large' : 'Internal error' });
});

function startServer() {
  require('./publicApi').start();
  const server = app.listen(PORT, HOST, () => {
    console.log(`[DASHBOARD] Perch AI Dashboard listening on http://${HOST}:${PORT}`);
  });
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`[DASHBOARD] Port ${PORT} is in use. Set DASHBOARD_PORT to another port.`);
    } else {
      console.error('[DASHBOARD] Server error:', err.message);
    }
  });
  return server;
}

module.exports = {
  app,
  startServer,
  trustProxySetting
};
