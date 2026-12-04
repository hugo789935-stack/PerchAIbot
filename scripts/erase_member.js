#!/usr/bin/env node
'use strict';
/**
 * Erase one member's rows after an erasure request (privacy policy section 7), handled by the operator
 * — never by the "forget me" chat phrase, which only deletes the optional profile.
 * Run where the bot's database lives, e.g. on the server:
 *   docker exec perchbot node scripts/erase_member.js <discord user id>           dry run: counts only
 *   docker exec perchbot node scripts/erase_member.js <discord user id> --yes     the real erasure
 * Kept by the privacy policy, so NOT erased here: the help-forum reports the member wrote and all
 * moderation records (warnings, mutes, kicks, bans, AutoMod cases), for their stated periods.
 * The member's messages in Discord itself are Discord's to delete, not PerchBot's.
 */
const db = require('../src/db/sqlite');

const [id, ...flags] = process.argv.slice(2);
if (!id || !(/^\d{15,22}$/.test(id) || /^reddit:[A-Za-z0-9_-]{3,20}$/.test(id)) || flags.some(f => f !== '--yes')) {
  console.log('usage: node scripts/erase_member.js <discord user id|reddit:username> [--yes]');
  process.exit(1);
}
const yes = flags.includes('--yes');
const counts = db.forgetMemberData(id, { dryRun: !yes });
for (const [k, n] of Object.entries(counts)) console.log(`${k}: ${n}`);
if (!yes) console.log('Nothing was deleted. Add --yes to erase.');
else console.log('Erased.');
if (db.close) { db.close(); process.exit(0); } else process.exitCode = 0;
