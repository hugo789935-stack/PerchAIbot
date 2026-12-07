'use strict';

/**
 * Minimal Gemini client for Google Cloud Vertex AI.
 *
 * Auth, in order:
 *   1. AI_API_KEY (a Google Cloud API key bound to the project) → x-goog-api-key header.
 *   2. GCE/Cloud Run metadata server token (when deployed on Google Cloud).
 *   3. `gcloud auth print-access-token` (local development), run asynchronously.
 *
 * Endpoint: https://aiplatform.googleapis.com/v1/projects/{PROJECT}/locations/{LOCATION}/publishers/google/models/{MODEL}:generateContent
 * The Gemini 4 models (Hydrogen, Carbon, Argon) are served from the `global` location.
 */

const { execFile } = require('child_process');
const config = require('../config');
const oai = require('./openaiCompat');

const RETRYABLE = new Set([408, 429, 500, 502, 503, 504]);

class GeminiError extends Error {
  constructor(message, { status = 0, code = '', retryable = false, model = '' } = {}) {
    super(message);
    this.name = 'GeminiError';
    this.status = status;
    this.code = code;
    this.retryable = retryable;
    this.model = model;
  }
}

/**
 * Two backends with the same request/response format:
 *  - "vertex" (default): Google Cloud Vertex AI — AI_API_KEY + GCP_PROJECT_ID (+ GCP_LOCATION).
 *  - "aistudio": Google AI Studio / Gemini API — just AI_API_KEY (set AI_PROVIDER=aistudio).
 */
function settings() {
  const raw = String(process.env.AI_PROVIDER || 'vertex').toLowerCase();
  const provider = ['aistudio', 'ai-studio', 'gemini', 'gemini-api', 'generativelanguage'].includes(raw) ? 'aistudio' : 'vertex';
  return {
    provider,
    apiKey: process.env.AI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY || '',
    project: process.env.GCP_PROJECT_ID || process.env.GCP_PROJECT || process.env.GOOGLE_CLOUD_PROJECT || '',
    location: process.env.GCP_LOCATION || 'global',
    baseUrl: provider === 'aistudio'
      ? (process.env.AI_STUDIO_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '')
      : ((process.env.AI_BASE_URL || '').includes('aiplatform') ? process.env.AI_BASE_URL : 'https://aiplatform.googleapis.com/v1').replace(/\/+$/, '')
  };
}

/** "gemini-3.5-flash-lite" → "Gemini 3.5 Flash-Lite", "gemini-4-hydrogen" → "Gemini 4 Hydrogen". */
function modelLabel(id) {
  if (oai.isOai(id)) return oai.label(id);
  return String(id || '')
    .replace(/^gemini-/, 'Gemini ')
    .replace(/-lite\b/, '-Lite')
    .split(/-(?=[a-z])/)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
    .replace(/ Lite\b/, '-Lite')
    .replace(/\bGemini (\d)/, 'Gemini $1');
}

/** Gemini switched off on purpose (AI_GEMINI=off): the free models answer everything. */
const geminiOff = () => ['0', 'false', 'no', 'off'].includes(String(process.env.AI_GEMINI || '').trim().toLowerCase());

/** Google credentials are set (Vertex: key or project; AI Studio: key) and Gemini isn't switched off. */
function geminiConfigured() {
  if (geminiOff()) return false;
  const s = settings();
  return s.provider === 'aistudio' ? Boolean(s.apiKey) : Boolean(s.apiKey || s.project);
}

// After Google refuses the key or the billing (401/403), skip Gemini for a while instead of
// asking it again on every request: the free models answer meanwhile.
let geminiDownUntil = 0;
let geminiDownReason = '';
const geminiReady = () => geminiConfigured() && Date.now() >= geminiDownUntil;
function markGeminiDown(err) {
  // Only worth it when a free model can answer meanwhile; otherwise keep asking Google.
  if (!oai.enabled()) return;
  geminiDownUntil = Date.now() + 15 * 60000;
  geminiDownReason = String(err?.message || '').slice(0, 160);
}

