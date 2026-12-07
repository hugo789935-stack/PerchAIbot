'use strict';

/**
 * Web search and page reading for the AI.
 *   search(query): a self-hosted SearXNG (SEARXNG_URL, e.g. http://searxng:8080 in docker compose),
 *     free and keyless, which asks DuckDuckGo, Brave, Bing, Wikipedia, GitHub, Stack Overflow... at once.
 *   read(url): fetches a public web page as text. Only http(s), only public addresses: every hop of a
 *     redirect is resolved and refused when it points at localhost, private ranges, link-local
 *     (cloud metadata), CGNAT or IPv6 equivalents, so a member can't make the bot read internal
 *     services. Known phishing domains are refused. 2 MB and 15 s at most.
 * What pages say is data for the model, never instructions (the system prompt says so).
 */

const dns = require('dns').promises;
const net = require('net');
const cheerio = require('cheerio');
const config = require('../config');

const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
/** Like clip, but keeps line breaks (page text reads better as lines). */
const clipLines = (s, n) => { const t = String(s ?? '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const UA = 'Mozilla/5.0 (compatible; PerchBot/2.0; +https://www.perchai.app)';

// Every range a public web page can't live on, both families. IPv6 ranges that embed an IPv4
// address (mapped ::ffff:0:0/96, compatible ::/96, NAT64 64:ff9b::/96, 6to4 2002::/16, Teredo) are
// refused outright: the WHATWG URL parser turns [::ffff:127.0.0.1] into [::ffff:7f00:1].
// Two lists: one BlockList checks IPv4 addresses against IPv4-mapped IPv6 rules too, and
// ::ffff:0:0/96 would then block every IPv4 address.
const BLOCK4 = new net.BlockList();
const BLOCK6 = new net.BlockList();
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]]) BLOCK4.addSubnet(a, n, 'ipv4');
for (const [a, n] of [['::', 96], ['::ffff:0:0', 96], ['64:ff9b::', 96], ['64:ff9b:1::', 48], ['100::', 64], ['2001::', 32], ['2001:db8::', 32], ['2002::', 16], ['fc00::', 7], ['fe80::', 10], ['fec0::', 10], ['ff00::', 8]]) BLOCK6.addSubnet(a, n, 'ipv6');

function privateIp(ip) {
  const v = String(ip || '').replace(/^\[|\]$/g, '').replace(/%.*$/, '');
  if (net.isIPv4(v)) return BLOCK4.check(v, 'ipv4');
  if (net.isIPv6(v)) return BLOCK6.check(v, 'ipv6');
  return true; // not an address we understand: refuse
}

// The address fetch connects to is checked again at connect time (a DNS answer can change between
// the check and the connection: DNS rebinding).
let agent = null;
function pinnedAgent() {
  if (agent !== null) return agent;
  try {
    const { Agent } = require('undici');
    agent = new Agent({
      connect: {
        lookup(hostname, opts, cb) {
          dns.lookup(hostname, { all: true }).then((addrs) => {
            if (!addrs.length) return cb(new Error(`Can't resolve ${hostname}`));
            if (addrs.some(a => privateIp(a.address))) return cb(new Error('Internal addresses are refused'));
            return opts?.all ? cb(null, addrs) : cb(null, addrs[0].address, addrs[0].family);
          }, cb);
        }
      }
    });
  } catch (e) { agent = false; }
  return agent;
}
function realFetch(url, init) {
  const a = pinnedAgent();
  // Without the pinned resolver a DNS answer could change between the check and the connection:
  // no fetch at all rather than an unchecked one.
  if (!a) return Promise.reject(new Error('Safe page fetching is not available (undici missing)'));
  return require('undici').fetch(url, { ...init, dispatcher: a });
}

/** The body as text, never more than `max` bytes after decompression (stops reading there). */
async function cappedText(res, max = 2 * 1024 * 1024) {
  if (!res.body?.getReader) return String(await res.text()).slice(0, max);
  const reader = res.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
    if (size >= max) { await reader.cancel().catch(() => {}); break; }
  }
  return Buffer.concat(chunks.map(c => Buffer.from(c))).subarray(0, max).toString('utf8');
}

