'use strict';

/**
 * Test isolation: every test run gets its own temporary data directory and SQLite
 * database, seeded with copies of the data files the bot needs. The real
 * data/perch.db is never touched (older test runs wrote straight into it).
 */

const path = require('path');
const os = require('os');
const fs = require('fs');

const REAL_DATA = path.resolve(__dirname, '..', 'data');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'perch-test-'));

for (const f of ['perch_facts.json', 'competitors.json', 'perch_docs.md', 'perch_app_ui.md', 'perch_cli_ui.md', 'x_posts.json']) {
  const src = path.join(REAL_DATA, f);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(TMP, f));
}
const compDir = path.join(REAL_DATA, 'competitors');
if (fs.existsSync(compDir)) {
  fs.mkdirSync(path.join(TMP, 'competitors'));
  for (const f of fs.readdirSync(compDir)) fs.copyFileSync(path.join(compDir, f), path.join(TMP, 'competitors', f));
}

process.env.NODE_ENV = 'test';
process.env.PERCH_CONFIG_EPHEMERAL = '1';
process.env.PERCH_DATA_DIR = TMP;
process.env.DB_PATH = path.join(TMP, 'perch.db');
// Never call the real model from unit tests.
process.env.AI_API_KEY = '';
process.env.GCP_PROJECT_ID = '';

process.on('exit', () => {
  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { /* ignore */ }
});

module.exports = { TMP };