/**
 * "free" (the OpenAI-compatible models answer everything first, Gemini is the backup) or "gemini"
 * (Gemini first; the free models still take text-only requests first unless ai.textFirst is false).
 * AI_PRIMARY picks; without it, "free" when no Google credentials are set.
 */
function primary() {
  const raw = String(process.env.AI_PRIMARY || '').trim().toLowerCase();
  if (raw === 'free' || raw === 'oai' || raw === 'openai') return 'free';
  if (raw === 'gemini' || raw === 'google') return 'gemini';
  return geminiConfigured() ? 'gemini' : 'free';
}

/** With Gemini leading, text-only requests still try the free models first unless AI_TEXT_FIRST=false (or ai.textFirst: false). */
function textFirst() {
  const raw = String(process.env.AI_TEXT_FIRST || '').trim().toLowerCase();
  if (['0', 'false', 'no', 'off'].includes(raw)) return false;
  if (['1', 'true', 'yes', 'on'].includes(raw)) return true;
  return config.ai?.textFirst !== false;
}

function isConfigured() {
  // The OpenAI-compatible models alone are enough: the vision ones read pictures too.
  return geminiConfigured() || oai.enabled();
}

/**
 * The order to try models in. `models` are the caller's Gemini models (or explicit oai: ids).
 * Requests with pictures only go to models that can read them.
 */
function buildChain(models, body) {
  const media = oai.hasMedia(body);
  const list = (models || []).filter(Boolean);
  // An explicit oai: id (e.g. the model that answered the first tool turn) goes first; the other
  // free models still follow it, so one busy free model doesn't end a tool conversation.
  const pinned = list.filter(m => oai.isOai(m) && (!media || oai.canSee(m)));
  const gem = list.filter(m => !oai.isOai(m) && geminiReady());
  const free = oai.chain({ media }).filter(m => !pinned.includes(m));
  const freeFirst = free.length > 0 && (primary() === 'free' || gem.length === 0 || (textFirst() && !media && !pinned.length));
  return [...new Set([...pinned, ...(freeFirst ? [...free, ...gem] : [...gem, ...free])])];
}

/**
 * Models for background work (profiles, reports, retries): NVIDIA first (no daily cap), then the other
 * free ones, then the normal chain, so members' questions keep OpenRouter's 50 a day.
 */
function backgroundModels() {
  const free = oai.chain({ media: false });
  const nv = free.filter(m => oai.parseId(m).provider === 'nvidia');
  return [...nv, ...free.filter(m => !nv.includes(m)), config.ai?.fastModel, ...(config.ai?.fallbackModels || [])].filter(Boolean);
}

/** What answers a normal text question right now, for the bot's "what model are you?" line. */
function describeModel(models) {
  const first = buildChain(models, { contents: [{ role: 'user', parts: [{ text: 'hi' }] }] })[0] || (models || [])[0] || '';
  if (oai.isOai(first)) return oai.label(first) === oai.providerLabel(first) ? oai.label(first) : `${oai.label(first)}, through ${oai.providerLabel(first)}`;
  return `Google's ${modelLabel(first)} via Google Cloud`;
}

/** "nvidia", "openrouter", "text", "vertex" or "aistudio": where an answer's model ran. */
function providerOf(model) {
  return oai.isOai(model) ? oai.parseId(model).provider : settings().provider;
}

/** Tests: forget that Gemini was down and every free-model counter. */
function resetState() { geminiDownUntil = 0; geminiDownReason = ''; oai.reset(); }

/** Gemini's state, for the dashboard. */
const geminiStatus = () => ({ configured: geminiConfigured(), down: Date.now() < geminiDownUntil ? geminiDownReason || 'refused' : '', primary: primary() });

// --- OAuth fallback (no API key) -------------------------------------------

let cachedToken = null;
let tokenExpiry = 0;

function gcloudToken() {
  return new Promise((resolve) => {
    execFile('gcloud', ['auth', 'print-access-token'], { timeout: 8000 }, (err, stdout) => {
      const t = String(stdout || '').trim();
      resolve(!err && t.startsWith('ya29.') ? t : null);
    });
  });
}