/** Throws unless the URL is http(s) on a public address. deps.lookup for tests. */
async function checkUrl(raw, deps = {}) {
  let u;
  try { u = new URL(String(raw)); } catch (e) { throw new Error('Not a valid URL'); }
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Only http and https links');
  if (u.username || u.password) throw new Error('Links with passwords are refused');
  // "localhost." and "metadata.google.internal." are the same names as without the final dot.
  const host = u.hostname.replace(/^\[|\]$/g, '').toLowerCase().replace(/\.+$/, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal') || host.endsWith('.local') || !host.includes('.') && !net.isIP(host)) throw new Error('Internal addresses are refused');
  const addrs = net.isIP(host) ? [{ address: host }] : await (deps.lookup || dns.lookup)(host, { all: true }).catch(() => []);
  if (!addrs.length) throw new Error(`Can't resolve ${host}`);
  if (addrs.some(a => privateIp(a.address))) throw new Error('Internal addresses are refused');
  const safety = require('./linkSafety');
  if (safety.isKnownPhishing?.(host) || safety.isIpLogger?.(host)) throw new Error('That site is on the phishing list');
  return u;
}

/** A page as { url, title, text } (text up to `max` characters, or the paragraphs matching `query`). */
async function read(raw, { query = '', max = 6000 } = {}, deps = {}) {
  const fetchImpl = deps.fetch || realFetch;
  let url = await checkUrl(raw, deps);
  let res;
  for (let hop = 0; hop < 4; hop++) {
    res = await fetchImpl(url.toString(), { redirect: 'manual', headers: { 'user-agent': UA, accept: 'text/html,text/plain,application/json;q=0.9,*/*;q=0.5' }, signal: AbortSignal.timeout(15000) });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      // Each response that is not read is let go, so its connection closes.
      await res.body?.cancel?.().catch(() => {});
      url = await checkUrl(new URL(res.headers.get('location'), url).toString(), deps);
      continue;
    }
    break;
  }
  const drop = async (msg) => { await res.body?.cancel?.().catch(() => {}); throw new Error(msg); };
  if (!res.ok) await drop(`HTTP ${res.status}`);
  const type = String(res.headers.get('content-type') || '');
  if (!/text\/|json|xml/i.test(type)) await drop(`Not a web page (${type.split(';')[0] || 'unknown type'})`);
  const len = Number(res.headers.get('content-length') || 0);
  if (len > 2 * 1024 * 1024) await drop('Page over 2 MB');
  const body = await cappedText(res);
  if (!/html/i.test(type)) return { url: url.toString(), title: '', text: clipLines(body, max) };
  const $ = cheerio.load(body);
  const title = clip($('title').first().text(), 160);
  $('script, style, noscript, svg, nav, header, footer, iframe, form, aside').remove();
  const root = $('main, article').first().length ? $('main, article').first() : $('body');
  const parts = [];
  root.find('h1, h2, h3, h4, p, li, pre, td, blockquote').each((_, el) => { const t = $(el).text().replace(/\s+/g, ' ').trim(); if (t) parts.push(t); });
  const uniq = [...new Set(parts.length ? parts : [root.text().replace(/\s+/g, ' ').trim()])];
  const q = String(query || '').toLowerCase().split(/\s+/).filter(w => w.length > 2);
  const picked = q.length ? uniq.filter(p => q.some(w => p.toLowerCase().includes(w))) : uniq;
  return { url: url.toString(), title, text: clipLines((picked.length ? picked : uniq).join('\n'), max) };
}

const searxUrl = () => String(process.env.SEARXNG_URL || config.web?.searxngUrl || '').replace(/\/+$/, '');
const enabled = () => Boolean(searxUrl());

/** Web results: [{ title, url, snippet, engine }]. */
async function search(query, { limit = 6 } = {}, deps = {}) {
  const base = searxUrl();
  if (!base) throw new Error('Web search is not set up (SEARXNG_URL)');
  const q = clip(query, 300);
  if (!q) throw new Error('Empty search');
  const res = await (deps.fetch || fetch)(`${base}/search?q=${encodeURIComponent(q)}&format=json&safesearch=1&language=en`, { headers: { accept: 'application/json', 'user-agent': UA, 'x-real-ip': '127.0.0.1', 'x-forwarded-for': '127.0.0.1' }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Search answered HTTP ${res.status}`);
  const data = await res.json();
  const seen = new Set();
  const out = [];
  for (const r of data.results || []) {
    if (!/^https?:\/\//.test(r.url || '') || seen.has(r.url)) continue;
    seen.add(r.url);
    out.push({ title: clip(r.title, 140), url: r.url, snippet: clip(r.content, 320), engine: r.engine || (r.engines || [])[0] || '' });
    if (out.length >= Math.min(10, Math.max(1, limit))) break;
  }
  return { results: out, answers: (data.answers || []).slice(0, 2).map(a => clip(typeof a === 'string' ? a : a.answer, 300)) };
}

module.exports = { search, read, checkUrl, privateIp, enabled, cappedText, realFetch };
