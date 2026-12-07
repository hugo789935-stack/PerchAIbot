'use strict';

/**
 * Link and text safety helpers used by AutoMod (pure functions, no Discord objects).
 *
 * - URL extraction that survives the usual evasion tricks: zero-width characters,
 *   full-width/Unicode look-alike letters, "hxxp", "[.]", "(dot)", markdown masked links.
 * - Domain checks: known phishing domains (public feeds + local list), look-alike domains
 *   of protected brands (Discord, Steam, Perch AI…), IP loggers, adult sites, shorteners.
 * - Text normalisation for slur / scam keyword matching (leetspeak, separators, repeats).
 */

const fs = require('fs');
const path = require('path');
const { domainToUnicode } = require('url');
const config = require('../config');

// -----------------------------------------------------------------------------
// Lists
// -----------------------------------------------------------------------------

/** Brands scammers imitate. Key = the real registrable domain(s); value = the brand label. */
const PROTECTED_BRANDS = {
  discord: ['discord.com', 'discord.gg', 'discordapp.com', 'discord.media', 'discordapp.net', 'discord.new', 'discord.gift', 'discordstatus.com', 'dis.gd', 'discord.dev', 'discord.design', 'discordmerch.com'],
  steam: ['steampowered.com', 'steamcommunity.com', 'steamstatic.com', 's.team'],
  perch: ['perchai.app', 'perchaibot.com'],
  github: ['github.com', 'githubusercontent.com', 'github.io', 'github.blog', 'githubstatus.com', 'github.dev', 'githubcopilot.com', 'githubassets.com', 'githubapp.com'],
  google: ['google.com', 'youtube.com', 'youtu.be', 'gmail.com'],
  paypal: ['paypal.com', 'paypal.me', 'paypal-community.com', 'paypalobjects.com'],
  epicgames: ['epicgames.com'],
  roblox: ['roblox.com'],
  twitter: ['x.com', 'twitter.com', 't.co'],
  openai: ['openai.com', 'chatgpt.com', 'openai.fm', 'oaistatic.com', 'oaiusercontent.com'],
  anthropic: ['anthropic.com', 'claude.ai'],
  microsoft: ['microsoft.com', 'live.com', 'office.com', 'xbox.com'],
  apple: ['apple.com', 'icloud.com'],
  metamask: ['metamask.io'],
  binance: ['binance.com'],
  coinbase: ['coinbase.com']
};

/** Domains that are always fine (on top of every protected brand domain). */
const SAFE_DOMAINS = new Set([
  'perchai.app', 'discord.com', 'discord.gg', 'discordapp.com', 'discordapp.net', 'discord.media',
  'github.com', 'githubusercontent.com', 'gitlab.com', 'npmjs.com', 'pypi.org',
  'google.com', 'youtube.com', 'youtu.be', 'x.com', 'twitter.com', 'reddit.com', 'wikipedia.org',
  'stackoverflow.com', 'medium.com', 'imgur.com', 'tenor.com', 'giphy.com', 'openai.com', 'anthropic.com',
  'claude.ai', 'chatgpt.com', 'microsoft.com', 'apple.com', 'cursor.com', 'mozilla.org'
]);
// Hosts where anyone can publish, often docs named after a brand (discord.js.org,
// discordpy.readthedocs.io, *.openai.azure.com): a brand word there isn't an imitation by itself.
// Not "safe": the phishing feed still checks them.
const DOC_HOSTS = new Set(['js.org', 'readthedocs.io', 'azure.com', 'nodejs.org', 'npmjs.org']);
// Hosts on a safe domain where anyone can publish a page or a file (a Google Sites phishing page, a script on
// raw.githubusercontent.com): the domain being safe says nothing about what is there, so a masked link to them
// is never "safe" because of it.
const USER_CONTENT_HOSTS = new Set(['sites.google.com', 'docs.google.com', 'drive.google.com', 'forms.gle', 'raw.githubusercontent.com', 'gist.githubusercontent.com',
  'objects.githubusercontent.com', 'github.io', 'pages.dev', 'vercel.app', 'netlify.app', 'web.app', 'firebaseapp.com', 'storage.googleapis.com', 'glitch.me', 'replit.app', 'repl.co']);

/** IP loggers / "grabbers": links whose only purpose is to capture the clicker's IP. */
const IP_LOGGERS = new Set([
  'grabify.link', 'iplogger.org', 'iplogger.com', 'iplogger.ru', 'iplogger.co', 'iplogger.info', 'iplis.ru',
  '2no.co', 'yip.su', 'ps3cfw.com', 'blasze.tk', 'blasze.com', 'ipgrabber.ru', 'ipgraber.ru', 'gyazo.nl',
  'joinmy.site', 'curiouscat.club', 'bmwforum.co', 'leancoding.co', 'spottyfly.com', 'stopify.co',
  'yoütu.be', 'xn--yotu-1ra.be', 'quickmessage.us', 'screenshare.host', 'shrekis.life', 'headshot.monster',
  'gamingfun.me', 'catsnthing.com', 'catsnthings.fun', 'trulyurl.com', 'imageshare.best', 'iplogger.net'
]);

/** URL shorteners hide the destination — not blocked on their own, but they raise the risk score. */
const SHORTENERS = new Set([
  'bit.ly', 'tinyurl.com', 'cutt.ly', 'rb.gy', 'is.gd', 'v.gd', 'ow.ly', 'buff.ly', 'shorturl.at', 'tiny.cc',
  't.ly', 'rebrand.ly', 'bl.ink', 'shorte.st', 'adf.ly', 'linktr.ee', 'goo.su', 'clck.ru', 'u.to', 'qps.ru',
  'surl.li', 'shorturl.asia', 'tny.im', 'urlz.fr', 'lnkd.in', 'did.li', 'n9.cl', 'gg.gg', 'dub.sh'
]);

