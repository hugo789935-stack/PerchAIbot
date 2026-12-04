#!/usr/bin/env node
'use strict';

/**
 * Set or reset the dashboard password from a terminal (for when nobody can sign in).
 *
 *   node scripts/dashboard_password.js          # asks for a new password (typing is hidden)
 *   node scripts/dashboard_password.js --reset  # forget it and use DASHBOARD_PASSWORD from .env again
 *
 * On the Google Cloud VM:
 *   gcloud compute ssh instance-20260821-210956 --zone us-central1-a -- -t \
 *     sudo docker exec -it perchbot node scripts/dashboard_password.js
 *
 * The password is stored only as a scrypt hash in data/dashboard_auth.json. Open dashboard
 * sessions stay signed in until the bot restarts; nothing else needs restarting.
 */

process.env.PERCH_CONFIG_EPHEMERAL = process.env.PERCH_CONFIG_EPHEMERAL || '1'; // never rewrite config.json from here
const auth = require('../src/web/dashboardAuth');

function askHidden(question) {
  return new Promise((resolve, reject) => {
    const { stdin, stdout } = process;
    if (!stdin.isTTY) return reject(new Error('Run this in an interactive terminal (docker exec -it ...).'));
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let value = '';
    const done = () => { stdin.setRawMode(false); stdin.pause(); stdin.removeListener('data', onData); stdout.write('\n'); };
    // A paste arrives as one chunk, often wrapped in bracketed-paste escapes and ending in a line break:
    // read it key by key, drop escape sequences and stop at the first Enter.
    const onData = (chunk) => {
      const keys = String(chunk).replace(/\u001b\[[0-9;]*[~A-Za-z]/g, '');
      for (const ch of keys) {
        if (ch === '\u0003') { done(); process.exit(130); } // Ctrl+C: the terminal goes back to normal first
        if (ch === '\r' || ch === '\n' || ch === '\u0004') { done(); return resolve(value); }
        if (ch === '\u007f' || ch === '\b') { value = value.slice(0, -1); continue; }
        if (ch >= ' ') value += ch;
      }
    };
    stdin.on('data', onData);
  });
}

async function main() {
  if (process.argv.includes('--reset')) {
    const removed = auth.reset();
    console.log(removed
      ? 'Done. The dashboard uses DASHBOARD_PASSWORD from .env again.'
      : 'Nothing to reset: the dashboard already uses DASHBOARD_PASSWORD from .env.');
    return;
  }
  const first = await askHidden('New dashboard password: ');
  const problem = auth.validateNew(first);
  if (problem) throw new Error(problem);
  const second = await askHidden('Type it again: ');
  if (first !== second) throw new Error('The two passwords do not match. Nothing changed.');
  await auth.setPassword(first);
  console.log(`Saved. Sign in to the dashboard with the new password (stored as a hash in ${auth.authFile()}).`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
