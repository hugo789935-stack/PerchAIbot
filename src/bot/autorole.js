'use strict';

const { MessageFlags } = require('discord.js');

const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const config = require('../config');

/**
 * Ensure platform roles exist in the guild, creating any that are missing.
 */
async function setupRoles(guild) {
  if (config.guildId && String(guild.id) !== String(config.guildId)) throw new Error('run it on the main server');
  const definitions = config.roles?.definitions || {};
  const updatedDefinitions = { ...definitions };

  for (const [key, def] of Object.entries(definitions)) {
    let role = null;
    if (def.roleId) {
      role = guild.roles.cache.get(def.roleId);
    }
    if (!role) {
      role = guild.roles.cache.find(r => r.name.toLowerCase() === def.label.toLowerCase());
    }
    if (!role) {
      try {
        role = await guild.roles.create({
          name: def.label,
          mentionable: Boolean(def.mentionable),
          reason: `Perch AI auto-role for ${def.label}`
        });
      } catch (err) {
        console.error(`Failed to create role for ${def.label}:`, err.message);
      }
    } else if (def.mentionable && !role.mentionable) {
      await role.setMentionable(true, 'Ping role: members opt in to be notified').catch(() => {});
    }
    if (role) {
      updatedDefinitions[key] = {
        ...def,
        roleId: role.id
      };
    }
  }

  config.roles.definitions = updatedDefinitions;
  config.saveConfig({ roles: config.roles });
  return updatedDefinitions;
}

/** One panel for a group of roles, the buttons in rows of 5 (Discord's maximum per row). */
function createRolePanel(group = 'platform') {
  const definitions = Object.values(config.roles?.definitions || {}).filter(d => (d.group || 'platform') === group);

  const rows = [new ActionRowBuilder()];
  for (const def of definitions) {
    if (rows[rows.length - 1].components.length >= 5) rows.push(new ActionRowBuilder());
    rows[rows.length - 1].addComponents(
      new ButtonBuilder()
        .setCustomId(`autorole_${def.key}`)
        .setLabel(def.label)
        .setEmoji(def.emoji)
        .setStyle(ButtonStyle.Secondary)
    );
  }

  const content = group === 'ping'
    ? '## 🔔 What do you want to hear about?\nPick a role and we\'ll ping it instead of everyone when there\'s news of that kind. Press again to turn it off.\n-# 📣 News: big announcements · 🆕 Releases: new versions and what changed · 🎉 Promos: free weekends, passes and giveaways · 🚀 Showcase: what members build'
    : '## 💻 What do you run Perch on?\nPick the systems you use. When you report a bug, the team sees your platform right away. Press again to remove it.';
  return { content, components: rows, allowedMentions: { parse: [] } };
}

/** Every panel, platform first, ready to post in order into the roles channel. */
function createRolePanels() {
  return [createRolePanel('platform'), createRolePanel('ping')].filter(p => p.components[0]?.components.length);
}

/**
 * Handle button interactions for auto-roles
 */
async function handleRoleButton(interaction) {
  if (!interaction.isButton() || !interaction.customId.startsWith('autorole_')) return false;

  const key = interaction.customId.replace('autorole_', '');
  const def = config.roles?.definitions?.[key];

  if (!def || !def.roleId) {
    console.warn(`[ROLES] button ${key} pressed but not configured (run /setup-roles)`);
    await interaction.reply({
      content: 'That role isn\'t set up right now. Please let a moderator know.',
      flags: MessageFlags.Ephemeral
    });
    return true;
  }

  let role = interaction.guild.roles.cache.get(def.roleId);
  if (!role) {
    role = await interaction.guild.roles.fetch(def.roleId).catch(() => null);
  }
  if (!role) {
    role = interaction.guild.roles.cache.find(r => r.name.toLowerCase() === def.label.toLowerCase());
  }

  if (!role) {
    console.warn(`[ROLES] role "${def.label}" (${def.roleId}) not found: re-run /setup-roles`);
    await interaction.reply({
      content: `The **${def.label}** role isn't available right now. Please let a moderator know.`,
      flags: MessageFlags.Ephemeral
    });
    return true;
  }

  const member = interaction.member;
  // A misconfigured definition must never hand out a managed or an elevated role.
  const me = interaction.guild.members?.me;
  const ELEVATED = require('../services/serverTools').ELEVATED;
  if (role.id === interaction.guild.id || role.managed || ELEVATED.some(f => role.permissions?.has?.(f)) || !me?.roles?.highest || role.comparePositionTo(me.roles.highest) >= 0) {
    console.warn(`[ROLES] role "${def.label}" (${def.roleId}) is managed or above the bot: fix /setup-roles`);
    await interaction.reply({
      content: `The **${def.label}** role isn't available right now. Please let a moderator know.`,
      flags: MessageFlags.Ephemeral
    });
    return true;
  }
  try {
    if (member.roles.cache.has(role.id)) {
      await member.roles.remove(role);
      await interaction.reply({
        content: `Removed the **${def.label}** role. Press the button again to get it back.`,
        flags: MessageFlags.Ephemeral
      });
    } else {
      await member.roles.add(role);
      await interaction.reply({
        content: `✅ You now have the **${def.label}** role. Press the button again to remove it.`,
        flags: MessageFlags.Ephemeral
      });
    }
  } catch (err) {
    // Members see a plain line; the reason (usually the bot's role sitting below this one) goes to the log.
    console.warn(`[ROLES] could not update "${def.label}" for ${interaction.user?.tag || interaction.user?.id}: ${err.message}`);
    await interaction.reply({
      content: 'I couldn\'t change that role just now. Please try again in a minute, and let a moderator know if it keeps failing.',
      flags: MessageFlags.Ephemeral
    }).catch(() => {});
  }

  return true;
}

module.exports = {
  setupRoles,
  createRolePanel,
  createRolePanels,
  handleRoleButton
};
