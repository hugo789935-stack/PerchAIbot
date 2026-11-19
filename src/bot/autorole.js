'use strict';

const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const config = require('../config');

/**
 * Ensure platform roles exist in the guild, creating any that are missing.
 */
async function setupRoles(guild) {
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
          reason: `Perch AI platform auto-role for ${def.label}`
        });
      } catch (err) {
        console.error(`Failed to create role for ${def.label}:`, err.message);
      }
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

/**
 * Generate the Auto-Role Embed and Button row.
 */
function createRolePanel() {
  const definitions = config.roles?.definitions || {};

  const row = new ActionRowBuilder();
  for (const [key, def] of Object.entries(definitions)) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`autorole_${key}`)
        .setLabel(def.label)
        .setEmoji(def.emoji)
        .setStyle(ButtonStyle.Secondary)
    );
  }

  return {
    content: '## Platform roles\nPick the systems you use to get the matching role. Tap again to remove it.',
    components: [row],
    allowedMentions: { parse: [] }
  };
}

/**
 * Handle button interactions for auto-roles
 */
async function handleRoleButton(interaction) {
  if (!interaction.isButton() || !interaction.customId.startsWith('autorole_')) return false;

  const key = interaction.customId.replace('autorole_', '');
  const def = config.roles?.definitions?.[key];

  if (!def || !def.roleId) {
    await interaction.reply({
      content: 'Role button not configured. An admin must run `/setup-roles`.',
      ephemeral: true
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
    await interaction.reply({
      content: `Role ${def.label} not found. Please re-run \`/setup-roles\`.`,
      ephemeral: true
    });
    return true;
  }

  const member = interaction.member;
  try {
    if (member.roles.cache.has(role.id)) {
      await member.roles.remove(role);
      await interaction.reply({
        content: `Removed ${def.label} role.`,
        ephemeral: true
      });
    } else {
      await member.roles.add(role);
      await interaction.reply({
        content: `Added ${def.label} role.`,
        ephemeral: true
      });
    }
  } catch (err) {
    await interaction.reply({
      content: `Could not update role: ${err.message}`,
      ephemeral: true
    });
  }

  return true;
}

module.exports = {
  setupRoles,
  createRolePanel,
  handleRoleButton
};
