'use strict';

/**
 * Keeps the last N console lines in memory so the dashboard can show live logs.
 * Secrets that might appear in error messages are redacted.
 */

const util = require('util');

const MAX_LINES = 500;
const lines = [];
let installed = false;

const SECRET_PATTERNS = [
  /AIza[0-9A-Za-z_-]{20,}/g, // Google API keys
  /AQ\.[0-9A-Za-z_-]{20,}/g, // Google Cloud (Vertex express) API keys
  /ya29\.[0-9A-Za-z_.-]+/g, // OAuth tokens
  /nvapi-[0-9A-Za-z_-]{20,}/g, // NVIDIA API catalog keys
  /sk-or-(?:v1-)?[0-9A-Za-z_-]{20,}/g, // OpenRouter keys
  /\bsk-[0-9A-Za-z_-]{24,}/g, // other OpenAI-style keys
  /[MN][A-Za-z\d]{23,25}\.[\w-]{6}\.[\w-]{27,}/g, // Discord bot tokens
  /(x-goog-api-key|authorization)["']?\s*[:=]\s*["']?[^\s"',}]+/gi
];

function redact(s) {
  let out = s;
  for (const re of SECRET_PATTERNS) out = out.replace(re, '[redacted]');
  return out;
}

function push(level, args) {
  const text = redact(util.format(...args));
  const ts = new Date().toISOString().replace('T', ' ').slice(0, 19);
  for (const l of text.split('\n').slice(0, 20)) {
    lines.push({ ts, level, text: l.slice(0, 1000) });
  }
  if (lines.length > MAX_LINES) lines.splice(0, lines.length - MAX_LINES);
}

function install() {
  if (installed) return;
  installed = true;
  for (const level of ['log', 'info', 'warn', 'error']) {
    const orig = console[level].bind(console);
    console[level] = (...args) => {
      push(level, args);
      orig(...args);
    };
  }
}

function getLines(limit = 200, { level = null } = {}) {
  const list = level ? lines.filter(l => l.level === level) : lines;
  return list.slice(-Math.max(1, Math.min(limit, MAX_LINES)));
}

module.exports = { install, getLines, redact };