async function getAccessToken() {
  if (cachedToken && tokenExpiry > Date.now() + 60000) return cachedToken;
  try {
    const res = await fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token', {
      headers: { 'Metadata-Flavor': 'Google' },
      signal: AbortSignal.timeout(1500)
    });
    if (res.ok) {
      const data = await res.json();
      if (data.access_token) {
        cachedToken = data.access_token;
        tokenExpiry = Date.now() + (data.expires_in || 3600) * 1000;
        return cachedToken;
      }
    }
  } catch (e) { /* not on GCP */ }
  const t = await gcloudToken();
  if (t) {
    cachedToken = t;
    tokenExpiry = Date.now() + 30 * 60000;
  }
  return t;
}

async function buildRequest(model) {
  const s = settings();
  const headers = { 'Content-Type': 'application/json' };
  let url;
  if (s.provider === 'aistudio') {
    if (!s.apiKey) throw new GeminiError('AI_PROVIDER=aistudio needs AI_API_KEY', { code: 'NO_CREDENTIALS' });
    return { url: `${s.baseUrl}/models/${encodeURIComponent(model)}:generateContent`, headers: { ...headers, 'x-goog-api-key': s.apiKey } };
  }
  if (s.project) {
    url = `${s.baseUrl}/projects/${encodeURIComponent(s.project)}/locations/${encodeURIComponent(s.location)}/publishers/google/models/${encodeURIComponent(model)}:generateContent`;
  } else {
    // Vertex "express" endpoint: project inferred from the API key (regional default).
    url = `${s.baseUrl}/publishers/google/models/${encodeURIComponent(model)}:generateContent`;
  }
  if (s.apiKey) {
    headers['x-goog-api-key'] = s.apiKey;
  } else {
    const token = await getAccessToken();
    if (!token) throw new GeminiError('No Google Cloud credentials: set AI_API_KEY (and GCP_PROJECT_ID) in .env', { code: 'NO_CREDENTIALS' });
    headers.Authorization = `Bearer ${token}`;
  }
  return { url, headers };
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// At most ai.maxConcurrent model requests in flight at once (default 3), the rest wait their turn:
// a self-hosted model (e.g. Perch's own DeepSeek) slows down under parallel requests, not volume.
let inFlight = 0;
const waiting = [];
function acquireSlot() {
  const max = Math.max(1, Number(config.ai?.maxConcurrent) || 3);
  if (inFlight < max) { inFlight += 1; return Promise.resolve(); }
  return new Promise(resolve => waiting.push(resolve));
}
function releaseSlot() {
  const next = waiting.shift();
  if (next) next(); else inFlight = Math.max(0, inFlight - 1);
}
const slotStats = () => ({ inFlight, waiting: waiting.length, text: oai.stats(), gemini: geminiStatus() });

/**
 * One generateContent call with retries on transient errors.
 * @returns {Promise<{ content, parts, text, functionCalls, finishReason, usage, model }>}
 */
/**
 * Vertex/Gemini refuse an "id" on functionCall / functionResponse parts (Unknown name "id"), and the free models'
 * calls carry one: after a free model's tool turn, a fallback to Gemini would fail, and that failure knocked out
 * every Gemini model. The ids go before the request.
 */
function stripCallIds(body) {
  let changed = false;
  const contents = (body.contents || []).map(c => ({ ...c, parts: (c.parts || []).map((p) => {
    if (p.functionCall && 'id' in p.functionCall) { changed = true; const { id, ...fc } = p.functionCall; return { ...p, functionCall: fc }; }
    if (p.functionResponse && 'id' in p.functionResponse) { changed = true; const { id, ...fr } = p.functionResponse; return { ...p, functionResponse: fr }; }
    return p;
  }) }));
  return changed ? { ...body, contents } : body;
}

async function generate(model, body, { timeoutMs = config.ai?.timeoutMs || 45000, retries = 2, signal = null } = {}) {
  if (oai.isOai(model)) return generateOai(model, body, { timeoutMs, signal });
  body = stripCallIds(body);
  let lastErr = null;
  let tokenRetried = false;
  for (let attempt = 0; attempt <= retries; attempt++) {
    let controller = null;
    try {
      const { url, headers } = await buildRequest(model);
      if (signal?.aborted) throw new GeminiError('Cancelled', { code: 'CANCELLED', model });
      // Wait for a free slot first, so waiting in line doesn't eat into this request's deadline.
      await acquireSlot();
      // Hard deadline: abort the request AND reject even if the abort doesn't propagate.
      controller = new AbortController();
      if (signal) {
        if (signal.aborted) { releaseSlot(); throw new GeminiError('Cancelled', { code: 'CANCELLED', model }); }
        signal.addEventListener('abort', () => controller.abort(signal.reason), { once: true });
      }
      let timer;
      const deadline = new Promise((_, reject) => {
        timer = setTimeout(() => {
          const e = new Error('deadline');
          e.name = 'TimeoutError';
          controller.abort(e);
          reject(e);
        }, timeoutMs);
      });
      let raw;
      let res;
      try {
        res = await Promise.race([fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: controller.signal }), deadline]);
        raw = await Promise.race([res.text(), deadline]);
      } finally {
        clearTimeout(timer);
        releaseSlot();
      }
      let data = {};
      try { data = raw ? JSON.parse(raw) : {}; } catch (e) { /* non-JSON */ }

      if (!res.ok) {
        const msg = data?.error?.message || raw.slice(0, 300) || `HTTP ${res.status}`;
        // A cached OAuth token Google no longer accepts (revoked, rotated): dropped, and the request tried once with a new one.
        if (res.status === 401 && !settings().apiKey && !tokenRetried) {
          tokenRetried = true;
          cachedToken = null;
          tokenExpiry = 0;
          continue;
        }
        if (res.status === 400 && /thinking/i.test(msg) && body.generationConfig?.thinkingConfig) {
          // Some models don't support thinking controls: retry once without them.
          body = { ...body, generationConfig: { ...body.generationConfig } };
          delete body.generationConfig.thinkingConfig;
          continue;
        }
        if (res.status === 400 && /signature/i.test(msg) && !body.__strippedSignatures) {
          // A thought signature from another model was rejected: retry once without them.
          body = stripSignatures(body);
          continue;
        }
        throw new GeminiError(`${settings().provider === 'aistudio' ? 'Gemini API' : 'Vertex AI'} ${res.status} (${model}): ${msg}`, {
          status: res.status,
          code: data?.error?.status || '',
          retryable: RETRYABLE.has(res.status),
          model
        });
      }

      const candidate = data.candidates?.[0];
      const parts = candidate?.content?.parts || [];
      const text = parts.filter(p => typeof p.text === 'string' && !p.thought).map(p => p.text).join('').trim();
      return {
        content: candidate?.content || { role: 'model', parts: [] },
        parts,
        text,
        functionCalls: parts.filter(p => p.functionCall).map(p => p.functionCall),
        finishReason: candidate?.finishReason || '',
        blocked: Boolean(data.promptFeedback?.blockReason),
        usage: {
          input: data.usageMetadata?.promptTokenCount || 0,
          output: (data.usageMetadata?.candidatesTokenCount || 0) + (data.usageMetadata?.thoughtsTokenCount || 0)
        },
        model: data.modelVersion || model
      };
    } catch (err) {
      // Our own deadline aborting the request is a timeout, whatever error the aborted fetch threw.
      const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError' || Boolean(controller?.signal.aborted && !signal?.aborted);
      lastErr = err instanceof GeminiError
        ? err
        : new GeminiError(isTimeout ? `Vertex AI timeout after ${timeoutMs}ms (${model})` : `Vertex AI request failed (${model}): ${err.message}`, {
          retryable: !isTimeout, code: isTimeout ? 'TIMEOUT' : 'NETWORK', model
        });
      if (signal?.aborted || lastErr.code === 'CANCELLED' || !lastErr.retryable || attempt === retries) break;
      await sleep(600 * (attempt + 1) + Math.random() * 400);
    }
  }
  // A 400 fix-up (no thinking controls / no signatures) can use the last attempt without an error yet.
  throw lastErr || new GeminiError(`Vertex AI kept refusing the request (${model})`, { status: 400, model });
}

