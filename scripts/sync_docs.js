'use strict';

/**
 * Sync the official Perch AI documentation into the bot's knowledge base.
 *
 *   node scripts/sync_docs.js            # docs + announcements + official cards
 *
 * Sources (all public, published by Perch for LLMs):
 *   - https://www.perchai.app/llms-full.txt  → data/perch_docs.md (full docs + research)
 *   - https://www.perchai.app/llms.txt       → data/perch_pages.md (page index)
 *   - https://www.perchai.app/announcements  → announcements table (via services/announcements)
 *   - official plan cards (/cards/*.png)     → public/assets/cards/
 *
 * The bot also runs this automatically every few hours (see services/docsSync.js),
 * so the knowledge base follows the live site without manual work.
 */

require('dotenv').config();
const { syncOfficialDocs } = require('../src/services/docsSync');

syncOfficialDocs({ verbose: true })
  .then((res) => {
    console.log(JSON.stringify(res, null, 2));
    process.exit(res.ok ? 0 : 1);
  })
  .catch((err) => {
    console.error('Docs sync failed:', err.message);
    process.exit(1);
  });
