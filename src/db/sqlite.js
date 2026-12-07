'use strict';

/**
 * SQLite storage (node:sqlite) for PerchBot.
 *
 * Design notes
 * - Versioned migrations in `schema_migrations`; each runs once, in a transaction.
 * - Every FTS5 index is an *external-content* table kept in sync by triggers, so
 *   rows can never be duplicated or orphaned (the old build re-inserted the whole
 *   knowledge base into FTS on every start: 89 copies per doc, 41 MB database).
 * - Writes use UPSERT (ON CONFLICT DO UPDATE) so update triggers fire correctly.
 * - Search uses bm25 ranking with a diacritic-insensitive tokenizer, so
 *   "configuración" matches "configuracion" and Spanish questions work.
 */

const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const config = require('../config');

const DATA_DIR = config.DATA_DIR || path.resolve(__dirname, '..', '..', 'data');
const DB_PATH = process.env.DB_PATH ? path.resolve(process.env.DB_PATH) : path.join(DATA_DIR, 'perch.db');
const COMPETITORS_PATH = path.join(DATA_DIR, 'competitors.json');

let db = null;
const stmtCache = new Map();

function newId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function stmt(sql) {
  let s = stmtCache.get(sql);
  if (!s) {
    s = getDb().prepare(sql);
    stmtCache.set(sql, s);
  }
  return s;
}

function tx(fn) {
  const database = getDb();
  database.exec('BEGIN IMMEDIATE;');
  try {
    const out = fn(database);
    database.exec('COMMIT;');
    return out;
  } catch (err) {
    try { database.exec('ROLLBACK;'); } catch (e) { /* ignore */ }
    throw err;
  }
}

function json(v) {
  if (v === undefined || v === null) return null;
  return typeof v === 'string' ? v : JSON.stringify(v);
}

// -----------------------------------------------------------------------------
// Schema & migrations
// -----------------------------------------------------------------------------

const TOKENIZER = "tokenize = 'unicode61 remove_diacritics 2'";

function ftsTriggers(table, fts, cols) {
  const colList = cols.join(', ');
  const newVals = cols.map(c => `new.${c}`).join(', ');
  const oldVals = cols.map(c => `old.${c}`).join(', ');
  return `
    DROP TRIGGER IF EXISTS ${table}_ai;
    DROP TRIGGER IF EXISTS ${table}_ad;
    DROP TRIGGER IF EXISTS ${table}_au;
    CREATE TRIGGER ${table}_ai AFTER INSERT ON ${table} BEGIN
      INSERT INTO ${fts}(rowid, ${colList}) VALUES (new.rowid, ${newVals});
    END;
    CREATE TRIGGER ${table}_ad AFTER DELETE ON ${table} BEGIN
      INSERT INTO ${fts}(${fts}, rowid, ${colList}) VALUES ('delete', old.rowid, ${oldVals});
    END;
    CREATE TRIGGER ${table}_au AFTER UPDATE ON ${table} BEGIN
      INSERT INTO ${fts}(${fts}, rowid, ${colList}) VALUES ('delete', old.rowid, ${oldVals});
      INSERT INTO ${fts}(rowid, ${colList}) VALUES (new.rowid, ${newVals});
    END;
  `;
}

function columnExists(database, table, column) {
  return database.prepare(`PRAGMA table_info(${table})`).all().some(c => c.name === column);
}

