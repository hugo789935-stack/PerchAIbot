'use strict';

/**
 * Voice messages: Discord voice notes can't @mention anyone, so the bot listens when the voice note
 * is a reply to the bot, is from the author of a help-forum post in their post, or comes right after
 * the bot answered that member in the channel. It transcribes it with Gemini (the free text models
 * can't hear audio), shows the transcript, and answers it like a typed question.
 * Up to 3 minutes / 8 MB. config.voice: { enabled (default true), maxSeconds (180) }.
 */

const { MessageFlags } = require('discord.js');
const config = require('../config');

const cfg = () => config.voice || {};
const AUDIO = /\.(ogg|oga|opus|mp3|m4a|wav|webm|aac)$/i;

function audioOf(message) {
  return [...(message?.attachments?.values?.() || [])].find(a => /^audio\//i.test(a.contentType || '') || AUDIO.test(a.name || '')) || null;
}

function isVoice(message) {
  if (cfg().enabled === false) return false;
  const voiceFlag = Boolean(message?.flags?.has?.(MessageFlags.IsVoiceMessage));
  return Boolean(audioOf(message)) && (voiceFlag || !String(message.content || '').trim());
}

/** { text, seconds } or { error }. deps: { ai, fetchImpl }. */
async function transcribe(message, deps = {}) {
  const att = audioOf(message);
  if (!att) return { error: 'no audio' };
  const max = cfg().maxSeconds ?? 180;
  if ((att.duration && att.duration > max) || (att.size && att.size > 8 * 1024 * 1024)) return { error: 'too long' };
  const ai = deps.ai || require('../ai/gemini');
  if (!deps.ai && !ai.geminiConfigured()) return { error: 'no audio model' };
  const res = await (deps.fetchImpl || fetch)(att.url, { signal: AbortSignal.timeout(20000) }).catch(() => null);
  if (!res?.ok) return { error: 'download failed' };
  const data = Buffer.from(await res.arrayBuffer()).toString('base64');
  const mimeType = (att.contentType || 'audio/ogg').split(';')[0];
  const models = [config.ai?.fastModel, ...(config.ai?.fallbackModels || [])].filter(m => m && !String(m).startsWith('oai:'));
  for (const model of models) {
    try {
      const out = await ai.generate(model, {
        contents: [{ role: 'user', parts: [{ inlineData: { mimeType, data } }, { text: 'Transcribe this voice message word for word, in its own language. Only the transcript, no notes. If nothing is said, reply with an empty line.' }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 1200, thinkingConfig: { thinkingLevel: 'LOW' } }
      }, { timeoutMs: 40000, retries: 1 });
      const text = String(out?.text || '').trim().replace(/^["“]|["”]$/g, '');
      if (out && !out.blocked) return text ? { text, seconds: att.duration || null } : { error: 'nothing said' };
    } catch (e) { /* next model */ }
  }
  return { error: 'no answer' };
}

module.exports = { isVoice, transcribe, audioOf };
