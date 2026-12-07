#!/usr/bin/env node
'use strict';
/**
 * Manage access keys for the reports API / MCP / console (the same keys as the dashboard's Settings > API access).
 * Run where the bot's database lives, e.g. on the server:
 *   docker exec perchbot node scripts/api_key.js create "Founder - Claude" [--expires 90]
 *   docker exec perchbot node scripts/api_key.js list
 *   docker exec perchbot node scripts/api_key.js revoke <id>
 * The token is printed once; only its hash is stored.
 */
const api = require('../src/web/reportsApi');

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === 'create') {
  // create "<name>" [--expires <days>]
  const at = rest.indexOf('--expires');
  const expiresDays = at >= 0 ? Number(rest[at + 1]) : null;
  const name = (at >= 0 ? [...rest.slice(0, at), ...rest.slice(at + 2)] : rest).join(' ') || 'API key';
  if (at >= 0 && !(expiresDays > 0)) { console.log('--expires needs a number of days'); process.exitCode = 1; } else {
    try {
      const { token, key } = api.createKey(name, { expiresDays });
      console.log(`Created key ${key.id} (${key.name})${key.expires ? `, valid until ${new Date(key.expires).toISOString().slice(0, 10)}` : ''}. Save this token now, it is not shown again:\n${token}`);
    } catch (e) { console.log(e.message); process.exitCode = 1; }
  }
} else if (cmd === 'list') {
  for (const k of api.listKeys()) console.log(`${k.id}  ${k.prefix}…  ${k.name}  created ${new Date(k.created).toISOString().slice(0, 10)}  last used ${k.lastUsed ? new Date(k.lastUsed).toISOString().slice(0, 16) : 'never'}  uses ${k.uses}  ${k.expires ? `expires ${new Date(k.expires).toISOString().slice(0, 10)}${k.expires < Date.now() ? ' (EXPIRED)' : ''}` : 'no expiry'}`);
} else if (cmd === 'revoke' && rest[0]) {
  console.log(api.revokeKey(rest[0]) ? `Revoked ${rest[0]}` : `No key ${rest[0]}`);
} else {
  console.log('usage: node scripts/api_key.js create "<name>" [--expires <days>] | list | revoke <id>');
  process.exitCode = 2;
}
// No process.exit(): it can cut the one-time token off a piped stdout. The database closes and the process ends by itself.
try { require('../src/db/sqlite').close(); } catch (e) { /* already closed */ }