function addColumn(database, table, column, type) {
  if (!columnExists(database, table, column)) {
    database.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type};`);
  }
}

const MIGRATIONS = [
  {
    version: 1,
    name: 'base tables',
    up(database) {
      database.exec(`
        CREATE TABLE IF NOT EXISTS messages (
          id TEXT PRIMARY KEY, channel_id TEXT NOT NULL, guild_id TEXT, author_id TEXT NOT NULL,
          author_tag TEXT, content TEXT, created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS attachments (
          id TEXT PRIMARY KEY, message_id TEXT NOT NULL, filename TEXT NOT NULL, url TEXT NOT NULL,
          size INTEGER, content_type TEXT
        );
        CREATE TABLE IF NOT EXISTS ai_answers (
          id TEXT PRIMARY KEY, user_id TEXT NOT NULL, channel_id TEXT NOT NULL, query TEXT NOT NULL,
          answer TEXT NOT NULL, effort TEXT, provider TEXT, model TEXT, tokens_used INTEGER, created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS mod_actions (
          id TEXT PRIMARY KEY, user_id TEXT NOT NULL, moderator_id TEXT NOT NULL, action TEXT NOT NULL,
          reason TEXT, details TEXT, created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS tool_executions (
          id TEXT PRIMARY KEY, answer_id TEXT, tool_name TEXT NOT NULL, args TEXT, result TEXT,
          duration_ms INTEGER, status TEXT, created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS bot_events (
          id TEXT PRIMARY KEY, type TEXT NOT NULL, user_id TEXT, channel_id TEXT, title TEXT,
          details TEXT, created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS announcements (
          id TEXT PRIMARY KEY, source TEXT NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL,
          image_url TEXT, author TEXT, post_url TEXT, created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS knowledge_docs (
          id TEXT PRIMARY KEY, title TEXT NOT NULL, category TEXT, content TEXT NOT NULL, snippet TEXT,
          word_count INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS automod_logs (
          id TEXT PRIMARY KEY, user_id TEXT NOT NULL, user_tag TEXT, channel_id TEXT, rule TEXT NOT NULL,
          action TEXT NOT NULL, message_snippet TEXT, reason TEXT, created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS user_warnings (
          id TEXT PRIMARY KEY, user_id TEXT NOT NULL, guild_id TEXT, reason TEXT, moderator_id TEXT NOT NULL,
          active INTEGER DEFAULT 1, created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS reaction_roles (
          id TEXT PRIMARY KEY, message_id TEXT NOT NULL, channel_id TEXT NOT NULL, emoji TEXT NOT NULL,
          role_id TEXT NOT NULL, role_name TEXT
        );
        CREATE TABLE IF NOT EXISTS faq_items (
          id TEXT PRIMARY KEY, question TEXT NOT NULL, answer TEXT NOT NULL, category TEXT, tags TEXT,
          views INTEGER DEFAULT 0, created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS tool_comparisons (
          id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, pricing_model TEXT NOT NULL,
          plans TEXT NOT NULL, key_features TEXT NOT NULL, strengths TEXT NOT NULL, limitations TEXT NOT NULL,
          comparison_vs_perch TEXT NOT NULL, metadata TEXT, updated_at INTEGER NOT NULL
        );
      `);
    }
  },
  {
    version: 2,
    name: 'external-content FTS with triggers, richer telemetry, indexes',
    up(database) {
      // New columns
      addColumn(database, 'knowledge_docs', 'page', 'TEXT');
      addColumn(database, 'knowledge_docs', 'url', 'TEXT');
      addColumn(database, 'knowledge_docs', 'source', "TEXT DEFAULT 'official'");
      addColumn(database, 'ai_answers', 'duration_ms', 'INTEGER');
      addColumn(database, 'ai_answers', 'tools', 'TEXT');
      addColumn(database, 'ai_answers', 'tokens_in', 'INTEGER');
      addColumn(database, 'ai_answers', 'tokens_out', 'INTEGER');
      addColumn(database, 'ai_answers', 'status', "TEXT DEFAULT 'ok'");
      addColumn(database, 'ai_answers', 'intent', 'TEXT');
      addColumn(database, 'ai_answers', 'language', 'TEXT');
      addColumn(database, 'announcements', 'tags', 'TEXT');

      // Data clean-up must happen BEFORE the triggers exist: a trigger 'delete' against an
      // empty external-content index corrupts it.
      // - The old knowledge rows came from an outdated hand-written KB; the official sync repopulates.
      // - Old test runs wrote synthetic answers into the real DB.
      database.exec(`
        DELETE FROM knowledge_docs;
        DELETE FROM ai_answers WHERE user_id IN ('system', 'test', 'unknown') AND channel_id IN ('active', '', 'test');
      `);

      // Drop the old standalone (duplicated) FTS tables and rebuild as external content.
      database.exec(`
        DROP TABLE IF EXISTS messages_fts;
        DROP TABLE IF EXISTS announcements_fts;
        DROP TABLE IF EXISTS knowledge_docs_fts;
        DROP TABLE IF EXISTS tool_comparisons_fts;

        CREATE VIRTUAL TABLE messages_fts USING fts5(
          content, author_tag, content='messages', content_rowid='rowid', ${TOKENIZER}
        );
        CREATE VIRTUAL TABLE announcements_fts USING fts5(
          title, content, source, content='announcements', content_rowid='rowid', ${TOKENIZER}
        );
        CREATE VIRTUAL TABLE knowledge_docs_fts USING fts5(
          title, page, content, content='knowledge_docs', content_rowid='rowid', ${TOKENIZER}
        );
        CREATE VIRTUAL TABLE tool_comparisons_fts USING fts5(
          name, category, plans, key_features, comparison_vs_perch,
          content='tool_comparisons', content_rowid='rowid', ${TOKENIZER}
        );
      `);
      database.exec(ftsTriggers('messages', 'messages_fts', ['content', 'author_tag']));
      database.exec(ftsTriggers('announcements', 'announcements_fts', ['title', 'content', 'source']));
      database.exec(ftsTriggers('knowledge_docs', 'knowledge_docs_fts', ['title', 'page', 'content']));
      database.exec(ftsTriggers('tool_comparisons', 'tool_comparisons_fts', ['name', 'category', 'plans', 'key_features', 'comparison_vs_perch']));

      database.exec(`
        INSERT INTO messages_fts(messages_fts) VALUES ('rebuild');
        INSERT INTO announcements_fts(announcements_fts) VALUES ('rebuild');
        INSERT INTO knowledge_docs_fts(knowledge_docs_fts) VALUES ('rebuild');
        INSERT INTO tool_comparisons_fts(tool_comparisons_fts) VALUES ('rebuild');

        CREATE INDEX IF NOT EXISTS idx_messages_created ON messages(created_at);
        CREATE INDEX IF NOT EXISTS idx_messages_channel_created ON messages(channel_id, created_at);
        CREATE INDEX IF NOT EXISTS idx_attachments_message ON attachments(message_id);
        CREATE INDEX IF NOT EXISTS idx_ai_answers_created ON ai_answers(created_at);
        CREATE INDEX IF NOT EXISTS idx_ai_answers_model ON ai_answers(model);
        CREATE INDEX IF NOT EXISTS idx_tool_exec_created ON tool_executions(created_at);
        CREATE INDEX IF NOT EXISTS idx_tool_exec_answer ON tool_executions(answer_id);
        CREATE INDEX IF NOT EXISTS idx_bot_events_created ON bot_events(created_at);
        CREATE INDEX IF NOT EXISTS idx_mod_actions_created ON mod_actions(created_at);
        CREATE INDEX IF NOT EXISTS idx_automod_logs_created ON automod_logs(created_at);
        CREATE INDEX IF NOT EXISTS idx_user_warnings_user ON user_warnings(user_id, active, created_at);
        CREATE INDEX IF NOT EXISTS idx_announcements_created ON announcements(created_at);
        CREATE INDEX IF NOT EXISTS idx_tool_comp_updated ON tool_comparisons(updated_at);
      `);
    },
    vacuum: true
  },
  {
    version: 3,
    name: 'forum triage reports',
    up(database) {
      database.exec(`
        CREATE TABLE IF NOT EXISTS forum_reports (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          thread_id TEXT NOT NULL UNIQUE,
          forum_id TEXT,
          guild_id TEXT,
          author_id TEXT,
          author_name TEXT,
          title TEXT NOT NULL,
          content TEXT,
          category TEXT,
          severity TEXT,
          area TEXT,
          summary TEXT,
          verdict TEXT,
          analysis TEXT,
          status TEXT DEFAULT 'open',
          triage_channel_id TEXT,
          triage_message_id TEXT,
          ack_message_id TEXT,
          updates_count INTEGER DEFAULT 0,
          model TEXT,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_forum_reports_created ON forum_reports(created_at);
        CREATE INDEX IF NOT EXISTS idx_forum_reports_status ON forum_reports(status, category);
        CREATE VIRTUAL TABLE IF NOT EXISTS forum_reports_fts USING fts5(
          title, content, summary, content='forum_reports', content_rowid='id', ${TOKENIZER}
        );
      `);
      database.exec(ftsTriggers('forum_reports', 'forum_reports_fts', ['title', 'content', 'summary']));
    }
  },
  {
    version: 4,
    name: 'AutoMod cases (numbered, with DM, appeal and log message)',
    up(database) {
      for (const [col, type] of [
        ['case_no', 'INTEGER'], ['guild_id', 'TEXT'], ['message_id', 'TEXT'], ['severity', 'TEXT'],
        ['duration_minutes', 'INTEGER'], ['signals', 'TEXT'], ['warning_id', 'TEXT'], ['outcome', 'TEXT'],
        ['dm_status', 'TEXT'], ['appeal_status', 'TEXT'], ['status', "TEXT DEFAULT 'active'"],
        ['log_channel_id', 'TEXT'], ['log_message_id', 'TEXT'], ['updated_at', 'INTEGER']
      ]) addColumn(database, 'automod_logs', col, type);
      // Number the incidents logged so far in order.
      const rows = database.prepare('SELECT id FROM automod_logs ORDER BY created_at ASC, id ASC').all();
      const set = database.prepare('UPDATE automod_logs SET case_no = ? WHERE id = ?');
      rows.forEach((r, i) => set.run(i + 1, r.id));
      database.exec(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_automod_logs_case ON automod_logs(case_no);
        CREATE INDEX IF NOT EXISTS idx_automod_logs_user ON automod_logs(user_id, created_at);
      `);
    }
  },
  {
    version: 5,
    name: 'answer feedback (👍/👎) and member profiles',
    up(database) {
      database.exec(`
        CREATE TABLE IF NOT EXISTS answer_feedback (
          message_id TEXT PRIMARY KEY, answer_id TEXT, channel_id TEXT, guild_id TEXT, user_id TEXT,
          up INTEGER DEFAULT 0, down INTEGER DEFAULT 0, removed INTEGER DEFAULT 0,
          created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_answer_feedback_created ON answer_feedback(created_at);
        CREATE TABLE IF NOT EXISTS member_profiles (
          user_id TEXT PRIMARY KEY, guild_id TEXT, name TEXT, summary TEXT, messages_seen INTEGER DEFAULT 0,
          last_message_at INTEGER, opted_out INTEGER DEFAULT 0, updated_at INTEGER NOT NULL
        );
      `);
    }
  },
  {
    version: 6,
    name: 'indexes for the per-member and per-source lookups',
    up(database) {
      // Every answer reads the member's recent exchanges (ai_answers by user) and the member memory and
      // the founder's news read messages by author: without these they scan the whole table, which
      // grows with the server. knowledge_docs by source runs on every docs sync.
      database.exec(`
        CREATE INDEX IF NOT EXISTS idx_messages_author_created ON messages(author_id, created_at);
        CREATE INDEX IF NOT EXISTS idx_ai_answers_user_created ON ai_answers(user_id, created_at);
        CREATE INDEX IF NOT EXISTS idx_forum_reports_status_created ON forum_reports(status, created_at);
        CREATE INDEX IF NOT EXISTS idx_knowledge_docs_source ON knowledge_docs(source);
      `);
      database.exec('ANALYZE;');
    }
  },
  {
    version: 7,
    name: 'member profiles only for members who ask (opt-in)',
    up(database) {
      addColumn(database, 'member_profiles', 'opted_in', 'INTEGER DEFAULT 0');
      // Profiles were learned without asking until now: none is kept, members opt in with "remember me".
      database.exec('DELETE FROM member_profiles;');
    }
  },
  {
    version: 8,
    name: 'implicit feedback: the asker replying "thanks, that worked" or "that is wrong"',
    up(database) {
      // +1 / -1 from the asker's own reply to an answer (src/services/feedback.js).
      addColumn(database, 'answer_feedback', 'implicit', 'INTEGER DEFAULT 0');
    }
  },
  {
    version: 9,
    name: 'forum_reports.status_changed_at: when the status really changed, not any edit',
    up(database) {
      addColumn(database, 'forum_reports', 'status_changed_at', 'INTEGER');
      // What is already there: the best known time is the last edit.
      database.exec('UPDATE forum_reports SET status_changed_at = updated_at WHERE status_changed_at IS NULL');
    }
  }
];

function runMigrations(database) {
  database.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY, name TEXT, applied_at INTEGER NOT NULL
  );`);
  const applied = new Set(database.prepare('SELECT version FROM schema_migrations').all().map(r => r.version));
  let needVacuum = false;
  for (const m of MIGRATIONS) {
    if (applied.has(m.version)) continue;
    database.exec('BEGIN IMMEDIATE;');
    try {
      m.up(database);
      database.prepare('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)')
        .run(m.version, m.name, Date.now());
      database.exec('COMMIT;');
      console.log(`[DB] Applied migration v${m.version}: ${m.name}`);
      if (m.vacuum) needVacuum = true;
    } catch (err) {
      try { database.exec('ROLLBACK;'); } catch (e) { /* ignore */ }
      throw new Error(`Migration v${m.version} failed: ${err.message}`);
    }
  }
  if (needVacuum) {
    try {
      database.exec('VACUUM;');
      database.exec('PRAGMA wal_checkpoint(TRUNCATE);');
      console.log('[DB] VACUUM complete (space reclaimed).');
    } catch (e) {
      console.warn('[DB] VACUUM skipped:', e.message);
    }
  }
}

function getDb() {
  if (db) return db;
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const database = new DatabaseSync(DB_PATH);
  try {
    database.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA temp_store = MEMORY;
      PRAGMA cache_size = -32000;
      PRAGMA foreign_keys = ON;
      PRAGMA busy_timeout = 5000;
      PRAGMA journal_size_limit = 8388608;
    `);
    runMigrations(database);
  } catch (err) {
    try { database.close(); } catch (e) { /* ignore */ }
    throw err;
  }
  db = database;
  seedToolComparisons();
  return db;
}

function close() {
  if (db) {
    try { db.close(); } catch (e) { /* ignore */ }
    db = null;
    stmtCache.clear();
  }
}

// -----------------------------------------------------------------------------
// Full-text query building
// -----------------------------------------------------------------------------

const STOPWORDS = new Set([
  // English
  'a', 'an', 'the', 'and', 'or', 'but', 'is', 'are', 'was', 'were', 'be', 'been', 'do', 'does', 'did', 'have', 'has',
  'i', 'me', 'my', 'you', 'your', 'it', 'its', 'we', 'our', 'they', 'this', 'that', 'these', 'those', 'there',
  'what', 'which', 'who', 'how', 'why', 'when', 'where', 'can', 'could', 'should', 'would', 'will', 'to', 'of',
  'in', 'on', 'for', 'with', 'about', 'from', 'at', 'by', 'as', 'if', 'so', 'not', 'any', 'all', 'some', 'get',
  'use', 'using', 'please', 'tell', 'know', 'want', 'need', 'hey', 'hi', 'hello', 'thanks',
  // Spanish
  'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'y', 'o', 'pero', 'es', 'son', 'era', 'ser', 'estar',
  'de', 'del', 'en', 'con', 'por', 'para', 'que', 'qué', 'como', 'cómo', 'cual', 'cuál', 'cuando', 'donde', 'dónde',
  'quien', 'mi', 'mis', 'tu', 'tus', 'su', 'sus', 'yo', 'me', 'te', 'se', 'lo', 'le', 'les', 'al', 'hay', 'esto',
  'eso', 'este', 'esta', 'puedo', 'puede', 'quiero', 'tengo', 'hola', 'gracias', 'favor', 'muy', 'mas', 'más',
  // Brand words (present in every doc, useless for ranking)
  'perch', 'perchai', 'ai'
]);

// The official docs are in English; expand common Spanish words so Spanish questions still hit.
const ES_EN = {
  precio: 'price pricing', precios: 'price pricing', cuesta: 'price cost', cuanto: 'price', coste: 'cost', costo: 'cost',
  gratis: 'free starter', gratuito: 'free starter', plan: 'plan', planes: 'plans pricing', suscripcion: 'subscription billing',
  pago: 'payment billing', pagar: 'payment billing', factura: 'billing', cancelar: 'cancel billing', reembolso: 'refund billing',
  limite: 'limit limits', limites: 'limits', limitaciones: 'limits', uso: 'usage', consumo: 'usage', tokens: 'tokens',
  instalar: 'install', instalo: 'install', instalacion: 'install', descargar: 'download desktop', descargo: 'download',
  iniciar: 'login sign', sesion: 'login sign', entrar: 'login', cuenta: 'account', clave: 'key', claves: 'keys',
  propia: 'own byok', error: 'error troubleshooting', fallo: 'error troubleshooting', falla: 'error troubleshooting',
  funciona: 'working troubleshooting', dañada: 'damaged quarantine gatekeeper', danada: 'damaged quarantine gatekeeper',
  roto: 'broken', lento: 'slow', modelo: 'model', modelos: 'models', contexto: 'context', memoria: 'memory',
  agentes: 'agents', agente: 'agent', nube: 'cloud', remoto: 'remote', movil: 'mobile phone', telefono: 'phone mobile',
  voz: 'voice dictation', dictado: 'dictation', imagen: 'image vision', imagenes: 'images vision', captura: 'screenshot',
  archivo: 'file', archivos: 'files', carpeta: 'folder', permisos: 'permission permissions', permiso: 'permission',
  seguridad: 'security', privacidad: 'privacy data', datos: 'data', citas: 'citations', fuentes: 'sources citations',
  atribucion: 'attribution', desactivar: 'disable turn off', quitar: 'disable remove', comandos: 'commands slash',
  comando: 'command', rutinas: 'routines', terminal: 'terminal cli', escritorio: 'desktop', navegador: 'browser',
  pase: 'pass', ilimitado: 'unlimited', promocion: 'promotion', promociones: 'promotions', nuevo: 'new',
  novedades: 'announcements new', comparar: 'compare', diferencia: 'difference', mejor: 'best',
  // Desktop app screens (data/perch_app_ui.md)
  ajustes: 'settings', configuracion: 'settings', preferencias: 'settings', conectores: 'connectors connections',
  conector: 'connector connections', conexiones: 'connections', pestaña: 'tab', pestana: 'tab', boton: 'button',
  menu: 'menu', barra: 'bar sidebar', lateral: 'sidebar panel', panel: 'panel', cambiar: 'change switch',
  tema: 'theme', oscuro: 'dark theme', idioma: 'language', notificaciones: 'notifications', facturacion: 'billing',
  esfuerzo: 'effort', modo: 'mode', modos: 'modes'
};

function expandTerms(terms) {
  const out = [];
  for (const t of terms) {
    out.push(t);
    const plain = t.normalize('NFD').replace(/[̀-ͯ]/g, '');
    const exp = ES_EN[t] || ES_EN[plain];
    if (exp) out.push(...exp.split(' '));
  }
  return out;
}

/** Turn free text into a safe FTS5 MATCH expression ("tok"* OR "tok"* ...). */
function buildFtsQuery(text, { maxTerms = 14, expand = true } = {}) {
  if (!text || typeof text !== 'string') return '';
  let terms = text
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}.\-\s]/gu, ' ')
    .split(/\s+/)
    .map(t => t.replace(/^[.\-]+|[.\-]+$/g, ''))
    .filter(t => t.length > 1 && !STOPWORDS.has(t));
  if (expand) terms = expandTerms(terms);
  const unique = [...new Set(terms)].slice(0, maxTerms);
  return unique.map(t => `"${t.replace(/"/g, '')}"${t.length >= 4 ? '*' : ''}`).join(' OR ');
}

// -----------------------------------------------------------------------------
// Messages archive
// -----------------------------------------------------------------------------

function isMessageArchived(id) {
  if (!id) return false;
  try {
    return Boolean(stmt('SELECT 1 FROM messages WHERE id = ?').get(String(id)));
  } catch (e) {
    return false;
  }
}

// Keys, passwords, card numbers and IBANs are never stored, whatever table (linkSafety.redactSecrets).
const scrub = (v) => { try { return require('../services/linkSafety').redactSecrets(v); } catch (e) { return v; } };
/** The same through every string in an object or array (a model's analysis can quote what it read). */
const scrubDeep = (v, depth = 0) => {
  if (typeof v === 'string') return scrub(v);
  if (!v || typeof v !== 'object' || depth > 8) return v;
  if (Array.isArray(v)) return v.map(x => scrubDeep(x, depth + 1));
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, scrubDeep(x, depth + 1)]));
};

