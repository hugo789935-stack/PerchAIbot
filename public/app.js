'use strict';

document.addEventListener('DOMContentLoaded', () => {
  // Every change is sent as JSON from this page (the server refuses anything else), DELETE included.
  const nativeFetch = window.fetch.bind(window);
  window.fetch = (url, opts = {}) => {
    const method = String(opts.method || 'GET').toUpperCase();
    if (method === 'GET' || method === 'HEAD') return nativeFetch(url, opts);
    const headers = new Headers(opts.headers || {});
    if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    return nativeFetch(url, { ...opts, headers, body: opts.body == null ? '{}' : opts.body });
  };

  // Authentication Elements
  const loginModal = document.getElementById('login-modal');
  const loginForm = document.getElementById('login-form');
  const passwordInput = document.getElementById('password-input');
  const loginError = document.getElementById('login-error');
  const appContainer = document.getElementById('app');
  const logoutBtn = document.getElementById('logout-btn');

  let cachedChannels = [];
  let currentGuildId = '';

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Check auth on page load
  async function checkAuth() {
    try {
      const res = await fetch('/api/auth/check');
      const data = await res.json();
      if (data.authenticated) {
        loginModal.classList.add('hidden');
        appContainer.classList.remove('hidden');
        showSignedIn(data.user);
        initDashboard();
      } else {
        showLogin(data.methods || {});
      }
    } catch (err) {
      loginModal.classList.remove('hidden');
    }
  }

  function showSignedIn(user) {
    const el = document.getElementById('signed-in-as');
    if (el) el.textContent = !user ? '' : user.via === 'password' ? 'Signed in with the password' : `Signed in as ${user.name}`;
  }

  // Only the ways of signing in this address allows: Discord for owners, the password on the SSH tunnel.
  function showLogin(methods) {
    loginModal.classList.remove('hidden');
    appContainer.classList.add('hidden');
    document.getElementById('discord-login')?.classList.toggle('hidden', !methods.discord);
    loginForm.classList.toggle('hidden', !methods.password);
    const note = document.getElementById('login-note');
    const none = !methods.discord && !methods.password;
    if (note) { note.textContent = none ? "Sign in with Discord isn't set up on the server yet." : ''; note.classList.toggle('hidden', !none); }
  }

  // Login handler
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.textContent = '';
    const password = passwordInput.value;

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        checkAuth();
      } else {
        loginError.textContent = data.error || 'Authentication failed.';
      }
    } catch (err) {
      loginError.textContent = 'Server unreachable.';
    }
  });

  document.getElementById('password-show')?.addEventListener('change', (e) => {
    passwordInput.type = e.target.checked ? 'text' : 'password';
  });

  // Logout handler
  logoutBtn.addEventListener('click', async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.reload();
  });

  // Navigation tab switching
  const navItems = document.querySelectorAll('.nav-item');
  const tabPanes = document.querySelectorAll('.tab-pane');
  let activeTabName = 'overview';
  let lastSyncTimestamp = Date.now();
  let syncTimer = null;

  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const targetTab = item.getAttribute('data-tab');
      activeTabName = targetTab;
      navItems.forEach(n => n.classList.remove('active'));
      tabPanes.forEach(p => p.classList.remove('active'));

      item.classList.add('active');
      const pane = document.getElementById(`tab-${targetTab}`);
      if (pane) { pane.classList.add('active'); delete pane.dataset.dirty; }

      if (targetTab === 'overview') loadOverview();
      if (targetTab === 'ai') loadAiTab();
      if (targetTab === 'moderation') { loadChannels().then(loadModeration); }
      if (targetTab === 'triggers') loadTriggers();
      if (targetTab === 'send-message') loadChannels();
      if (targetTab === 'roles') { loadChannels(); }
      if (targetTab === 'forum') { loadChannels().then(loadForum); }
      if (targetTab === 'configuration') loadConfig();
      if (targetTab === 'archive') loadArchive();
      if (targetTab === 'diagnostics') { runDiagnostics(); loadEvents(); }
      if (targetTab === 'api') loadApiKeys();
      if (targetTab === 'settings') loadSettings();
    });
  });

  // A form someone is editing is never overwritten by the 8-second refresh.
  const editing = (tab) => { const pane = document.getElementById(`tab-${tab}`); return Boolean(pane && (pane.dataset.dirty || pane.contains(document.activeElement))); };
  for (const tab of ['moderation', 'forum', 'configuration', 'ai', 'settings']) {
    document.getElementById(`tab-${tab}`)?.addEventListener('input', (e) => { e.currentTarget.dataset.dirty = '1'; });
  }

  function startLiveSync() {
    if (syncTimer) clearInterval(syncTimer);

    // Refresh every 8 seconds when browser tab is active
    syncTimer = setInterval(async () => {
      if (document.hidden) return;
      try {
        if (activeTabName === 'overview') {
          await loadOverview();
        } else if (activeTabName === 'forum') {
          if (!editing('forum')) await loadForum();
        } else if (activeTabName === 'diagnostics') {
          await loadEvents();
        } else if (activeTabName === 'ai') {
          await loadAiStats();
        } else if (activeTabName === 'moderation') {
          if (!editing('moderation')) await loadModeration();
        }
        lastSyncTimestamp = Date.now();
        const syncLabel = document.getElementById('sync-status-text');
        if (syncLabel) {
          syncLabel.textContent = 'Live Sync';
        }
      } catch (e) {
        console.warn('[SYNC] Auto-refresh encountered transient error:', e);
      }
    }, 8000);
  }

  document.getElementById('global-sync-pill')?.addEventListener('click', async () => {
    const syncLabel = document.getElementById('sync-status-text');
    if (syncLabel) syncLabel.textContent = 'Syncing...';
    try {
      if (activeTabName === 'overview') await loadOverview();
      else if (activeTabName === 'forum') await loadForum();
      else if (activeTabName === 'diagnostics') { await runDiagnostics(); await loadEvents(); }
      else if (activeTabName === 'moderation') await loadModeration();
      else if (activeTabName === 'triggers') await loadTriggers();
      else if (activeTabName === 'configuration') await loadConfig();
      else if (activeTabName === 'ai') await loadAiTab();
      lastSyncTimestamp = Date.now();
    } finally {
      if (syncLabel) syncLabel.textContent = 'Live Sync';
    }
  });

  function initDashboard() {
    const params = new URLSearchParams(window.location.search);
    const targetTab = params.get('tab');
    // Forms that need the signed-in config load now, never before sign-in (their defaults would be saved over it).
    loadAutoAssist();
    annLoadScheduled();
    if (targetTab && /^[a-z-]{1,30}$/.test(targetTab) && targetTab !== 'overview') {
      const tabBtn = document.querySelector(`[data-tab="${targetTab}"]`);
      if (tabBtn) {
        tabBtn.click();
        startLiveSync();
        return;
      }
    }
    loadOverview();
    loadChannels();
    startLiveSync();
  }

  // Channel loader for select dropdowns
  async function loadChannels() {
    try {
      const res = await fetch('/api/guild/channels');
      if (!res.ok) return;
      const data = await res.json();
      if (!data.channels) return;
      cachedChannels = data.channels;

      const dropdowns = [
        document.getElementById('sm-channel-select'),
        document.getElementById('ann-channel'),
        document.getElementById('roles-channel-select'),
        document.getElementById('mod-honeypot-channel'),
        document.getElementById('forum-channel-select'),
        document.getElementById('forum-triage-channel'),
        document.getElementById('forum-ideas-channel')
      ];

      dropdowns.forEach(select => {
        if (!select) return;
        const currentVal = select.value;
        select.innerHTML = '<option value="">Select Discord Channel...</option>';
        data.channels.forEach(c => {
          const opt = document.createElement('option');
          opt.value = c.id;
          opt.textContent = `#${c.name} (${c.type})`;
          if (c.guildId) currentGuildId = c.guildId;
          select.appendChild(opt);
        });
        if (currentVal) select.value = currentVal;
      });
    } catch (e) {
      console.warn('Could not load guild channels:', e);
    }
  }

  // ---------------------------------------------------------------------------
  // Tab 1: Overview
  // ---------------------------------------------------------------------------
  async function loadOverview() {
    try {
      const res = await fetch('/api/overview');
      if (!res.ok) return;
      const data = await res.json();

      const isOnline = Boolean(data.bot?.online);
      const botTag = data.bot?.tag || 'PerchBot';
      document.getElementById('header-bot-tag').textContent = botTag;
      const hDot = document.getElementById('header-status-dot');
      if (isOnline) hDot.classList.add('online'); else hDot.classList.remove('online');

      document.getElementById('ov-bot-status').textContent = isOnline ? 'Online' : 'Offline';
      const ovDot = document.getElementById('ov-status-dot');
      if (isOnline) ovDot.classList.add('online'); else ovDot.classList.remove('online');

      document.getElementById('ov-bot-ping').textContent = isOnline ? `${data.bot.ping || 0} ms gateway latency` : 'Disconnected';
      document.getElementById('ov-members-count').textContent = (data.bot?.usersCount || 0).toLocaleString();
      document.getElementById('ov-guilds-count').textContent = `${data.bot?.guildsCount || 0} server(s) connected`;

      // Presence
      if (data.presence) {
        document.getElementById('ov-presence-status').textContent = data.presence.status ? data.presence.status.toUpperCase() : 'ONLINE';
        document.getElementById('ov-presence-activity').textContent = `${data.presence.activityType || 'Watching'} ${data.presence.activityText || ''}`;
        
        const qStatus = document.getElementById('quick-presence-status');
        if (qStatus && data.presence.status) qStatus.value = data.presence.status;
        const qType = document.getElementById('quick-presence-type');
        if (qType && data.presence.activityType) qType.value = data.presence.activityType;
        const qText = document.getElementById('quick-presence-text');
        if (qText && data.presence.activityText) qText.value = data.presence.activityText;
      }

      // AutoMod stats
      try {
        const aRes = await fetch('/api/automod/logs?limit=5');
        const aData = await aRes.json();
        if (aData.ok) {
          const totalLogs = aData.logs?.length || 0;
          document.getElementById('ov-automod-count').textContent = totalLogs.toLocaleString();
          document.getElementById('ov-automod-sub').textContent = `${totalLogs} recent violations recorded`;
        }
      } catch (e) {}

    } catch (e) {
      console.warn('Overview load error:', e);
    }
    loadPulse();
  }

  // ---------------------------------------------------------------------------
  // Overview pulse: what the bot does on its own
  // ---------------------------------------------------------------------------
  const STATUS_LABEL = { open: 'Open', needs_info: 'Needs info', acknowledged: 'Seen', investigating: 'Investigating', planned: 'Planned', fixed: 'Fixed', solved: 'Solved', shipped: 'Shipped', not_planned: 'Not planned', moved: 'Moved' };
  const SOURCE_LABEL = { x_twitter: 'X', discord: 'Discord', discord_channel: 'Discord', perchai: 'perchai.app', perch_web: 'perchai.app', website: 'perchai.app' };
  const ago = (ms) => { if (!ms) return ''; const m = Math.round((Date.now() - ms) / 60000); return m < 60 ? `${Math.max(1, m)} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
  const when = (ms) => new Date(ms).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const empty = (t) => `<li class="pulse-empty">${escapeHtml(t)}</li>`;

  async function loadPulse() {
    let d;
    try { const r = await fetch('/api/pulse'); if (!r.ok) return; d = await r.json(); } catch (e) { return; }
    // AI chain
    const ai = d.ai?.chain || [];
    document.getElementById('pulse-ai-hint').textContent = d.ai?.gemini?.down ? 'Gemini skipped for now' : (d.ai?.primary === 'free' ? 'free models lead' : 'Gemini leads');
    document.getElementById('pulse-ai').innerHTML = ai.length ? ai.map((m, i) => {
      const use = m.today == null ? '' : `${m.today}${m.daily ? `/${m.daily}` : ''} today`;
      const state = m.cooling ? `<span class="tag tag-bad">${escapeHtml(m.cooling)}</span>` : '';
      return `<li class="${i === 0 ? 'lead' : ''}"><span class="chain-n">${i + 1}</span><span class="chain-model">${escapeHtml(m.model)}${m.vision ? ' <span class="tag" title="Reads images">👁</span>' : ''}</span><span class="chain-prov">${escapeHtml(m.provider)}</span><span class="chain-use">${escapeHtml(use)}</span>${state}</li>`;
    }).join('') : empty('No AI configured');
    // Perch status
    const st = d.status || [];
    document.getElementById('pulse-status').innerHTML = st.length ? st.map(t => {
      const cls = t.downSince ? 'bad' : t.ok === false ? 'warn' : t.ok ? 'ok' : 'idle';
      const detail = t.downSince ? `down since ${ago(t.downSince)}` : t.ok == null ? 'first check soon' : t.ok ? `${t.ms} ms` : `${t.fails} failed check${t.fails === 1 ? '' : 's'}`;
      return `<li><span class="dot dot-${cls}"></span><span class="status-name">${escapeHtml(t.name)}</span><span class="status-detail">${escapeHtml(detail)}</span></li>`;
    }).join('') : empty('Waiting for the first check');
    // Bot health: its own parts, the signed-in chat check, docs links and the whole-site crawl.
    const self = (d.self || []).map(t => ({ name: t.name, cls: t.ok ? 'ok' : 'bad', detail: t.ok ? String(t.detail || '').replace(/<t:(\d+):R>/g, (_, s) => ago(Number(s) * 1000)) : `${t.detail || 'failing'}` }));
    const pc = d.probe?.chat;
    if (pc) self.push({ name: 'Perch answers (signed in)', cls: pc.ok ? 'ok' : 'bad', detail: pc.ok ? `${Math.round((pc.ms || 0) / 1000)} s · ${ago(pc.at)}` : `${pc.error || 'no answer'} · ${ago(pc.at)}` });
    const pl = d.probe?.links;
    if (pl) self.push({ name: 'Docs links', cls: pl.broken ? 'warn' : 'ok', detail: `${pl.broken} broken of ${pl.checked} · ${ago(pl.at)}` });
    if (d.site?.at) self.push({ name: 'Whole site read', cls: 'ok', detail: `${d.site.pages} pages · ${ago(d.site.at)}` });
    document.getElementById('pulse-self').innerHTML = self.length ? self.map(t => `<li><span class="dot dot-${t.cls}"></span><span class="status-name">${escapeHtml(t.name)}</span><span class="status-detail">${escapeHtml(t.detail)}</span></li>`).join('') : empty('First self-check in a few minutes');
    // Needs attention: open posts no staff member has answered for 2+ days.
    const att = d.attention || [];
    document.getElementById('pulse-attention').innerHTML = att.length ? att.map(r => `<li><span class="dot dot-${r.severity === 'high' || r.severity === 'critical' ? 'bad' : 'warn'}"></span><span class="status-name">${r.url ? `<a href="${escapeHtml(r.url)}" target="_blank" rel="noopener">#${r.id} ${escapeHtml(r.title)}</a>` : `#${r.id} ${escapeHtml(r.title)}`}</span><span class="status-detail">${escapeHtml(`${r.category} · ${r.area} · ${r.affected} affected · ${ago(r.created)}`)}</span></li>`).join('') : empty('Nothing waiting: every open post has had a staff answer');
    // Help desk
    const k = d.desk || {};
    document.getElementById('pulse-desk-hint').textContent = `${k.newThisWeek || 0} new this week`;
    document.getElementById('pulse-desk-stats').innerHTML = [
      ['Open', k.open], ['Needs info', k.needsInfo], ['Reproduced', k.reproduced], ['Closed this week', k.closedThisWeek]
    ].map(([l, v]) => `<div class="desk-stat"><span class="desk-val">${v ?? 0}</span><span class="desk-label">${l}</span></div>`).join('');
    document.getElementById('pulse-desk').innerHTML = (k.latest || []).length ? k.latest.map(t => `<li>
        <span class="ticket-id">#${t.id}</span>
        <a class="ticket-title" ${t.url ? `href="${escapeHtml(t.url)}" target="_blank" rel="noopener"` : ''}>${escapeHtml(t.title)}</a>
        <span class="ticket-meta">${t.reproduced ? '<span class="tag tag-info">reproduced</span>' : ''}${t.affected ? `<span class="tag">👥 ${t.affected + 1}</span>` : ''}<span class="tag tag-${['fixed', 'solved', 'shipped'].includes(t.status) ? 'ok' : t.status === 'needs_info' ? 'warn' : 'neutral'}">${escapeHtml(STATUS_LABEL[t.status] || t.status)}</span><span class="ticket-ago">${ago(t.at)}</span></span>
      </li>`).join('') : empty('No tickets yet');
    // Release radar
    const rd = d.radar;
    document.getElementById('pulse-radar-hint').textContent = rd ? `perchai-cli ${rd.version} · ${ago(rd.at)}` : 'runs on the next release';
    document.getElementById('pulse-radar').innerHTML = rd?.checks?.length ? rd.checks.map(c => `<li><span class="dot dot-${c.ok ? 'ok' : 'bad'}"></span><span>${escapeHtml(c.label.replace(/`/g, ''))}</span>${c.ok ? '' : `<span class="check-detail">${escapeHtml(c.detail || '')}</span>`}</li>`).join('')
      : empty('No release checked yet: the radar runs when Perch ships a new CLI or desktop build.');
    // News and events
    document.getElementById('pulse-news').innerHTML = (d.news || []).length ? d.news.map(n => `<li><span class="tag">${escapeHtml(SOURCE_LABEL[n.source] || n.source)}</span><a ${n.url ? `href="${escapeHtml(n.url)}" target="_blank" rel="noopener"` : ''}>${escapeHtml(n.title)}</a><span class="ticket-ago">${ago(n.at)}</span></li>`).join('') : empty('Nothing learned yet');
    const ev = d.events || [];
    const q = d.changelogQueue || [];
    document.getElementById('pulse-events').innerHTML = (ev.length ? `<div class="pulse-sub">Discord events</div><ul class="news-list">${ev.map(e => `<li><span class="tag tag-info">📅</span><a href="${escapeHtml(e.url)}" target="_blank" rel="noopener">${escapeHtml(e.name)}</a><span class="ticket-ago">${escapeHtml(when(e.start))}</span></li>`).join('')}</ul>` : '')
      + (q.length ? `<div class="pulse-sub">#changelog notes waiting</div><ul class="news-list">${q.map(i => `<li><span class="tag">${i.kind === 'cli' ? 'CLI' : 'App'}</span><span>${escapeHtml(i.version)}</span><span class="ticket-ago">posts ${escapeHtml(when(i.due))} unless the team does</span></li>`).join('')}</ul>` : '');
  }

  document.getElementById('pulse-x-sync')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const st = document.getElementById('pulse-x-status');
    btn.disabled = true;
    setStatus(st, 'Reading @PerchTerminal…');
    try {
      const r = await fetch('/api/x/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const j = await r.json();
      setStatus(st, j.ok ? (j.added ? `Learned ${j.added} new post${j.added === 1 ? '' : 's'}.` : 'Already up to date.') : (j.error || 'Failed'), j.ok ? 'success' : 'error');
      loadPulse();
    } catch (err) { setStatus(st, 'Failed', 'error'); }
    btn.disabled = false;
  });

  // Quick Presence Live Switcher
  document.getElementById('quick-presence-btn')?.addEventListener('click', async () => {
    const status = document.getElementById('quick-presence-status').value;
    const activityType = document.getElementById('quick-presence-type').value;
    const activityText = document.getElementById('quick-presence-text').value.trim();
    const fb = document.getElementById('quick-presence-feedback');

    fb.textContent = 'Updating presence in Discord...';
    fb.className = 'status-msg';

    try {
      const res = await fetch('/api/presence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, activityType, activityText })
      });
      const data = await res.json();
      if (data.ok) {
        fb.textContent = 'Presence applied live to Discord!';
        fb.className = 'status-msg success';
        loadOverview();
      } else {
        fb.textContent = data.error || 'Failed to update presence.';
        fb.className = 'status-msg error';
      }
    } catch (err) {
      fb.textContent = 'Network error updating presence.';
      fb.className = 'status-msg error';
    }
  });

  // Overview quick actions
  document.getElementById('ov-refresh-btn')?.addEventListener('click', loadOverview);

  async function postJson(url, body) {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    let data = {};
    try { data = await res.json(); } catch (e) { /* empty */ }
    if (!res.ok && data.ok === undefined) data.ok = false;
    return data;
  }

  function setStatus(el, text, kind) {
    if (!el) return;
    el.textContent = text;
    el.className = `status-msg${kind ? ' ' + kind : ''}`;
  }

  document.getElementById('btn-sync-chats')?.addEventListener('click', async () => {
    const fb = document.getElementById('quick-action-feedback');
    setStatus(fb, 'Starting channel re-index…');
    const d = await postJson('/api/sync/chats', {}).catch(() => ({ ok: false }));
    setStatus(fb, d.ok ? 'Re-index started in the background. New messages will appear in the archive within a few minutes.' : (d.error || 'Could not start the re-index.'), d.ok ? 'success' : 'error');
  });

  document.getElementById('btn-poll-announcements')?.addEventListener('click', async () => {
    const fb = document.getElementById('quick-action-feedback');
    setStatus(fb, 'Downloading the official docs and announcements…');
    const d = await postJson('/api/docs/sync', {}).catch(() => ({ ok: false }));
    setStatus(fb, d.ok ? `Docs refreshed: ${d.sections} sections, ${d.announcements} announcements.` : `Sync failed${d.errors ? ': ' + d.errors.join('; ') : ''}`, d.ok ? 'success' : 'error');
  });

  document.getElementById('btn-clear-strikes')?.addEventListener('click', async () => {
    const userId = prompt('Enter the Discord User ID to pardon and clear strikes for:');
    if (!userId) return;
    const fb = document.getElementById('quick-action-feedback');
    try {
      const res = await fetch('/api/automod/pardon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: userId.trim(), guildId: currentGuildId })
      });
      const d = await res.json();
      fb.textContent = d.ok ? `User ${userId} pardoned and active timeouts removed.` : 'Could not pardon user.';
      fb.className = d.ok ? 'status-msg success' : 'status-msg error';
    } catch (e) {
      fb.textContent = 'Error pardoning user.';
      fb.className = 'status-msg error';
    }
  });

  document.getElementById('btn-test-bot-ping')?.addEventListener('click', async () => {
    const fb = document.getElementById('quick-action-feedback');
    const t0 = Date.now();
    try {
      const res = await fetch('/api/overview');
      const d = await res.json();
      const roundtrip = Date.now() - t0;
      fb.textContent = `Discord Gateway: ${d.bot?.ping}ms | Server API Roundtrip: ${roundtrip}ms (Status: Healthy)`;
      fb.className = 'status-msg success';
    } catch (e) {
      fb.textContent = 'Could not reach Discord gateway.';
      fb.className = 'status-msg error';
    }
  });

  // ---------------------------------------------------------------------------
  // Tab 2: AutoMod Defense Center
  // ---------------------------------------------------------------------------
  async function loadModeration() {
    try {
      const res = await fetch('/api/moderation');
      if (!res.ok) return;
      const data = await res.json();
      const m = data.automod || {};
      const hp = data.honeypot || {};

      // Master switch
      document.getElementById('mod-automod-enabled').checked = m.enabled !== false;
      document.getElementById('mod-dryrun').checked = Boolean(m.dryRun);

      // Anti-Spam
      document.getElementById('mod-antispam-enabled').checked = m.antiSpam?.enabled !== false;
      document.getElementById('mod-antispam-max').value = m.antiSpam?.maxMessages || 6;
      document.getElementById('mod-antispam-window').value = m.antiSpam?.windowSeconds || 8;
      document.getElementById('mod-antispam-action').value = m.antiSpam?.action || 'timeout';
      document.getElementById('mod-antispam-timeout').value = m.antiSpam?.timeoutMinutes || 10;

      // Caps
      document.getElementById('mod-caps-enabled').checked = m.capsSpam?.enabled !== false;
      document.getElementById('mod-caps-min').value = m.capsSpam?.minChars || 30;
      document.getElementById('mod-caps-percent').value = m.capsSpam?.thresholdPercent || 85;

      // Repeat
      document.getElementById('mod-repeat-enabled').checked = m.repeatSpam?.enabled !== false;
      document.getElementById('mod-repeat-max').value = m.repeatSpam?.maxRepeats || 20;

      // Phishing & Scams
      document.getElementById('mod-phishing-enabled').checked = m.phishingScam?.enabled !== false;
      document.getElementById('mod-phishing-action').value = m.phishingScam?.action || 'timeout';
      document.getElementById('mod-phishing-timeout').value = m.phishingScam?.timeoutMinutes || 60;
      document.getElementById('mod-phishing-domains').value = (m.phishingScam?.blockedDomains || []).join('\n');

      // Invites
      document.getElementById('mod-invites-enabled').checked = m.inviteLinks?.enabled !== false;
      document.getElementById('mod-invites-staff').checked = m.inviteLinks?.allowStaff !== false;

      // Mass mention
      document.getElementById('mod-massmention-enabled').checked = m.massMention?.enabled !== false;
      document.getElementById('mod-massmention-max').value = m.massMention?.maxMentions || 6;

      // Honeypot
      document.getElementById('mod-honeypot-enabled').checked = Boolean(hp.enabled);
      if (hp.channelId) {
        document.getElementById('mod-honeypot-channel').value = hp.channelId;
      }
      document.getElementById('mod-honeypot-action').value = hp.action || 'ban';

      // Auto-mute ladder
      document.getElementById('mod-escalation-enabled').checked = m.autoEscalation?.enabled !== false;
      document.getElementById('mod-escalation-ladder').value = (m.autoEscalation?.ladderMinutes || [0, 10, 60, 360, 1440, 10080]).join(', ');
      document.getElementById('mod-escalation-window').value = m.autoEscalation?.windowHours || 72;
      document.getElementById('mod-escalation-noise').value = m.autoEscalation?.noiseLimit || 3;

      // Bad words
      document.getElementById('mod-badwords').value = (m.badWords?.words || []).join('\n');

      // Porn / NSFW & files
      const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };
      const setVal = (id, v) => { const el = document.getElementById(id); if (el && v != null) el.value = v; };
      setChk('mod-nsfw-enabled', m.nsfw?.enabled !== false);
      setVal('mod-nsfw-scan', m.nsfw?.scanImages || 'new');
      setChk('mod-nsfw-text', m.nsfw?.blockSexualText);
      setChk('mod-files-enabled', m.attachments?.enabled !== false);
      // Raids
      setChk('mod-raid-enabled', m.raid?.enabled !== false);
      setVal('mod-raid-joins', m.raid?.joinThreshold || 10);
      setVal('mod-raid-window', m.raid?.joinWindowSeconds || 30);
      setVal('mod-raid-action', m.raid?.raidJoinAction || 'timeout');
      setVal('mod-raid-newdays', m.raid?.newAccountMaxAgeDays ?? 7);
      setChk('mod-raid-verification', m.raid?.raiseVerification);
      setVal('mod-raid-minage', m.raid?.minAccountAgeDays || 0);
      setChk('mod-crosschannel-enabled', m.crossChannelSpam?.enabled !== false);
      // Alerts
      setVal('mod-log-channel', m.logChannelId || '');
      setVal('mod-alert-role', m.alertRoleId || '');
      setVal('mod-alert-severity', m.alertSeverity || 'critical');
      setChk('mod-notify-user', m.notifyUser !== false);
      setChk('mod-phishing-feed', m.phishingScam?.useFeed !== false);
      // Threats, hate, keys, floods, noise
      setChk('mod-threats-enabled', m.threats?.enabled !== false);
      setChk('mod-hate-enabled', m.hateSpeech?.enabled !== false);
      setChk('mod-doxxing-enabled', m.doxxing?.enabled !== false);
      setChk('mod-secret-enabled', m.secretLeak?.enabled !== false);
      setChk('mod-names-enabled', m.raid?.nameChecks !== false);
      setChk('mod-linkspam-enabled', m.linkSpam?.enabled !== false);
      setVal('mod-linkspam-max', m.linkSpam?.maxLinks || 5);
      setVal('mod-linkspam-new', m.linkSpam?.maxLinksNew || 3);
      setChk('mod-mentionflood-enabled', m.mentionFlood?.enabled !== false);
      setChk('mod-fileflood-enabled', m.attachmentFlood?.enabled !== false);
      setChk('mod-emojispam-enabled', m.emojiSpam?.enabled !== false);
      setVal('mod-emojispam-max', m.emojiSpam?.maxEmojis || 20);
      setChk('mod-newline-enabled', m.newlineFlood?.enabled !== false);
      setVal('mod-noise-trust', m.noiseTrustDays ?? 14);
      setChk('mod-noise-forums', m.noiseInForums === true);

      // Load violation logs
      loadAutoModLogs();

    } catch (e) {
      console.warn('Moderation load error:', e);
    }
  }

  // Save Moderation Rules
  document.getElementById('mod-save-btn')?.addEventListener('click', async () => {
    const rawDomains = document.getElementById('mod-phishing-domains').value;
    const blockedDomains = rawDomains
      .split(/[\n,]/)
      .map(d => d.trim())
      .filter(d => d.length > 0);

    const rawWords = document.getElementById('mod-badwords').value;
    const words = rawWords
      .split(/[\n,]/)
      .map(w => w.trim().toLowerCase())
      .filter(w => w.length > 0);

    const automod = {
      enabled: document.getElementById('mod-automod-enabled').checked,
      dryRun: document.getElementById('mod-dryrun').checked,
      antiSpam: {
        enabled: document.getElementById('mod-antispam-enabled').checked,
        maxMessages: parseInt(document.getElementById('mod-antispam-max').value, 10) || 6,
        windowSeconds: parseInt(document.getElementById('mod-antispam-window').value, 10) || 8,
        action: document.getElementById('mod-antispam-action').value,
        timeoutMinutes: parseInt(document.getElementById('mod-antispam-timeout').value, 10) || 10
      },
      capsSpam: {
        enabled: document.getElementById('mod-caps-enabled').checked,
        minChars: parseInt(document.getElementById('mod-caps-min').value, 10) || 30,
        thresholdPercent: parseInt(document.getElementById('mod-caps-percent').value, 10) || 85,
        action: 'delete'
      },
      repeatSpam: {
        enabled: document.getElementById('mod-repeat-enabled').checked,
        maxRepeats: parseInt(document.getElementById('mod-repeat-max').value, 10) || 20,
        action: 'delete'
      },
      phishingScam: {
        enabled: document.getElementById('mod-phishing-enabled').checked,
        action: document.getElementById('mod-phishing-action').value,
        timeoutMinutes: parseInt(document.getElementById('mod-phishing-timeout').value, 10) || 60,
        blockedDomains
      },
      inviteLinks: {
        enabled: document.getElementById('mod-invites-enabled').checked,
        action: 'delete',
        allowStaff: document.getElementById('mod-invites-staff').checked
      },
      massMention: {
        enabled: document.getElementById('mod-massmention-enabled').checked,
        maxMentions: parseInt(document.getElementById('mod-massmention-max').value, 10) || 6,
        action: 'delete'
      },
      autoEscalation: {
        enabled: document.getElementById('mod-escalation-enabled').checked,
        ladderMinutes: (() => {
          const l = document.getElementById('mod-escalation-ladder').value.split(/[\s,]+/).map(n => parseInt(n, 10)).filter(n => Number.isFinite(n) && n >= 0).map(n => Math.min(n, 40320));
          return l.length ? l : [0, 10, 60, 360, 1440, 10080];
        })(),
        windowHours: parseInt(document.getElementById('mod-escalation-window').value, 10) || 72,
        noiseLimit: parseInt(document.getElementById('mod-escalation-noise').value, 10) || 3
      },
      badWords: {
        enabled: true,
        action: 'delete',
        words
      }
    };
    const chk = (id) => Boolean(document.getElementById(id)?.checked);
    const val = (id) => document.getElementById(id)?.value ?? '';
    const num = (id, d) => { const n = parseInt(val(id), 10); return Number.isFinite(n) ? n : d; };
    automod.phishingScam.useFeed = chk('mod-phishing-feed');
    automod.nsfw = { enabled: chk('mod-nsfw-enabled'), scanImages: val('mod-nsfw-scan') || 'new', blockSexualText: chk('mod-nsfw-text') };
    automod.attachments = { enabled: chk('mod-files-enabled') };
    automod.crossChannelSpam = { enabled: chk('mod-crosschannel-enabled') };
    automod.raid = {
      enabled: chk('mod-raid-enabled'),
      joinThreshold: num('mod-raid-joins', 10),
      joinWindowSeconds: num('mod-raid-window', 30),
      raidJoinAction: val('mod-raid-action') || 'timeout',
      newAccountMaxAgeDays: num('mod-raid-newdays', 7),
      raiseVerification: chk('mod-raid-verification'),
      minAccountAgeDays: num('mod-raid-minage', 0),
      nameChecks: chk('mod-names-enabled')
    };
    automod.threats = { enabled: chk('mod-threats-enabled') };
    automod.hateSpeech = { enabled: chk('mod-hate-enabled') };
    automod.doxxing = { enabled: chk('mod-doxxing-enabled') };
    automod.secretLeak = { enabled: chk('mod-secret-enabled') };
    automod.linkSpam = { enabled: chk('mod-linkspam-enabled'), maxLinks: num('mod-linkspam-max', 5), maxLinksNew: num('mod-linkspam-new', 3) };
    automod.mentionFlood = { enabled: chk('mod-mentionflood-enabled') };
    automod.attachmentFlood = { enabled: chk('mod-fileflood-enabled') };
    automod.emojiSpam = { enabled: chk('mod-emojispam-enabled'), maxEmojis: num('mod-emojispam-max', 20) };
    automod.newlineFlood = { enabled: chk('mod-newline-enabled') };
    { const t = parseInt(val('mod-noise-trust'), 10); automod.noiseTrustDays = Number.isFinite(t) && t >= 0 ? t : 14; }
    automod.noiseInForums = chk('mod-noise-forums');
    automod.logChannelId = val('mod-log-channel').trim();
    automod.alertRoleId = val('mod-alert-role').trim();
    automod.alertSeverity = val('mod-alert-severity') || 'critical';
    automod.notifyUser = chk('mod-notify-user');

    const honeypot = {
      enabled: document.getElementById('mod-honeypot-enabled').checked,
      channelId: document.getElementById('mod-honeypot-channel').value.trim(),
      action: document.getElementById('mod-honeypot-action').value
    };

    try {
      const res = await fetch('/api/moderation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ automod, honeypot })
      });
      const data = await res.json();
      if (data.ok) {
        alert('AutoMod rules and honeypot settings saved successfully!');
      } else {
        alert(`Failed: ${data.error || 'Unknown error'}`);
      }
    } catch (e) {
      alert(`Error saving rules: ${e.message}`);
    }
  });

  // Live AutoMod Tester
  document.getElementById('mod-test-btn')?.addEventListener('click', async () => {
    const text = document.getElementById('mod-test-text').value.trim();
    const resultBox = document.getElementById('mod-test-result');
    if (!text) {
      resultBox.innerHTML = '<span class="error-text">Please enter a test message.</span>';
      return;
    }

    try {
      const res = await fetch('/api/moderation/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, newAccount: Boolean(document.getElementById('mod-test-new')?.checked) })
      });
      const data = await res.json();
      if (data.violated) {
        resultBox.innerHTML = `
          <div style="background:rgba(239,68,68,0.1); border:1px solid #EF4444; padding:12px; border-radius:6px;">
            <strong style="color:#EF4444;">Violation Detected!</strong><br>
            <strong>Rule Broken:</strong> <code>${escapeHtml(data.label || data.rule)}</code>${data.severity ? ` · ${escapeHtml(data.severity)}` : ''}<br>
            <strong>Action Taken:</strong> <span class="badge badge-danger">${escapeHtml(data.action)}</span><br>
            <strong>Reason:</strong> ${escapeHtml(data.reason || data.matched)}
          </div>
        `;
      } else {
        resultBox.innerHTML = `
          <div style="background:rgba(34,197,94,0.1); border:1px solid #22C55E; padding:12px; border-radius:6px;">
            <strong style="color:#22C55E;">Passed All Checks!</strong><br>
            <span>Message is clean and adheres to all AutoMod policies.</span>
          </div>
        `;
      }
    } catch (e) {
      resultBox.innerHTML = `<span class="error-text">Evaluation failed: ${escapeHtml(e.message)}</span>`;
    }
  });

  // Auto-assist (AI tab): mention / name / unanswered questions / reactions / proactive media
  async function loadAutoAssist() {
    try {
      const res = await fetch('/api/config');
      if (!res.ok) return;
      const c = await res.json();
      const a = c.autoAssist || {};
      const r = a.reactions || {};
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.checked = v !== false; };
      set('aa-enabled', a.enabled); set('aa-name', a.nameTrigger); set('aa-unanswered', a.answerUnanswered);
      set('aa-react-welcome', r.welcome); set('aa-react-thanks', r.thanks); set('aa-react-solved', r.solved);
      set('aa-media', c.media?.autoPost);
      const delay = document.getElementById('aa-delay'); if (delay) delay.value = a.delaySeconds ?? 45;
      const max = document.getElementById('aa-max'); if (max) max.value = a.maxPerHour ?? 20;
      const ch = document.getElementById('aa-channels'); if (ch) ch.value = (a.channelIds || []).join(', ');
    } catch (e) {
      console.warn('Auto-assist load error:', e);
    }
  }
  document.getElementById('aa-save-btn')?.addEventListener('click', async () => {
    const chk = (id) => Boolean(document.getElementById(id)?.checked);
    const num = (id, d) => { const n = parseInt(document.getElementById(id)?.value, 10); return Number.isFinite(n) ? n : d; };
    const status = document.getElementById('aa-status');
    const body = {
      autoAssist: {
        enabled: chk('aa-enabled'),
        nameTrigger: chk('aa-name'),
        answerUnanswered: chk('aa-unanswered'),
        delaySeconds: Math.max(10, num('aa-delay', 45)),
        maxPerHour: Math.max(1, num('aa-max', 20)),
        channelIds: (document.getElementById('aa-channels')?.value || '').split(/[\s,]+/).filter(x => /^\d{15,22}$/.test(x)),
        reactions: { welcome: chk('aa-react-welcome'), thanks: chk('aa-react-thanks'), solved: chk('aa-react-solved') }
      },
      media: { autoPost: chk('aa-media') }
    };
    try {
      const res = await fetch('/api/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const d = await res.json();
      if (status) status.textContent = d.ok ? 'Saved.' : `Failed: ${d.error || 'unknown error'}`;
    } catch (e) {
      if (status) status.textContent = `Error: ${e.message}`;
    }
  });

  // Announcements composer
  function annDraft() {
    const v = (id) => document.getElementById(id)?.value || '';
    return {
      channelId: v('ann-channel'), title: v('ann-title'), body: v('ann-body'), ping: v('ann-ping') || 'none', roleId: v('ann-role').trim(),
      poll: { question: v('ann-q'), options: v('ann-opts'), hours: parseInt(v('ann-hours'), 10) || 24, multi: Boolean(document.getElementById('ann-multi')?.checked) }
    };
  }
  const annStatus = (t) => { const el = document.getElementById('ann-status'); if (el) el.textContent = t; };
  async function annLoadScheduled() {
    const box = document.getElementById('ann-scheduled');
    if (!box) return;
    try {
      const d = await (await fetch('/api/announcements/scheduled')).json();
      const items = d.items || [];
      if (!items.length) { box.textContent = 'Nothing scheduled.'; return; }
      box.innerHTML = items.map(i => `<div class="input-row" style="align-items:center;gap:10px;margin:6px 0"><span>${escapeHtml(new Date(i.at).toLocaleString())} · ${escapeHtml(i.draft.title || i.draft.poll?.question || '(no title)')}</span><button class="btn btn-secondary btn-sm ann-cancel" data-id="${escapeHtml(i.id)}">Cancel</button></div>`).join('');
      box.querySelectorAll('.ann-cancel').forEach(b => b.addEventListener('click', async () => {
        await fetch(`/api/announcements/scheduled/${encodeURIComponent(b.dataset.id)}`, { method: 'DELETE' });
        annLoadScheduled();
      }));
    } catch (e) { box.textContent = 'Could not load the schedule.'; }
  }
  document.getElementById('ann-preview-btn')?.addEventListener('click', async () => {
    const r = await fetch('/api/announcements/preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ draft: annDraft() }) });
    const d = await r.json();
    document.getElementById('ann-preview').textContent = d.ok ? d.text : d.error;
    annStatus(d.ok ? '' : d.error);
  });
  document.getElementById('ann-post-btn')?.addEventListener('click', async () => {
    const atRaw = document.getElementById('ann-at')?.value;
    const at = atRaw ? new Date(atRaw).getTime() : null;
    const draft = annDraft();
    if (!at && draft.ping !== 'none' && !confirm(`This will post now and ping ${draft.ping === 'role' ? 'the role' : '@' + draft.ping}. Continue?`)) return;
    annStatus(at ? 'Scheduling…' : 'Posting…');
    const r = await fetch('/api/announcements', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ draft, at }) });
    const d = await r.json();
    annStatus(d.ok ? (d.url ? 'Posted.' : `Scheduled for ${new Date(d.scheduled.at).toLocaleString()}.`) : d.error);
    annLoadScheduled();
  });

  // Load AutoMod Logs
  async function loadAutoModLogs() {
    const tbody = document.getElementById('mod-logs-body');
    if (!tbody) return;

    try {
      const res = await fetch('/api/automod/logs?limit=25');
      if (!res.ok) return;
      const data = await res.json();
      const logs = data.logs || [];

      if (logs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="text-center empty-state">No AutoMod violations recorded yet. Server is clean!</td></tr>';
        return;
      }

      tbody.innerHTML = logs.map(l => {
        const date = new Date(l.created_at).toLocaleString();
        const snippet = escapeHtml(l.message_snippet || '').slice(0, 50);
        const action = l.outcome || (l.action === 'timeout' && l.duration_minutes ? `muted ${l.duration_minutes} min` : l.action);
        const state = [l.status && l.status !== 'active' ? l.status : '', l.appeal_status ? `review ${l.appeal_status}` : ''].filter(Boolean).join(' · ');
        return `
          <tr>
            <td><strong>#${escapeHtml(String(l.case_no || '—'))}</strong></td>
            <td><code>${escapeHtml(l.user_id)}</code><br><small>${escapeHtml(l.user_tag || '')}</small></td>
            <td><span class="badge badge-warning">${escapeHtml(l.rule)}</span></td>
            <td><span class="badge badge-danger">${escapeHtml(action)}</span>${state ? `<br><small>${escapeHtml(state)}</small>` : ''}</td>
            <td>${escapeHtml(l.reason || 'Rule violation')}</td>
            <td><em>${snippet || '—'}</em></td>
            <td><small>${date}</small></td>
            <td>
              <button class="btn btn-secondary btn-sm pardon-user-btn" data-user-id="${escapeHtml(l.user_id)}" data-guild-id="${escapeHtml(l.guild_id || '')}">
                Pardon
              </button>
            </td>
          </tr>
        `;
      }).join('');

      // Attach pardon listeners
      document.querySelectorAll('.pardon-user-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
          const uId = btn.getAttribute('data-user-id');
          const gId = btn.getAttribute('data-guild-id') || currentGuildId;
          if (!confirm(`Pardon user ${uId} and remove active timeouts?`)) return;

          try {
            const pRes = await fetch('/api/automod/pardon', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ userId: uId, guildId: gId })
            });
            const pData = await pRes.json();
            if (pData.ok) {
              alert(`User ${uId} pardoned successfully!`);
              loadAutoModLogs();
            } else {
              alert(`Pardon failed: ${pData.error || 'Unknown error'}`);
            }
          } catch (e) {
            alert(`Error pardoning user: ${e.message}`);
          }
        });
      });

    } catch (e) {
      console.warn('Could not load AutoMod logs:', e);
    }
  }

  document.getElementById('mod-refresh-logs-btn')?.addEventListener('click', loadAutoModLogs);

  // ---------------------------------------------------------------------------
  // Tab 3: Custom Triggers & Auto-Responders
  // ---------------------------------------------------------------------------
  let activeTriggersList = [];

  async function loadTriggers() {
    const tbody = document.getElementById('triggers-table-body');
    if (!tbody) return;

    try {
      const res = await fetch('/api/triggers');
      if (!res.ok) return;
      const data = await res.json();
      activeTriggersList = data.triggers?.rules || [];

      if (activeTriggersList.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center empty-state">No custom triggers created yet. Use the form on the left to add one!</td></tr>';
        return;
      }

      tbody.innerHTML = activeTriggersList.map(t => {
        const isEmbed = Boolean(t.replyEmbed);
        const typeBadge = isEmbed ? '<span class="badge badge-info">Rich Embed</span>' : '<span class="badge badge-secondary">Plain Text</span>';
        const isEnabled = t.enabled !== false;
        const statusBadge = isEnabled 
          ? '<span class="badge badge-success">Active</span>' 
          : '<span class="badge badge-warning">Disabled</span>';

        return `
          <tr>
            <td><strong><code>${escapeHtml(t.trigger)}</code></strong></td>
            <td><span class="badge badge-secondary">${escapeHtml(t.matchType)}</span></td>
            <td>${typeBadge}</td>
            <td>
              <button class="btn btn-secondary btn-sm toggle-trig-btn" data-id="${escapeHtml(t.id)}">
                ${statusBadge}
              </button>
            </td>
            <td>
              <button class="btn btn-secondary btn-sm edit-trig-btn" data-id="${escapeHtml(t.id)}">Edit</button>
              <button class="btn btn-danger btn-sm delete-trig-btn" data-id="${escapeHtml(t.id)}">Delete</button>
            </td>
          </tr>
        `;
      }).join('');

      // Event listeners for triggers table
      document.querySelectorAll('.toggle-trig-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-id');
          const rule = activeTriggersList.find(r => r.id === id);
          if (!rule) return;
          rule.enabled = !rule.enabled;
          await fetch('/api/triggers', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ rule })
          });
          loadTriggers();
        });
      });

      document.querySelectorAll('.edit-trig-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-id');
          const rule = activeTriggersList.find(r => r.id === id);
          if (!rule) return;

          document.getElementById('trig-id').value = rule.id;
          document.getElementById('trig-keyword').value = rule.trigger;
          document.getElementById('trig-match-type').value = rule.matchType || 'contains';
          document.getElementById('trigger-form-title').textContent = `Edit Trigger: "${rule.trigger}"`;

          if (rule.replyEmbed) {
            document.querySelector('input[name="trig-format"][value="embed"]').checked = true;
            document.getElementById('trig-text-section').classList.add('hidden');
            document.getElementById('trig-embed-section').classList.remove('hidden');
            document.getElementById('trig-embed-title').value = rule.replyEmbed.title || '';
            document.getElementById('trig-embed-desc').value = rule.replyEmbed.description || '';
            document.getElementById('trig-embed-color').value = rule.replyEmbed.color || '#22C55E';
            document.getElementById('trig-embed-footer').value = rule.replyEmbed.footer || '';
            document.getElementById('trig-embed-image').value = rule.replyEmbed.imageUrl || '';
          } else {
            document.querySelector('input[name="trig-format"][value="text"]').checked = true;
            document.getElementById('trig-text-section').classList.remove('hidden');
            document.getElementById('trig-embed-section').classList.add('hidden');
            document.getElementById('trig-reply-text').value = rule.replyText || '';
          }
        });
      });

      document.querySelectorAll('.delete-trig-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-id');
          if (!confirm('Are you sure you want to delete this custom trigger?')) return;
          await fetch(`/api/triggers/${id}`, { method: 'DELETE' });
          loadTriggers();
        });
      });

    } catch (e) {
      console.warn('Could not load triggers:', e);
    }
  }

  // Radio button format switch in Trigger Form
  document.querySelectorAll('input[name="trig-format"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      const isEmbed = e.target.value === 'embed';
      document.getElementById('trig-text-section').classList.toggle('hidden', isEmbed);
      document.getElementById('trig-embed-section').classList.toggle('hidden', !isEmbed);
    });
  });

  // Cancel/Reset Trigger Form
  document.getElementById('trig-cancel-btn')?.addEventListener('click', () => {
    document.getElementById('trigger-form').reset();
    document.getElementById('trig-id').value = '';
    document.getElementById('trigger-form-title').textContent = 'Create New Custom Trigger';
    document.getElementById('trig-text-section').classList.remove('hidden');
    document.getElementById('trig-embed-section').classList.add('hidden');
    document.getElementById('trig-feedback').textContent = '';
  });

  // Trigger Form Submit
  document.getElementById('trigger-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fb = document.getElementById('trig-feedback');
    fb.textContent = 'Saving trigger...';
    fb.className = 'status-msg';

    const id = document.getElementById('trig-id').value.trim() || undefined;
    const trigger = document.getElementById('trig-keyword').value.trim();
    const matchType = document.getElementById('trig-match-type').value;
    const isEmbed = document.querySelector('input[name="trig-format"]:checked')?.value === 'embed';

    let replyText = '';
    let replyEmbed = null;

    if (isEmbed) {
      replyEmbed = {
        title: document.getElementById('trig-embed-title').value.trim(),
        description: document.getElementById('trig-embed-desc').value.trim(),
        color: document.getElementById('trig-embed-color').value,
        footer: document.getElementById('trig-embed-footer').value.trim(),
        imageUrl: document.getElementById('trig-embed-image').value.trim() || undefined
      };
    } else {
      replyText = document.getElementById('trig-reply-text').value.trim();
    }

    const rule = {
      id,
      trigger,
      matchType,
      replyText,
      replyEmbed,
      enabled: true
    };

    try {
      const res = await fetch('/api/triggers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rule })
      });
      const data = await res.json();
      if (data.ok) {
        fb.textContent = `Trigger "${trigger}" saved and active in Discord!`;
        fb.className = 'status-msg success';
        document.getElementById('trig-cancel-btn').click();
        loadTriggers();
      } else {
        fb.textContent = data.error || 'Failed to save trigger.';
        fb.className = 'status-msg error';
      }
    } catch (err) {
      fb.textContent = `Error: ${err.message}`;
      fb.className = 'status-msg error';
    }
  });

  // ---------------------------------------------------------------------------
  // Tab 4: Embed & Broadcast Hub (WYSIWYG Live Preview)
  // ---------------------------------------------------------------------------
  const smContent = document.getElementById('sm-content');
  const smTitle = document.getElementById('sm-title');
  const smDesc = document.getElementById('sm-description');
  const smColor = document.getElementById('sm-color');
  const smFooter = document.getElementById('sm-footer');
  const smImage = document.getElementById('sm-image');

  const prevContent = document.getElementById('prev-content');
  const prevTitle = document.getElementById('prev-title');
  const prevDesc = document.getElementById('prev-desc');
  const prevFooter = document.getElementById('prev-footer');
  const prevEmbedBar = document.getElementById('prev-embed-bar');

  function updateDiscordPreview() {
    if (prevContent) prevContent.textContent = smContent?.value || '';
    if (prevTitle) prevTitle.textContent = smTitle?.value || '🦜 Perch AI Announcement';
    if (prevDesc) prevDesc.textContent = smDesc?.value || 'Detailed announcement description...';
    if (prevFooter) prevFooter.textContent = smFooter?.value || 'Perch AI • Verified Official Assistant';
    if (prevEmbedBar) prevEmbedBar.style.backgroundColor = smColor?.value || '#2E7D47';
  }

  [smContent, smTitle, smDesc, smColor, smFooter, smImage].forEach(input => {
    input?.addEventListener('input', updateDiscordPreview);
  });

  // Preset buttons
  document.getElementById('sm-template-welcome-btn')?.addEventListener('click', () => {
    smTitle.value = '👋 Welcome to the Official Perch AI Discord!';
    smDesc.value = 'Perch AI is your verifiable AI coworker for engineering, legal, research, and analysis.\n\n- **Web Chat:** https://chat.perchai.app\n- **CLI:** `npm i -g perchai-cli`\n- **Docs:** https://perchai.app/docs\n\nAsk any question directly in this server to test our real-time Gemini 4 reasoning!';
    smColor.value = '#22C55E';
    smFooter.value = 'Perch AI • Community Onboarding';
    updateDiscordPreview();
  });

  document.getElementById('sm-template-release-btn')?.addEventListener('click', () => {
    smTitle.value = '🚀 Perch AI Update: Frontier Model Tiers Live';
    smDesc.value = 'We have deployed native support for Gemini 4 Argon, Gemini 4 Carbon, and Ultra-exclusive Claude Fable 5.1/5.2.\n\n- Sub-second conversational responses powered by Gemini 4 Argon\n- Full support for Bring Your Own Key (BYOK) on all plans\n- 1M+ context windows on Ultra';
    smColor.value = '#2E7D47';
    smFooter.value = 'Perch AI Engineering Team';
    updateDiscordPreview();
  });

  // Publish to Discord
  document.getElementById('sm-send-btn')?.addEventListener('click', async () => {
    const channelId = document.getElementById('sm-channel-select').value;
    const fb = document.getElementById('sm-status');
    if (!channelId) {
      fb.textContent = 'Please select a Discord destination channel.';
      fb.className = 'status-msg error';
      return;
    }

    fb.textContent = 'Broadcasting message to Discord...';
    fb.className = 'status-msg';

    const payload = {
      channelId,
      content: smContent.value.trim() || undefined,
      embed: {
        title: smTitle.value.trim() || undefined,
        description: smDesc.value.trim() || undefined,
        color: smColor.value,
        footer: smFooter.value.trim() || undefined,
        image: smImage.value.trim() || undefined
      }
    };

    try {
      const res = await fetch('/api/messages/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.ok) {
        fb.textContent = `Message published successfully to #${data.messageId || 'Discord'}!`;
        fb.className = 'status-msg success';
      } else {
        fb.textContent = data.error || 'Failed to dispatch broadcast.';
        fb.className = 'status-msg error';
      }
    } catch (err) {
      fb.textContent = `Error: ${err.message}`;
      fb.className = 'status-msg error';
    }
  });

  // ---------------------------------------------------------------------------
  // Tab 5: Platform Auto-Roles
  // ---------------------------------------------------------------------------
  document.getElementById('roles-deploy-btn')?.addEventListener('click', async () => {
    const channelId = document.getElementById('roles-channel-select').value;
    const fb = document.getElementById('roles-status');
    if (!channelId) {
      fb.textContent = 'Please select a target channel to deploy role selector.';
      fb.className = 'status-msg error';
      return;
    }

    fb.textContent = 'Deploying interactive role panel to Discord...';
    fb.className = 'status-msg';

    try {
      const res = await fetch('/api/roles/deploy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelId })
      });
      const data = await res.json();
      if (data.ok) {
        fb.textContent = 'Platform role component deployed to Discord!';
        fb.className = 'status-msg success';
      } else {
        fb.textContent = data.error || 'Failed to deploy roles.';
        fb.className = 'status-msg error';
      }
    } catch (e) {
      fb.textContent = `Error: ${e.message}`;
      fb.className = 'status-msg error';
    }
  });

  // ---------------------------------------------------------------------------
  // Tab 6: Help Forum & Auto-Support
  // ---------------------------------------------------------------------------
  let currentForumThreads = [];
  let currentForumFilter = 'all';

  async function loadForum() {
    try {
      const res = await fetch('/api/forum');
      if (!res.ok) return;
      const data = await res.json();
      const f = data.helpForum || {};

      if (f.channelId) {
        document.getElementById('forum-channel-select').value = f.channelId;
      }
      document.getElementById('forum-auto-reply').checked = f.autoReply !== false;
      const autoTag = document.getElementById('forum-auto-tagging'); if (autoTag) autoTag.checked = f.autoTag !== false;
      document.getElementById('forum-require-tag').checked = Boolean(f.requireQuestionTag);
      document.getElementById('forum-reply-ai').checked = f.replyWithAi !== false;
      // Staff channels for the selected forum (per-category routes).
      const setForumRoutes = (forumId) => {
        const triage = (f.triageChannels || {})[forumId] || f.triageChannelId || '';
        const ideas = ((f.triageRoutes || {})[forumId] || {}).feature_request || '';
        const t = document.getElementById('forum-triage-channel');
        const i = document.getElementById('forum-ideas-channel');
        if (t) t.value = triage;
        if (i) i.value = ideas;
      };
      setForumRoutes(f.channelId);
      const sel = document.getElementById('forum-channel-select');
      if (sel && !sel.dataset.routesBound) {
        sel.dataset.routesBound = '1';
        sel.addEventListener('change', () => setForumRoutes(sel.value));
      }

      // Fetch live available tags from the forum channel
      await loadForumTags(f.channelId);

      // Load threads feed
      await loadForumThreads(f.channelId);
    } catch (e) {
      console.warn('Could not load forum settings:', e);
    }
  }

  async function loadForumTags(channelId) {
    const pillContainer = document.getElementById('forum-tags-pill-list');
    const qSelect = document.getElementById('forum-tag-question-select');
    const sSelect = document.getElementById('forum-tag-solved-select');
    if (!pillContainer) return;

    try {
      const res = await fetch(`/api/forum/tags${channelId ? `?channelId=${channelId}` : ''}`);
      if (!res.ok) return;
      const data = await res.json();
      const tags = data.tags || [];

      if (tags.length === 0) {
        pillContainer.innerHTML = '<span class="badge badge-secondary">No tags configured on this forum channel in Discord.</span>';
        return;
      }

      pillContainer.innerHTML = tags.map(t => `
        <span class="badge badge-info" style="font-size:0.8rem; padding:4px 10px;">
          ${t.emoji ? `${t.emoji} ` : ''}${escapeHtml(t.name)}
        </span>
      `).join('');

      // Populate tag selects
      const curQ = qSelect.value;
      const curS = sSelect.value;
      qSelect.innerHTML = tags.map(t => `<option value="${escapeHtml(t.name)}">${escapeHtml(t.name)}</option>`).join('');
      sSelect.innerHTML = tags.map(t => `<option value="${escapeHtml(t.name)}">${escapeHtml(t.name)}</option>`).join('');

      // Auto-select question and solved if present
      const qTag = tags.find(t => t.name.toLowerCase().includes('question'));
      if (qTag) qSelect.value = qTag.name; else if (curQ) qSelect.value = curQ;

      const sTag = tags.find(t => t.name.toLowerCase().includes('solved') || t.name.toLowerCase().includes('resolved'));
      if (sTag) sSelect.value = sTag.name; else if (curS) sSelect.value = curS;

    } catch (e) {
      console.warn('Could not load forum tags:', e);
    }
  }

  async function loadForumThreads(channelId) {
    const tbody = document.getElementById('forum-threads-body');
    if (!tbody) return;

    try {
      const res = await fetch(`/api/forum/threads${channelId ? `?channelId=${channelId}` : ''}`);
      if (!res.ok) return;
      const data = await res.json();
      currentForumThreads = data.threads || [];

      // Update stat metrics
      const total = currentForumThreads.length;
      const solved = currentForumThreads.filter(t => t.isSolved || t.archived).length;
      const pending = total - solved;

      document.getElementById('forum-stat-total').textContent = total.toLocaleString();
      document.getElementById('forum-stat-solved').textContent = solved.toLocaleString();
      document.getElementById('forum-stat-pending').textContent = pending.toLocaleString();
      if (data.channelName) {
        document.getElementById('forum-stat-channel').textContent = `#${data.channelName}`;
      }

      renderForumThreads();
    } catch (e) {
      console.warn('Could not load forum threads:', e);
    }
  }

  function renderForumThreads() {
    const tbody = document.getElementById('forum-threads-body');
    if (!tbody) return;

    let filtered = currentForumThreads;
    if (currentForumFilter === 'open') {
      filtered = currentForumThreads.filter(t => !t.isSolved && !t.archived);
    } else if (currentForumFilter === 'solved') {
      filtered = currentForumThreads.filter(t => t.isSolved || t.archived);
    }

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center empty-state">No threads found matching filter.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(th => {
      const tagsHtml = (th.appliedTags || []).map(t => `
        <span class="badge badge-secondary" style="font-size:0.75rem; margin-right:3px;">
          ${t.emoji ? `${t.emoji} ` : ''}${escapeHtml(t.name)}
        </span>
      `).join('') || '<span style="color:var(--text-dim)">—</span>';

      const statusBadge = th.isSolved
        ? '<span class="badge badge-success">Solved</span>'
        : (th.archived ? '<span class="badge badge-secondary">Archived</span>' : '<span class="badge badge-warning">Pending</span>');

      return `
        <tr>
          <td>
            <strong>${escapeHtml(th.name)}</strong><br>
            <small style="color:var(--text-dim)">ID: <code>${th.id}</code></small>
          </td>
          <td>${tagsHtml}</td>
          <td>${statusBadge}</td>
          <td>${th.messageCount || 0}</td>
          <td>
            ${th.isSolved || th.archived
              ? `<button class="btn btn-secondary btn-sm reopen-thread-btn" data-id="${th.id}">Reopen</button>`
              : `<button class="btn btn-success btn-sm solve-thread-btn" data-id="${th.id}">Solve</button>`}
            <button class="btn btn-secondary btn-sm reply-thread-btn" data-id="${th.id}" data-name="${escapeHtml(th.name)}">Reply</button>
          </td>
        </tr>
      `;
    }).join('');

    // Attach Action Listeners
    document.querySelectorAll('.solve-thread-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        btn.disabled = true;
        try {
          const res = await fetch(`/api/forum/threads/${id}/solve`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ resolvedBy: 'Staff Moderator' })
          });
          const d = await res.json();
          if (d.ok) {
            loadForumThreads(document.getElementById('forum-channel-select').value);
          } else {
            alert(`Failed: ${d.error || 'Unknown error'}`);
          }
        } catch (e) {
          alert(`Error: ${e.message}`);
        }
      });
    });

    document.querySelectorAll('.reopen-thread-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        btn.disabled = true;
        try {
          const res = await fetch(`/api/forum/threads/${id}/reopen`, { method: 'POST' });
          const d = await res.json();
          if (d.ok) {
            loadForumThreads(document.getElementById('forum-channel-select').value);
          } else {
            alert(`Failed: ${d.error || 'Unknown error'}`);
          }
        } catch (e) {
          alert(`Error: ${e.message}`);
        }
      });
    });

    document.querySelectorAll('.reply-thread-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const name = btn.getAttribute('data-name');
        const box = document.getElementById('forum-reply-box');
        document.getElementById('forum-reply-target-id').value = id;
        document.getElementById('forum-reply-target-title').textContent = `Official Staff Reply to: "${name}"`;
        document.getElementById('forum-reply-content').value = '';
        box.classList.remove('hidden');
        document.getElementById('forum-reply-content').focus();
      });
    });
  }

  // Filter Pills listener
  document.querySelectorAll('.filter-pill[data-forum-filter]').forEach(pill => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('.filter-pill[data-forum-filter]').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      currentForumFilter = pill.getAttribute('data-forum-filter');
      renderForumThreads();
    });
  });

  // Cancel reply
  document.getElementById('forum-cancel-reply-btn')?.addEventListener('click', () => {
    document.getElementById('forum-reply-box').classList.add('hidden');
    document.getElementById('forum-reply-feedback').textContent = '';
  });

  // Send staff reply into Discord thread
  document.getElementById('forum-send-reply-btn')?.addEventListener('click', async () => {
    const threadId = document.getElementById('forum-reply-target-id').value;
    const content = document.getElementById('forum-reply-content').value.trim();
    const fb = document.getElementById('forum-reply-feedback');

    if (!content) {
      fb.textContent = 'Please enter a reply message.';
      fb.className = 'status-msg error';
      return;
    }

    fb.textContent = 'Posting reply to Discord thread...';
    fb.className = 'status-msg';

    try {
      const res = await fetch(`/api/forum/threads/${threadId}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, staffName: 'Perch Staff' })
      });
      const d = await res.json();
      if (d.ok) {
        fb.textContent = 'Official response dispatched to thread!';
        fb.className = 'status-msg success';
        setTimeout(() => {
          document.getElementById('forum-reply-box').classList.add('hidden');
          loadForumThreads(document.getElementById('forum-channel-select').value);
        }, 1200);
      } else {
        fb.textContent = d.error || 'Failed to dispatch reply.';
        fb.className = 'status-msg error';
      }
    } catch (e) {
      fb.textContent = `Error: ${e.message}`;
      fb.className = 'status-msg error';
    }
  });

  // Inactivity Reaper Button
  document.getElementById('forum-reap-btn')?.addEventListener('click', async () => {
    const days = parseInt(document.getElementById('forum-reap-days').value, 10) || 3;
    if (!confirm(`Archive all forum posts inactive for more than ${days} days?`)) return;

    const fb = document.getElementById('forum-status');
    fb.textContent = 'Scanning and archiving inactive discussions...';
    fb.className = 'status-msg';

    try {
      const res = await fetch('/api/forum/reap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ days })
      });
      const d = await res.json();
      if (d.ok) {
        fb.textContent = `Archived ${d.reapedCount} stale forum threads!`;
        fb.className = 'status-msg success';
        loadForumThreads(document.getElementById('forum-channel-select').value);
      } else {
        fb.textContent = d.error || 'Failed to reap threads.';
        fb.className = 'status-msg error';
      }
    } catch (e) {
      fb.textContent = `Error: ${e.message}`;
      fb.className = 'status-msg error';
    }
  });

  document.getElementById('forum-refresh-threads-btn')?.addEventListener('click', () => {
    loadForumThreads(document.getElementById('forum-channel-select').value);
  });

  document.getElementById('forum-channel-select')?.addEventListener('change', (e) => {
    loadForumTags(e.target.value);
    loadForumThreads(e.target.value);
  });

  document.getElementById('forum-save-btn')?.addEventListener('click', async () => {
    const fb = document.getElementById('forum-status');
    fb.textContent = 'Saving forum settings...';
    fb.className = 'status-msg';

    const payload = {
      channelId: document.getElementById('forum-channel-select').value,
      questionTagName: document.getElementById('forum-tag-question-select').value.trim(),
      solvedTagName: document.getElementById('forum-tag-solved-select').value.trim(),
      autoReply: document.getElementById('forum-auto-reply').checked,
      autoTag: document.getElementById('forum-auto-tagging')?.checked !== false,
      requireQuestionTag: document.getElementById('forum-require-tag').checked,
      replyWithAi: document.getElementById('forum-reply-ai').checked,
      triageChannel: document.getElementById('forum-triage-channel')?.value || '',
      ideasChannel: document.getElementById('forum-ideas-channel')?.value || ''
    };

    try {
      const res = await fetch('/api/forum', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.ok) {
        fb.textContent = 'Help Forum routing and auto-support settings saved!';
        fb.className = 'status-msg success';
      } else {
        fb.textContent = data.error || 'Failed to save forum settings.';
        fb.className = 'status-msg error';
      }
    } catch (e) {
      fb.textContent = `Error: ${e.message}`;
      fb.className = 'status-msg error';
    }
  });

  // ---------------------------------------------------------------------------
  // Tab 7: Bot Presence & Configuration
  // ---------------------------------------------------------------------------
  async function loadConfig() {
    try {
      const res = await fetch('/api/config');
      if (!res.ok) return;
      const cfg = await res.json();

      if (cfg.presence) {
        document.getElementById('cfg-presence-status').value = cfg.presence.status || 'online';
        document.getElementById('cfg-presence-type').value = cfg.presence.activityType || 'Watching';
        document.getElementById('cfg-presence-text').value = cfg.presence.activityText || 'perchai.app/docs | Ask me anything';
      }

      document.getElementById('cfg-guild-id').value = cfg.guildId || '';
      document.getElementById('cfg-log-channel').value = cfg.logChannelId || '';
      document.getElementById('cfg-alert-role').value = cfg.alertRoleId || '';
      if (Array.isArray(cfg.automod?.exemptPermissions)) {
        document.getElementById('cfg-exempt-perms').value = cfg.automod.exemptPermissions.join(', ');
      }
      const v = (id, val) => { const el = document.getElementById(id); if (el) el.value = val ?? ''; };
      const c = (id, val) => { const el = document.getElementById(id); if (el) el.checked = Boolean(val); };
      v('cfg-ai-fast', cfg.ai?.fastModel);
      v('cfg-ai-deep', cfg.ai?.deepModel);
      v('cfg-ai-image', cfg.ai?.imageModel);
      v('cfg-ai-temp', cfg.ai?.temperature);
      v('cfg-ai-extra', cfg.ai?.systemPromptExtra);
      c('cfg-ai-enabled', cfg.ai?.enabled !== false);
      c('cfg-ai-images', cfg.ai?.imageGeneration !== false);
      c('cfg-sup-ping', cfg.support?.pingOnForumBugs !== false);
      v('cfg-sup-user', cfg.support?.escalationUserId);
      v('cfg-sup-role', cfg.support?.escalationRoleId);
      v('cfg-sup-email', cfg.support?.email);
      v('cfg-ret-days', cfg.retention?.messagesDays);
      c('cfg-wel-enabled', cfg.welcome?.enabled === true);
      v('cfg-wel-channel', cfg.welcome?.channelId);
      v('cfg-wel-message', cfg.welcome?.message);
      loadPasswordInfo();
    } catch (e) {
      console.warn('Could not load config:', e);
    }
  }

  document.getElementById('cfg-presence-apply-btn')?.addEventListener('click', async () => {
    const status = document.getElementById('cfg-presence-status').value;
    const activityType = document.getElementById('cfg-presence-type').value;
    const activityText = document.getElementById('cfg-presence-text').value.trim();
    const fb = document.getElementById('cfg-status');

    fb.textContent = 'Applying presence to Discord...';
    fb.className = 'status-msg';

    try {
      const res = await fetch('/api/presence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, activityType, activityText })
      });
      const d = await res.json();
      if (d.ok) {
        fb.textContent = 'Presence applied live to Discord bot!';
        fb.className = 'status-msg success';
        loadOverview();
      } else {
        fb.textContent = 'Failed to apply presence.';
        fb.className = 'status-msg error';
      }
    } catch (e) {
      fb.textContent = `Error: ${e.message}`;
      fb.className = 'status-msg error';
    }
  });

  document.getElementById('cfg-save-btn')?.addEventListener('click', async () => {
    const fb = document.getElementById('cfg-status');
    fb.textContent = 'Saving configuration...';
    fb.className = 'status-msg';

    const exemptPerms = document.getElementById('cfg-exempt-perms').value
      .split(',')
      .map(p => p.trim())
      .filter(p => p.length > 0);

    const payload = {
      guildId: document.getElementById('cfg-guild-id').value.trim(),
      logChannelId: document.getElementById('cfg-log-channel').value.trim(),
      alertRoleId: document.getElementById('cfg-alert-role').value.trim(),
      automod: {
        exemptPermissions: exemptPerms
      },
      ai: {
        fastModel: document.getElementById('cfg-ai-fast').value.trim() || 'gemini-4-hydrogen',
        deepModel: document.getElementById('cfg-ai-deep').value.trim() || 'gemini-4-carbon',
        imageModel: document.getElementById('cfg-ai-image').value.trim() || 'gemini-3.1-flash-image',
        temperature: (() => { const t = parseFloat(document.getElementById('cfg-ai-temp').value); return Number.isFinite(t) ? Math.min(1.5, Math.max(0, t)) : 0.4; })(),
        enabled: document.getElementById('cfg-ai-enabled').checked,
        imageGeneration: document.getElementById('cfg-ai-images').checked,
        systemPromptExtra: document.getElementById('cfg-ai-extra').value.trim()
      },
      support: {
        pingOnForumBugs: document.getElementById('cfg-sup-ping').checked,
        escalationUserId: document.getElementById('cfg-sup-user').value.trim(),
        escalationRoleId: document.getElementById('cfg-sup-role').value.trim(),
        email: document.getElementById('cfg-sup-email').value.trim() || 'support@perchai.app'
      },
      retention: {
        messagesDays: parseInt(document.getElementById('cfg-ret-days').value, 10) || 90
      },
      welcome: {
        enabled: document.getElementById('cfg-wel-enabled').checked,
        channelId: document.getElementById('cfg-wel-channel').value.trim(),
        message: document.getElementById('cfg-wel-message').value.trim()
      }
    };

    try {
      const res = await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const d = await res.json();
      if (d.ok) {
        fb.textContent = 'Configuration saved and hot-reloaded!';
        fb.className = 'status-msg success';
      } else {
        fb.textContent = d.error || 'Failed to save config.';
        fb.className = 'status-msg error';
      }
    } catch (e) {
      fb.textContent = `Error: ${e.message}`;
      fb.className = 'status-msg error';
    }
  });

  document.getElementById('cfg-wel-test-btn')?.addEventListener('click', async () => {
    const fb = document.getElementById('cfg-wel-status');
    fb.textContent = 'Sending a test welcome to the mod log...';
    fb.className = 'status-msg';
    try {
      const res = await fetch('/api/welcome/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: document.getElementById('cfg-wel-message').value.trim() })
      });
      const d = await res.json();
      fb.textContent = d.ok ? 'Test sent to the mod log. Check how it looks in Discord.' : (d.error || 'Could not send the test.');
      fb.className = `status-msg ${d.ok ? 'success' : 'error'}`;
    } catch (e) {
      fb.textContent = `Error: ${e.message}`;
      fb.className = 'status-msg error';
    }
  });

  async function loadPasswordInfo() {
    try {
      const d = await (await fetch('/api/auth/password')).json();
      const el = document.getElementById('pw-source');
      if (el && d.ok) {
        const when = d.updatedAt ? new Date(d.updatedAt).toLocaleString() : '';
        el.textContent = d.source === 'dashboard'
          ? `Last changed here on ${when}. Other signed-in browsers are signed out when you change it; this one stays signed in.`
          : 'The password currently comes from DASHBOARD_PASSWORD in .env. Change it here to pick your own; other signed-in browsers are signed out.';
      }
    } catch { /* optional */ }
  }

  document.getElementById('pw-show')?.addEventListener('change', (e) => {
    for (const id of ['pw-current', 'pw-new', 'pw-confirm']) {
      const el = document.getElementById(id);
      if (el) el.type = e.target.checked ? 'text' : 'password';
    }
  });

  document.getElementById('pw-save-btn')?.addEventListener('click', async () => {
    const fb = document.getElementById('pw-status');
    const current = document.getElementById('pw-current').value;
    const next = document.getElementById('pw-new').value;
    const confirm = document.getElementById('pw-confirm').value;
    fb.className = 'status-msg error';
    if (!current) { fb.textContent = 'Enter your current password.'; return; }
    if (next.length < 10) { fb.textContent = 'Use at least 10 characters for the new password.'; return; }
    if (next !== confirm) { fb.textContent = 'The two new passwords do not match.'; return; }
    fb.textContent = 'Saving...';
    fb.className = 'status-msg';
    try {
      const res = await fetch('/api/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ current, next })
      });
      const d = await res.json();
      if (res.ok && d.ok) {
        for (const id of ['pw-current', 'pw-new', 'pw-confirm']) document.getElementById(id).value = '';
        fb.textContent = 'Password changed. Use the new one next time you sign in.';
        fb.className = 'status-msg success';
        loadPasswordInfo();
      } else {
        fb.textContent = d.error || 'Could not change the password.';
        fb.className = 'status-msg error';
      }
    } catch (e) {
      fb.textContent = `Error: ${e.message}`;
      fb.className = 'status-msg error';
    }
  });

  // ---------------------------------------------------------------------------
  // Tab 8: Message Archive & FTS5
  // ---------------------------------------------------------------------------
  async function loadArchive(query = '') {
    const tbody = document.getElementById('arch-table-body');
    if (!tbody) return;

    try {
      const res = await fetch(`/api/archive/search?q=${encodeURIComponent(query)}&limit=25`);
      if (!res.ok) return;
      const data = await res.json();
      const msgs = data.results || data.messages || [];

      if (msgs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center empty-state">No archived messages matching your search query.</td></tr>';
        return;
      }

      tbody.innerHTML = msgs.map(m => {
        const d = new Date(m.created_at).toLocaleString();
        return `
          <tr>
            <td><strong>${escapeHtml(m.author_tag || m.author_id)}</strong></td>
            <td><code>#${escapeHtml(m.channel_name || m.channel_id)}</code></td>
            <td>${escapeHtml(m.content || '')}</td>
            <td><small>${d}</small></td>
          </tr>
        `;
      }).join('');
    } catch (e) {
      console.warn('Could not search archive:', e);
    }
  }

  document.getElementById('arch-search-btn')?.addEventListener('click', () => {
    const q = document.getElementById('arch-search-input').value.trim();
    loadArchive(q);
  });

  document.getElementById('arch-refresh-btn')?.addEventListener('click', () => {
    loadArchive('');
  });

  // ---------------------------------------------------------------------------
  // Tab 9: Diagnostics & Logs
  // ---------------------------------------------------------------------------
  function fmtUptime(sec) {
    const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
    return d ? `${d}d ${h}h` : `${h}h ${m}m`;
  }

  async function runDiagnostics() {
    try {
      const [healthRes, diagRes] = await Promise.all([fetch('/api/system/health'), fetch('/api/diagnostics')]);
      const h = healthRes.ok ? await healthRes.json() : {};
      const d = diagRes.ok ? await diagRes.json() : {};
      document.getElementById('diag-uptime').textContent = fmtUptime(h.uptime || 0);
      document.getElementById('diag-memory').textContent = `${Math.round((h.memory?.rss || 0) / 1048576)} MB RAM`;
      document.getElementById('diag-discord').textContent = h.bot?.online ? 'Online' : 'Offline';
      document.getElementById('diag-discord-sub').textContent = h.bot?.online ? `${h.bot.tag} · ${h.bot.ws_ping} ms` : (d.network?.discordGateway === 'CONNECTED' ? 'Gateway reachable, bot not logged in' : 'Gateway unreachable');
      document.getElementById('diag-ai').textContent = d.ai?.ok ? 'Connected' : 'Error';
      document.getElementById('diag-ai-sub').textContent = d.ai?.ok ? `${d.ai.model}${d.ai.provider ? ` (${d.ai.provider})` : ''} · ${d.ai.latencyMs} ms` : (d.ai?.error || '—');
      const st = h.database?.stats || {};
      document.getElementById('diag-db').textContent = h.database?.healthy ? (st.dbSizeFormatted || 'OK') : 'Error';
      document.getElementById('diag-db-sub').textContent = h.database?.healthy ? `schema v${st.schemaVersion} · ${st.messagesCount} msgs · ${st.knowledgeDocsCount} docs` : '—';
      const env = document.getElementById('diag-env');
      if (env && d.env) {
        const freeOn = /CONFIGURED/.test(`${d.env.NVIDIA_API_KEY} ${d.env.OPENROUTER_API_KEY}`);
        env.innerHTML = Object.entries({ ...d.env, FAST_MODEL: d.models?.fast, DEEP_MODEL: d.models?.deep, IMAGE_MODEL: d.models?.image })
          .map(([k, val]) => {
            // Google settings are optional once a free provider is set up.
            const bad = /MISSING|WEAK|DEFAULT/.test(String(val)) && !(freeOn && /^(AI_API_KEY|GCP_PROJECT_ID)$/.test(k));
            return `<span class="chip ${bad ? 'chip-bad' : ''}"><b>${escapeHtml(k)}</b> ${escapeHtml(String(val))}</span>`;
          }).join('')
          + (d.providers || []).map((p) => {
            const used = p.daily ? `${p.today}/${p.daily} today` : `${p.today} today`;
            const state = p.cooling ? ` · paused: ${p.cooling}` : '';
            return `<span class="chip ${p.cooling ? 'chip-bad' : ''}"><b>${escapeHtml(p.label)}</b> ${escapeHtml(`${used} · ${p.lastMinute}/${p.rpm || '∞'} last min · ${p.ok} ok, ${p.fail} failed${state}`)}</span>`;
          }).join('')
          + (d.gemini?.down ? `<span class="chip chip-bad"><b>Gemini</b> ${escapeHtml(`skipped for now: ${d.gemini.down}`)}</span>` : '');
      }
    } catch (e) {
      console.warn('Diagnostics failed:', e);
    }
  }

  let logsCleared = 0;
  async function loadEvents() {
    const term = document.getElementById('diag-log-terminal');
    if (!term) return;
    const level = document.getElementById('diag-log-level')?.value || '';
    try {
      const r = await fetch(`/api/logs?limit=300${level ? '&level=' + level : ''}`);
      const d = await r.json();
      const items = (d.items || []).filter(l => !logsCleared || Date.parse(l.ts.replace(' ', 'T') + 'Z') > logsCleared);
      const atBottom = term.scrollTop + term.clientHeight >= term.scrollHeight - 20;
      term.innerHTML = items.map(l => `<span class="log-${l.level}">[${escapeHtml(l.ts)}] ${escapeHtml(l.text)}</span>`).join('\n') || '<span class="log-info">No log lines yet.</span>';
      if (atBottom) term.scrollTop = term.scrollHeight;
    } catch (e) { /* ignore */ }
  }

  document.getElementById('diag-log-level')?.addEventListener('change', loadEvents);
  document.getElementById('diag-clear-logs')?.addEventListener('click', () => {
    logsCleared = Date.now();
    loadEvents();
  });

  // ---------------------------------------------------------------------------
  // AI & Knowledge tab
  // ---------------------------------------------------------------------------
  function relTime(ms) {
    const diff = Date.now() - ms;
    if (diff < 60000) return 'just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)} min ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} h ago`;
    return new Date(ms).toLocaleDateString();
  }

  /** Minimal, safe Discord-markdown → HTML for previews (input is escaped first). */
  function renderDiscordMarkdown(md) {
    const codeBlocks = [];
    let t = escapeHtml(md).replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) => {
      codeBlocks.push(`<pre class="md-code"><code>${code}</code></pre>`);
      return `\u0000${codeBlocks.length - 1}\u0000`;
    });
    t = t.replace(/`([^`\n]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
      .replace(/__([^_]+)__/g, '<u>$1</u>')
      .replace(/~~([^~]+)~~/g, '<s>$1</s>')
      .replace(/&lt;(https?:\/\/[^\s&]+)&gt;/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    t = t.split('\n').map(line => {
      if (/^### /.test(line)) return `<h5>${line.slice(4)}</h5>`;
      if (/^## /.test(line)) return `<h4>${line.slice(3)}</h4>`;
      if (/^# /.test(line)) return `<h3>${line.slice(2)}</h3>`;
      if (/^-# /.test(line)) return `<small class="md-sub">${line.slice(3)}</small>`;
      if (/^\s*[-*] /.test(line)) return `<div class="md-li">${line.replace(/^\s*[-*] /, '')}</div>`;
      if (/^&gt; /.test(line)) return `<blockquote>${line.slice(5)}</blockquote>`;
      return line ? `<p>${line}</p>` : '';
    }).join('');
    return t.replace(/\u0000(\d+)\u0000/g, (_, i) => codeBlocks[Number(i)]);
  }

  function bars(el, rows, labelKey) {
    if (!el) return;
    const max = Math.max(1, ...rows.map(r => r.count));
    el.innerHTML = rows.length
      ? rows.slice(0, 8).map(r => `<div class="bar-row"><span class="bar-label">${escapeHtml(String(r[labelKey]))}</span><span class="bar-track"><span class="bar-fill" style="width:${Math.round((r.count / max) * 100)}%"></span></span><span class="bar-count">${r.count}</span></div>`).join('')
      : '<p class="small-desc">No data yet.</p>';
  }

  async function loadAiStats() {
    try {
      const [aRes, kbRes] = await Promise.all([fetch('/api/analytics'), fetch('/api/kb')]);
      const a = aRes.ok ? await aRes.json() : {};
      const kb = kbRes.ok ? await kbRes.json() : {};
      const total = (a.dailyActivity || []).reduce((n, d) => n + d.count, 0);
      document.getElementById('ai-answers').textContent = total;
      document.getElementById('ai-answers-sub').textContent = a.latency?.avg_ms ? `avg ${(a.latency.avg_ms / 1000).toFixed(1)} s · ${Math.round(((a.tokens?.tokens_in || 0) + (a.tokens?.tokens_out || 0)) / 1000)}K tokens` : 'avg latency —';
      const status = a.statusDistribution || [];
      const all = status.reduce((n, s) => n + s.count, 0);
      const ok = (status.find(s => s.status === 'ok') || {}).count || 0;
      document.getElementById('ai-success').textContent = all ? `${Math.round((ok / all) * 100)}%` : '—';
      document.getElementById('ai-success-sub').textContent = status.filter(s => s.status !== 'ok').map(s => `${s.count} ${s.status}`).join(' · ') || 'no failures';
      document.getElementById('ai-docs').textContent = kb.count || 0;
      document.getElementById('ai-docs-sub').textContent = kb.lastSync?.at ? `synced ${relTime(kb.lastSync.at)}${kb.lastSync.source === 'snapshot' ? ' (offline copy)' : ''}` : 'never synced';
      bars(document.getElementById('ai-intents'), a.intentsDistribution || [], 'intent');
      bars(document.getElementById('ai-tools'), a.topTools || [], 'tool_name');
      const tbody = document.getElementById('ai-recent-body');
      const recent = a.recentAi || [];
      tbody.innerHTML = recent.length ? recent.map(r => `
        <tr>
          <td><small>${relTime(r.created_at)}</small></td>
          <td class="cell-wide" title="${escapeHtml(r.answer || '')}">${escapeHtml((r.query || '').slice(0, 140))}</td>
          <td><span class="chip">${escapeHtml(r.intent || '—')}</span></td>
          <td><small>${escapeHtml(r.model || '')}</small></td>
          <td><span class="chip ${r.status && r.status !== 'ok' ? 'chip-bad' : 'chip-ok'}">${escapeHtml(r.status || 'ok')}</span></td>
          <td><small>${r.duration_ms ? (r.duration_ms / 1000).toFixed(1) + ' s' : '—'}</small></td>
        </tr>`).join('') : '<tr><td colspan="6" class="text-center empty-state">No answers yet.</td></tr>';
    } catch (e) {
      console.warn('AI stats failed:', e);
    }
  }

  async function loadAiTab() {
    loadAiStats();
    const conn = document.getElementById('ai-conn');
    const dot = document.getElementById('ai-conn-dot');
    const sub = document.getElementById('ai-conn-sub');
    try {
      const d = await (await fetch('/api/diagnostics')).json();
      conn.textContent = d.ai?.ok ? 'Connected' : 'Error';
      dot.className = `status-indicator ${d.ai?.ok ? 'online' : 'offline'}`;
      sub.textContent = d.ai?.ok ? `${d.ai.model}${d.ai.provider ? ` (${d.ai.provider})` : ''} · ${d.ai.latencyMs} ms` : (d.ai?.error || 'Check NVIDIA_API_KEY / OPENROUTER_API_KEY, or AI_API_KEY and GCP_PROJECT_ID');
    } catch (e) {
      conn.textContent = 'Error';
      sub.textContent = 'Diagnostics unavailable';
    }
  }

  document.getElementById('ai-refresh-btn')?.addEventListener('click', loadAiTab);

  document.getElementById('ai-ask-btn')?.addEventListener('click', async () => {
    const prompt = document.getElementById('ai-prompt').value.trim();
    const st = document.getElementById('ai-ask-status');
    const out = document.getElementById('ai-answer');
    const meta = document.getElementById('ai-answer-meta');
    const imgs = document.getElementById('ai-answer-images');
    if (!prompt) return;
    const btn = document.getElementById('ai-ask-btn');
    btn.disabled = true;
    setStatus(st, 'Thinking…');
    out.classList.add('hidden');
    meta.innerHTML = '';
    imgs.innerHTML = '';
    try {
      const d = await postJson('/api/ai/test', { prompt });
      if (!d.ok) throw new Error(d.error || 'Request failed');
      out.innerHTML = renderDiscordMarkdown(d.answer || '');
      out.classList.remove('hidden');
      meta.innerHTML = [
        ['model', d.model], ['status', d.status], ['intent', d.intent], ['lang', d.language],
        ['time', `${(d.durationMs / 1000).toFixed(1)} s`], ['tools', (d.tools || []).join(', ') || 'none']
      ].map(([k, val]) => `<span class="chip ${k === 'status' && val !== 'ok' ? 'chip-bad' : ''}"><b>${k}</b> ${escapeHtml(String(val ?? ''))}</span>`).join('');
      imgs.innerHTML = (d.imageUrls || []).map(u => `<a href="${escapeHtml(u)}" target="_blank" rel="noopener"><img src="${escapeHtml(u)}" alt="Attached image"></a>`).join('');
      setStatus(st, '');
      loadAiStats();
    } catch (e) {
      setStatus(st, e.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById('ai-prompt')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) document.getElementById('ai-ask-btn').click();
  });

  async function searchKb() {
    const q = document.getElementById('kb-search-input').value.trim();
    const box = document.getElementById('kb-results');
    if (!q) { box.innerHTML = ''; return; }
    try {
      const d = await (await fetch(`/api/kb/search?q=${encodeURIComponent(q)}&limit=6`)).json();
      box.innerHTML = (d.results || []).map(r => `
        <div class="kb-hit">
          <div class="kb-hit-title"><a href="${escapeHtml(r.url || '#')}" target="_blank" rel="noopener">${escapeHtml(r.title)}</a><span class="chip">${escapeHtml(r.category || '')}</span></div>
          <div class="kb-hit-snippet">${escapeHtml((r.snippet || '').slice(0, 260))}…</div>
        </div>`).join('') || '<p class="small-desc">No matching sections.</p>';
    } catch (e) {
      box.innerHTML = '<p class="small-desc">Search failed.</p>';
    }
  }
  document.getElementById('kb-search-btn')?.addEventListener('click', searchKb);
  document.getElementById('kb-search-input')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') searchKb(); });

  document.getElementById('kb-sync-btn')?.addEventListener('click', async () => {
    const st = document.getElementById('kb-status');
    setStatus(st, 'Syncing official docs…');
    const d = await postJson('/api/docs/sync', {}).catch(() => ({ ok: false }));
    setStatus(st, d.ok ? `Indexed ${d.sections} sections and ${d.announcements} announcements.` : `Sync failed${d.errors ? ': ' + d.errors.join('; ') : ''}`, d.ok ? 'success' : 'error');
    loadAiStats();
  });

  document.getElementById('xp-add-btn')?.addEventListener('click', async () => {
    const st = document.getElementById('xp-status');
    const title = document.getElementById('xp-title').value.trim();
    const content = document.getElementById('xp-content').value.trim();
    const url = document.getElementById('xp-url').value.trim();
    if (!title || !content) return setStatus(st, 'Title and text are required.', 'error');
    const d = await postJson('/api/xposts', { title, content, url: url || undefined }).catch(() => ({ ok: false }));
    if (d.ok) {
      setStatus(st, 'Saved. PerchBot will mention it when people ask what\'s new.', 'success');
      ['xp-title', 'xp-content', 'xp-url'].forEach(id => { document.getElementById(id).value = ''; });
    } else {
      setStatus(st, d.error || 'Could not save the post.', 'error');
    }
  });

  // Mobile navigation
  const mobileToggle = document.getElementById('mobile-nav-toggle');
  mobileToggle?.addEventListener('click', () => {
    const open = document.body.classList.toggle('nav-open');
    mobileToggle.setAttribute('aria-expanded', String(open));
  });
  navItems.forEach(item => item.addEventListener('click', () => {
    document.body.classList.remove('nav-open');
    mobileToggle?.setAttribute('aria-expanded', 'false');
  }));

  // Initial authentication check
  // ---------------------------------------------------------------------------
  // Settings: every other setting, grouped; each group is saved on its own
  // ---------------------------------------------------------------------------
  async function loadSettings() {
    const box = document.getElementById('settings-groups');
    if (!box) return;
    try {
      const res = await fetch('/api/settings');
      const d = await res.json();
      if (!res.ok || !d.ok) throw new Error(d.error || 'The settings could not be loaded.');
      box.replaceChildren(...d.groups.map(settingsCard));
    } catch (e) {
      box.textContent = e.message;
    }
  }

  function settingsCard(g) {
    const card = document.createElement('div');
    card.className = 'card settings-card';
    const title = document.createElement('h3');
    title.textContent = g.group;
    card.appendChild(title);
    for (const s of g.items) {
      const id = `set-${s.path.replace(/\./g, '-')}`;
      let input;
      if (s.type === 'boolean') {
        input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = s.value === true;
      } else if (s.type === 'choice') {
        input = document.createElement('select');
        for (const o of s.options) { const op = document.createElement('option'); op.value = o; op.textContent = o; input.appendChild(op); }
        input.value = s.value;
      } else {
        input = document.createElement('input');
        input.type = s.type === 'number' ? 'number' : 'text';
        if (s.type === 'number') { input.min = String(s.min); input.max = String(s.max); input.step = '1'; input.inputMode = 'numeric'; }
        if (s.type === 'channel') input.placeholder = 'Channel id, or empty';
        input.value = s.value ?? '';
      }
      input.id = id;
      input.dataset.path = s.path;
      input.dataset.type = s.type;
      const label = document.createElement('label');
      label.htmlFor = id;
      label.className = 'setting-label';
      const name = document.createElement('strong');
      name.textContent = s.restart ? `${s.label} (after a restart)` : s.label;
      const help = document.createElement('span');
      help.className = 'small-desc';
      help.textContent = s.help;
      label.append(name, help);
      const row = document.createElement('div');
      row.className = `setting-row setting-${s.type}`;
      row.append(label, input);
      card.appendChild(row);
    }
    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'btn btn-primary';
    save.textContent = `Save ${g.group.toLowerCase()}`;
    const status = document.createElement('span');
    status.className = 'status-msg';
    status.setAttribute('role', 'status');
    save.addEventListener('click', async () => {
      const values = {};
      for (const el of card.querySelectorAll('[data-path]')) {
        values[el.dataset.path] = el.dataset.type === 'boolean' ? el.checked : el.dataset.type === 'number' ? Number(el.value) : el.value.trim();
      }
      save.disabled = true;
      status.textContent = 'Saving…';
      status.className = 'status-msg';
      try {
        const res = await fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ values }) });
        const r = await res.json();
        status.textContent = r.ok ? r.message : (r.error || 'Not saved.');
        status.className = `status-msg ${r.ok ? 'success' : 'error'}`;
        if (r.ok) delete document.getElementById('tab-settings')?.dataset.dirty;
      } catch (e) {
        status.textContent = `Not saved: ${e.message}`;
        status.className = 'status-msg error';
      } finally {
        save.disabled = false;
      }
    });
    const actions = document.createElement('div');
    actions.className = 'settings-actions';
    actions.append(save, status);
    card.appendChild(actions);
    return card;
  }

  checkAuth();

  // ---------------------------------------------------------------------------
  // API access
  // ---------------------------------------------------------------------------
  const apiFmt = (ms) => (ms ? new Date(ms).toLocaleString() : 'never');
  async function loadApiKeys() {
    const body = document.getElementById('api-keys-body');
    try {
      const res = await fetch('/api/api-keys');
      const d = await res.json();
      const base = d.base || location.origin;
      document.getElementById('api-llms-link').href = `${base}/api/v1/llms.txt`;
      document.getElementById('api-base-note').textContent = /127\.0\.0\.1|localhost/.test(base) ? 'This dashboard is only reachable through the SSH tunnel, so these links work from this computer only until the API is published on a public HTTPS address.' : `Base address: ${base}`;
      body.innerHTML = (d.keys || []).length ? d.keys.map(k => `<tr><td>${escapeHtml(k.name)}</td><td><code>${escapeHtml(k.prefix)}…</code></td><td>${escapeHtml(apiFmt(k.created))}</td><td>${escapeHtml(apiFmt(k.lastUsed))}</td><td>${escapeHtml(k.expires ? `${new Date(k.expires).toLocaleDateString()}${Number(k.expires) <= Date.now() ? ' (expired)' : ''}` : 'never')}</td><td><button class="btn btn-secondary btn-sm" data-revoke="${escapeHtml(k.id)}">Revoke</button></td></tr>`).join('') : '<tr><td colspan="6">No keys yet.</td></tr>';
      body.querySelectorAll('[data-revoke]').forEach(b => b.addEventListener('click', async () => {
        if (!confirm('Revoke this key? Tools using it stop working right away.')) return;
        await fetch(`/api/api-keys/${encodeURIComponent(b.dataset.revoke)}`, { method: 'DELETE' });
        loadApiKeys();
      }));
      return base;
    } catch (e) {
      body.innerHTML = '<tr><td colspan="6">Could not load the keys.</td></tr>';
      return location.origin;
    }
  }
  document.getElementById('api-key-form')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const name = document.getElementById('api-key-name').value.trim();
    if (!name) return;
    // A key that ends by itself is safer to hand out: 90 days unless the owner picks otherwise.
    const days = Number(document.getElementById('api-key-expires')?.value || 0);
    const res = await fetch('/api/api-keys', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(days > 0 ? { name, expiresDays: days } : { name }) });
    const d = await res.json();
    const base = await loadApiKeys();
    // No key was made (20 keys already): say why instead of doing nothing.
    if (!d.token) { if (d.error) alert(d.error); return; }
    document.getElementById('api-key-new').hidden = false;
    document.getElementById('api-key-token').textContent = d.token;
    document.getElementById('api-key-claude').textContent = `claude mcp add --transport http perchbot ${base}/mcp --header "Authorization: Bearer ${d.token}"`;
    document.getElementById('api-key-curl').textContent = `curl -H "Authorization: Bearer ${d.token}" "${base}/api/v1/digest?days=7"`;
    document.getElementById('api-key-name').value = '';
  });

});
