'use strict';

/**
 * Live test of help-forum triage in a real Discord forum.
 *
 *   node scripts/live_forum_test.js <forumId>
 *
 * Creates test posts AS the bot (bots ignore bots, so each post is pushed through the
 * same handler a member's post takes), adds a follow-up, marks one solved and prints
 * the ticket results. Staff channels come from helpForum.triageRoutes / triageChannels.
 */

require('dotenv').config();
process.env.PERCHBOT_LIVE_TEST = '1';
require('dns').setDefaultResultOrder('ipv4first');

const path = require('path');
const { AttachmentBuilder } = require('discord.js');
const { createClient, onMessage, handleForumPost } = require('../src/bot/client');
const forum = require('../src/bot/forum');
const db = require('../src/db/sqlite');
const { ensureForumTags } = require('../src/services/forumTriage');
const tableRenderer = require('../src/services/tableRenderer');

const forumId = process.argv[2];
if (!forumId) { console.error('Usage: node scripts/live_forum_test.js <forumId>'); process.exit(1); }

const errorShot = () => tableRenderer.renderInfoCard({
  title: 'Error: Roost request failed (504 Gateway Timeout)',
  subtitle: 'perch run "summarize ./reports" · Perch CLI 2.4.180 · Windows 11 · request id 7f3a-91c2',
  category: 'Perch CLI',
  highlights: ['Retrying: attempt 3/3 failed after 60s', 'Hint: check your network or try again later']
}).filePath;

const POSTS = [
  { key: 'pdf', title: 'Desktop app freezes when I open a 200-page PDF', body: 'On macOS 15.2 with Perch Terminal 2.5.3, whenever I drag a big PDF (200 pages, ~45 MB) into a chat the app freezes and I have to force quit. Smaller PDFs work fine.' },
  { key: 'cli504', title: 'CLI keeps failing with 504 on long tasks', body: 'Every long task in the CLI dies with this error after a minute. Short questions work. Screenshot attached.', image: errorShot },
  { key: 'byok', title: 'How do I use my own OpenAI key on the web app?', body: 'I have an OpenAI API key and want Perch AI Web to use it instead of my plan usage. Where do I set it?' },
  { key: 'arm', title: 'Please add a Linux ARM64 build', body: 'Would love to run Perch Terminal on my ARM laptop (Ubuntu 24.04 on Snapdragon X). Any plans?' },
  { key: 'billing', title: 'I was charged twice for Pro this month', body: 'My card shows two $10 charges from Perch AI on Nov 3. Can one be refunded?' },
  { key: 'vague', title: 'it doesnt work', body: 'help it just doesnt work anymore', followUp: "Sorry, more details: it's the CLI on Windows 11, version 2.4.190. When I run `perch` it prints `Error: EACCES: permission denied, mkdir 'C:\\Users\\me\\.perch'` and exits immediately." },
  { key: 'praise', title: 'Love the new Artifacts!', body: 'Artifacts are great, really nice work team. Sharing pages with my clients is so easy now.', followUp: 'Actually one problem since yesterday: when I share an artifact link, my teammate gets a "403 Forbidden" page in Chrome on Windows 11. I am on Perch Terminal 2.5.3 on macOS. It worked last week.' },
  { key: 'dup', title: 'Big PDFs make Perch Terminal hang', body: 'Same here, Perch Terminal 2.5.3 on macOS 14 hangs forever when I add a large PDF. Activity Monitor shows it at 100% CPU.' }
];

async function main() {
  const client = createClient();
  const ready = new Promise(res => client.once('clientReady', res));
  await client.login(process.env.DISCORD_TOKEN);
  await ready;
  await new Promise(r => setTimeout(r, 2000));
  const forumCh = await client.channels.fetch(forumId);
  const tags = await ensureForumTags(forumCh);
  console.log('tags added:', tags.added.join(', ') || '(none)');
  await forumCh.fetch(true);

  const results = [];
  const threads = {};
  for (const p of POSTS) {
    const t0 = Date.now();
    const files = p.image ? [new AttachmentBuilder(path.resolve(p.image()), { name: 'error.png' })] : [];
    const thread = await forumCh.threads.create({ name: `[TEST] ${p.title}`, message: { content: p.body, files, allowedMentions: { parse: [] } } });
    threads[p.key] = thread;
    const report = await handleForumPost(thread, { allowBot: true });
    results.push({ post: p.key, ticket: report?.id, category: report?.category, severity: report?.severity, status: report?.status, ms: Date.now() - t0, staffMsg: Boolean(report?.triage_message_id) });
    console.log(`✔ ${p.key} → #${report?.id} ${report?.category}/${report?.severity} (${Date.now() - t0} ms)`);

    if (p.followUp) {
      const m = await thread.send({ content: p.followUp, allowedMentions: { parse: [] } });
      await onMessage(m, { allowBot: true, skipRateLimit: true });
      const r2 = db.getForumReportByThread(thread.id);
      console.log(`  ↳ follow-up logged → #${r2.id} now ${r2.category}/${r2.severity} (${r2.status}), updates=${r2.updates_count}, staff channel ${r2.triage_channel_id}`);
    }
    await new Promise(r => setTimeout(r, 1500));
  }

  await forum.solveThread(client, threads.byok.id, 'PerchBot QA', false);
  console.log('✔ solved byok thread');

  console.log('\nRESULTS');
  console.log(JSON.stringify(results, null, 1));
  client.destroy();
  process.exit(0);
}

main().catch((err) => { console.error('Forum live test failed:', err); process.exit(1); });