function archiveMessage(msg) {
  try {
    if (!msg?.id) return false;
    // Private help threads (account and billing, services/privateHelp.js) are never archived.
    const priv = config.helpForum?.privacy?.channelId;
    if (priv && (msg.channel?.parentId === priv || msg.channelId === priv || msg.channel?.id === priv)) return false;
    // Older than the retention window: housekeeping would delete it again right away.
    const retentionDays = days(config.retention?.messagesDays, 90);
    if (msg.createdTimestamp && msg.createdTimestamp < Date.now() - retentionDays * 86400000) return false;
    getDb();
    let exists = false;
    tx(() => {
      const res = stmt(`
        INSERT INTO messages (id, channel_id, guild_id, author_id, author_tag, content, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO NOTHING
      `).run(
        String(msg.id),
        String(msg.channelId || msg.channel?.id || ''),
        String(msg.guildId || ''),
        String(msg.author?.id || msg.authorId || 'unknown'),
        msg.author?.tag || msg.author?.username || msg.authorTag || 'User',
        scrub(msg.content || ''),
        msg.createdTimestamp || Date.now()
      );
      exists = res.changes === 0;
      if (msg.attachments && msg.attachments.size > 0) {
        const ins = stmt(`
          INSERT INTO attachments (id, message_id, filename, url, size, content_type)
          VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING
        `);
        for (const [, att] of msg.attachments) {
          ins.run(String(att.id), String(msg.id), att.name || 'attachment', att.url, att.size || 0, att.contentType || '');
        }
      }
    });
    if (exists) return false;
    return true;
  } catch (err) {
    console.error('[DB] Failed to archive message:', err.message);
    return false;
  }
}

function updateArchivedMessage(msg) {
  try {
    if (!msg?.id || typeof msg.content !== 'string') return false;
    let changed = false;
    tx(() => {
      changed = stmt('UPDATE messages SET content = ? WHERE id = ?').run(scrub(msg.content), String(msg.id)).changes > 0;
      // An edit can add or remove files: mirror the collection. A partial message carries no attachments info: leave them alone.
      if (msg.attachments && typeof msg.attachments.keys === 'function') {
        const ids = [...msg.attachments.keys()].map(String);
        const kept = ids.length ? `(${ids.map(() => '?').join(',')})` : "('')";
        stmt(`DELETE FROM attachments WHERE message_id = ? AND id NOT IN ${kept}`).run(String(msg.id), ...ids);
        const ins = stmt(`INSERT INTO attachments (id, message_id, filename, url, size, content_type) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING`);
        for (const [, att] of msg.attachments) {
          ins.run(String(att.id), String(msg.id), att.name || 'attachment', att.url, att.size || 0, att.contentType || '');
        }
      }
    });
    return changed;
  } catch (e) {
    return false;
  }
}

function deleteArchivedChannel(channelId) {
  try {
    const id = String(channelId);
    let n = 0;
    tx(() => {
      stmt('DELETE FROM attachments WHERE message_id IN (SELECT id FROM messages WHERE channel_id = ?)').run(id);
      n = stmt('DELETE FROM messages WHERE channel_id = ?').run(id).changes;
    });
    return n;
  } catch (e) {
    return 0;
  }
}

function deleteArchivedMessage(id) {
  try {
    stmt('DELETE FROM attachments WHERE message_id = ?').run(String(id));
    return stmt('DELETE FROM messages WHERE id = ?').run(String(id)).changes > 0;
  } catch (e) {
    return false;
  }
}

function searchMessages(query, limit = 50, { channelId = null } = {}) {
  getDb();
  const safeLimit = Math.max(1, Math.min(parseInt(limit, 10) || 50, 200));
  const fts = buildFtsQuery(query);
  try {
    if (!fts) {
      return channelId
        ? stmt('SELECT * FROM messages WHERE channel_id = ? ORDER BY created_at DESC LIMIT ?').all(channelId, safeLimit)
        : stmt('SELECT * FROM messages ORDER BY created_at DESC LIMIT ?').all(safeLimit);
    }
    const base = `
      SELECT m.*, bm25(messages_fts) AS rank FROM messages_fts f
      JOIN messages m ON m.rowid = f.rowid
      WHERE messages_fts MATCH ? ${channelId ? 'AND m.channel_id = ?' : ''}
      ORDER BY rank LIMIT ?`;
    return channelId ? stmt(base).all(fts, channelId, safeLimit) : stmt(base).all(fts, safeLimit);
  } catch (err) {
    const like = `%${String(query).slice(0, 100)}%`;
    return channelId
      ? stmt('SELECT * FROM messages WHERE (content LIKE ? OR author_tag LIKE ?) AND channel_id = ? ORDER BY created_at DESC LIMIT ?').all(like, like, channelId, safeLimit)
      : stmt('SELECT * FROM messages WHERE content LIKE ? OR author_tag LIKE ? ORDER BY created_at DESC LIMIT ?').all(like, like, safeLimit);
  }
}

/** How many messages of a channel the archive has. */
function countChannelMessages(channelId) {
  try { getDb(); return stmt('SELECT COUNT(*) AS n FROM messages WHERE channel_id = ?').get(String(channelId ?? '')).n; } catch (e) { return 0; }
}

/** The first `first` and the last `last` messages of a channel, oldest → newest, none twice (a thread's start and its latest). */
function channelMessageEnds(channelId, first = 5, last = 25) {
  try {
    getDb();
    const id = String(channelId ?? '');
    const head = first > 0 ? stmt('SELECT * FROM messages WHERE channel_id = ? ORDER BY created_at ASC, id ASC LIMIT ?').all(id, Math.floor(first)) : [];
    const tail = last > 0 ? stmt('SELECT * FROM messages WHERE channel_id = ? ORDER BY created_at DESC, id DESC LIMIT ?').all(id, Math.floor(last)).reverse() : [];
    const seen = new Set(head.map(m => m.id));
    return [...head, ...tail.filter(m => !seen.has(m.id))];
  } catch (err) {
    console.error('[DB] channelMessageEnds error:', err.message);
    return [];
  }
}