/** Adult / porn sites (registrable domains; subdomains match too). */
const ADULT_DOMAINS = new Set([
  'pornhub.com', 'pornhub.org', 'xvideos.com', 'xvideos2.com', 'xnxx.com', 'xhamster.com', 'xhamster.desi',
  'redtube.com', 'youporn.com', 'tube8.com', 'spankbang.com', 'eporner.com', 'tnaflix.com', 'porn.com',
  'porntrex.com', 'hqporner.com', 'beeg.com', 'txxx.com', 'motherless.com', 'thumbzilla.com', 'youjizz.com',
  'onlyfans.com', 'fansly.com', 'manyvids.com', 'clips4sale.com', 'chaturbate.com', 'stripchat.com',
  'bongacams.com', 'cam4.com', 'camsoda.com', 'livejasmin.com', 'myfreecams.com', 'brazzers.com',
  'realitykings.com', 'bangbros.com', 'naughtyamerica.com', 'rule34.xxx', 'rule34.paheal.net', 'e621.net',
  'e-hentai.org', 'exhentai.org', 'nhentai.net', 'hanime.tv', 'hentaihaven.xxx', 'gelbooru.com', 'danbooru.donmai.us',
  'erome.com', 'fapello.com', 'thothub.to', 'coomer.su', 'coomer.party', 'kemono.su', 'leakedmodels.com',
  'nudostar.com', 'simpcity.su', 'thefappening.pro', 'fapopedia.net', 'sxyprn.com', 'noodlemagazine.com',
  'pornpics.com', 'imagefap.com', 'literotica.com', 'f95zone.to', 'hentai2read.com', 'porngames.com', 'nutaku.net'
]);
const ADULT_TLDS = new Set(['xxx', 'porn', 'sex', 'adult', 'sexy']);

/** Extensions that should never be posted by regular members (malware droppers, scripts). */
const DANGEROUS_EXTENSIONS = new Set([
  'exe', 'scr', 'bat', 'cmd', 'com', 'msi', 'msix', 'jar', 'vbs', 'vbe', 'js', 'jse', 'wsf', 'wsh', 'ps1',
  'psm1', 'hta', 'lnk', 'pif', 'cpl', 'reg', 'dll', 'sys', 'apk', 'xapk', 'appx', 'iso', 'img', 'vhd',
  'dmg', 'pkg', 'app', 'command', 'scpt', 'sh', 'bin', 'run', 'deb', 'rpm', 'xll', 'docm', 'xlsm', 'pptm'
]);

const SECOND_LEVEL_SUFFIXES = new Set(['co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'com.au', 'net.au', 'org.au', 'co.jp', 'co.kr', 'com.br', 'com.mx', 'com.ar', 'com.tr', 'co.in', 'co.nz', 'co.za', 'com.cn', 'com.hk', 'com.sg', 'com.ru', 'com.ua', 'com.pl', 'co.il', 'com.es', 'com.co', 'com.pe', 'com.ve', 'com.ph', 'com.my', 'com.vn', 'com.tw', 'com.sa', 'com.eg', 'com.ng', 'com.pk', 'co.id', 'or.jp', 'ne.jp', 'eu.org', 'us.org']);

// -----------------------------------------------------------------------------
// Phishing feed (public lists, refreshed in the background)
// -----------------------------------------------------------------------------

const DEFAULT_FEEDS = [
  'https://raw.githubusercontent.com/Discord-AntiScam/scam-links/main/list.txt',
  'https://raw.githubusercontent.com/nikolaischunk/discord-phishing-links/main/txt/domain-list.txt'
];
const FEED_CACHE = () => path.join(config.DATA_DIR, 'phishing_domains.txt');
let phishingDomains = new Set();
let feedLoadedAt = 0;
let feedLoading = null;

function loadFeedFromDisk() {
  try {
    const file = FEED_CACHE();
    if (!fs.existsSync(file)) return 0;
    const set = new Set();
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      const d = line.trim().toLowerCase();
      if (d && !d.startsWith('#') && d.includes('.')) set.add(d);
    }
    phishingDomains = set;
    feedLoadedAt = fs.statSync(file).mtimeMs;
    return set.size;
  } catch (err) {
    console.warn('[LINKSAFETY] Could not read phishing cache:', err.message);
    return 0;
  }
}

/** Download the public phishing lists (text files, one domain per line). Never throws. */
async function refreshPhishingFeed({ force = false } = {}) {
  const pc = config.automod?.phishingScam || {};
  if (pc.useFeed === false) return { ok: false, skipped: true };
  if (!force && feedLoadedAt && Date.now() - feedLoadedAt < 6 * 3600 * 1000) return { ok: true, cached: true, size: phishingDomains.size };
  if (feedLoading) return feedLoading;
  feedLoading = (async () => {
    const urls = Array.isArray(pc.feedUrls) && pc.feedUrls.length ? pc.feedUrls : DEFAULT_FEEDS;
    const set = new Set();
    let okCount = 0;
    for (const url of urls) {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(30000), headers: { 'User-Agent': 'PerchBot-AutoMod/1.0' } });
        if (!res.ok) continue;
        const text = await res.text();
        if (text.length > 20 * 1024 * 1024) continue;
        for (const line of text.split('\n')) {
          const d = line.trim().toLowerCase().replace(/^(\*\.|\.)/, '');
          if (/^[a-z0-9.-]+\.[a-z0-9-]{2,}$/.test(d)) set.add(d);
        }
        okCount++;
      } catch (err) {
        console.warn(`[LINKSAFETY] Feed ${url} failed: ${err.message}`);
      }
    }
    // Never let a feed block our own or well-known safe domains.
    for (const d of SAFE_DOMAINS) set.delete(d);
    for (const list of Object.values(PROTECTED_BRANDS)) for (const d of list) set.delete(d);
    if (okCount && set.size) {
      phishingDomains = set;
      feedLoadedAt = Date.now();
      try {
        fs.mkdirSync(config.DATA_DIR, { recursive: true });
        fs.writeFileSync(`${FEED_CACHE()}.tmp`, [...set].join('\n'));
        fs.renameSync(`${FEED_CACHE()}.tmp`, FEED_CACHE());
      } catch (err) { /* cache is optional */ }
      console.log(`[LINKSAFETY] Phishing feed: ${set.size} domains from ${okCount} list(s).`);
    }
    return { ok: okCount > 0, size: phishingDomains.size };
  })().finally(() => { feedLoading = null; });
  return feedLoading;
}

function phishingFeedSize() {
  if (!phishingDomains.size && !feedLoadedAt) loadFeedFromDisk();
  return phishingDomains.size;
}

// -----------------------------------------------------------------------------
// Normalisation
// -----------------------------------------------------------------------------

