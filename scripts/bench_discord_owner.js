'use strict';

/**
 * Runs the owner commands against REAL Discord, in the private test server only, with the local code:
 * logs in in live-test mode (no member-facing handlers, so nothing else is answered), then feeds
 * commands as if an owner had typed them in the test channel. Posts are marked [TEST].
 *
 *   BENCH_DISCORD=1 BENCH_SCRIPT=scripts/bench_discord_owner.js scripts/bench_remote.sh [--channel <id>]
 */
process.env.PERCHBOT_LIVE_TEST = '1';
const fs = require('fs');
const os = require('os');
const path = require('path');
const APP = fs.existsSync('/app/src/ai/router.js') ? '/app' : path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const opt = (n, d = '') => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const live = process.env.DB_PATH || path.join(APP, 'data', 'perch.db');
const copy = path.join(os.tmpdir(), `perch-owner-${process.pid}.db`);
if (fs.existsSync(live)) fs.copyFileSync(live, copy);
process.env.DB_PATH = copy;

const TEST_GUILD = '1221058354336763905';
const CHANNEL = opt('channel', '1221058355108253769');
const OWNER = { id: '807332742626017311', username: 'hugo78993' };

(async () => {
  const { createClient } = require(path.join(APP, 'src', 'bot', 'client'));
  const admin = require(path.join(APP, 'src', 'bot', 'adminCommands'));
  const client = createClient();
  const ready = new Promise(res => client.once('clientReady', res));
  await client.login(process.env.DISCORD_TOKEN);
  await ready;
  const channel = await client.channels.fetch(CHANNEL);
  // --safe: read-only commands only, allowed in a private staff channel of another server (members can't see it).
  const safe = args.includes('--safe');
  const hidden = channel.permissionOverwrites?.cache?.get(channel.guild.roles.everyone.id)?.deny?.has('ViewChannel');
  if (channel.guildId !== TEST_GUILD && !(safe && hidden)) throw new Error('not the test server (or a private channel with --safe): refusing');
  const results = [];
  const run = async (text, check) => {
    const replies = [];
    const msg = { id: String(Date.now()), author: OWNER, member: { displayName: OWNER.username }, client, guild: channel.guild, channel,
      reply: async (p) => { replies.push(p.content); return channel.send({ content: `[TEST] ${p.content}`.slice(0, 1990), allowedMentions: { parse: [] } }); } };
    let handled = false;
    let error = '';
    try { handled = await admin.handle(msg, text); } catch (e) { error = e.message; }
    const extra = check ? await check().catch(e => `check failed: ${e.message}`) : '';
    results.push({ text, handled, reply: (replies[0] || '').split('\n')[0].slice(0, 120), extra, error });
  };
  await run('admin help');
  await run('status');
  if (safe) {
    await run('notes');
    await run('how do I mute someone?');
    for (const r of results) console.log(`${r.handled ? 'handled' : 'ignored'}  ${r.text.padEnd(48)}  ${r.reply}${r.error ? `  ERROR ${r.error}` : ''}`);
    await client.destroy();
    try { fs.unlinkSync(copy); } catch (e) { /* gone */ }
    process.exit(0);
  }
  await run(`say <#${CHANNEL}> [TEST] owner "say" works`);
  await run('slowmode 5s', async () => { const c = await client.channels.fetch(CHANNEL, { force: true }); return `rateLimitPerUser=${c.rateLimitPerUser}`; });
  await run('slowmode off', async () => { const c = await client.channels.fetch(CHANNEL, { force: true }); return `rateLimitPerUser=${c.rateLimitPerUser}`; });
  await run('lock', async () => { const c = await client.channels.fetch(CHANNEL, { force: true }); return `everyone SendMessages denied=${c.permissionOverwrites.cache.get(c.guild.roles.everyone.id)?.deny?.has('SendMessages') || false}`; });
  await run('unlock', async () => { const c = await client.channels.fetch(CHANNEL, { force: true }); return `everyone SendMessages denied=${c.permissionOverwrites.cache.get(c.guild.roles.everyone.id)?.deny?.has('SendMessages') || false}`; });
  await run('remember: [TEST] owner notes work');
  await run('notes');
  const facts = require(path.join(APP, 'src', 'knowledge', 'facts'));
  const n = (facts.getFacts().fromDiscord?.notes || []).length;
  await run(`forget note ${n}`);
  await run('how do I mute someone?');
  // Commands aimed at a person: the only human in the test server is an owner, so punishments must be
  // refused and a role must come and go (checked on Discord itself).
  const me = OWNER.id;
  const hasRole = async (name) => { const m = await channel.guild.members.fetch({ user: me, force: true }); return m.roles.cache.some(r => r.name === name); };
  await run(`mute <@${me}> 1m test`, async () => `still not muted=${!(await channel.guild.members.fetch({ user: me, force: true })).isCommunicationDisabled()}`);
  await run(`warn <@${me}> test`);
  await run(`give <@${me}> Windows`, async () => `has Windows=${await hasRole('Windows')}`);
  await run(`take <@${me}> Windows`, async () => `has Windows=${await hasRole('Windows')}`);
  await run(`unmute <@${me}>`);
  await run(`pardon <@${me}>`);
  // A ticket: a [TEST] post in the test forum, filed in the DB copy, then "fixed #N" like the card button.
  const forum = await client.channels.fetch(opt('forum', '1569463496884621442')).catch(() => null);
  if (forum?.threads && forum.guildId === TEST_GUILD) {
    const tags = forum.availableTags || [];
    const thread = await forum.threads.create({ name: '[TEST] owner ticket command', message: { content: '[TEST] checking "fixed #N" from an owner. Ignore.' }, ...(tags[0] ? { appliedTags: [tags[0].id] } : {}) });
    const db = require(path.join(APP, 'src', 'db', 'sqlite'));
    const rep = db.createForumReport({ thread_id: thread.id, forum_id: forum.id, guild_id: TEST_GUILD, author_id: me, author_name: OWNER.username, title: '[TEST] owner ticket command', content: 'test', category: 'bug', severity: 'low', area: 'cli', summary: 's', verdict: 'v', analysis: { category: 'bug' }, status: 'open' });
    await run(`fixed #${rep.id}`, async () => {
      const t = await client.channels.fetch(thread.id, { force: true });
      const last = await t.messages.fetch({ limit: 3 });
      return `status=${db.getForumReport(rep.id).status} archived=${t.archived} note=${[...last.values()].some(m => /fixed/i.test(m.content))}`;
    });
  } else results.push({ text: 'ticket test', handled: false, reply: 'test forum not found', extra: '', error: '' });
  for (const r of results) console.log(`${r.handled ? 'handled' : 'ignored'}  ${r.text.padEnd(48)}  ${r.reply}${r.extra ? `  [${r.extra}]` : ''}${r.error ? `  ERROR ${r.error}` : ''}`);
  await client.destroy();
  try { fs.unlinkSync(copy); } catch (e) { /* gone */ }
  process.exit(0);
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
