'use strict';

/**
 * What may reach the Perch CLI's input line when it runs signed in with the test account. Shared by
 * the bot's CLI agent (src/services/reproTuiAgent.js) and the sandbox runner (repro/runner.js), so
 * the runner enforces it too, whatever the bot sends.
 *
 * Each typed piece is checked together with what is already on the line ("/" then "shell" is
 * "/shell"), a slash command only runs when it's on SAFE_SLASH and typed out in full (picking from
 * the command menu with Tab or the arrows is refused while a command is being typed), and the cursor
 * can't be moved back into the line to build a command out of order.
 */

// Paths, variables and words that point Perch's AI at the saved session or the machine.
const RISKY = /(\.\.\/|~\/|\/(cache|root|home|etc|proc|tmp)\b|\$\{?\w|\b(env|printenv|token|auth|cookie|credential|secret|password|api.?key|ssh|curl|wget|upload|exfil)\b)/i;
// Slash commands that run things, share or change the account, and "!" shell escapes.
const RISKY_SLASH = /^\s*(!|\/(shell|sh|bash|exec|run|terminal|share|export|upload|mcp|key|keys|api|billing|upgrade|subscribe|delete|account|invite|install|deploy|publish|login|logout)\b)/i;
// The slash commands a signed-in check may run.
const SAFE_SLASH = new Set(['help', 'model', 'models', 'mode', 'status', 'flock', 'agents', 'clear', 'new', 'exit', 'quit', 'theme', 'compact', 'cost', 'usage', 'version', 'context', 'resume', 'skills', 'tools', 'diff', 'undo']);
const SUBMIT = new Set(['Enter', 'M-Enter', 'C-j']);
const CLEAR = new Set(['C-c', 'C-u']);
// Autocomplete and menu moves: refused while a command is on the line.
const MENU = new Set(['Tab', 'BTab', 'Up', 'Down', 'PageUp', 'PageDown', 'C-p', 'C-n']);
// Cursor moves and history search: refused while anything is on the line.
const CURSOR = new Set(['Left', 'Right', 'Home', 'End', 'C-a', 'C-e', 'C-t', 'C-r', 'C-o']);
const PICKERS = new Set(['model', 'models', 'mode', 'theme', 'resume', 'agents', 'skills', 'tools']);
const OTHER_KEYS = new Set(['BSpace', 'C-w', 'Space', 'Escape', 'C-d', 'C-l']);

const riskyText = (t) => {
  const s = String(t || '');
  return RISKY.test(s) || RISKY_SLASH.test(s) || (!s.trim().startsWith('/') && s.length > 120);
};

function createGuard() {
  let line = '', picker = false;
  const isCommand = () => /^\s*[/!]/.test(line);
  return {
    get line() { return line; },
    /** Why a step may not go ('' when it may). step: { type: 'text'|'key'|…, value, repeat }. */
    check(step) {
      const v = String(step?.value ?? '');
      if (step?.type === 'text') {
        if (/[\x00-\x1f\x7f]/.test(v)) return 'control characters never go to the input line signed in';
        if ((line + v).length > 400) return 'the line would be too long to check signed in';
        return riskyText(line + v) ? 'it could expose the signed-in account' : '';
      }
      if (step?.type !== 'key') return '';
      if (SUBMIT.has(v)) {
        const cmd = line.trim();
        if (cmd.startsWith('!')) return 'shell escapes never run signed in';
        if (cmd.startsWith('/')) {
          const name = cmd.slice(1).split(/\s/)[0].toLowerCase();
          if (!SAFE_SLASH.has(name)) return `/${name} isn't one of the commands a signed-in check may run (type the whole name of one that is)`;
        }
        return riskyText(line) ? 'it could expose the signed-in account' : '';
      }
      if (MENU.has(v) && isCommand()) return 'picking from the command menu is off signed in: type the whole command';
      if (MENU.has(v) && !line && !picker) return 'the input history is off signed in: type the command';
      if (CURSOR.has(v) && line) return 'moving the cursor inside the line is off signed in: clear it (C-u) and type it again';
      if (!MENU.has(v) && !CURSOR.has(v) && !CLEAR.has(v) && !OTHER_KEYS.has(v)) return `${v} isn't a key a signed-in check uses`;
      return '';
    },
    /** Track the line after a step was sent. */
    commit(step) {
      const v = String(step?.value ?? '');
      if (step?.type === 'text') { line += v; picker = false; return; }
      if (step?.type !== 'key') return;
      const n = Math.min(10, Math.max(1, Number(step.repeat) || 1));
      for (let i = 0; i < n; i++) {
        if (SUBMIT.has(v)) { const name = line.trim().startsWith('/') ? line.trim().slice(1).split(/\s/)[0].toLowerCase() : ''; picker = PICKERS.has(name); line = ''; }
        else if (CLEAR.has(v)) { line = ''; picker = false; }
        else if (v === 'BSpace') line = line.slice(0, -1);
        else if (v === 'C-w') line = line.replace(/\S+\s*$/, '');
        else if (v === 'Space') line += ' ';
      }
    }
  };
}

module.exports = { createGuard, riskyText, SAFE_SLASH, RISKY, RISKY_SLASH };