/**
 * A model behind an OpenAI-compatible API (openaiCompat.js: NVIDIA, OpenRouter, the TEXT_AI
 * endpoint). It never queues: when its provider is busy or at a limit, or the request has pictures
 * it can't read, the error hands the request to the next model at once. A model that refuses JSON
 * mode or tools gets the same request once more without them.
 */
async function generateOai(model, body, { timeoutMs, signal }) {
  const { provider: name, model: raw } = oai.parseId(model);
  const p = oai.provider(name);
  if (!p) throw new GeminiError('This model is not set up', { code: 'OFF', model });
  if (oai.hasMedia(body) && !p.vision.includes(raw)) throw new GeminiError('This model can\'t read images', { code: 'TEXT_ONLY', model });
  // A video or a voice note: the OpenAI-compatible models only read pictures. With Gemini there, it goes to
  // Gemini; without it, the model answers with a note that the file was left out (better than no answer).
  if (oai.hasOtherMedia(body) && geminiReady()) throw new GeminiError('This model can\'t read video or audio', { code: 'TEXT_ONLY', model });
  if (signal?.aborted) throw new GeminiError('Cancelled', { code: 'CANCELLED', model });
  const why = oai.acquire(model);
  if (why) throw new GeminiError(`${p.label} is ${why}`, { code: 'BUSY', model });
  const controller = new AbortController();
  const onAbort = () => controller.abort(signal.reason);
  signal?.addEventListener('abort', onAbort, { once: true });
  const limit = Math.min(Math.max(timeoutMs || 45000, 30000), Number(process.env.AI_FREE_TIMEOUT_MS || process.env.TEXT_AI_TIMEOUT_MS) || 90000);
  const timer = setTimeout(() => controller.abort(new Error('deadline')), limit);
  let ok = false;
  let failure = '';
  try {
    let req = oai.toChatRequest(raw, body, { provider: name });
    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await fetch(`${p.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(p.headers || {}), ...(p.apiKey ? { authorization: `Bearer ${p.apiKey}` } : {}) },
        body: JSON.stringify(req),
        signal: controller.signal
      });
      const text = await res.text();
      let data = {};
      try { data = text ? JSON.parse(text) : {}; } catch (e) { /* non-JSON */ }
      const msg = String(data?.error?.message || data?.detail || text || '').slice(0, 300);
      if (!res.ok) {
        if (res.status === 400 && req.response_format && /response_format|json|guided/i.test(msg)) {
          req = { ...req };
          delete req.response_format;
          continue;
        }
        if (res.status === 400 && req.tools && /tool|function/i.test(msg)) {
          req = { ...req };
          delete req.tools;
          delete req.tool_choice;
          continue;
        }
        if (res.status === 400 && req.reasoning && /reasoning/i.test(msg)) {
          req = { ...req };
          delete req.reasoning;
          continue;
        }
        // A model behind NVIDIA that has no thinking switch: ask again without it.
        if (res.status === 400 && req.chat_template_kwargs && /chat_template|enable_thinking|kwargs|unexpected/i.test(msg)) {
          req = { ...req };
          delete req.chat_template_kwargs;
          continue;
        }
        oai.noteError(model, res.status, msg, res.headers);
        throw new GeminiError(`${p.label} ${res.status} (${raw}): ${msg.slice(0, 200)}`, { status: res.status, code: 'TEXT_MODEL', model });
      }
      // OpenRouter can answer 200 with an error inside (the upstream provider failed).
      if (!Array.isArray(data?.choices) || !data.choices.length) {
        const code = Number(data?.error?.code) || 0;
        oai.noteError(model, code, msg, res.headers);
        throw new GeminiError(`${p.label} gave no answer (${raw}): ${msg.slice(0, 200) || 'empty'}`, { status: code, code: 'TEXT_MODEL', model });
      }
      const decls = (body.tools || []).flatMap(t => t.functionDeclarations || []);
      const offered = new Set(decls.map(d => d.name));
      // Each tool's parameters: a value written as text is typed by them (a Discord id stays a string).
      const schemas = new Map(decls.map(d => [d.name, d.parameters || {}]));
      const out = oai.fromChatResponse(data, raw, model, offered, schemas);
      if (!out.text && !out.functionCalls.length) {
        throw new GeminiError(`${p.label} answered with nothing (${raw}, ${out.finishReason || 'no reason'})`, { code: 'EMPTY', model });
      }
      ok = true;
      return out;
    }
    throw new GeminiError(`${p.label} refused the request (${raw})`, { code: 'TEXT_MODEL', model });
  } catch (err) {
    failure = err.message;
    if (err instanceof GeminiError) throw err;
    if (signal?.aborted) throw new GeminiError('Cancelled', { code: 'CANCELLED', model });
    throw new GeminiError(`${p.label} request failed (${raw}): ${err.message}`, { code: err.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK', model });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener?.('abort', onAbort);
    oai.release(model, { ok, error: failure });
  }
}

function stripSignatures(body) {
  const clone = JSON.parse(JSON.stringify(body));
  for (const c of clone.contents || []) {
    for (const part of c.parts || []) delete part.thoughtSignature;
  }
  Object.defineProperty(clone, '__strippedSignatures', { value: true, enumerable: false });
  return clone;
}

/**
 * Hedged fallback across models (e.g. Hydrogen → Argon → 3.5 Flash).
 *
 * The first model starts immediately. If it hasn't answered after `hedgeMs`, the next
 * model starts in parallel; the first successful answer wins and the others are
 * cancelled. A model that fails outright hands over to the next one at once.
 * Vertex AI occasionally has multi-second latency spikes; this keeps answers fast.
 */
/**
 * Like fallbackOnce, but when every model failed and a free provider only hit its per-minute limit (a
 * burst of questions), it waits that moment out (AI_RATE_LIMIT_WAIT_MS, 20 s at most) and tries once
 * more, instead of the member getting "I can't reach my AI model".
 */
async function generateWithFallback(models, body, opts = {}) {
  try {
    return await fallbackOnce(models, body, opts);
  } catch (err) {
    const max = Number(process.env.AI_RATE_LIMIT_WAIT_MS ?? 20000);
    if (opts._waited || !(max > 0) || opts.signal?.aborted) throw err;
    const limited = [...new Set([...(models || []).filter(oai.isOai), ...oai.chain({ media: oai.hasMedia(body) })])]
      .map(m => [m, oai.rateLimitedFor(m)]).filter(([, ms]) => ms > 0);
    if (!limited.length) throw err;
    const wait = Math.min(max, ...limited.map(([, ms]) => ms));
    console.warn(`[AI] every model failed and ${limited.map(([m]) => oai.providerLabel?.(m) || m).join(', ')} is at its per-minute limit: retrying in ${Math.round(wait / 1000)} s`);
    await new Promise(r => setTimeout(r, wait));
    // The short per-minute pauses (a guess of 60 s, not the provider's real reset) are lifted to try once more;
    // a pause for the rest of the day keeps its own reason and is never lifted here (clearRateLimit).
    for (const [m] of limited) oai.clearRateLimit(m);
    return fallbackOnce(models, body, { ...opts, _waited: true });
  }
}

async function fallbackOnce(models, body, opts = {}) {
  const chain = buildChain(models, body);
  if (chain.length === 0) {
    throw new GeminiError(oai.hasMedia(body) && isConfigured() ? 'No model that can read images is set up' : 'No models configured', { code: 'NO_MODELS' });
  }
  // Free / self-hosted models are slower: give them longer before the next model starts next to them.
  // opts.forceHedgeMs: a caller that knows the call is short (an answer written from tool results) can
  // start the next model sooner than the free-model floor.
  const hedgeMs = opts.forceHedgeMs ?? (oai.isOai(chain[0]) ? Math.max(opts.hedgeMs ?? 0, Number(process.env.AI_FREE_HEDGE_MS || process.env.TEXT_AI_HEDGE_MS || 8000)) : (opts.hedgeMs ?? Number(process.env.AI_HEDGE_MS || 10000)));
  const controllers = [];
  const errors = [];

  return new Promise((resolve, reject) => {
    let settled = false;
    let next = 0;
    let running = 0;
    let hedgeTimer = null;

    const finish = (fn, val) => {
      if (settled) return;
      settled = true;
      clearTimeout(hedgeTimer);
      for (const c of controllers) c.abort(new Error('superseded'));
      fn(val);
    };

    const launch = () => {
      if (settled || next >= chain.length) return;
      const model = chain[next++];
      const controller = new AbortController();
      controllers.push(controller);
      running++;
      clearTimeout(hedgeTimer);
      if (next < chain.length) hedgeTimer = setTimeout(launch, hedgeMs);
      generate(model, body, { ...opts, signal: controller.signal, retries: opts.retries ?? 1 })
        .then(res => finish(resolve, res))
        .catch((err) => {
          running--;
          if (settled) return;
          if (err.code !== 'CANCELLED') {
            errors.push(err);
            if (!['BUSY', 'TEXT_ONLY'].includes(err.code)) console.warn(`[AI] ${model} failed (${String(err.message).slice(0, 160)})`);
          }
          // Google refusing the key or billing, or the request itself: another Gemini model won't help,
          // so skip the rest of them (and Gemini for a while on 401/403). Free models still get a go.
          if (!oai.isOai(model) && (err.status === 401 || err.status === 403 || (err.status === 400 && !/signature/i.test(err.message)))) {
            if (err.status !== 400) markGeminiDown(err);
            const rest = chain.slice(next).filter(oai.isOai);
            chain.length = next;
            chain.push(...rest);
            if (!rest.length && running === 0) return finish(reject, err);
          }
          if (next < chain.length) launch();
          else if (running === 0) finish(reject, errors[errors.length - 1] || err);
        });
    };

    launch();
  });
}

/** Generate an image with a Gemini image model. Returns { buffer, mimeType, text } or throws. */
async function generateImage(prompt, { model = config.ai?.imageModel || 'gemini-3.1-flash-image', timeoutMs = 90000 } = {}) {
  const res = await generate(model, {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { responseModalities: ['IMAGE', 'TEXT'], temperature: 0.8 }
  }, { timeoutMs, retries: 1 });
  const img = res.parts.find(p => p.inlineData?.data && /^image\//.test(p.inlineData.mimeType || ''));
  if (!img) throw new GeminiError(`Image model returned no image (${res.finishReason || 'no reason'})`, { model });
  return {
    buffer: Buffer.from(img.inlineData.data, 'base64'),
    mimeType: img.inlineData.mimeType,
    text: res.text
  };
}

/** Ask for a JSON object matching `schema` (OpenAPI subset). Returns the parsed object. */
async function generateJson(models, { system, parts, schema, temperature = 0.2, maxOutputTokens = 2048 }, opts = {}) {
  const res = await generateWithFallback(models, {
    contents: [{ role: 'user', parts }],
    ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
    generationConfig: {
      temperature,
      maxOutputTokens,
      responseMimeType: 'application/json',
      responseSchema: schema,
      thinkingConfig: { thinkingLevel: 'LOW' }
    }
  }, opts);
  try {
    return { data: parseJsonReply(res.text), model: res.model, usage: res.usage };
  } catch (e) {
    throw new GeminiError(`Model returned invalid JSON (${e.message})`, { model: res.model });
  }
}

/**
 * The JSON object in a model's reply: plain, in a ```json fence, or with a sentence around it
 * (some free models add one even in JSON mode).
 */
function parseJsonReply(text) {
  const t = String(text || '').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  try { return JSON.parse(t); } catch (e) {
    const start = t.indexOf('{');
    if (start < 0) throw e;
    // Walk to the matching closing brace, skipping braces inside strings.
    let depth = 0, inStr = false, esc = false;
    for (let i = start; i < t.length; i++) {
      const c = t[i];
      if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
      if (c === '"') inStr = true;
      else if (c === '{') depth += 1;
      else if (c === '}' && --depth === 0) return JSON.parse(t.slice(start, i + 1));
    }
    throw e;
  }
}

module.exports = {
  _stripCallIds: stripCallIds,
  slotStats,
  generate,
  generateJson,
  modelLabel,
  generateWithFallback,
  generateImage,
  isConfigured,
  geminiConfigured,
  backgroundModels,
  primary,
  buildChain,
  describeModel,
  providerOf,
  parseJsonReply,
  resetState,
  settings,
  GeminiError
};
