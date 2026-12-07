'use strict';

/**
 * Lightweight message analysis: language, intent, complexity and topics.
 * Deterministic and fast (no model call), used to route each message:
 *   - which model to use (fast Hydrogen vs deep Carbon)
 *   - which context to pre-fetch (docs, pricing, media, thread history)
 *   - which tools to offer the model
 */

const norm = (s) => String(s || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[̀-ͯ]/g, '')
  .replace(/\s+/g, ' ')
  .trim();

const ES_MARKERS = /[¿¡ñ]|\b(hola|buenas|que|como|cual|cuanto|cuanta|donde|cuando|por que|porque|gracias|tengo|puedo|quiero|necesito|funciona|precio|precios|planes|plan gratis|instalar|ayuda|problema|error al|no me|me sale|tambien|pero|sobre|esto|eso|hay|esta|estoy|eres|tienes|haz|dime|manda|mandame|ensename|pasame|dame|resume|resumen|comparar|diferencia|una|unos|unas|los|las|del|para|con|de|el|imagen|genera|crea|dibuja|hilo|foto)\b/;
const PT_MARKERS = /\b(voce|obrigad[oa]|nao|tambem|preciso|ola)\b/;
const FR_MARKERS = /\b(bonjour|merci|pourquoi|combien|je|vous|est-ce)\b/;

const COMPETITORS = /\b(command ?code|open ?code|open ?design|cursor|windsurf|codeium|copilot|devin|aider|cline|roo ?code|claude code|chatgpt|openai plus|gpt plus|claude pro|gemini (app|advanced)|super ?grok|grok|mistral|le ?chat)\b/;

function detectLanguage(text) {
  const t = norm(text);
  if (!t) return 'en';
  if (PT_MARKERS.test(t)) return 'pt';
  if (FR_MARKERS.test(t)) return 'fr';
  if (/[¿¡ñ]/.test(text) || ES_MARKERS.test(t)) return 'es';
  return 'en';
}

