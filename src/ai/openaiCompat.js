'use strict';

/**
 * Models behind OpenAI-compatible chat APIs: free ones (NVIDIA's API catalog, OpenRouter's :free
 * models) and any other endpoint (a self-hosted DeepSeek on vLLM or SGLang, a LiteLLM / Portkey
 * gateway key, DeepSeek's own API...).
 *
 * Providers, each on only when its key is set:
 *   - nvidia      NVIDIA_API_KEY      build.nvidia.com, about 40 requests a minute per account.
 *   - openrouter  OPENROUTER_API_KEY  :free models, 20 a minute and 50 a day (1,000 a day once the
 *                                     account has bought 10 credits: set OPENROUTER_DAILY_LIMIT=1000).
 *   - baseten     BASETEN_API_KEY     Model APIs paid per token from credits, no cold start.
 *   - text        TEXT_AI_BASE_URL + TEXT_AI_MODEL (+ TEXT_AI_API_KEY): any other endpoint
 *                 (+ TEXT_AI_MODAL_KEY / TEXT_AI_MODAL_SECRET: a Modal proxy token, sent as Modal-Key / Modal-Secret).
 * Per provider (NVIDIA_*, OPENROUTER_*, TEXT_AI_*): _MODELS / _VISION_MODELS (comma lists, in the
 * order to try), _RPM, _DAILY_LIMIT (0 = none), _MAX_CONCURRENT, _BASE_URL. AI_FREE_ORDER sets the
 * provider order (default nvidia,openrouter,text).
 *
 * A model id is "oai:<provider>:<model>" (the text endpoint keeps the older "oai:<model>").
 * Nothing here queues: a provider at its limit answers BUSY at once and the caller moves on to the
 * next model, so one slow free endpoint never holds up an answer.
 *
 * The bot speaks Gemini's request format everywhere; this module translates a Gemini
 * generateContent body (system instruction, contents with text / image / functionCall /
 * functionResponse parts, tools, JSON mode with a schema) to a chat completion and the answer back.
 */

const PREFIX = 'oai:';

const PRESETS = {
  nvidia: {
    env: 'NVIDIA',
    label: 'NVIDIA',
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    // Super VL first: with thinking only on the first turn it was as fast as Lightning (median 4.2 s vs
    // 5.2 s on 40 real questions) and invented fewer steps. Lightning is the quick backup.
    models: ['nvidia/nemotron-3.5-super-vl-120b-a12b', 'nvidia/nemotron-3.5-lightning-30b-a3b'],
    vision: ['nvidia/nemotron-3.5-super-vl-120b-a12b'],
    rpm: 35,
    daily: 0,
    max: 2
  },
  // Paid per token from credits (no cold start): the reliable backup after the free ones.
  baseten: {
    env: 'BASETEN',
    label: 'Baseten',
    baseUrl: 'https://inference.baseten.co/v1',
    models: ['deepseek-ai/DeepSeek-V4.1-Flash', 'zai-org/GLM-5.3-Flash'],
    vision: ['nvidia/Nemotron-3.5-Super-VL'],
    rpm: 60,
    daily: 0,
    max: 3
  },
  openrouter: {
    env: 'OPENROUTER',
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    models: ['nvidia/nemotron-3.5-super-vl:free', 'nvidia/nemotron-3-ultra-550b-a55b:free', 'openrouter/free'],
    vision: ['nvidia/nemotron-3.5-super-vl:free', 'openrouter/free'],
    rpm: 18,
    daily: 50,
    max: 2
  }
};