const ZERO_WIDTH = /[​-‏⁠-⁤﻿­͏᠎]/g;
// Cyrillic / Greek letters that look Latin (common in "dіscord.com"-style domains).
const CONFUSABLES = {
  'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'у': 'y', 'х': 'x', 'і': 'i', 'ј': 'j', 'ѕ': 's', 'ԁ': 'd', 'ɡ': 'g', 'һ': 'h', 'ӏ': 'l', 'ո': 'n', 'ս': 'u', 'ԝ': 'w', 'ᴠ': 'v', 'к': 'k', 'м': 'm', 'т': 't', 'в': 'b', 'н': 'h',
  'α': 'a', 'ο': 'o', 'ρ': 'p', 'ν': 'v', 'τ': 't', 'ι': 'i', 'κ': 'k', 'χ': 'x', 'ε': 'e', 'υ': 'u', 'ω': 'w',
  'ı': 'i', 'ł': 'l', 'ø': 'o', 'đ': 'd', 'ß': 'ss'
};

function foldConfusables(s) {
  let out = '';
  for (const ch of String(s)) out += CONFUSABLES[ch] || ch;
  return out;
}

/** NFKC + strip zero-width + lowercase + fold look-alike letters (the fold table is lowercase-only,
so case must go first or Cyrillic capitals pass through). */
function normalizeText(s) {
  return foldConfusables(String(s || '').normalize('NFKC').replace(ZERO_WIDTH, '').toLowerCase());
}

