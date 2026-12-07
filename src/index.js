'use strict';

require('dotenv').config();
require('./services/logBuffer').install();
// Prefer IPv4: avoids slow IPv6 attempts on hosts with partial IPv6 connectivity.
require('dns').setDefaultResultOrder('ipv4first');

const db = require('./db/sqlite');

console.log('──────────────────────────────────────────────');
console.log('  Perch AI · Discord bot & dashboard');
console.log('──────────────────────────────────────────────');

try {
  db.getDb();
  const s = db.getStats();
  console.log(`[DB] Ready (schema v${s.schemaVersion}, ${s.dbSizeFormatted}, ${s.knowledgeDocsCount} docs sections).`);
} catch (err) {
  console.error('[DB] Initialization failed:', err.message);
  process.exit(1);
}

// Make sure the knowledge base and mirrored X posts are loaded before anything answers.
require('./services/docsSync').ensureKnowledgeBase();
require('./services/announcements').seedInitialAnnouncements();

const { startServer } = require('./web/server');
const { startBot, stopBot } = require('./bot/client');

const webServer = startServer();
startBot();

let shuttingDown = false;
function shutdown(signal, code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n[${signal}] Shutting down...`);
  try { stopBot(); } catch (e) { /* ignore */ }
  let closed = false;
  const done = () => {
    if (closed) return;
    closed = true;
    try { db.close(); } catch (e) { /* ignore */ }
    process.exit(code);
  };
  // Both listeners (the dashboard and the public API/MCP) stop taking requests before SQLite closes:
  // a request in flight must not meet a closed database.
  let open = webServer ? 2 : 1;
  const one = () => { open -= 1; if (open <= 0) done(); };
  require('./web/publicApi').stop(one);
  if (webServer) { webServer.close(one); webServer.closeIdleConnections?.(); }
  setTimeout(done, 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  console.error('[PROCESS] Unhandled promise rejection:', reason instanceof Error ? reason.stack : reason);
});
// After an uncaught exception Node's state can't be trusted (timers, listeners, half-done writes): stop
// cleanly and let Docker (restart: unless-stopped) start a fresh copy.
process.on('uncaughtException', (err) => {
  console.error('[PROCESS] Uncaught exception, restarting:', err.stack || err.message);
  shutdown('uncaughtException', 1);
});