const list = (v, fallback) => {
  const s = String(v ?? '').trim();
  return s ? s.split(',').map(x => x.trim()).filter(Boolean) : fallback;
};
const num = (v, fallback) => {
  if (String(v ?? '').trim() === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};
const yes = (v) => /^(1|true|yes|on)$/i.test(String(v || '').trim());

/** The "text" endpoint (TEXT_AI_*), the first provider this module had. */
function settings() {
  const baseUrl = String(process.env.TEXT_AI_BASE_URL || '').trim().replace(/\/+$/, '');
  const model = String(process.env.TEXT_AI_MODEL || '').trim();
  return {
    baseUrl,
    model,
    apiKey: String(process.env.TEXT_AI_API_KEY || '').trim(),
    // A Modal endpoint with requires_proxy_auth: its proxy token, checked by Modal before any GPU starts.
    headers: process.env.TEXT_AI_MODAL_KEY && process.env.TEXT_AI_MODAL_SECRET
      ? { 'Modal-Key': String(process.env.TEXT_AI_MODAL_KEY).trim(), 'Modal-Secret': String(process.env.TEXT_AI_MODAL_SECRET).trim() }
      : {},
    label: String(process.env.TEXT_AI_LABEL || '').trim(),
    max: Math.max(1, Number(process.env.TEXT_AI_MAX_CONCURRENT) || 2),
    enabled: Boolean(baseUrl && model && /^https?:\/\//.test(baseUrl))
  };
}

/** The providers that have a key, in AI_FREE_ORDER order. */
function providers() {
  const out = [];
  for (const [name, p] of Object.entries(PRESETS)) {
    const env = (k) => process.env[`${p.env}_${k}`];
    const apiKey = String(env('API_KEY') || '').trim();
    if (!apiKey) continue;
    const baseUrl = String(env('BASE_URL') || p.baseUrl).trim().replace(/\/+$/, '');
    if (!/^https?:\/\//.test(baseUrl)) continue;
    out.push({
      name,
      label: p.label,
      baseUrl,
      apiKey,
      models: list(env('MODELS'), p.models),
      vision: list(env('VISION_MODELS'), p.vision),
      rpm: num(env('RPM'), p.rpm),
      daily: num(env('DAILY_LIMIT'), p.daily),
      max: Math.max(1, num(env('MAX_CONCURRENT'), p.max))
    });
  }
  const t = settings();
  if (t.enabled) {
    out.push({
      name: 'text',
      label: t.label || 'the text model',
      baseUrl: t.baseUrl,
      apiKey: t.apiKey,
      headers: t.headers,
      models: [t.model],
      vision: yes(process.env.TEXT_AI_VISION) ? [t.model] : [],
      rpm: num(process.env.TEXT_AI_RPM, 0),
      daily: num(process.env.TEXT_AI_DAILY_LIMIT, 0),
      max: t.max
    });
  }
  const order = list(process.env.AI_FREE_ORDER, ['nvidia', 'openrouter', 'baseten', 'text']);
  const rank = (p) => { const i = order.indexOf(p.name); return i < 0 ? 99 : i; };
  return out.sort((a, b) => rank(a) - rank(b));
}

const provider = (name) => providers().find(p => p.name === name) || null;
const enabled = () => providers().length > 0;
const isOai = (model) => String(model || '').startsWith(PREFIX);

/** "oai:nvidia:deepseek-ai/x" → { provider: 'nvidia', model: 'deepseek-ai/x' }; "oai:x" → the text endpoint. */
function parseId(id) {
  const rest = String(id || '').slice(PREFIX.length);
  const i = rest.indexOf(':');
  const head = i > 0 ? rest.slice(0, i) : '';
  if (head && (PRESETS[head] || head === 'text')) return { provider: head, model: rest.slice(i + 1) };
  return { provider: 'text', model: rest };
}
const idFor = (name, model) => (name === 'text' ? `${PREFIX}${model}` : `${PREFIX}${name}:${model}`);

/** Every model to try, in order. Requests with pictures only get the models that can read them. */
function chain({ media = false } = {}) {
  const ids = [];
  for (const p of providers()) for (const m of (media ? p.vision : p.models)) ids.push(idFor(p.name, m));
  return [...new Set(ids)];
}
const chainModel = () => chain()[0] || null;

/** True when the model can take this request's pictures. */
function canSee(id) {
  const { provider: name, model } = parseId(id);
  return Boolean(provider(name)?.vision.includes(model));
}

// --- Limits -----------------------------------------------------------------

const state = new Map(); // provider → counters
const modelCooldown = new Map(); // model id → until (ms)
const retired = new Map(); // model id → when the provider said it was retired (410)
/** Models the provider retired (410) that are still in the configured chain: [{ id, label, at }]. */
function retiredModels() {
  const configured = new Set([...chain(), ...chain({ media: true })]);
  return [...retired].filter(([id]) => configured.has(id)).map(([id, at]) => ({ id, label: label(id), at }));
}
const utcDay = () => new Date().toISOString().slice(0, 10);
const nextUtcMidnight = () => { const d = new Date(); d.setUTCHours(24, 0, 0, 0); return d.getTime(); };

// A provider that ran out of free requests for the day stays paused across restarts (every deploy used to
// try it again first and wait for the same 429).
const kvDb = () => { try { return require('../db/sqlite'); } catch (e) { return null; } };
function savedPause(name) {
  try {
    const p = kvDb()?.kvGet(`ai_daily_pause_${name}`, null);
    return p && p.until > Date.now() ? p : null;
  } catch (e) { return null; }
}

function counters(name) {
  let s = state.get(name);
  if (!s) {
    s = { inFlight: 0, stamps: [], day: utcDay(), count: 0, ok: 0, fail: 0, cooldownUntil: 0, reason: '', lastError: '' };
    const p = savedPause(name);
    if (p) Object.assign(s, { cooldownUntil: p.until, reason: p.reason || 'out of free requests for today' });
    state.set(name, s);
  }
  if (s.day !== utcDay()) Object.assign(s, { day: utcDay(), count: 0, ok: 0, fail: 0 });
  return s;
}

/**
 * Takes a slot for this model, or says why it can't right now (busy, per-minute or daily limit,
 * cooling down after a rate limit): '' means go. Never waits.
 */
function acquire(id) {
  const { provider: name } = parseId(id);
  const p = provider(name);
  if (!p) return 'not set up';
  const s = counters(name);
  const now = Date.now();
  if (s.cooldownUntil > now) return s.reason || 'cooling down';
  if ((modelCooldown.get(id) || 0) > now) return 'this model is cooling down';
  if (s.inFlight >= p.max) return 'busy';
  s.stamps = s.stamps.filter(t => now - t < 60000);
  if (p.rpm > 0 && s.stamps.length >= p.rpm) return 'at its per-minute limit';
  if (p.daily > 0 && s.count >= p.daily) return 'at its daily limit';
  s.inFlight += 1;
  s.stamps.push(now);
  s.count += 1;
  return '';
}

function release(id, { ok = true, error = '' } = {}) {
  const s = counters(parseId(id).provider);
  s.inFlight = Math.max(0, s.inFlight - 1);
  if (ok) s.ok += 1;
  else { s.fail += 1; s.lastError = String(error || '').slice(0, 160); }
}

// Older callers: one slot on the text endpoint.
const tryAcquire = () => !acquire(chainModel() || `${PREFIX}text:`);

/**
 * After an error answer, back off: the whole provider on account limits (rate limit, daily cap, no
 * credits, refused key), or just this model when it's gone, unsupported or rate-limited upstream.
 */
function noteError(id, status, message = '', headers = null) {
  const { provider: name } = parseId(id);
  const s = counters(name);
  const now = Date.now();
  const msg = String(message || '');
  if (status === 429) {
    if (/upstream|temporarily|provider/i.test(msg) && !/per[- ]?day|daily/i.test(msg)) {
      modelCooldown.set(id, now + 60000);
      return;
    }
    const daily = /per[- ]?day|daily|free-models-per-day/i.test(msg);
    const reset = Number(headers?.get?.('x-ratelimit-reset'));
    let until = daily ? nextUtcMidnight() : now + 60000;
    if (reset > now && reset < now + 26 * 3600e3) until = reset;
    else if (reset > 1e9 && reset < 1e11 && reset * 1000 > now) until = Math.min(reset * 1000, now + 26 * 3600e3); // seconds
    // Two 429s at once: a short "per minute" one never shortens (or renames) the pause for the rest of the day.
    const dayPause = s.reason === 'out of free requests for today' && s.cooldownUntil > now;
    s.cooldownUntil = Math.max(s.cooldownUntil > now ? s.cooldownUntil : 0, until);
    s.reason = daily || dayPause ? 'out of free requests for today' : 'rate limited';
    if (daily) { try { kvDb()?.kvSet(`ai_daily_pause_${name}`, { until, reason: s.reason }); } catch (e) { /* no db */ } }
  } else if (status === 401 || status === 402 || status === 403) {
    s.cooldownUntil = now + 30 * 60000;
    s.reason = status === 402 ? 'out of credits' : 'refusing the key';
  } else if (status === 410) {
    // Retired by the provider ("reached its end of life"): skip it for a day instead of trying every time,
    // and remember it so the self-check can tell staff to take it out of *_MODELS.
    modelCooldown.set(id, now + 24 * 3600e3);
    retired.set(id, now);
  } else if (status === 404 || (status === 400 && MODEL_GONE.test(msg) && !/context|token|length|too (long|large|many)|maximum|exceed/i.test(msg))) {
    // Gone or unsupported. Any other 400 (an image type it refuses, a bad parameter) fails only that request.
    modelCooldown.set(id, now + 30 * 60000);
  }
}

// A 400 that says the model itself is gone or not open to this key (the word "model" alone proves nothing:
// "unsupported image type for this model" is about one request).
const MODEL_GONE = /model[^\n]{0,100}?\b(not found|does not exist|doesn'?t exist|decommissioned|deprecated and removed|no longer (available|supported|exists)|not supported for (this|your) (account|key|plan|organization))|\b(unknown|invalid) model\b|model_not_found|no endpoints found/i;

/** Milliseconds left on a provider's short per-minute pause (0 when it isn't paused for that). */
function rateLimitedFor(id) {
  const { provider: name } = parseId(id);
  if (!provider(name)) return 0;
  const s = counters(name);
  const left = s.cooldownUntil - Date.now();
  return left > 0 && s.reason === 'rate limited' ? left : 0;
}
/** Lifts that short pause (used once the caller has waited out the busy moment). */
function clearRateLimit(id) {
  const { provider: name } = parseId(id);
  const s = counters(name);
  if (s.reason === 'rate limited') { s.cooldownUntil = 0; s.reason = ''; }
}

function stats() {
  const now = Date.now();
  const per = providers().map((p) => {
    const s = counters(p.name);
    return {
      name: p.name,
      label: p.label,
      inFlight: s.inFlight,
      max: p.max,
      today: s.count,
      daily: p.daily,
      lastMinute: s.stamps.filter(t => now - t < 60000).length,
      rpm: p.rpm,
      ok: s.ok,
      fail: s.fail,
      cooling: s.cooldownUntil > now ? s.reason : '',
      until: s.cooldownUntil > now ? s.cooldownUntil : 0,
      lastError: s.lastError
    };
  });
  return {
    inFlight: per.reduce((a, p) => a + p.inFlight, 0),
    max: per.reduce((a, p) => a + p.max, 0) || settings().max,
    providers: per
  };
}

/** Test helper: forget counters and cooldowns. */
function reset() {
  state.clear(); modelCooldown.clear(); retired.clear();
  for (const name of Object.keys(PRESETS).concat('text')) { try { kvDb()?.kvSet(`ai_daily_pause_${name}`, null); } catch (e) { /* no db */ } }
}

// --- Request / answer translation -------------------------------------------

/** True when the body carries a picture, audio or a file. */
function hasMedia(body) {
  return (body.contents || []).some(c => (c.parts || []).some(p => p.inlineData || p.fileData));
}

/** True when the body carries something that isn't a picture (video, audio, a PDF): the vision models only read images. */
function hasOtherMedia(body) {
  return (body.contents || []).some(c => (c.parts || []).some(p => (p.inlineData || p.fileData) && !/^image\//i.test(String(p.inlineData?.mimeType || p.fileData?.mimeType || ''))));
}

/** Gemini's OpenAPI-subset schema (type: 'OBJECT', ...) to JSON Schema. */
function toJsonSchema(s) {
  if (!s || typeof s !== 'object') return s;
  const out = {};
  for (const [k, v] of Object.entries(s)) {
    if (k === 'type') out.type = String(v).toLowerCase();
    else if (k === 'properties') out.properties = Object.fromEntries(Object.entries(v || {}).map(([pk, pv]) => [pk, toJsonSchema(pv)]));
    else if (k === 'items') out.items = toJsonSchema(v);
    else if (['required', 'enum', 'description', 'minimum', 'maximum', 'minItems', 'maxItems', 'format'].includes(k)) out[k] = v;
  }
  if (s.nullable && out.type) out.type = [out.type, 'null'];
  return out;
}

const textOf = (parts) => (parts || []).filter(p => typeof p.text === 'string' && !p.thought).map(p => p.text).join('\n').trim();

/** A user turn: plain text, or text + pictures when it has any. Other files become a short note. */
function userContent(parts) {
  const text = textOf(parts);
  const media = parts.filter(p => p.inlineData?.data || p.fileData);
  if (!media.length) return text;
  const out = text ? [{ type: 'text', text }] : [];
  for (const p of media) {
    const mime = String(p.inlineData?.mimeType || p.fileData?.mimeType || '').split(';')[0];
    if (p.inlineData?.data && /^image\//.test(mime)) out.push({ type: 'image_url', image_url: { url: `data:${mime};base64,${p.inlineData.data}` } });
    else if (p.fileData?.fileUri && /^image\//.test(mime)) out.push({ type: 'image_url', image_url: { url: p.fileData.fileUri } });
    else out.push({ type: 'text', text: `[An attached ${mime || 'file'} was left out: this model can't read it.]` });
  }
  return out;
}

/** Gemini generateContent body → OpenAI chat completion request. */
function toChatRequest(model, body, { provider: name = '' } = {}) {
  const messages = [];
  let system = textOf(body.systemInstruction?.parts);
  const gc = body.generationConfig || {};
  const json = gc.responseMimeType === 'application/json';
  if (json) {
    const schema = gc.responseSchema ? `\n${JSON.stringify(toJsonSchema(gc.responseSchema))}` : '';
    system = `${system}\n\nReply with only a JSON object${schema ? ' that matches this JSON schema:' : '.'}${schema}`.trim();
  }
  if (system) messages.push({ role: 'system', content: system });
  // Gemini has no call ids: number each functionCall and hand the ids to the responses that follow, in order.
  let n = 0;
  const pending = [];
  for (const c of body.contents || []) {
    const parts = c.parts || [];
    if (c.role === 'model') {
      const calls = parts.filter(p => p.functionCall).map((p) => {
        const id = p.functionCall.id || `call_${++n}`;
        pending.push({ id, name: p.functionCall.name });
        return { id, type: 'function', function: { name: p.functionCall.name, arguments: JSON.stringify(p.functionCall.args || {}) } };
      });
      const text = textOf(parts);
      messages.push({ role: 'assistant', content: text || (calls.length ? null : ''), ...(calls.length ? { tool_calls: calls } : {}) });
      continue;
    }
    for (const p of parts.filter(x => x.functionResponse)) {
      const fr = p.functionResponse;
      const i = pending.findIndex(x => (fr.id ? x.id === fr.id : x.name === fr.name));
      const id = fr.id || (i >= 0 ? pending[i].id : `call_${++n}`);
      if (i >= 0) pending.splice(i, 1);
      messages.push({ role: 'tool', tool_call_id: id, content: JSON.stringify(fr.response ?? {}) });
    }
    const content = userContent(parts.filter(x => !x.functionResponse));
    if (content && content.length) messages.push({ role: 'user', content });
  }
  const decls = (body.tools || []).flatMap(t => t.functionDeclarations || []);
  const req = {
    model,
    messages,
    temperature: gc.temperature ?? 0.4,
    // Reasoning models spend part of this before the answer: never starve a short JSON reply.
    max_tokens: Math.min(Math.max(Number(gc.maxOutputTokens) || 4096, 2048), 16384),
    stream: false
  };
  if (decls.length) {
    req.tools = decls.map(d => ({ type: 'function', function: { name: d.name, description: d.description || '', parameters: toJsonSchema(d.parameters || { type: 'OBJECT', properties: {} }) } }));
    req.tool_choice = 'auto';
  }
  if (json) req.response_format = { type: 'json_object' };
  // OpenRouter: think briefly and keep the thinking out of the answer (ignored by models that don't think).
  if (name === 'openrouter') req.reasoning = { effort: 'low', exclude: true };
  // NVIDIA's Nemotron models think first by default: a JSON classification spent its whole token budget
  // thinking (MAX_TOKENS, then heuristics) and took 6 s instead of 0.8 s. NVIDIA_THINKING: "json-off"
  // (default: no thinking for JSON replies), "off" (never), "on" (always).
  if (name === 'nvidia') {
    const mode = String(process.env.NVIDIA_THINKING || 'json-off').toLowerCase();
    const minimal = gc.thinkingConfig?.thinkingLevel === 'MINIMAL';
    // Screenshots too: reading one took 10.5 s with thinking and 3 s without, with as good a description.
    const media = hasMedia(body);
    if (mode === 'off' || (mode === 'json-off' && (json || minimal || media))) req.chat_template_kwargs = { enable_thinking: false };
  }
  return req;
}

/** The visible answer: string or content parts, without <think> blocks some models put in the text. */
function cleanText(content) {
  let t = Array.isArray(content)
    ? content.map(c => (typeof c === 'string' ? c : (c?.type === 'text' || typeof c?.text === 'string') ? c.text : '')).join('')
    : String(content ?? '');
  t = t.replace(/<think>[\s\S]*?<\/think>/gi, '');
  // Some models print their reasoning with only the closing tag (the template opened it): everything up to the
  // last </think> is reasoning, never the answer.
  if (/<\/think>/i.test(t)) t = t.slice(t.toLowerCase().lastIndexOf('</think>') + '</think>'.length);
  if (/^\s*<think>/i.test(t)) t = ''; // cut off while still thinking
  // Gemma's thinking channel ("<|channel>thought … <channel|>") and any other stray chat-template token.
  t = t.replace(/<\|channel\|?>[\s\S]*?<\|?channel\|>/gi, '');
  if (/^\s*<\|channel/i.test(t)) t = '';
  t = t.replace(/<\|?(?:im_start|im_end|start_of_turn|end_of_turn|turn|channel|message|end|eot_id|start_header_id|end_header_id)\|?>/gi, '');
  return t.trim();
}

/**
 * Tool calls a model wrote into its text instead of the tool_calls field (the provider's parser missed
 * them), in the Qwen/Nemotron XML form or the Hermes JSON form:
 *   <tool_call><function=search_docs><parameter=query>x</parameter></function></tool_call>
 *   <tool_call>{"name": "search_docs", "arguments": {"query": "x"}}</tool_call>
 * Returns the calls and the text without them. Only names in `known` count (null = any).
 */
function textToolCalls(text, known = null, schemas = null) {
  const calls = [];
  const ok = (name) => name && (!known || known.has(name));
  // A value written as text becomes a number only when the tool says that parameter is a number (and it fits in
  // a double exactly): a Discord id (17-20 digits) or a version "1.10" stays the string it was. Without the
  // tool's schema, only short whole numbers ("5") are taken as numbers.
  const typed = (name, key, v) => {
    const type = String(schemas?.get?.(name)?.properties?.[key]?.type || '').toLowerCase();
    const digits = v.replace(/^-/, '').replace('.', '');
    if (/^(true|false)$/i.test(v) && (!type || type === 'boolean')) return v.toLowerCase() === 'true';
    if (type === 'number' || type === 'integer') return /^-?\d+(\.\d+)?$/.test(v) && digits.length <= 15 ? Number(v) : v;
    if (!type && /^-?(0|[1-9]\d{0,14})$/.test(v)) return Number(v);
    return v;
  };
  // Some models drop the <tool_call> wrapper and write only <function=…>…</function>.
  const wrapped = /<tool_call>/i.test(String(text || '')) ? String(text || '') : String(text || '').replace(/<function=[\w.-]+>[\s\S]*?(<\/function>|$)/gi, m => `<tool_call>${m}</tool_call>`);
  let rest = wrapped.replace(/<tool_call>\s*([\s\S]*?)\s*(?:<\/tool_call>|$)/gi, (whole, body) => {
    const xml = body.match(/<function=([\w.-]+)>([\s\S]*?)(?:<\/function>|$)/i);
    if (xml && ok(xml[1])) {
      const args = {};
      for (const m of xml[2].matchAll(/<parameter=([\w.-]+)>\s*([\s\S]*?)\s*<\/parameter>/gi)) args[m[1]] = typed(xml[1], m[1], m[2].trim());
      calls.push({ name: xml[1], args, id: `text_call_${calls.length + 1}` });
      return '';
    }
    try {
      const j = JSON.parse(body);
      const name = j.name || j.function?.name;
      if (ok(name)) {
        let args = j.arguments ?? j.parameters ?? j.function?.arguments ?? {};
        if (typeof args === 'string') { try { args = JSON.parse(args); } catch (e) { args = {}; } }
        calls.push({ name, args: args && typeof args === 'object' ? args : {}, id: `text_call_${calls.length + 1}` });
        return '';
      }
    } catch (e) { /* not JSON */ }
    return whole;
  });
  // A tool written as its own tag: <search_docs query="ACP"></search_docs> or <get_pricing/> (known names only).
  if (known && known.size) {
    rest = rest.replace(/<([a-z][a-z0-9_]{2,40})((?:\s+[a-z_][a-z0-9_]*\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(?:\/>|>([\s\S]*?)<\/\1\s*>)/gi, (whole, name, attrs, inner) => {
      if (!known.has(name)) return whole;
      const args = {};
      for (const m of String(attrs || '').matchAll(/([a-z_][a-z0-9_]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
        args[m[1]] = typed(name, m[1], m[2] ?? m[3] ?? '');
      }
      const body = String(inner || '').trim();
      if (body && !Object.keys(args).length) { try { Object.assign(args, JSON.parse(body)); } catch (e) { args.query = body; } }
      calls.push({ name, args, id: `text_call_${calls.length + 1}` });
      return '';
    });
  }
  // A whole reply that is just "!search_docs ACP support" or "search_docs(query="ACP")" (known names only).
  if (known && known.size && !calls.length) {
    const t = rest.trim();
    const bang = t.match(/^[!/]?([a-z][a-z0-9_]{2,40})(?:\s+([^\n]{1,300}))?$/i);
    const paren = t.match(/^([a-z][a-z0-9_]{2,40})\(\s*(?:[a-z_]+\s*=\s*)?["']?([^"')]*)["']?\s*\)$/i);
    const hit = paren || bang;
    if (hit && known.has(hit[1]) && (paren || /^[!/]/.test(t) || !hit[2])) {
      calls.push({ name: hit[1], args: hit[2] ? { query: hit[2].trim() } : {}, id: `text_call_${calls.length + 1}` });
      rest = '';
    }
  }
  rest = rest.trim();
  return { calls, text: rest };
}

/** OpenAI chat completion → the shape gemini.generate() returns. `tools`: the names offered (for text calls). */
function fromChatResponse(data, model, id = '', tools = null, schemas = null) {
  const choice = data?.choices?.[0] || {};
  const msg = choice.message || {};
  let text = cleanText(msg.content);
  const functionCalls = (msg.tool_calls || []).filter(t => t.function?.name).map((t) => {
    let args = {};
    try { args = t.function.arguments ? JSON.parse(t.function.arguments) : {}; } catch (e) { args = {}; }
    return { name: t.function.name, args, id: t.id };
  });
  // A tool call written as text would otherwise be posted to Discord as raw XML.
  const tagCall = tools && tools.size && [...tools].some(n => new RegExp(`<${n}[\\s/>]`, 'i').test(text));
  if (!functionCalls.length && (/<tool_call>|<function=[\w.-]+>/i.test(text) || tagCall)) {
    // tools: null = unknown (accept any name); an empty set = none were offered (leave the text alone).
    const found = tools && !tools.size ? { calls: [] } : textToolCalls(text, tools, schemas);
    if (found.calls.length) { functionCalls.push(...found.calls); text = found.text; }
  }
  const parts = [...(text ? [{ text }] : []), ...functionCalls.map(fc => ({ functionCall: fc }))];
  const finishReason = { length: 'MAX_TOKENS', stop: 'STOP', tool_calls: 'STOP', content_filter: 'SAFETY' }[choice.finish_reason] || String(choice.finish_reason || '').toUpperCase();
  return {
    content: { role: 'model', parts },
    parts,
    text,
    functionCalls,
    finishReason,
    blocked: choice.finish_reason === 'content_filter',
    usage: { input: data?.usage?.prompt_tokens || 0, output: data?.usage?.completion_tokens || 0 },
    model: id || `${PREFIX}${data?.model || model}`,
    served: data?.model || model
  };
}

// --- Names --------------------------------------------------------------------

const WORDS = { deepseek: 'DeepSeek', glm: 'GLM', vl: 'VL', gpt: 'GPT', oss: 'OSS', ai: 'AI', qwen: 'Qwen', llama: 'Llama', gemma: 'Gemma', nemotron: 'Nemotron', kimi: 'Kimi', minimax: 'MiniMax' };

/** "oai:nvidia:nvidia/nemotron-3.5-super-vl-120b-a12b" → "Nemotron 3.5 Super VL". */
function label(id) {
  const { provider: name, model } = parseId(id);
  if (name === 'text' && settings().label) return settings().label;
  if (model === 'openrouter/free') return 'a free OpenRouter model';
  const raw = model.split('/').pop().replace(/:free$/i, '');
  return raw.split(/[-_]+/)
    .filter(w => w && !/^a?\d+(\.\d+)?b$/i.test(w))
    .map(w => WORDS[w.toLowerCase()] || (/^v\d/i.test(w) ? `V${w.slice(1)}` : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

/** "NVIDIA", "OpenRouter" or the text endpoint's label. */
function providerLabel(id) {
  const { provider: name } = parseId(id);
  return provider(name)?.label || PRESETS[name]?.label || name;
}

module.exports = {
  PREFIX, PRESETS, settings, providers, provider, enabled, isOai, parseId, idFor, chain, chainModel, canSee,
  acquire, release, tryAcquire, noteError, stats, reset, hasMedia, hasOtherMedia, toJsonSchema, toChatRequest, fromChatResponse, textToolCalls, retiredModels, rateLimitedFor, clearRateLimit,
  cleanText, label, providerLabel
};
