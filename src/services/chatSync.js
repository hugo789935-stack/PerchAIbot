'use strict';

const { ChannelType } = require('discord.js');
const db = require('../db/sqlite');

/**
 * Hook for per-message analysis during crawls. Community messages are only indexed
 * (searchable via get_recent_chats); they are never promoted to FAQs automatically,
 * because unreviewed answers would be presented as official.
 */
function evaluateAndIndexMessage() {}

/**
 * Deep crawl and evaluate every channel and thread in a guild.
 * Recursively paginates history, indexes into SQLite FTS, and extracts knowledge.
 */
async function deepCrawlAndEvaluateGuild(client, guild, options = {}) {
  if (!guild) return { ok: false, error: 'No guild provided' };

  const isDeep = options.deep !== false;
  console.log(`[CRAWL] Starting full channel crawl & evaluation for guild: "${guild.name}" (${guild.id})...`);

  let channelsProcessed = 0;
  let threadsProcessed = 0;
  let messagesScanned = 0;
  let newMessagesArchived = 0;

  try {
    // 1. Fetch all channels in the guild
    const channels = await guild.channels.fetch().catch(err => {
      console.warn(`[CRAWL] Could not fetch channels for ${guild.name}:`, err.message);
      return guild.channels.cache;
    });

    const textChannels = channels.filter(c => c && (c.isTextBased() || c.type === ChannelType.GuildForum));
    console.log(`[CRAWL] Found ${textChannels.size} text/forum channels in "${guild.name}". Scanning history...`);

    for (const [, channel] of textChannels) {
      channelsProcessed++;
      const perms = channel.permissionsFor(guild.members.me);
      if (!perms || !perms.has('ViewChannel') || !perms.has('ReadMessageHistory')) {
        continue;
      }

      // A. Scan main channel messages with pagination
      if (typeof channel.messages?.fetch === 'function') {
        let lastId = null;
        let batchCount = 0;
        const maxBatches = isDeep ? 10 : 2; // up to 1000 messages per channel in deep mode

        while (batchCount < maxBatches) {
          batchCount++;
          const fetchOptions = { limit: 100 };
          if (lastId) fetchOptions.before = lastId;

          const batch = await channel.messages.fetch(fetchOptions).catch(() => null);
          if (!batch || batch.size === 0) break;

          for (const [, msg] of batch) {
            messagesScanned++;
            lastId = msg.id;

            if (!msg.author?.bot && msg.content?.trim()) {
              const archived = db.archiveMessage(msg);
              if (archived) newMessagesArchived++;
              evaluateAndIndexMessage(msg);
            }
          }

          if (batch.size < 100) break;
          await new Promise(r => setTimeout(r, 200));
        }
      }

      // B. Scan active and archived threads (especially for forum channels)
      if (channel.threads && typeof channel.threads.fetchActive === 'function') {
        try {
          const active = await channel.threads.fetchActive().catch(() => null);
          let archived = null;
          if (typeof channel.threads.fetchArchived === 'function') {
            archived = await channel.threads.fetchArchived().catch(() => null);
          }

          const allThreads = [
            ...(active?.threads ? Array.from(active.threads.values()) : []),
            ...(archived?.threads ? Array.from(archived.threads.values()) : [])
          ];

          for (const thread of allThreads) {
            threadsProcessed++;
            const tPerms = thread.permissionsFor(guild.members.me);
            if (!tPerms || !tPerms.has('ViewChannel') || !tPerms.has('ReadMessageHistory')) continue;

            let tLastId = null;
            let tBatch = 0;
            const maxThreadBatches = isDeep ? 5 : 1;

            while (tBatch < maxThreadBatches) {
              tBatch++;
              const tFetchOptions = { limit: 100 };
              if (tLastId) tFetchOptions.before = tLastId;

              const threadMsgs = await thread.messages.fetch(tFetchOptions).catch(() => null);
              if (!threadMsgs || threadMsgs.size === 0) break;

              for (const [, tMsg] of threadMsgs) {
                messagesScanned++;
                tLastId = tMsg.id;

                if (!tMsg.author?.bot && tMsg.content?.trim()) {
                  const archived = db.archiveMessage(tMsg);
                  if (archived) newMessagesArchived++;
                  evaluateAndIndexMessage(tMsg);
                }
              }

              if (threadMsgs.size < 100) break;
              await new Promise(r => setTimeout(r, 200));
            }
          }
        } catch (tErr) {
          // Ignore thread fetch errors for restricted channels
        }
      }
    }

    db.recordBotEvent({
      type: 'guild_crawl_completed',
      title: `Deep Crawl Completed: ${guild.name}`,
      details: {
        guildId: guild.id,
        guildName: guild.name,
        channelsProcessed,
        threadsProcessed,
        messagesScanned,
        newMessagesArchived,
        timestamp: new Date().toISOString()
      }
    });

    console.log(`[CRAWL] Finished crawl for "${guild.name}": processed ${channelsProcessed} channels, ${threadsProcessed} threads. Scanned ${messagesScanned} messages (${newMessagesArchived} new indexed).`);

    return {
      ok: true,
      guildId: guild.id,
      guildName: guild.name,
      channelsProcessed,
      threadsProcessed,
      messagesScanned,
      newMessagesArchived
    };
  } catch (err) {
    console.error(`[CRAWL] Error during crawl for ${guild.name}:`, err.message);
    return { ok: false, error: err.message };
  }
}

/**
 * Scan all text and forum channels across all connected guilds
 */
async function syncGuildChats(client, options = {}) {
  if (!client || !client.guilds) return;

  console.log('[CHAT_SYNC] Starting community chat sync across server(s)...');
  const targetGuildId = options.guildId || null;

  for (const [, guild] of client.guilds.cache) {
    if (targetGuildId && guild.id !== targetGuildId) continue;
    await deepCrawlAndEvaluateGuild(client, guild, options);
  }
  if (!targetGuildId) db.kvSet('chat_sync_last', Date.now());
}

/** A restart (every deploy) doesn't re-crawl when the last sync was under an hour ago. */
function bootSyncDue(now = Date.now()) {
  return now - Number(db.kvGet('chat_sync_last', 0) || 0) > 60 * 60 * 1000;
}

let syncInterval = null;

function startChatSyncScheduler(client) {
  // Run first sync 15 seconds after boot
  setTimeout(() => {
    if (bootSyncDue()) syncGuildChats(client, { deep: false }).catch(() => {});
    else console.log('[CHAT_SYNC] Skipped at boot: synced under an hour ago.');
  }, 15000);

  // Repeat every 5 hours (5 * 60 * 60 * 1000 = 18,000,000 ms)
  const FIVE_HOURS = 5 * 60 * 60 * 1000;
  if (!syncInterval) {
    syncInterval = setInterval(() => {
      syncGuildChats(client, { deep: false }).catch(() => {});
    }, FIVE_HOURS);
  }

  return syncInterval;
}

module.exports = {
  startChatSyncScheduler,
  syncGuildChats,
  deepCrawlAndEvaluateGuild,
  bootSyncDue
};