const PERCH_TERM = /\b(perch|roost|flock|byok|byolm|cli|tui|acp|mcp|sdk|api|pt|starter|pro|ultra|pass|skills?|agents?|routines?|artifacts?|connectors?|worktree|sandbox|models?|desktop|terminal|plugin|plugins)\b/;
// One or two words that ask a tool for something ("my tickets", "server stats", "known issues", "status"): a question.
const TOOL_QUERY = /\b(tickets?|reports?|posts?|stats|statistics|known|issues?|privacy|policy|terms|status|uptime|outage|down|reminders?|profile|data|leaderboard|rules|faq|changelog|roadmap|version|docs|pricing|help|events?|announcements?|mis tickets|estado|estadisticas|privacidad|normas)\b/;
const BOT_BANTER = /^(lol|lmao|haha|xd)?[\s,!¡¿]*(how (smart|fast|old|good|cool|funny) (are|r) (you|u)|are (you|u) (smart|fast|real|human|a bot|an ai|sentient|alive|ok|okay|there|awake)|(you|u)( are|'re| r) (cool|smart|fast|great|awesome|the best|dumb|stupid|funny|slow|amazing|goated)|good bot|bad bot|nice bot|(good|bad) at (roasting|jokes|this)\b.*|que (listo|rapido|crack|lento|tonto) eres|eres (un crack|muy listo|listo|rapido|lento|tonto|real|humano|un bot))[\s?!.]*$/;

const PATTERNS = {
  greeting: /^(hey|hi|hello|yo|sup|hiya|howdy|hola|buenas|buenos dias|buenas tardes|buenas noches|good (morning|afternoon|evening)|ola|bonjour|que tal|como estas|how are you|what'?s up|wassup)\b[\s!.?,]*([a-z]+[\s!.?]*)?$/,
  thanks: /^(thanks|thank you|thx|ty|tysm|cheers|gracias|muchas gracias|mil gracias|genial gracias|perfecto gracias|great thanks|awesome|perfect|ok thanks|vale gracias)\b/,
  identity: /\b(who are you|what are you|what model|which model|what llm|are you (gemini|claude|gpt|an ai|a bot)|who (made|built|created) you|quien eres|que eres|que modelo|con que modelo|quien te (creo|hizo)|que ia eres)\b/,
  bug: /\b(error|errors|bug|crash(es|ed|ing)?|fail(s|ed|ing)?|broken|not working|doesn'?t work|won'?t (open|start|load|work)|stuck|freez(e|es|ing)|exception|traceback|stack ?trace|timeout|timed out|denied|refused|quarantine|damaged|429|500|502|503|no funciona|no me funciona|no va|no abre|no carga|falla|fallo|se cierra|se queda|me sale|da error|esta dañad|esta danad|no puedo (entrar|iniciar|instalar|usar))\b/,
  pricing: /\b(price|prices|pricing|cost|costs|how much|plan|plans|subscription|billing|starter|pro plan|ultra|enterprise|free tier|pt\b|perch tokens?|limit|limits|quota|usage|allowance|deepseek pass|unlimited pass|precio|precios|cuesta|cuanto|planes|suscripcion|gratis|limite|limites|cuota|pase)\b/,
  comparison: /\b(vs\.?|versus|compare|comparison|compared|better than|difference between|alternative to|comparar|comparativa|comparacion|diferencia(s)? (entre|con)|mejor que|frente a)\b/,
  table: /\b(table|chart|graph|matrix|tabla|cuadro|grafica|grafico|matriz)\b/,
  // English "resume" is to carry on ("how do I resume a session"): only the Spanish phrasing ("resume esto",
  // "resumeme el hilo", "un resumen de la conversacion") asks for a summary with it.
  summary: /\b(summari[sz]e|summary|tl;?dr|recap)\b.*\b(chat|thread|conversation|channel|discussion|this|above)\b|\b(resume(me|lo)?|resumen|resumir|resumeme)\b.*\b(esto|el hilo|hilo|la conversacion|conversacion|el canal|canal|lo de arriba|arriba|todo)\b|^(tl;?dr|resumen|summary|summarize|recap)\b|\b(what (did|have) i miss(ed)?|catch me up|fill me in|what'?s been (going on|happening)|qu[eé] me (he )?perdido|ponme al d[ií]a)\b/,
  // A request to draw ("draw me…", "can you make a poster…", "quiero que generes una imagen…"), not a question
  // about it ("does Perch generate images?", "can Perch make logos?").
  imageGen: /(^((hey|hi|yo|ok|okay|hola|oye|perch ?bot|bot)\b[\s,!.:]*){0,2}|\b(please|pls|plz|can you|could you|would you|will you|i want( you to)?|i'?d like( you to)?|i need( you to)?|go ahead and|now|porfa(vor)?|puedes|podrias|me puedes|quiero que( me)?|necesito que( me)?|ahora)\s+)(generate|create|make|draw|design|render|genera(me|s)?|generes|crea(me|s)?|crees|haz(me)?|hagas|dibuja(me|s)?|dibujes|disena(me)?|disenes|diseña(me)?|diseñes)\b.{0,40}\b(image|picture|illustration|poster|banner|wallpaper|logo|art|drawing|imagen|ilustracion|dibujo|cartel|fondo de pantalla)\b/,
  photo: /\b(send|show|share|give|post|got|have you got|can i see|let me see|manda(me)?|ensena(me)?|muestra(me)?|pasa(me)?|dame|comparte|quiero ver|puedes mandar|tienes)\b.{0,30}\b(photo|photos|pic|pics|picture|pictures|screenshot|screenshots|image|images|wallpaper|logo|foto|fotos|imagen|imagenes|captura|capturas|fondo)\b/,
  video: /\b(video|videos|clip|demo video|launch film|trailer|youtube|grabacion)\b/,
  news: /\b(news|what'?s new|what is new|anything new|latest|announcement|announcements|update|updates|launch(ed)?|release(d)?|promo|promotion|promotions|novedades|noticias|nuevo|nueva|anuncio|anuncios|lanzamiento|promocion|promociones|ultim[oa]s?)\b/,
  howto: /\b(how (do|can|to)|install|setup|set up|configure|enable|disable|turn (on|off)|where (is|do|can)|como (instalo|se|puedo|hago|activo|desactivo|configuro)|instalar|configurar|activar|desactivar|donde (esta|encuentro))\b/,
  deep: /\b(in depth|in detail|detailed|step by step|deep dive|explain (why|how)|architecture|analy[sz]e|analysis|full breakdown|thorough|a fondo|en detalle|detallad[oa]|paso a paso|explica(me)? (por que|como)|analiza|analisis)\b/
};

/**
 * @param {string} text - user message (bot mention already stripped)
 * @param {{ hasMedia?: boolean, isForum?: boolean }} opts
 */
function analyzeMessage(text, opts = {}) {
  const raw = String(text || '');
  const t = norm(raw);
  const words = t ? t.split(' ').length : 0;
  const hasCode = /```|\n\s{4,}\S|at \S+\.(js|ts|py):\d+|Traceback|Error:|ERR_|\bexit code\b/i.test(raw);
  const language = detectLanguage(raw);

  const flags = {};
  for (const [k, re] of Object.entries(PATTERNS)) flags[k] = re.test(t);
  flags.competitor = COMPETITORS.test(t);

  // Media attached by the user → they want us to look at it, not to send them a photo.
  if (opts.hasMedia) flags.photo = false;
  // "te paso una captura" / "here's a screenshot of the error" → not a photo request.
  if (/\b(te paso|aqui (tienes|va)|adjunto|here'?s|attached|i attached|see (the )?screenshot)\b/.test(t)) flags.photo = false;

  let intent = 'question';
  if (!t && opts.hasMedia) intent = 'vision';
  else if (flags.imageGen) intent = 'image_generation';
  else if (flags.summary) intent = 'summary';
  else if (flags.photo) intent = 'media_photo';
  else if (flags.video && !flags.bug && words <= 14) intent = 'media_video';
  else if (flags.comparison || (flags.competitor && /\b(vs|or|o|better|mejor|switch|cambiar)\b/.test(t))) intent = 'comparison';
  else if (flags.bug || hasCode) intent = 'bug';
  else if (opts.hasMedia) intent = 'vision';
  else if (flags.thanks && words <= 6) intent = 'thanks';
  else if (flags.greeting && words <= 5) intent = 'greeting';
  else if (flags.identity) intent = 'identity';
  else if (flags.pricing) intent = 'pricing';
  else if (flags.news && words <= 16) intent = 'news';
  else if (flags.howto) intent = 'howto';
  // One or two words are small talk ("lol", "nice"), but not an acronym or a Perch term ("ACP?", "MCP?",
  // "roost?"): those are questions that need the docs.
  else if (words <= 2 && !flags.pricing && !/\b[A-Z]{2,6}s?\b/.test(raw) && !PERCH_TERM.test(t) && !TOOL_QUERY.test(t)) intent = 'smalltalk';
  // Banter about the bot itself ("how smart are you?", "good at roasting tho?", "you're cool"): one
  // friendly line, no docs lookup (it took up to 11 s as a full question).
  else if (words <= 8 && BOT_BANTER.test(t)) intent = 'smalltalk';

  const conversational = ['greeting', 'thanks', 'smalltalk', 'identity'].includes(intent);

  let complexity = 'low';
  if (raw.length > 280 || flags.deep || hasCode || intent === 'comparison' || intent === 'bug') complexity = 'medium';
  if ((intent === 'comparison' && (flags.table || flags.deep || (t.match(new RegExp(COMPETITORS.source, 'g')) || []).length > 1))
    || (hasCode && raw.length > 900) || (flags.deep && raw.length > 200) || raw.length > 1500) {
    complexity = 'high';
  }

  return {
    language,
    intent,
    complexity,
    conversational,
    wantsTable: flags.table && (intent === 'comparison' || flags.pricing || /\b(make|create|haz|genera|crea|in a|en una?)\b/.test(t)),
    wantsDocs: !conversational && intent !== 'media_photo' && intent !== 'image_generation' && intent !== 'summary',
    flags,
    hasCode,
    words
  };
}

module.exports = { analyzeMessage, detectLanguage, norm };