/** Most recent `limit` messages of a channel, returned oldest → newest. */
function getChannelMessages(channelId, limit = 50) {
  const safeLimit = Math.max(1, Math.min(parseInt(limit, 10) || 50, 200));
  const safeChannel = (typeof channelId === 'string' && channelId.trim()) ? channelId.trim() : null;
  try {
    const rows = safeChannel
      ? stmt('SELECT * FROM messages WHERE channel_id = ? ORDER BY created_at DESC LIMIT ?').all(safeChannel, safeLimit)
      : stmt('SELECT * FROM messages ORDER BY created_at DESC LIMIT ?').all(safeLimit);
    return rows.reverse();
  } catch (err) {
    console.error('[DB] getChannelMessages error:', err.message);
    return [];
  }
}

// -----------------------------------------------------------------------------
// Answer feedback and member profiles
// -----------------------------------------------------------------------------

/** The Discord message that carried an AI answer, so 👍/👎 on it can be counted. */
function recordAnswerMessage({ messageId, answerId, channelId, guildId, userId }) {
  if (!messageId) return false;
  try {
    getDb();
    stmt(`INSERT INTO answer_feedback (message_id, answer_id, channel_id, guild_id, user_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(message_id) DO NOTHING`)
      .run(String(messageId), String(answerId || ''), String(channelId || ''), String(guildId || ''), String(userId || ''), Date.now(), Date.now());
    return true;
  } catch (e) { return false; }
}

function getAnswerFeedback(messageId) {
  try { getDb(); return stmt('SELECT * FROM answer_feedback WHERE message_id = ?').get(String(messageId)) || null; } catch (e) { return null; }
}

function setAnswerFeedback(messageId, { up, down, removed, implicit }) {
  try {
    getDb();
    const r = stmt('SELECT * FROM answer_feedback WHERE message_id = ?').get(String(messageId));
    if (!r) return null;
    stmt('UPDATE answer_feedback SET up = ?, down = ?, removed = ?, implicit = ?, updated_at = ? WHERE message_id = ?')
      .run(up ?? r.up, down ?? r.down, removed ?? r.removed, implicit ?? r.implicit ?? 0, Date.now(), String(messageId));
    return { ...r, up: up ?? r.up, down: down ?? r.down, removed: removed ?? r.removed, implicit: implicit ?? r.implicit ?? 0 };
  } catch (e) { return null; }
}

/** The newest answer the bot gave this member in this channel, if it is recent. */
function lastAnswerTo(channelId, userId, withinMs = 30 * 60000) {
  try {
    getDb();
    return stmt('SELECT * FROM answer_feedback WHERE channel_id = ? AND user_id = ? AND created_at >= ? ORDER BY created_at DESC LIMIT 1')
      .get(String(channelId), String(userId), Date.now() - withinMs) || null;
  } catch (e) { return null; }
}

/** Answers since `since` with their question, answer and votes. */
function feedbackSince(since) {
  try {
    getDb();
    return stmt(`SELECT f.*, a.query, a.answer, a.model, a.intent, a.tools FROM answer_feedback f
      LEFT JOIN ai_answers a ON a.id = f.answer_id WHERE f.created_at >= ? ORDER BY f.created_at`).all(Number(since) || 0);
  } catch (e) { return []; }
}

function getMemberProfile(userId) {
  try { getDb(); return stmt('SELECT * FROM member_profiles WHERE user_id = ?').get(String(userId)) || null; } catch (e) { return null; }
}

function setMemberProfile(userId, fields) {
  try {
    getDb();
    const r = getMemberProfile(userId) || {};
    const v = { ...r, ...fields };
    stmt(`INSERT INTO member_profiles (user_id, guild_id, name, summary, messages_seen, last_message_at, opted_out, opted_in, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET guild_id = excluded.guild_id, name = excluded.name,
      summary = excluded.summary, messages_seen = excluded.messages_seen, last_message_at = excluded.last_message_at,
      opted_out = excluded.opted_out, opted_in = excluded.opted_in, updated_at = excluded.updated_at`)
      .run(String(userId), v.guild_id || '', v.name || '', v.summary || '', v.messages_seen || 0, v.last_message_at || null, v.opted_out ? 1 : 0, v.opted_in ? 1 : 0, Date.now());
    return getMemberProfile(userId);
  } catch (e) { return null; }
}

/**
 * Erasure of one member's rows, for an erasure request handled by the operator (scripts/erase_member.js)
 * — not for the "forget me" chat phrase, which only deletes the optional profile (privacy policy).
 * Deletes everything keyed by the member's user id except the records the privacy policy keeps for
 * their stated period (moderation: mod_actions, automod_logs, user_warnings). The member_profiles row
 * itself is stripped to the opt-out flag (no name, no summary) — only in the real run.
 * dryRun: the same keys with the number of rows that WOULD be deleted; nothing changes.
 */
function forgetMemberData(userId, { dryRun = false } = {}) {
  const id = String(userId);
  if (!id) return {};
  getDb();
  const count = (sql) => stmt(sql).get(id).n;
  if (dryRun) {
    return {
      toolExecutions: count('SELECT COUNT(*) n FROM tool_executions WHERE answer_id IN (SELECT id FROM ai_answers WHERE user_id = ?)'),
      answers: count('SELECT COUNT(*) n FROM ai_answers WHERE user_id = ?'),
      feedback: count('SELECT COUNT(*) n FROM answer_feedback WHERE user_id = ?'),
      events: count('SELECT COUNT(*) n FROM bot_events WHERE user_id = ?'),
      attachments: count('SELECT COUNT(*) n FROM attachments WHERE message_id IN (SELECT id FROM messages WHERE author_id = ?)'),
      messages: count('SELECT COUNT(*) n FROM messages WHERE author_id = ?'),
      surveys: count("SELECT COUNT(*) n FROM kv WHERE key LIKE 'survey:%' AND json_extract(value, '$.author') = ?"),
      reminders: (() => { const list = kvGet('reminders', []); return Array.isArray(list) ? list.filter(r => String(r.userId) === id).length : 0; })(),
      welcome: stmt("SELECT COUNT(*) n FROM kv WHERE key LIKE 'welcomed_%_' || ? OR key LIKE 'welcome_skip_%_' || ?").get(id, id).n,
      imageCaps: stmt("SELECT COUNT(*) n FROM kv WHERE key LIKE 'imggen:' || ? || ':%'").get(id).n,
      amaQuestions: (() => {
        let n = 0;
        for (const row of stmt("SELECT value FROM kv WHERE key LIKE 'ama_%'").all()) {
          try { const st = JSON.parse(row.value); n += (st?.questions || []).filter(q => String(q.by) === id).length; } catch (e) { /* skip */ }
        }
        return n;
      })(),
      amaVotes: (() => {
        let n = 0;
        for (const row of stmt("SELECT value FROM kv WHERE key LIKE 'ama_%'").all()) {
          try {
            const st = JSON.parse(row.value);
            for (const q of (st?.questions || [])) if (String(q.by) !== id && (q.voters || []).map(String).includes(id)) n += 1;
          } catch (e) { /* skip */ }
        }
        return n;
      })(),
      moodAlerts: stmt("SELECT COUNT(*) n FROM bot_events WHERE type = 'mood_alert' AND json_extract(details, '$.userId') = ?").get(id).n
    };
  }
  const out = {};
  tx(() => {
    out.toolExecutions = stmt('DELETE FROM tool_executions WHERE answer_id IN (SELECT id FROM ai_answers WHERE user_id = ?)').run(id).changes;
    out.answers = stmt('DELETE FROM ai_answers WHERE user_id = ?').run(id).changes;
    out.feedback = stmt('DELETE FROM answer_feedback WHERE user_id = ?').run(id).changes;
    out.events = stmt('DELETE FROM bot_events WHERE user_id = ?').run(id).changes;
    out.attachments = stmt('DELETE FROM attachments WHERE message_id IN (SELECT id FROM messages WHERE author_id = ?)').run(id).changes;
    out.messages = stmt('DELETE FROM messages WHERE author_id = ?').run(id).changes;
    out.surveys = stmt("DELETE FROM kv WHERE key LIKE 'survey:%' AND json_extract(value, '$.author') = ?").run(id).changes;
    const rem = kvGet('reminders', []);
    if (Array.isArray(rem)) {
      const kept = rem.filter(r => String(r.userId) !== id);
      out.reminders = rem.length - kept.length;
      if (out.reminders) kvSet('reminders', kept);
    } else out.reminders = 0;
    out.welcome = stmt("DELETE FROM kv WHERE key LIKE 'welcomed_%_' || ? OR key LIKE 'welcome_skip_%_' || ?").run(id, id).changes;
    out.imageCaps = stmt("DELETE FROM kv WHERE key LIKE 'imggen:' || ? || ':%'").run(id).changes;
    out.amaQuestions = 0;
    out.amaVotes = 0;
    for (const row of stmt("SELECT key, value FROM kv WHERE key LIKE 'ama_%'").all()) {
      try {
        const st = JSON.parse(row.value);
        const before = (st?.questions || []).length;
        st.questions = (st?.questions || []).filter(q => String(q.by) !== id);
        let changed = before !== st.questions.length;
        out.amaQuestions += before - st.questions.length;
        for (const q of st.questions) {
          if (!Array.isArray(q.voters)) continue;
          const kept = q.voters.filter(v => String(v) !== id);
          if (kept.length !== q.voters.length) { out.amaVotes += q.voters.length - kept.length; q.voters = kept; changed = true; }
        }
        if (changed) kvSet(row.key, st);
      } catch (e) { /* skip */ }
    }
    out.moodAlerts = stmt("DELETE FROM bot_events WHERE type = 'mood_alert' AND json_extract(details, '$.userId') = ?").run(id).changes;
    stmt('UPDATE member_profiles SET name = ?, summary = ?, messages_seen = 0, last_message_at = NULL, opted_in = 0 WHERE user_id = ?').run('', '', id);
  });
  return out;
}

function countMemberProfiles() {
  try { getDb(); return stmt("SELECT COUNT(*) AS n FROM member_profiles WHERE opted_in = 1 AND opted_out = 0 AND summary != ''").get().n; } catch (e) { return 0; }
}

/** Authors with at least `min` archived messages since `since` (most active first). */
function activeAuthors(since, min = 5, limit = 200) {
  try {
    getDb();
    return stmt(`SELECT author_id, MAX(author_tag) AS author_tag, MAX(guild_id) AS guild_id, COUNT(*) AS n, MAX(created_at) AS last_at
      FROM messages WHERE created_at >= ? GROUP BY author_id HAVING n >= ? ORDER BY n DESC LIMIT ?`).all(Number(since) || 0, min, limit);
  } catch (e) { return []; }
}