/** Undo common "defanging": hxxp, [.], (dot), " . " between domain parts. */
function refang(s) {
  return String(s)
    .replace(/h[xX]{2}p(s?):\/\//g, 'http$1://')
    // Bounded spaces: unbounded \s* here was quadratic on long runs of whitespace.
    .replace(/\s{0,3}[[({]\s{0,3}(?:\.|dot)\s{0,3}[\])}]\s{0,3}/gi, '.')
    .replace(/(\w)\s{1,3}dot\s{1,3}([a-z]{2,6}\b)/gi, (m, a, b) => (/^(com|net|org|gg|io|ru|app|xyz|me|co|link|gift|site|online|top|ly|to|tv|us|info|biz)$/i.test(b) ? `${a}.${b}` : m));
}

// -----------------------------------------------------------------------------
// URL extraction & domains
// -----------------------------------------------------------------------------

const URL_RE = /((?:https?:\/\/|www\.)[^\s<>()"'`|\\]+|(?:[\p{L}\p{N}-]+\.)+(?:com|net|org|gg|io|xyz|ru|tk|ml|ga|cf|gq|top|click|link|live|app|site|online|store|shop|gift|gifts|me|co|info|biz|pw|cc|su|ws|icu|buzz|fun|monster|space|website|vip|club|xxx|porn|sex|ly|to|be|tv|us)(?![\p{L}\p{N}-])(?:\/[^\s<>()"'`|\\]*)?)/giu;
// [text](url), [text](<url>) and [text](url "title") (Discord shows the title on hover; the link is the same).
const MASKED_RE = /\[([^\]]{1,200})\]\(\s*<?([^)\s>]+)>?(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g;

function cleanHost(host) {
  let h = String(host || '').toLowerCase().replace(/^\.+|\.+$/g, '').replace(/:\d+$/, '');
  try { h = new URL(`http://${h}`).hostname; } catch (e) { /* keep raw */ }
  return h.replace(/^www\./, '');
}

function parseUrl(rawUrl) {
  const u = String(rawUrl || '').trim().replace(/[.,;:!?]+$/, '');
  try {
    const withProto = /^[a-z]+:\/\//i.test(u) ? u : `http://${u}`;
    const parsed = new URL(withProto);
    // user@host tricks: https://discord.com@evil.ru/ → the real host is evil.ru.
    // A malformed escape in the userinfo must not throw: that would drop the link from every check.
    const raw = `${parsed.username}${parsed.password ? `:${parsed.password}` : ''}`;
    let userinfo = raw;
    try { userinfo = decodeURIComponent(raw); } catch (e) { /* keep it encoded */ }
    return { host: cleanHost(parsed.hostname), credentialTrick: Boolean(raw) && (/[a-z0-9-]+\.[a-z]{2,}/i.test(userinfo) || /%/.test(raw)) };
  } catch (e) {
    return { host: cleanHost(u.split('/')[0]), credentialTrick: false };
  }
}

function hostOf(rawUrl) {
  return parseUrl(rawUrl).host;
}

/** "a.b.example.co.uk" → "example.co.uk" */
function registrableDomain(host) {
  const parts = cleanHost(host).split('.').filter(Boolean);
  if (parts.length <= 2) return parts.join('.');
  const last2 = parts.slice(-2).join('.');
  if (SECOND_LEVEL_SUFFIXES.has(last2)) return parts.slice(-3).join('.');
  return last2;
}

/**
 * Every link in a message: { url, host, domain, masked, shownHost }.
 * `masked` = markdown link [text](url); `shownHost` = a domain written in the text part.
 */
function extractLinks(content) {
  // Look-alike letters are NOT folded here: "dіscord.com" (Cyrillic і) must stay a different
  // domain (xn--…) so lookalikeBrand() can catch it.
  const text = refang(String(content || '').normalize('NFKC').replace(ZERO_WIDTH, ''));
  const out = [];
  const seen = new Set();
  const push = (url, extra = {}) => {
    const { host, credentialTrick } = parseUrl(url);
    if (!host || !host.includes('.') || /^\d+\.\d+$/.test(host)) return;
    // The same link twice counts once; two different links on one host count twice (50 links to one domain
    // are a flood, and a user@host trick can't hide behind a plain link to the same host).
    const key = `${String(url).trim().replace(/[.,;:!?]+$/, '').toLowerCase()}|${extra.masked ? 1 : 0}|${extra.shownHost || ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ url, host, domain: registrableDomain(host), credentialTrick, ...extra });
  };
  let m;
  MASKED_RE.lastIndex = 0;
  while ((m = MASKED_RE.exec(text))) {
    const shown = (m[1].match(URL_RE) || [])[0];
    push(m[2], { masked: true, shownHost: shown ? hostOf(shown) : '' });
  }
  const stripped = text.replace(MASKED_RE, ' ');
  for (const u of stripped.match(URL_RE) || []) push(u);
  return out;
}

function isPunycode(host) {
  return /(^|\.)xn--/.test(host);
}

function domainMatches(host, set) {
  const h = cleanHost(host);
  if (set.has(h)) return true;
  const parts = h.split('.');
  for (let i = 1; i < parts.length - 1; i++) if (set.has(parts.slice(i).join('.'))) return true;
  return false;
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 3) return 9;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let last = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1));
      last = tmp;
    }
  }
  return prev[b.length];
}

const ALL_BRAND_DOMAINS = new Set(Object.values(PROTECTED_BRANDS).flat());

/**
 * Does this host imitate a protected brand? Returns the brand name or ''.
 * Catches: dlscord.com, discord-nitro.gift, discord.com.verify-login.ru, steamcommunlty.com,
 * free-discordnitro.xyz, xn--dscord-… (punycode), perch-ai.app…
 */
function lookalikeBrand(host) {
  let h = cleanHost(host);
  // Internationalised domains: decode punycode and fold look-alike letters. If the result is a
  // brand (or close to one) the domain is a homoglyph attack ("dіscord.com" with Cyrillic і).
  if (isPunycode(h)) {
    const folded = foldConfusables(domainToUnicode(h)).normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
    if (folded !== h) {
      const fd = registrableDomain(folded);
      for (const [brand, list] of Object.entries(PROTECTED_BRANDS)) if (list.includes(fd)) return brand;
      if (SAFE_DOMAINS.has(fd)) return fd.split('.')[0];
      h = folded;
    }
  }
  const domain = registrableDomain(h);
  const flat = h.replace(/[^a-z0-9]/g, '');
  // "perchai" as a host token is an impersonation even on publish-anything domains (perchai-login.github.io),
  // which the brand list below would otherwise wave through. Tokens, not substrings: hyperchain.io is a word.
  const perchToken = h.split(/[.-]/).some(t => t.startsWith('perchai') || t.endsWith('perchai'));
  if (!PROTECTED_BRANDS.perch.includes(domain) && perchToken) return 'perch';
  if (ALL_BRAND_DOMAINS.has(domain) || SAFE_DOMAINS.has(domain) || domainMatches(h, DOC_HOSTS)) return '';
  const label = domain.split('.')[0];
  const brandLabels = {
    discord: ['discord', 'discordapp', 'discordgift', 'discordnitro'],
    steam: ['steamcommunity', 'steampowered'],
    perch: ['perchai', 'perch'],
    github: ['github'],
    paypal: ['paypal'],
    epicgames: ['epicgames'],
    roblox: ['roblox'],
    metamask: ['metamask'],
    binance: ['binance'],
    coinbase: ['coinbase'],
    openai: ['openai', 'chatgpt'],
    anthropic: ['anthropic']
  };
  for (const [brand, labels] of Object.entries(brandLabels)) {
    for (const b of labels) {
      if (b.length < 5) continue;
      // "perch" alone is a common word (perch.co, porch.com, merch.com are not attacks);
      // the distinctive "perchai" label is checked like every other brand.
      if (brand === 'perch' && b === 'perch') continue;
      // brand word inside a foreign domain/subdomain: discord.com.login-verify.ru, steam-gift.xyz
      if (brand === 'perch' ? perchToken : flat.includes(b)) return brand;
      // typo-squats of the main label: dlscord, discorcl, steamcommunlty
      if (label.length >= 5 && levenshtein(label, b) <= (b.length >= 10 ? 2 : 1)) return brand;
    }
  }
  // "perch" is a common word: only flag close variants of the product domain.
  if (/^perch-?ai/.test(label) && domain !== 'perchai.app') return 'perch';
  return '';
}

function isAdultHost(host) {
  const h = cleanHost(host);
  if (domainMatches(h, ADULT_DOMAINS)) return true;
  const tld = h.split('.').pop();
  return ADULT_TLDS.has(tld);
}

function isShortener(host) {
  return domainMatches(host, SHORTENERS);
}

function isIpLogger(host) {
  return domainMatches(host, IP_LOGGERS);
}

function isKnownPhishing(host) {
  const custom = (config.automod?.phishingScam?.blockedDomains || []).map(d => cleanHost(d)).filter(Boolean);
  if (custom.length && domainMatches(host, new Set(custom))) return 'custom';
  if (!phishingDomains.size && !feedLoadedAt) loadFeedFromDisk();
  if (phishingDomains.size && domainMatches(host, phishingDomains)) return 'feed';
  return '';
}

function isAllowedDomain(host) {
  // A domain staff blocked is never allowed, even under a safe one (sites.google.com under google.com).
  const blocked = (config.automod?.phishingScam?.blockedDomains || []).map(d => cleanHost(d)).filter(Boolean);
  if (blocked.length && domainMatches(host, new Set(blocked))) return false;
  const allowed = (config.automod?.phishingScam?.allowedDomains || []).map(d => cleanHost(d)).filter(Boolean);
  return domainMatches(host, SAFE_DOMAINS) || Boolean(allowed.length && domainMatches(host, new Set(allowed)));
}

/** A host where anyone can publish (see USER_CONTENT_HOSTS). */
function isUserContentHost(host) {
  return domainMatches(host, USER_CONTENT_HOSTS);
}

/** Masked link that shows one domain but points somewhere else ([discord.com/gift](evil.ru)). */
function isDeceptiveMaskedLink(link) {
  if (!link.masked || !link.shownHost) return false;
  return registrableDomain(link.shownHost) !== link.domain;
}

// -----------------------------------------------------------------------------
// Text checks
// -----------------------------------------------------------------------------

const LEET = { '0': 'o', '1': 'i', '!': 'i', '|': 'i', '3': 'e', '4': 'a', '@': 'a', '5': 's', '$': 's', '7': 't', '+': 't', '8': 'b', '9': 'g', '6': 'g', '€': 'e', '¡': 'i' };

/** Aggressive folding for word filters: lowercase, leetspeak, strip separators, squash repeats. */
function foldForFilter(s) {
  let t = normalizeText(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  t = t.replace(/[0-9!|@$+€¡]/g, c => LEET[c] || c);
  return t;
}

function compactWord(s) {
  return foldForFilter(s).replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');
}

/** Find a filtered word even when written "n.i.g.g.e.r", "n1gg3r" or "niiiigger". */
function findFilteredWord(content, words) {
  const folded = foldForFilter(content);
  const tokens = folded.split(/\s+/).filter(Boolean);
  // Letters split by separators: "n i g g e r", "n.i.g.g.e.r"
  const spaced = folded.replace(/(?:^|\s)((?:[a-z][\s._\-*]){3,}[a-z])(?=\s|$)/g, (m, g) => ` ${g.replace(/[\s._\-*]/g, '')} `);
  // Each token as letters only (len) and with repeats squashed (sq): "niiiigger" → niger, 9 letters.
  const toTok = (t) => { const l = t.replace(/[^a-z]/g, ''); return { sq: l.replace(/(.)\1+/g, '$1'), len: l.length }; };
  const all = [...tokens.map(toTok), ...spaced.split(/\s+/).map(toTok)];
  for (const raw of words || []) {
    const w = compactWord(raw);
    if (!w || w.length < 3) continue;
    // A squashed match only counts when the token is at least as long as the word itself: "Niger"
    // (the country) squashes like the slur but has fewer letters.
    const full = foldForFilter(raw).replace(/[^a-z]/g, '').length;
    if (all.some(t => t.sq === w && t.len >= full)) return raw;
    // Common suffixes: slurs + s/z/ed/ing
    if (all.some(t => t.sq.startsWith(w) && t.len >= full && t.sq.length <= w.length + 3 && /^(s|z|ed|ing|a|as|az)?$/.test(t.sq.slice(w.length)))) return raw;
  }
  return '';
}

/** Ratio of combining marks — "zalgo" text that breaks layouts. */
function zalgoRatio(content) {
  const s = String(content || '');
  if (s.length < 10) return 0;
  const marks = (s.normalize('NFD').match(/[̀-ͯ҃-҉᷀-᷿⃐-⃿︠-︯]/g) || []).length;
  return marks / s.length;
}

const SCAM_PATTERNS = [
  { re: /\b(free|claim|get|gift(ed)?)\b.{0,25}\bnitro\b/i, weight: 45, label: 'free Nitro' },
  { re: /\bnitro\b.{0,30}\b(free|giveaway|gift|claim|drop)\b/i, weight: 40, label: 'Nitro giveaway' },
  { re: /\bsteam\b.{0,25}\b(gift|giftcard|gift card|\$\d+|free|giveaway)\b/i, weight: 40, label: 'Steam gift' },
  { re: /\b(i|we) (accidentally|mistakenly) reported (you|your account)\b/i, weight: 60, label: '"accidentally reported you" scam' },
  { re: /\b(your account|you) (will be|is going to be|has been) (banned|disabled|terminated|suspended)\b.{0,80}\b(verify|appeal|click|link|form)\b/i, weight: 50, label: 'fake ban warning' },
  { re: /\b(crypto|bitcoin|btc|eth|usdt|solana|sol)\b.{0,40}\b(giveaway|airdrop|double|x2|free)\b/i, weight: 40, label: 'crypto giveaway' },
  { re: /\b(airdrop|mint)\b.{0,30}\b(claim|connect (your )?wallet|live now|free)\b/i, weight: 40, label: 'airdrop / wallet drain' },
  { re: /\b(seed phrase|recovery phrase|private key|wallet connect|connect your wallet)\b/i, weight: 35, label: 'wallet credential bait' },
  { re: /\bmr\.?\s?beast\b.{0,40}\b(giveaway|gift|\$|money|free)\b/i, weight: 45, label: 'fake MrBeast giveaway' },
  // "memory leak" and "NSFW filter" are normal talk here: a leak only counts next to adult words.
  { re: /\b(18\+ (content|server|pics|vids)|nudes?|onlyfans|only fans|(nude|nsfw|onlyfans|e-?girl|tiktok|snap) leaks?|leaked (nudes|pics|vids)|e-?girls?|hot (girls|singles)|sex(y)? (cam|chat)|teen (porn|nudes))\b.{0,40}(discord\.gg|https?:\/\/|\.gg\/|dm me)/i, weight: 55, label: 'adult / leaks spam' },
  { re: /\b(dm|message) me\b.{0,30}\b(for|to get)\b.{0,20}\b(nitro|robux|free|money|profit|investment)\b/i, weight: 35, label: 'DM-me bait' },
  { re: /\b(earn|make|profit)\b.{0,15}\$\s?\d{3,}.{0,40}\b(daily|a day|per day|weekly|week|in \d+ (hours|days))\b/i, weight: 40, label: 'get-rich scheme' },
  { re: /\b(investment|trading) (manager|expert|platform)\b.{0,60}\b(profit|returns|guaranteed)\b/i, weight: 35, label: 'investment scam' },
  { re: /\b(qr code|scan (this|the) qr)\b.{0,40}\b(verify|claim|login|nitro)\b/i, weight: 45, label: 'QR login scam' },
  { re: /\b(verify|verification) (bot|here|your account)\b.{0,40}(https?:\/\/|discord\.gg)/i, weight: 30, label: 'fake verification' },
  { re: /\b(free|cheap) (robux|v-?bucks|skins|cs2 skins|csgo skins)\b/i, weight: 35, label: 'game currency scam' },
  { re: /\btest (my|our) (new )?game\b.{0,60}\b(download|exe|zip|link|password)\b/i, weight: 50, label: '"try my game" malware' },
  // Self-XSS: "paste this in the console" steals the Discord token.
  // Self-XSS needs the Discord tab's devtools and a token/script angle: "run perch in the console" or
  // "open devtools and look for errors" is ordinary CLI help on this server.
  { re: /\b(paste|copy)\b.{0,40}\b(in(to)?|on) (the |your )?(dev ?tools|developer tools|inspect element|discord console|browser console)\b.{0,80}\b(token|script|code|this|it)\b/i, weight: 70, label: 'console-paste token theft' },
  { re: /\b(paste|copy) (this|that|my|the following) (code|script|snippet|line|text)\b.{0,40}\b(in(to)?|on) (the |your )?(console|dev ?tools)\b/i, weight: 70, label: 'console-paste token theft' },
  { re: /\b(ctrl|cmd) ?\+ ?(shift ?\+ ?)?(i|j)\b.{0,80}\b(paste (this|the|it|my)|token|localstorage|webpackchunk)\b/i, weight: 60, label: 'console-paste token theft' },
  { re: /\b(selling|cheap|buy(ing)?|wts)\b.{0,25}\b(nitro|discord accounts?|aged accounts?|server boosts?|boosts|followers|members)\b/i, weight: 35, label: 'selling accounts / boosts' },
  { re: /\b(free|cracked|unlimited|cheap|selling)\b.{0,25}\b(api keys?|gpt-?\d?(\.\d)? (keys?|accounts?|plus)|chatgpt (plus|accounts?)|claude (pro|max|keys?|accounts?)|openai (keys?|credits?)|premium accounts?)\b/i, weight: 45, label: 'stolen / cracked AI accounts' },
  { re: /\b(free|giveaway|claim|win)\b.{0,30}\bperch ?(ai)?\b.{0,20}\b(pro|ultra|credits?|pt|subscription|months?)\b/i, weight: 40, label: 'fake Perch AI giveaway' },
  { re: /\b(add|contact|message|text|dm|hit) me (up )?on (telegram|whatsapp|signal|wechat)\b|\bt\.me\/[\w+]/i, weight: 25, label: 'move-to-Telegram/WhatsApp' },
  { re: /\b(hiring|looking for|need|seeking)\b.{0,30}\b(developers?|devs|programmers?|moderators?|testers?|designers?)\b.{0,80}\b(\$\s?\d+|paid|per (hour|week|day)|\/h(ou)?r|dm me|telegram|whatsapp)\b/i, weight: 30, label: 'fake job offer' },
  { re: /\b(casino|stake|roobet|gambl\w*|betting|slots)\b.{0,40}\b(bonus|free spins|promo ?code|deposit|referral code)\b/i, weight: 35, label: 'gambling promo' },
  { re: /\b(i('| a)?ll|let me|can) (send|give|gift) (you|u) (nitro|money|\$\d+|robux)\b.{0,40}\b(if|just|first)\b/i, weight: 40, label: 'gift-for-a-favour bait' },
  { re: /\b(check|look at|see) (my|the) (bio|profile|about me)\b.{0,40}\b(nudes?|18\+|nsfw|free|money|leaks?|link)\b/i, weight: 40, label: 'check-my-bio spam' }
];

// -----------------------------------------------------------------------------
// Leaked secrets (protect members who paste their keys), threats, hate, doxxing
// -----------------------------------------------------------------------------

const SECRET_PATTERNS = [
  { type: 'discord', label: 'Discord bot token', re: /\b[MNO][A-Za-z\d_-]{23,27}\.[A-Za-z\d_-]{6}\.[A-Za-z\d_-]{27,40}\b/g, rotate: 'https://discord.com/developers/applications' },
  { type: 'google', label: 'Google API key', re: /\bAIza[0-9A-Za-z_-]{35}\b/g, rotate: 'https://console.cloud.google.com/apis/credentials' },
  { type: 'anthropic', label: 'Anthropic API key', re: /\bsk-ant-[A-Za-z0-9_-]{30,}/g, rotate: 'https://console.anthropic.com/settings/keys' },
  { type: 'openrouter', label: 'OpenRouter API key', re: /\bsk-or-v1-[A-Za-z0-9]{40,}/g, rotate: 'https://openrouter.ai/settings/keys' },
  { type: 'openai', label: 'OpenAI API key', re: /\bsk-(?!ant-|or-)(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{32,}/g, rotate: 'https://platform.openai.com/api-keys' },
  { type: 'github', label: 'GitHub token', re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})/g, rotate: 'https://github.com/settings/tokens' },
  { type: 'aws', label: 'AWS access key', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, rotate: 'https://console.aws.amazon.com/iam/home#/security_credentials' },
  { type: 'stripe', label: 'Stripe secret key', re: /\b[sr]k_live_[A-Za-z0-9]{20,}/g, rotate: 'https://dashboard.stripe.com/apikeys' },
  { type: 'slack', label: 'Slack token', re: /\bxox[abposr]-[A-Za-z0-9-]{10,}/g, rotate: 'https://api.slack.com/apps' },
  { type: 'groq', label: 'Groq API key', re: /\bgsk_[A-Za-z0-9]{40,}/g, rotate: 'https://console.groq.com/keys' },
  { type: 'xai', label: 'xAI API key', re: /\bxai-[A-Za-z0-9]{40,}/g, rotate: 'https://console.x.ai' },
  { type: 'huggingface', label: 'Hugging Face token', re: /\bhf_[A-Za-z0-9]{30,}/g, rotate: 'https://huggingface.co/settings/tokens' },
  { type: 'nvidia', label: 'NVIDIA API key', re: /\bnvapi-[A-Za-z0-9_-]{40,}/g, rotate: 'https://build.nvidia.com/settings/api-keys' },
  { type: 'gitlab', label: 'GitLab token', re: /\bglpat-[A-Za-z0-9_-]{20,}/g, rotate: 'https://gitlab.com/-/user_settings/personal_access_tokens' },
  { type: 'npm', label: 'npm token', re: /\bnpm_[A-Za-z0-9]{36,}/g, rotate: 'https://www.npmjs.com/settings/~/tokens' },
  { type: 'google_oauth', label: 'Google login token', re: /\bya29\.[A-Za-z0-9_-]{30,}/g, rotate: '', advice: 'sign out and back in to end that session' },
  { type: 'webhook', label: 'Discord webhook link', re: /https?:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/webhooks\/\d{15,22}\/[A-Za-z0-9_-]{50,}/g, rotate: '', advice: 'delete that webhook in the channel settings and make a new one' },
  { type: 'perchbot', label: 'PerchBot API key', re: /\bpbk_[A-Za-z0-9_-]{24,}/g, rotate: '' },
  { type: 'jwt', label: 'login token', re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, rotate: '', advice: 'sign out and back in to end that session' },
  { type: 'private_key', label: 'private key', re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----[\s\S]{0,8000}?(?:-----END [A-Z ]*PRIVATE KEY(?: BLOCK)?-----|$)/g, rotate: '' }
];

/** Real keys look random; "sk-xxxxxxxx…" or "sk-your-key-here" placeholders don't. */
function looksRandom(token) {
  const body = String(token).replace(/^[a-z]+[-_](?:[a-z]+[-_])?/i, '');
  if (body.length < 16) return false;
  if (/(x{6,}|\*{4,}|0{8,}|your|example|placeholder|dummy|redacted|here)/i.test(token)) return false;
  const distinct = new Set(body).size;
  return distinct >= 12 && /\d/.test(body) && /[a-z]/i.test(body);
}

// ---- Secrets without a known prefix: passwords, cards, bank accounts, keys named as such ----
// Links, error codes and ids are not secrets: these only look at the text with links removed, and a
// value has to look like the thing (a checksum for cards and IBANs, a "password:" / "api key =" in
// front, or the shape of a generated password).
const NO_LINKS = (t) => String(t || '').replace(/<?https?:\/\/\S+>?/gi, (m) => ' '.repeat(m.length)).replace(/\b[\w.-]+\.(com|app|dev|io|net|org|ai|sh)\/\S*/gi, (m) => ' '.repeat(m.length));
const ERRORISH = /^(E[A-Z]{3,}|ERR_[A-Z0-9_]+|0x[0-9a-f]+|[A-Z]{2,}[-_]\d+|\d{3}|v?\d+(\.\d+)+|[0-9a-f]{7,64}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const PLACEHOLDER = /(x{4,}|\*{3,}|•{3,}|your|example|placeholder|dummy|redacted|hidden|changeme|<|>|\[|\]|\.\.\.|…)/i;

function luhn(digits) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}
function ibanOk(raw) {
  const s = raw.replace(/\s+/g, '').toUpperCase();
  if (s.length < 15 || s.length > 34) return false;
  const moved = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let rem = 0;
  for (const ch of moved) rem = (rem * 10 + Number(ch)) % 97;
  return rem === 1;
}

const FINDERS = [
  { type: 'card', label: 'payment card number', advice: 'if it was your full card number, ask your bank for a new card',
    // Grouped (4 4 4 4, 4 6 5) or 15/16 digits in a row with a card prefix; Discord ids (17-20 digits) never match.
    find: (t) => [...t.matchAll(/(?<![\d-])(?:\d{4}[ -]\d{4}[ -]\d{4}[ -]\d{1,7}|\d{4}[ -]\d{6}[ -]\d{5}|(?:4\d{15}|5[1-5]\d{14}|2[2-7]\d{14}|3[47]\d{13}|6(?:011|5\d\d)\d{12}))(?![\d-])/g)]
      .filter(m => { const d = m[0].replace(/\D/g, ''); return d.length >= 13 && d.length <= 19 && /^[2-6]/.test(d) && !/^(\d)\1+$/.test(d) && luhn(d); }) },
  { type: 'iban', label: 'bank account number (IBAN)', advice: 'keep bank details for email with support',
    // Upper or lower case ("es91 2100 …"); the checksum and enough digits keep ordinary words out.
    find: (t) => [...t.matchAll(/\b[A-Za-z]{2}\d{2}(?: ?[A-Za-z0-9]{4}){2,7}(?: ?[A-Za-z0-9]{1,4})?\b/g)].filter(m => (m[0].match(/\d/g) || []).length >= 10 && ibanOk(m[0])) },
  { type: 'password', label: 'password', advice: 'change that password now',
    // "password: hunter22", "my pass is Tr0ub4dor", "contraseña = …": the value after the word.
    find: (t) => [...t.matchAll(/\b(?:password|passwd|passcode|contrase[ñn]a|clave)\b\s*(?:is|es|was|:|=)\s*["'`]?([^\s"'`]{6,64})/gi)]
      .filter(m => { const v = m[1]; return !PLACEHOLDER.test(v) && !ERRORISH.test(v) && !/^([/~$]|[A-Z]:\\)/i.test(v) && (/\d/.test(v) || /[^A-Za-z]/.test(v) || v.length >= 12 || /[a-z]/.test(v) && /[A-Z]/.test(v)) && !/^(wrong|correct|incorrect|invalid|required|empty|missing|reset|expired|protected|blank|null|undefined|true|false)$/i.test(v); })
      .map(m => Object.assign([m[1]], { index: m.index + m[0].lastIndexOf(m[1]) })) },
  { type: 'password', label: 'password', advice: 'change that password now',
    // A browser- or Apple-generated password: three blocks of six with a capital and a digit.
    find: (t) => [...t.matchAll(/(?<![\w-])(?=[A-Za-z0-9-]*[A-Z])(?=[A-Za-z0-9-]*\d)(?=[A-Za-z0-9-]*[a-z])[A-Za-z0-9]{6}-[A-Za-z0-9]{6}-[A-Za-z0-9]{6}(?![\w-])/g)] },
  { type: 'token', label: 'API key or token', advice: '',
    // "api key: …", "token=…", "secret: …" followed by something random-looking (any provider).
    find: (t) => [...t.matchAll(/\b(?:api[ _-]?key|access[ _-]?key|secret(?:[ _-]?key)?|auth[ _-]?token|access[ _-]?token|bearer|token)\b\s*(?:is|:|=)?\s*["'`]?([A-Za-z0-9_\-.+/=]{20,200})/gi)]
      .filter(m => looksRandom(m[1]) && !ERRORISH.test(m[1]) && !PLACEHOLDER.test(m[1]))
      .map(m => Object.assign([m[1]], { index: m.index + m[0].lastIndexOf(m[1]) })) }
];

/** Each secret in the text: [{ type, label, rotate, advice, index, length }] (links blanked out first for the finders). */
function secretSpans(content) {
  const text = String(content || '');
  const out = [];
  for (const p of SECRET_PATTERNS) {
    p.re.lastIndex = 0;
    for (const m of text.matchAll(p.re)) {
      if (p.type !== 'private_key' && p.type !== 'jwt' && !looksRandom(m[0])) continue;
      out.push({ type: p.type, label: p.label, rotate: p.rotate, advice: p.advice || '', index: m.index, length: m[0].length });
    }
  }
  const plain = NO_LINKS(text);
  for (const f of FINDERS) {
    for (const m of f.find(plain)) {
      if (out.some(o => m.index < o.index + o.length && o.index < m.index + m[0].length)) continue;
      out.push({ type: f.type, label: f.label, rotate: '', advice: f.advice, index: m.index, length: m[0].length });
    }
  }
  return out;
}

/** API keys, tokens, private keys, passwords, cards and IBANs in a message: [{ type, label, rotate, advice }]. */
function findSecrets(content) {
  const seen = new Set();
  return secretSpans(content).filter(s => !seen.has(s.label) && seen.add(s.label)).map(({ type, label, rotate, advice }) => ({ type, label, rotate, advice }));
}

/**
 * Make links and domains in quoted text inert ("hxxp://dlscord[.]com"), so mod-log cards and
 * DMs that quote a scam aren't blocked by Discord's own harmful-link filter and can't be clicked.
 */
function defang(content) {
  return String(content || '')
    .replace(/\bhttps?:\/\//gi, 'hxxp://')
    .replace(/((?:[\p{L}\p{N}-]+\.)+[\p{L}]{2,})/gu, (m) => m.replace(/\./g, '[.]'));
}

/** The same text with every key, token, password, card and IBAN replaced by "[redacted …]" (for logs and DMs). */
function redactSecrets(content) {
  let text = String(content || '');
  for (const s of secretSpans(text).sort((a, b) => b.index - a.index)) {
    text = `${text.slice(0, s.index)}[redacted ${s.label}]${text.slice(s.index + s.length)}`;
  }
  return text;
}

const THREAT_PATTERNS = [
  { re: /\b(kys|kill (yo)?ur ?self|kill yourself|go (and )?die|hope (you|u) die|unalive (yo)?ur ?self|neck (yo)?ur ?self|rope (yo)?ur ?self|drink bleach|end (yo)?ur (own )?life)\b/, label: 'told someone to kill themselves' },
  { re: /\b(i('| a)?m (going to|gonna)|i('| wi)?ll|imma|gonna) (kill|murder|stab|shoot|hunt down|dox+|swat|beat up|hurt) (you|u|ya|him|her|them|your (family|mom|kids))\b(?! (a|an|the) (dm|message|msg|email|e-mail|text|line|link|note|invite|pm|ping|question)\b)/, label: 'threat of violence' },
  { re: /\b(i know where (you|u) live|i have (your|ur) (ip|address|home address)|(you('| a)?re|ur) (getting|gonna get|going to get) (swatted|dox+ed))\b/, label: 'doxxing / swatting threat' }
];

const HATE_PATTERNS = [
  { re: /\b(heil hitler|sieg heil|white power(?! (supply|led|light|lights|cable|button|adapter|brick|bank|cord|strip|indicator|mode|plug|socket))|gas (the|all) (jews|gays|blacks)|kill all (the )?(jews|blacks|muslims|gays|trans( people)?|arabs|mexicans|asians|immigrants|christians|women))\b/, label: 'hate slogan' },
  { re: /\b(jews|blacks|muslims|gays|trans people|immigrants|women) (should|must|deserve to) (die|be killed|be gassed|be exterminated)\b/, label: 'calls for violence against a group' }
];

function threatSignals(content) {
  const t = foldForFilter(content).replace(/\s+/g, ' ');
  return THREAT_PATTERNS.filter(p => p.re.test(t)).map(p => p.label);
}

function hateSignals(content) {
  const t = foldForFilter(content).replace(/\s+/g, ' ');
  return HATE_PATTERNS.filter(p => p.re.test(t)).map(p => p.label);
}

const PUBLIC_IPV4 = /\b(?!(?:10|127|0)\.)(?!192\.168\.)(?!169\.254\.)(?!172\.(?:1[6-9]|2\d|3[01])\.)(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}\b/;
const PHONE = /(?:\+\d{1,3}[\s.-]?)?\(?\d{2,4}\)?[\s.-]\d{3,4}[\s.-]\d{3,4}\b/;
const STREET = /\b\d{1,5} [A-Z][a-z]+(?: [A-Z][a-z]+)? (?:street|st|avenue|ave|road|rd|lane|ln|drive|dr|boulevard|blvd|calle|avenida)\b/i;
const DOX_CUE = /\b(dox+(ed|ing)?|(his|her|their|this (guy|kid|dude|person)'?s?) (real )?(ip|address|home address|phone( number)?|location|real name|house)|(here'?s|found|got|leaked) (his|her|their|your|ur) (real )?(ip|address|phone|location|real name))\b/i;

/** Someone posting another person's IP, phone or address with a dox cue. */
function doxSignals(content) {
  const raw = String(content || '');
  if (!DOX_CUE.test(raw)) return [];
  const out = [];
  if (PUBLIC_IPV4.test(raw)) out.push('IP address');
  if (PHONE.test(raw)) out.push('phone number');
  if (STREET.test(raw)) out.push('street address');
  return out;
}

const EMOJI_UNIT = /(?:[\u{1F1E6}-\u{1F1FF}]{2}|(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F)(?:\u200D(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F?))*|<a?:\w{2,32}:\d{15,22}>)/gu;
function countEmojis(content) {
  return (String(content || '').match(EMOJI_UNIT) || []).length;
}

/** Right-to-left override and similar characters used to disguise file names and links. */
function hasBidiTrick(content) {
  return /[\u202A-\u202E\u2066-\u2069]/.test(String(content || ''));
}

const SEXUAL_TEXT = /\b(porn|p0rn|pr0n|hentai|nudes?|nsfw content|onlyfans|fansly|cum(shot)?|blowjob|handjob|deepthroat|milf|dick ?pics?|pussy|cock|tits|boobs|anal sex|sex ?tape|camgirl|erotic|rule ?34|jerk ?off|masturbat\w*)\b/i;

function scamSignals(content) {
  const text = refang(normalizeText(content));
  return SCAM_PATTERNS.filter(p => p.re.test(text));
}

function hasSexualText(content) {
  return SEXUAL_TEXT.test(foldForFilter(content));
}

function fileExtension(name) {
  const m = String(name || '').toLowerCase().match(/\.([a-z0-9]{1,8})$/);
  return m ? m[1] : '';
}

/** Double extensions like "invoice.pdf.exe" or "photo.png .scr". */
function isDisguisedExecutable(name) {
  if (hasBidiTrick(name)) return true;
  const n = String(name || '').toLowerCase().replace(/\s+/g, '');
  return /\.(pdf|png|jpe?g|gif|txt|docx?|mp4|zip)\.(exe|scr|bat|cmd|com|vbs|js|lnk|msi|jar|ps1|hta|pif)$/.test(n);
}

module.exports = {
  normalizeText,
  refang,
  extractLinks,
  hostOf,
  registrableDomain,
  lookalikeBrand,
  isAdultHost,
  isShortener,
  isIpLogger,
  isKnownPhishing,
  isAllowedDomain,
  isUserContentHost,
  isPunycode,
  isDeceptiveMaskedLink,
  findFilteredWord,
  foldForFilter,
  zalgoRatio,
  scamSignals,
  hasSexualText,
  findSecrets,
  redactSecrets,
  defang,
  threatSignals,
  hateSignals,
  doxSignals,
  countEmojis,
  hasBidiTrick,
  fileExtension,
  isDisguisedExecutable,
  refreshPhishingFeed,
  phishingFeedSize,
  levenshtein,
  DANGEROUS_EXTENSIONS,
  ADULT_DOMAINS,
  _setPhishingDomainsForTest: (list) => { phishingDomains = new Set(list); feedLoadedAt = Date.now(); }
};