/** A member's newest archived messages (newest last). */
function getUserMessages(userId, limit = 80, since = 0) {
  try {
    getDb();
    return stmt('SELECT * FROM messages WHERE author_id = ? AND created_at >= ? ORDER BY created_at DESC LIMIT ?')
      .all(String(userId), Number(since) || 0, Math.min(Math.max(1, limit), 500)).reverse();
  } catch (e) { return []; }
}

/** A member's recent AI exchanges (newest last). */
function recentAnswersFor(userId, since, limit = 6) {
  try {
    getDb();
    return stmt("SELECT * FROM ai_answers WHERE user_id = ? AND created_at >= ? AND status IN ('ok', 'cached') ORDER BY created_at DESC LIMIT ?")
      .all(String(userId), Number(since) || 0, limit).reverse();
  } catch (e) { return []; }
}

/** Files archived with a message. */
function getAttachments(messageId) {
  try { return stmt('SELECT * FROM attachments WHERE message_id = ?').all(String(messageId)); } catch (err) { return []; }
}

// -----------------------------------------------------------------------------
// Telemetry
// -----------------------------------------------------------------------------

function recordAiAnswer(data) {
  try {
    getDb();
    // Every row carries its intent and language (the answer log and the weekly reports group by them).
    if (!data.intent || !data.language) {
      const a = require('../ai/analyzer').analyzeMessage(String(data.query || ''));
      data = { ...data, intent: data.intent || a.intent || 'question', language: data.language || a.language || 'en' };
    }
    const id = data.id || newId();
    stmt(`
      INSERT INTO ai_answers (id, user_id, channel_id, query, answer, effort, provider, model, tokens_used,
        created_at, duration_ms, tools, tokens_in, tokens_out, status, intent, language)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      String(data.userId || 'unknown'),
      String(data.channelId || ''),
      scrub(String(data.query || '')).slice(0, 4000),
      scrub(String(data.answer || '')).slice(0, 8000),
      data.effort || 'low',
      data.provider || 'vertex',
      data.model || '',
      (data.tokensIn || 0) + (data.tokensOut || 0),
      Date.now(),
      data.durationMs || 0,
      json(data.tools || []),
      data.tokensIn || 0,
      data.tokensOut || 0,
      data.status || 'ok',
      data.intent || null,
      data.language || null
    );
    return id;
  } catch (err) {
    console.error('[DB] Failed to record AI answer:', err.message);
    return null;
  }
}

function recordModAction(data) {
  try {
    getDb();
    const id = newId();
    stmt(`INSERT INTO mod_actions (id, user_id, moderator_id, action, reason, details, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
      id, String(data.userId || 'unknown'), String(data.moderatorId || 'system'), data.action || 'warn',
      scrub(String(data.reason || '')), json(scrubDeep(data.details)) || '', Date.now()
    );
    return id;
  } catch (err) {
    console.error('[DB] Failed to record mod action:', err.message);
    return null;
  }
}

function recordToolExecution(data) {
  try {
    getDb();
    const id = newId();
    let result = scrub(json(data.result) || '');
    if (result.length > 20000) result = result.slice(0, 20000);
    stmt(`INSERT INTO tool_executions (id, answer_id, tool_name, args, result, duration_ms, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(
      id, data.answerId || null, data.toolName || 'unknown', scrub(json(data.args) || '{}'), result,
      data.durationMs || 0, data.status || 'success', Date.now()
    );
    return id;
  } catch (err) {
    console.error('[DB] Failed to record tool execution:', err.message);
    return null;
  }
}

function linkToolExecutions(ids, answerId) {
  if (!answerId || !Array.isArray(ids) || ids.length === 0) return;
  try {
    const up = stmt('UPDATE tool_executions SET answer_id = ? WHERE id = ?');
    for (const id of ids) if (id) up.run(answerId, id);
  } catch (e) { /* ignore */ }
}

function recordBotEvent(data) {
  try {
    getDb();
    const id = newId();
    stmt(`INSERT INTO bot_events (id, type, user_id, channel_id, title, details, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
      id, data.type || 'info', data.userId ? String(data.userId) : null, data.channelId ? String(data.channelId) : null,
      scrub(String(data.title || '')), json(scrubDeep(data.details)) || '', Date.now()
    );
    return id;
  } catch (err) {
    console.error('[DB] Failed to record bot event:', err.message);
    return null;
  }
}

const clampLimit = (n, d = 30, max = 500) => Math.max(1, Math.min(parseInt(n, 10) || d, max));

function getRecentToolExecutions(limit = 30) {
  try { getDb(); return stmt('SELECT * FROM tool_executions ORDER BY created_at DESC LIMIT ?').all(clampLimit(limit)); } catch (e) { return []; }
}
function getRecentAiAnswers(limit = 30) {
  try { getDb(); return stmt('SELECT * FROM ai_answers ORDER BY created_at DESC LIMIT ?').all(clampLimit(limit)); } catch (e) { return []; }
}
function getRecentBotEvents(limit = 30) {
  try { getDb(); return stmt('SELECT * FROM bot_events ORDER BY created_at DESC LIMIT ?').all(clampLimit(limit)); } catch (e) { return []; }
}

// -----------------------------------------------------------------------------
// Key-value store
// -----------------------------------------------------------------------------

function kvGet(key, fallback = null) {
  try {
    getDb();
    const row = stmt('SELECT value FROM kv WHERE key = ?').get(key);
    if (!row) return fallback;
    try { return JSON.parse(row.value); } catch (e) { return row.value; }
  } catch (e) {
    return fallback;
  }
}

function kvSet(key, value) {
  try {
    getDb();
    stmt(`INSERT INTO kv (key, value, updated_at) VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`)
      .run(key, JSON.stringify(value), Date.now());
    return true;
  } catch (e) {
    return false;
  }
}

// -----------------------------------------------------------------------------
// Retention
// -----------------------------------------------------------------------------

// A retention of 0, negative, NaN or '' must never wipe a table: fall back to the default instead.
const days = (value, fallback) => { const n = Number(value); return Number.isFinite(n) && n >= 1 ? Math.floor(n) : fallback; };

function pruneOldData({ messagesDays, telemetryDays } = {}) {
  const mDays = days(messagesDays ?? config.retention?.messagesDays, 90);
  const tDays = days(telemetryDays ?? config.retention?.telemetryDays, 30);
  const out = {};
  try {
    getDb();
    const mCut = Date.now() - mDays * 86400000;
    const tCut = Date.now() - tDays * 86400000;
    const day = 86400000;
    const aDays = days(config.retention?.answersDays, 90);
    const aCut = Date.now() - aDays * day;
    const rCut = Date.now() - days(config.retention?.ticketsDays, 365) * day;
    const modCut = Date.now() - days(config.retention?.moderationDays, 365) * day;
    tx(() => {
      out.answers = stmt('DELETE FROM ai_answers WHERE created_at < ?').run(aCut).changes;
      stmt('DELETE FROM answer_feedback WHERE created_at < ?').run(aCut);
      out.tickets = stmt('DELETE FROM forum_reports WHERE updated_at < ?').run(rCut).changes;
      out.moderation = stmt('DELETE FROM mod_actions WHERE created_at < ?').run(modCut).changes
        + stmt('DELETE FROM automod_logs WHERE created_at < ?').run(modCut).changes
        + stmt('DELETE FROM user_warnings WHERE created_at < ?').run(modCut).changes;
      out.surveys = 0;
      for (const row of stmt("SELECT key, value, updated_at FROM kv WHERE key LIKE 'survey:%'").all()) {
        try {
          const v = JSON.parse(row.value);
          const at = Number(v?.askedAt || 0) || Number(row.updated_at) || 0;
          if (at && at < aCut) {
            stmt('DELETE FROM kv WHERE key = ?').run(row.key);
            out.surveys += 1;
            try {
              const log = kvGet('survey_log', []);
              if (Array.isArray(log) && log.includes(row.key.slice(7))) kvSet('survey_log', log.filter(x => x !== row.key.slice(7)));
            } catch (e) { /* best effort */ }
          }
        } catch (e) { /* keep */ }
      }
      out.solutions = 0;
      try {
        if (stmt("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'solutions'").get()) {
          out.solutions = stmt('DELETE FROM solutions WHERE report_id NOT IN (SELECT id FROM forum_reports)').run().changes;
        }
      } catch (e) { /* a database without the table is fine */ }
      out.redditDrafts = 0;
      try {
        const drafts = kvGet('reddit_drafts', null);
        if (Array.isArray(drafts)) {
          const kept = drafts.filter(d => { const at = Number(d?.at || d?.createdAt || 0); return !at || at >= aCut; });
          out.redditDrafts = drafts.length - kept.length;
          if (out.redditDrafts) kvSet('reddit_drafts', kept);
        }
      } catch (e) { /* no drafts */ }
      stmt('DELETE FROM attachments WHERE message_id IN (SELECT id FROM messages WHERE created_at < ?)').run(mCut);
      out.messages = stmt('DELETE FROM messages WHERE created_at < ?').run(mCut).changes;
      out.toolExecutions = stmt('DELETE FROM tool_executions WHERE created_at < ?').run(tCut).changes;
      out.botEvents = stmt('DELETE FROM bot_events WHERE created_at < ?').run(tCut).changes;
      out.warnings = stmt('UPDATE user_warnings SET active = 0 WHERE active = 1 AND created_at < ?')
        .run(Date.now() - 30 * 86400000).changes;
    });
    getDb().exec('PRAGMA optimize;');
    // Fold the write-ahead log back into the database and shrink it (journal_size_limit caps it at 8 MB).
    getDb().exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch (err) {
    console.error('[DB] Prune failed:', err.message);
  }
  return out;
}

// Back-compat name used by older code.
function pruneOldMessages(retentionHours = 24 * 90) {
  return pruneOldData({ messagesDays: retentionHours / 24 });
}

// -----------------------------------------------------------------------------
// Stats & analytics (dashboard only — never exposed to public AI answers)
// -----------------------------------------------------------------------------

function dbSizeBytes() {
  let total = 0;
  for (const ext of ['', '-wal', '-shm']) {
    try { total += fs.statSync(DB_PATH + ext).size; } catch (e) { /* missing */ }
  }
  return total;
}

function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function getStats() {
  getDb();
  const count = (t) => stmt(`SELECT COUNT(*) AS c FROM ${t}`).get()?.c || 0;
  const totalBytes = dbSizeBytes();
  return {
    messagesCount: count('messages'),
    aiAnswersCount: count('ai_answers'),
    modActionsCount: count('mod_actions'),
    toolExecutionsCount: count('tool_executions'),
    botEventsCount: count('bot_events'),
    knowledgeDocsCount: count('knowledge_docs'),
    announcementsCount: count('announcements'),
    effortBreakdown: stmt('SELECT effort, COUNT(*) AS count FROM ai_answers GROUP BY effort').all(),
    dbSizeBytes: totalBytes,
    dbSizeFormatted: formatBytes(totalBytes),
    activeChannels: stmt('SELECT channel_id, COUNT(*) AS count FROM messages GROUP BY channel_id ORDER BY count DESC LIMIT 10').all(),
    topUsers: stmt('SELECT author_id, author_tag, COUNT(*) AS count FROM messages GROUP BY author_id ORDER BY count DESC LIMIT 10').all(),
    schemaVersion: stmt('SELECT MAX(version) AS v FROM schema_migrations').get()?.v || 0
  };
}

function getDashboardAnalytics() {
  getDb();
  const dayAgo = Date.now() - 86400000;
  const weekAgo = Date.now() - 7 * 86400000;
  return {
    hourlyActivity: stmt(`
      SELECT strftime('%H', created_at / 1000, 'unixepoch') AS hour, COUNT(*) AS count
      FROM ai_answers WHERE created_at >= ? GROUP BY hour ORDER BY hour`).all(dayAgo),
    dailyActivity: stmt(`
      SELECT strftime('%Y-%m-%d', created_at / 1000, 'unixepoch') AS day, COUNT(*) AS count,
        ROUND(AVG(duration_ms)) AS avg_ms
      FROM ai_answers WHERE created_at >= ? GROUP BY day ORDER BY day`).all(weekAgo),
    modelsDistribution: stmt(`SELECT COALESCE(NULLIF(model, ''), 'unknown') AS model, COUNT(*) AS count
      FROM ai_answers GROUP BY 1 ORDER BY count DESC`).all(),
    effortsDistribution: stmt(`SELECT COALESCE(effort, 'low') AS effort, COUNT(*) AS count FROM ai_answers GROUP BY 1`).all(),
    intentsDistribution: stmt(`SELECT COALESCE(intent, 'unknown') AS intent, COUNT(*) AS count FROM ai_answers GROUP BY 1 ORDER BY count DESC`).all(),
    statusDistribution: stmt(`SELECT COALESCE(status, 'ok') AS status, COUNT(*) AS count FROM ai_answers GROUP BY 1`).all(),
    latency: stmt(`SELECT ROUND(AVG(duration_ms)) AS avg_ms, MAX(duration_ms) AS max_ms, COUNT(*) AS n
      FROM ai_answers WHERE created_at >= ? AND duration_ms > 0`).get(weekAgo),
    tokens: stmt(`SELECT COALESCE(SUM(tokens_in), 0) AS tokens_in, COALESCE(SUM(tokens_out), 0) AS tokens_out
      FROM ai_answers WHERE created_at >= ?`).get(weekAgo),
    topTools: stmt(`SELECT tool_name, COUNT(*) AS count, ROUND(AVG(duration_ms)) AS avg_duration,
        SUM(CASE WHEN status = 'success' THEN 0 ELSE 1 END) AS errors
      FROM tool_executions GROUP BY tool_name ORDER BY count DESC LIMIT 10`).all(),
    automodRules: stmt('SELECT rule, COUNT(*) AS count FROM automod_logs GROUP BY rule ORDER BY count DESC').all(),
    recentAi: stmt(`SELECT id, user_id, channel_id, query, answer, effort, model, duration_ms, status, intent, created_at
      FROM ai_answers ORDER BY created_at DESC LIMIT 15`).all()
  };
}

// -----------------------------------------------------------------------------
// Announcements
// -----------------------------------------------------------------------------

function recordAnnouncement(data) {
  try {
    getDb();
    const id = String(data.id || newId());
    stmt(`
      INSERT INTO announcements (id, source, title, content, image_url, author, post_url, created_at, tags)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET source = excluded.source, title = excluded.title, content = excluded.content,
        image_url = excluded.image_url, author = excluded.author, post_url = excluded.post_url,
        created_at = excluded.created_at, tags = excluded.tags
    `).run(
      id, data.source || 'perch_web', String(data.title || 'Announcement').slice(0, 300), String(data.content || ''),
      data.imageUrl || data.image_url || null, data.author || 'Perch AI', data.postUrl || data.post_url || '',
      data.createdAt || data.created_at || Date.now(), json(data.tags) || null
    );
    return id;
  } catch (err) {
    console.error('[DB] Failed to record announcement:', err.message);
    return null;
  }
}

function getRecentAnnouncements(limit = 10) {
  try { getDb(); return stmt('SELECT * FROM announcements ORDER BY created_at DESC LIMIT ?').all(clampLimit(limit, 10, 50)); } catch (e) { return []; }
}

const RECENCY_WORDS = /^(what'?s?|whats|how|show|list|latest|recent|new|news|any|all|novedades|ultim[oa]s?|últim[oa]s?|nuevo|nueva|que hay)\b/i;

function searchAnnouncements(query, limit = 10) {
  const safeLimit = clampLimit(limit, 10, 50);
  const fts = buildFtsQuery(query);
  if (!fts || (RECENCY_WORDS.test(String(query).trim()) && fts.split(' OR ').length <= 2)) {
    return getRecentAnnouncements(safeLimit);
  }
  try {
    getDb();
    const rows = stmt(`
      SELECT a.*, bm25(announcements_fts, 4.0, 1.0, 0.5) AS rank FROM announcements_fts f
      JOIN announcements a ON a.rowid = f.rowid
      WHERE announcements_fts MATCH ? ORDER BY a.created_at DESC, rank LIMIT ?`).all(fts, safeLimit);
    return rows.length > 0 ? rows : getRecentAnnouncements(safeLimit);
  } catch (e) {
    return getRecentAnnouncements(safeLimit);
  }
}

// -----------------------------------------------------------------------------
// Knowledge base (official docs)
// -----------------------------------------------------------------------------

/**
 * Replace the knowledge base for one `source` with a fresh set of sections.
 * Atomic: readers never see a half-synced KB. Triggers keep FTS consistent.
 */
function syncKnowledgeBaseToDb(sections, { source = 'official' } = {}) {
  if (!Array.isArray(sections) || sections.length === 0) return 0;
  getDb();
  let count = 0;
  try {
    tx(() => {
      stmt('DELETE FROM knowledge_docs WHERE source = ? OR source IS NULL').run(source);
      const ins = stmt(`
        INSERT INTO knowledge_docs (id, title, page, url, category, content, snippet, word_count, source, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET title = excluded.title, page = excluded.page, url = excluded.url,
          category = excluded.category, content = excluded.content, snippet = excluded.snippet,
          word_count = excluded.word_count, source = excluded.source, updated_at = excluded.updated_at
      `);
      const now = Date.now();
      for (const sec of sections) {
        if (!sec.id || !sec.content) continue;
        const content = String(sec.content);
        ins.run(
          String(sec.id), String(sec.title || 'Untitled'), sec.page || null, sec.url || null, sec.category || 'general',
          content, (sec.snippet || content.slice(0, 600)).trim(), content.split(/\s+/).filter(Boolean).length,
          source, now, now
        );
        count++;
      }
    });
  } catch (err) {
    console.error('[DB] Failed to sync knowledge base:', err.message);
    return 0;
  }
  return count;
}

// "Where is X?" questions: favour the desktop app map (category 'app-ui') a little.
const UI_LOCATION_RE = /\b(where|find|located|location|button|tab|menu|toggle|switch|screen|click|settings)\b|d[oó]nde|encuentr|bot[oó]n|pesta[nñ]a|men[uú]\b|ajustes|configuraci[oó]n/i;

function searchKnowledgeDocsFts(query, limit = 5, { category = null } = {}) {
  getDb();
  const safeLimit = clampLimit(limit, 5, 30);
  const fts = buildFtsQuery(query);
  if (!fts) return [];
  const uiBoost = UI_LOCATION_RE.test(String(query || '')) ? 1.6 : 1.0;
  // The CLI's screens (data/perch_cli_ui.md) rank up only when the question is about the CLI.
  const cliBoost = /\b(cli|terminal command|perch run|slash commands?)\b/i.test(String(query || '')) ? 1.6 : 1.0;
  try {
    // bm25() is negative (lower = better), so a factor > 1 ranks a category higher.
    const rows = stmt(`
      SELECT k.id, k.title, k.page, k.url, k.category, k.snippet, k.content, k.word_count,
        bm25(knowledge_docs_fts, 6.0, 3.0, 1.0)
          * CASE k.category WHEN 'research' THEN 0.45 WHEN 'pricing' THEN 1.15 WHEN 'app-ui' THEN ? WHEN 'cli-ui' THEN ? ELSE 1.0 END AS rank
      FROM knowledge_docs_fts f JOIN knowledge_docs k ON k.rowid = f.rowid
      WHERE knowledge_docs_fts MATCH ? ${category ? 'AND k.category = ?' : ''}
      ORDER BY rank LIMIT ?`).all(...(category ? [uiBoost, cliBoost, fts, category, safeLimit] : [uiBoost, cliBoost, fts, safeLimit]));
    return rows;
  } catch (err) {
    console.warn('[DB] Knowledge FTS query failed:', err.message);
    return [];
  }
}

function getKnowledgeDoc(id) {
  try { getDb(); return stmt('SELECT * FROM knowledge_docs WHERE id = ?').get(String(id)) || null; } catch (e) { return null; }
}

function findKnowledgeDocByTitle(title) {
  try {
    getDb();
    const t = String(title || '').trim();
    if (!t) return null;
    return stmt('SELECT * FROM knowledge_docs WHERE lower(title) = lower(?) OR lower(page) = lower(?) LIMIT 1').get(t, t)
      || stmt('SELECT * FROM knowledge_docs WHERE title LIKE ? OR page LIKE ? ORDER BY length(title) LIMIT 1').get(`%${t}%`, `%${t}%`)
      || null;
  } catch (e) {
    return null;
  }
}

function getAllKnowledgeDocs(limit = 500) {
  try {
    getDb();
    return stmt(`SELECT id, title, page, url, category, snippet, word_count, source, updated_at
      FROM knowledge_docs ORDER BY page, title LIMIT ?`).all(clampLimit(limit, 500, 2000));
  } catch (err) {
    return [];
  }
}

/** Number of knowledge sections, optionally for one source ('official', 'app_ui', ...). */
function countKnowledgeDocs({ source = null } = {}) {
  try {
    getDb();
    const row = source
      ? stmt('SELECT COUNT(*) AS c FROM knowledge_docs WHERE source = ?').get(String(source))
      : stmt('SELECT COUNT(*) AS c FROM knowledge_docs').get();
    return row?.c || 0;
  } catch (err) {
    return 0;
  }
}

// -----------------------------------------------------------------------------
// AutoMod logs & warnings
// -----------------------------------------------------------------------------

/** How many archived messages a member has posted in a guild (first-message detection). */
function countUserMessages(authorId, guildId) {
  try {
    getDb();
    return stmt('SELECT COUNT(*) AS n FROM messages WHERE author_id = ? AND guild_id = ?').get(String(authorId), String(guildId || ''))?.n || 0;
  } catch (e) {
    return 0;
  }
}

/**
 * Store an AutoMod incident as a numbered case. Returns { id, caseNo } (null on failure).
 */
function recordAutoModViolation(data) {
  try {
    getDb();
    const id = newId();
    const now = Date.now();
    const caseNo = tx(() => {
      const counter = Number(kvGet('automod_case_seq') || 0);
      const next = Math.max((stmt('SELECT COALESCE(MAX(case_no), 0) AS n FROM automod_logs').get()?.n) || 0, counter) + 1;
      kvSet('automod_case_seq', next);
      stmt(`INSERT INTO automod_logs (id, case_no, guild_id, user_id, user_tag, channel_id, message_id, rule, severity, action,
          duration_minutes, message_snippet, reason, signals, warning_id, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`).run(
        id, next, String(data.guildId || ''), String(data.userId || 'unknown'), data.userTag || 'UnknownUser', String(data.channelId || ''),
        String(data.messageId || ''), data.rule || 'unknown', data.severity || '', data.action || 'delete',
        data.durationMinutes ?? null, scrub(String(data.snippet || '')).slice(0, 500), scrub(String(data.reason || '')), json(scrubDeep(data.signals)) || '',
        data.warningId || null, now, now
      );
      return next;
    });
    return { id, caseNo };
  } catch (err) {
    console.error('[DB] Failed to record AutoMod log:', err.message);
    return null;
  }
}

function parseCase(row) {
  if (!row) return null;
  let signals = [];
  try { signals = row.signals ? JSON.parse(row.signals) : []; } catch (e) { signals = []; }
  return { ...row, signals };
}

function getAutoModCase(caseNo) {
  try { getDb(); return parseCase(stmt('SELECT * FROM automod_logs WHERE case_no = ?').get(Number(caseNo))); } catch (e) { return null; }
}

const CASE_FIELDS = new Set(['action', 'duration_minutes', 'outcome', 'dm_status', 'appeal_status', 'status', 'log_channel_id', 'log_message_id', 'reason']);
function updateAutoModCase(caseNo, patch = {}) {
  try {
    getDb();
    const keys = Object.keys(patch).filter(k => CASE_FIELDS.has(k));
    if (!keys.length) return getAutoModCase(caseNo);
    stmt(`UPDATE automod_logs SET ${keys.map(k => `${k} = ?`).join(', ')}, updated_at = ? WHERE case_no = ?`)
      .run(...keys.map(k => patch[k] ?? null), Date.now(), Number(caseNo));
    return getAutoModCase(caseNo);
  } catch (err) {
    console.error('[DB] Failed to update case:', err.message);
    return null;
  }
}

function getUserCases(userId, { limit = 10 } = {}) {
  try {
    getDb();
    return stmt('SELECT * FROM automod_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT ?').all(String(userId), clampLimit(limit, 10)).map(parseCase);
  } catch (e) {
    return [];
  }
}

/** Remove one strike (e.g. a moderator lifted the mute it caused). */
function deactivateWarning(id) {
  try { getDb(); return stmt('UPDATE user_warnings SET active = 0 WHERE id = ?').run(String(id)).changes; } catch (e) { return 0; }
}

function getRecentAutoModLogs(limit = 50) {
  try { getDb(); return stmt('SELECT * FROM automod_logs ORDER BY created_at DESC LIMIT ?').all(clampLimit(limit, 50)); } catch (e) { return []; }
}

function addUserWarning(data) {
  try {
    getDb();
    const id = newId();
    stmt(`INSERT INTO user_warnings (id, user_id, guild_id, reason, moderator_id, active, created_at)
      VALUES (?, ?, ?, ?, ?, 1, ?)`).run(
      id, String(data.userId), String(data.guildId || ''), scrub(String(data.reason || 'AutoMod violation')), String(data.moderatorId || 'system'), Date.now()
    );
    return id;
  } catch (err) {
    console.error('[DB] Failed to add warning:', err.message);
    return null;
  }
}

/** Active warnings, optionally only those newer than `sinceMs`. */
function getUserWarnings(userId, { sinceMs = null } = {}) {
  try {
    getDb();
    if (sinceMs) {
      return stmt('SELECT * FROM user_warnings WHERE user_id = ? AND active = 1 AND created_at >= ? ORDER BY created_at DESC')
        .all(String(userId), Date.now() - sinceMs);
    }
    return stmt('SELECT * FROM user_warnings WHERE user_id = ? AND active = 1 ORDER BY created_at DESC').all(String(userId));
  } catch (err) {
    return [];
  }
}

function clearUserWarnings(userId) {
  try {
    getDb();
    return stmt('UPDATE user_warnings SET active = 0 WHERE user_id = ?').run(String(userId)).changes;
  } catch (err) {
    console.error('[DB] Failed to clear user warnings:', err.message);
    return 0;
  }
}

// -----------------------------------------------------------------------------
// FAQs
// -----------------------------------------------------------------------------

function getFaqs() {
  try { getDb(); return stmt('SELECT * FROM faq_items ORDER BY views DESC, created_at DESC').all(); } catch (e) { return []; }
}

function saveFaq(data) {
  try {
    if (!data?.question || !data?.answer) throw new Error('question and answer are required');
    getDb();
    const id = String(data.id || `faq-${Date.now()}`);
    stmt(`INSERT INTO faq_items (id, question, answer, category, tags, views, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET question = excluded.question, answer = excluded.answer,
        category = excluded.category, tags = excluded.tags`).run(
      id, String(data.question), String(data.answer), data.category || 'General', data.tags || '', data.views || 0, data.createdAt || Date.now()
    );
    return id;
  } catch (err) {
    console.error('[DB] Failed to save FAQ:', err.message);
    return null;
  }
}

function deleteFaq(id) {
  try { getDb(); return stmt('DELETE FROM faq_items WHERE id = ?').run(String(id)).changes > 0; } catch (e) { return false; }
}

// -----------------------------------------------------------------------------
// Competitor comparisons
// -----------------------------------------------------------------------------

function upsertToolComparison(t) {
  stmt(`
    INSERT INTO tool_comparisons (id, name, category, pricing_model, plans, key_features, strengths, limitations,
      comparison_vs_perch, metadata, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET name = excluded.name, category = excluded.category,
      pricing_model = excluded.pricing_model, plans = excluded.plans, key_features = excluded.key_features,
      strengths = excluded.strengths, limitations = excluded.limitations,
      comparison_vs_perch = excluded.comparison_vs_perch, metadata = excluded.metadata, updated_at = excluded.updated_at
  `).run(
    t.id, t.name, t.category || 'AI tool', t.pricing_model || 'See official pricing', json(t.plans || []),
    json(t.key_features || []), t.strengths || '', t.limitations || '', t.comparison_vs_perch || '',
    json(t.metadata || {}), Date.now()
  );
}

/**
 * Seed competitor data from data/competitors.json. Re-seeds only when the file's
 * `version` changes, so dashboard edits are not overwritten on every restart.
 */
function seedToolComparisons() {
  try {
    if (!fs.existsSync(COMPETITORS_PATH)) return 0;
    const file = JSON.parse(fs.readFileSync(COMPETITORS_PATH, 'utf8'));
    const version = String(file.version || '1');
    if (kvGet('competitors_seed_version') === version) return 0;
    const tools = Array.isArray(file.tools) ? file.tools : [];
    tx(() => {
      for (const t of tools) {
        if (!t.id || !t.name) continue;
        upsertToolComparison({ ...t, id: String(t.id).toLowerCase().replace(/[^a-z0-9_-]/g, '') });
      }
    });
    kvSet('competitors_seed_version', version);
    console.log(`[DB] Seeded ${tools.length} competitor profiles (v${version}).`);
    return tools.length;
  } catch (err) {
    console.error('[DB] Failed to seed tool comparisons:', err.message);
    return 0;
  }
}

function getToolComparison(id) {
  try {
    getDb();
    const cleanId = String(id || '').toLowerCase().trim().replace(/[^a-z0-9_-]/g, '');
    return stmt('SELECT * FROM tool_comparisons WHERE id = ?').get(cleanId) || null;
  } catch (err) {
    return null;
  }
}

function searchToolComparisons(query, limit = 5) {
  try {
    getDb();
    const safeLimit = clampLimit(limit, 5, 30);
    const fts = buildFtsQuery(query);
    if (!fts) return stmt('SELECT * FROM tool_comparisons ORDER BY name LIMIT ?').all(safeLimit);
    return stmt(`SELECT tc.*, bm25(tool_comparisons_fts, 10.0, 2.0, 1.0, 1.0, 1.0) AS rank FROM tool_comparisons_fts f
      JOIN tool_comparisons tc ON tc.rowid = f.rowid WHERE tool_comparisons_fts MATCH ? ORDER BY rank LIMIT ?`).all(fts, safeLimit);
  } catch (err) {
    return [];
  }
}

function saveToolComparison(data) {
  try {
    getDb();
    const id = String(data.id || '').toLowerCase().trim().replace(/[^a-z0-9_-]/g, '');
    if (!id) throw new Error('Tool ID is required');
    upsertToolComparison({
      id,
      name: data.name || id,
      category: data.category,
      pricing_model: data.pricing_model || data.pricingModel,
      plans: typeof data.plans === 'string' ? JSON.parse(data.plans || '[]') : data.plans,
      key_features: typeof data.key_features === 'string' ? JSON.parse(data.key_features || '[]') : (data.key_features || data.keyFeatures),
      strengths: data.strengths,
      limitations: data.limitations,
      comparison_vs_perch: data.comparison_vs_perch || data.comparisonVsPerch,
      metadata: typeof data.metadata === 'string' ? JSON.parse(data.metadata || '{}') : data.metadata
    });
    return { ok: true, id };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

function getAllToolComparisons() {
  try { getDb(); return stmt('SELECT id, name, category, pricing_model, updated_at FROM tool_comparisons ORDER BY name').all(); } catch (e) { return []; }
}

// -----------------------------------------------------------------------------
// Forum escalation bookkeeping (ping staff at most once per thread)
// -----------------------------------------------------------------------------

function markThreadEscalated(threadId) {
  const key = `escalated:${threadId}`;
  if (kvGet(key)) return false;
  kvSet(key, Date.now());
  return true;
}

// -----------------------------------------------------------------------------
// Forum triage reports
// -----------------------------------------------------------------------------

const REPORT_FIELDS = ['forum_id', 'guild_id', 'author_id', 'author_name', 'title', 'content', 'category', 'severity', 'area',
  'summary', 'verdict', 'analysis', 'status', 'triage_channel_id', 'triage_message_id', 'ack_message_id', 'updates_count', 'model'];

function createForumReport(data) {
  getDb();
  const now = Date.now();
  const existing = getForumReportByThread(data.thread_id);
  if (existing) return existing;
  stmt(`INSERT INTO forum_reports (thread_id, forum_id, guild_id, author_id, author_name, title, content, category, severity, area,
      summary, verdict, analysis, status, model, created_at, updated_at, status_changed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    String(data.thread_id), data.forum_id || null, data.guild_id || null, data.author_id || null, data.author_name || null,
    scrub(String(data.title || 'Untitled')).slice(0, 300), scrub(String(data.content || '')).slice(0, 8000), data.category || 'other',
    data.severity || 'low', data.area || null, data.summary ? scrub(String(data.summary)) : null, data.verdict ? scrub(String(data.verdict)) : null, json(scrubDeep(data.analysis)) || null,
    data.status || 'open', data.model || null, now, now, now
  );
  reportWrites += 1;
  return getForumReportByThread(data.thread_id);
}

function updateForumReport(id, fields) {
  getDb();
  const keys = Object.keys(fields || {}).filter(k => REPORT_FIELDS.includes(k));
  if (!keys.length) return getForumReport(id);
  // node:sqlite throws on undefined and objects: a model reply missing "summary" must not lose the update.
  const bind = (v) => (v === undefined ? null : v !== null && typeof v === 'object' ? JSON.stringify(v) : typeof v === 'boolean' ? Number(v) : v);
  const TEXT = ['title', 'content', 'summary', 'verdict', 'author_name'];
  const values = keys.map(k => (k === 'analysis' ? json(scrubDeep(fields[k])) : bind(TEXT.includes(k) && typeof fields[k] === 'string' ? scrub(fields[k]) : fields[k])));
  // A status change is stamped on its own: edits after a closure must not move it, so /changes can tell
  // "closed in this period" from "closed long ago, edited since".
  const now = Date.now();
  let statusSql = '';
  const before = keys.includes('status') ? stmt('SELECT status FROM forum_reports WHERE id = ?').get(Number(id)) : null;
  if (keys.includes('status') && before && before.status !== fields.status) statusSql = ', status_changed_at = ?';
  stmt(`UPDATE forum_reports SET ${keys.map(k => `${k} = ?`).join(', ')}, updated_at = ?${statusSql} WHERE id = ?`).run(...values, now, ...(statusSql ? [now] : []), id);
  reportWrites += 1;
  return getForumReport(id);
}

/** A ticket staff opened with "[TEST]" in the title: never on the board, the list or the API. */
const isTestReport = (r) => !r || /^\s*\[TEST\]/i.test(String(r.title || ''));

function parseReport(row) {
  if (!row) return null;
  try { row.analysis = row.analysis ? JSON.parse(row.analysis) : null; } catch (e) { /* keep string */ }
  return row;
}

function getForumReport(id) {
  try { getDb(); return parseReport(stmt('SELECT * FROM forum_reports WHERE id = ?').get(Number(id))); } catch (e) { return null; }
}

function getForumReportByThread(threadId) {
  try { getDb(); return parseReport(stmt('SELECT * FROM forum_reports WHERE thread_id = ?').get(String(threadId))); } catch (e) { return null; }
}

/** The ticket whose staff card (or the card's thread, same id) is this message. */
function getForumReportByTriageMessage(messageId) {
  try { getDb(); return parseReport(stmt('SELECT * FROM forum_reports WHERE triage_message_id = ?').get(String(messageId))); } catch (e) { return null; }
}

/** Earlier reports that look like this one (for duplicate detection). */
function findRelatedReports(text, { excludeThreadId = null, limit = 3 } = {}) {
  const fts = buildFtsQuery(text, { maxTerms: 12, expand: false });
  if (!fts) return [];
  try {
    getDb();
    const rows = stmt(`SELECT r.id, r.thread_id, r.guild_id, r.title, r.category, r.status, r.summary, r.created_at,
        bm25(forum_reports_fts, 5.0, 1.0, 2.0) AS rank
      FROM forum_reports_fts f JOIN forum_reports r ON r.id = f.rowid
      WHERE forum_reports_fts MATCH ? AND r.thread_id != ? ORDER BY rank LIMIT ?`).all(fts, String(excludeThreadId || ''), clampLimit(limit, 3, 10));
    // bm25 is negative, and FTS5 gives a word found in over half the tickets ("app", "perch") a weight of 1e-6:
    // a match made only of such words scores about -0.000003, one sharing a distinctive word -0.1 or more, and
    // only the second is "related" (the old cut at -0.000001 sat in the middle of the first kind). With few
    // tickets every shared word is in "half the tickets", so nothing is cut until there are 20.
    const total = Number(stmt('SELECT COUNT(*) AS n FROM forum_reports').get()?.n || 0);
    return total < 20 ? rows : rows.filter(r => r.rank < -0.001);
  } catch (e) {
    return [];
  }
}

/** Report ids matching the words, best first (bm25 over title, post and summary). */
function searchForumReports(text, limit = 200) {
  const fts = buildFtsQuery(String(text || ''), { maxTerms: 12, expand: false });
  if (!fts) return [];
  try {
    getDb();
    return stmt('SELECT f.rowid AS id, bm25(forum_reports_fts, 5.0, 1.0, 2.0) AS rank FROM forum_reports_fts f WHERE forum_reports_fts MATCH ? ORDER BY rank LIMIT ?').all(fts, Math.min(500, Math.max(1, Number(limit) || 200)));
  } catch (e) {
    return [];
  }
}

/** Changes whenever a report is added, updated or removed: lets readers reuse what they loaded. */
let reportWrites = 0; // writes by this process: two updates in the same millisecond still change the stamp
function forumReportsStamp() {
  // data_version changes when another connection (a script, another process) commits anything.
  try { getDb(); const r = stmt('SELECT COUNT(*) AS n, MAX(updated_at) AS u, MAX(id) AS m FROM forum_reports').get(); return `${reportWrites}:${stmt('PRAGMA data_version').get().data_version}:${r.n}:${r.u}:${r.m}`; } catch (e) { return null; }
}

/** Every report, newest first, with its analysis read (no limit: the API's lists and counts). */
function allForumReports() {
  try { getDb(); return stmt('SELECT * FROM forum_reports ORDER BY created_at DESC').all().map(parseReport); } catch (e) { return []; }
}

function listForumReports({ limit = 50, status = null } = {}) {
  try {
    getDb();
    return status
      ? stmt('SELECT * FROM forum_reports WHERE status = ? ORDER BY created_at DESC LIMIT ?').all(status, clampLimit(limit, 50, 5000))
      : stmt('SELECT * FROM forum_reports ORDER BY created_at DESC LIMIT ?').all(clampLimit(limit, 50, 5000));
  } catch (e) {
    return [];
  }
}

module.exports = {
  createForumReport,
  isTestReport,
  updateForumReport,
  getForumReport,
  getForumReportByThread,
  getForumReportByTriageMessage,
  findRelatedReports,
  searchForumReports,
  forumReportsStamp,
  allForumReports,
  listForumReports,
  getDb,
  transaction: tx,
  close,
  buildFtsQuery,
  archiveMessage,
  updateArchivedMessage,
  deleteArchivedChannel,
  deleteArchivedMessage,
  isMessageArchived,
  searchMessages,
  getChannelMessages,
  countChannelMessages,
  channelMessageEnds,
  getAttachments,
  recordAnswerMessage,
  getAnswerFeedback, lastAnswerTo,
  setAnswerFeedback,
  feedbackSince,
  getMemberProfile,
  setMemberProfile,
  forgetMemberData,
  countMemberProfiles,
  activeAuthors,
  getUserMessages,
  recentAnswersFor,
  recordAiAnswer,
  recordModAction,
  recordToolExecution,
  linkToolExecutions,
  recordBotEvent,
  recordAnnouncement,
  getRecentAnnouncements,
  searchAnnouncements,
  syncKnowledgeBaseToDb,
  searchKnowledgeDocsFts,
  getKnowledgeDoc,
  findKnowledgeDocByTitle,
  getAllKnowledgeDocs,
  countKnowledgeDocs,
  recordAutoModViolation,
  getRecentAutoModLogs,
  getAutoModCase,
  updateAutoModCase,
  getUserCases,
  deactivateWarning,
  countUserMessages,
  addUserWarning,
  getUserWarnings,
  clearUserWarnings,
  getFaqs,
  saveFaq,
  deleteFaq,
  getDashboardAnalytics,
  getRecentToolExecutions,
  getRecentAiAnswers,
  getRecentBotEvents,
  pruneOldData,
  pruneOldMessages,
  getStats,
  kvGet,
  kvSet,
  markThreadEscalated,
  seedToolComparisons,
  getToolComparison,
  searchToolComparisons,
  saveToolComparison,
  getAllToolComparisons,
  DB_PATH
};
