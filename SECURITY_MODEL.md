# PerchAIbot security model

Repository: `hugo789935-stack/PerchAIbot`. No `SECURITY_MODEL.md` existed; this document was drafted from the code and from the owner's answers (marked **[user]**). Everything not marked is a reading of the code, not a statement by the owner.

## System overview

PerchBot is a single Node.js (>= 22.5) process that runs a Discord bot and an Express dashboard, with SQLite (`node:sqlite`) for storage. It answers support questions with LLMs (Vertex/Gemini, NVIDIA, OpenRouter), moderates the server, manages a help forum and bug reports, and can reproduce bug reports in a separate sandbox container or a GitHub Actions workflow. It is deployed with Docker Compose on one Linode host; infrastructure code (`Dockerfile`, `docker-compose.yml`, `scripts/setup_host.sh`, backup scripts) lives in the same repository.

## Components

| Component | Code | What it is |
|---|---|---|
| Discord Bot | `src/bot/`, `src/index.js`, `src/config.js`, `data/config.json` | Gateway client: messages, forum posts, slash commands, buttons, automod and moderation actions |
| AI and Tools | `src/ai/`, `src/services/web.js` and other tool-backing services | Model routing, prompt building, tool calls (web search/read, docs, lookups) |
| Dashboard | `src/web/server.js`, `src/web/dashboardAuth.js`, `public/` | Password-protected admin UI and API: config, broadcast, moderation, tool execution, backups |
| Reports API | `src/web/reportsApi.js` | Read-only `/api/v1` and `/mcp` for `pbk_` API keys or dashboard sessions |
| Data Store | `src/db/sqlite.js`, `src/services/backups.js`, `data/` | `perch.db`, config, generated images, backups |
| Repro Sandbox | `src/services/repro.js`, `src/services/reproRunner.js`, `src/services/reproRemote.js`, `repro/` | Runs CLI/GUI reproductions in a locked-down container or GitHub Actions |
| Deployment | `Dockerfile`, `docker-compose.yml`, `scripts/` | Container images, host hardening, firewall, backup pull |

## Trust boundaries

1. Discord member -> bot: message text, attachments, forum posts, button/select interactions. Fully untrusted.
2. Fetched content -> model: web pages, SearXNG results, docs, GitHub/npm/Reddit data enter prompts. Untrusted (indirect prompt injection).
3. Model -> tools and Discord: model output drives tool calls and what the bot posts.
4. HTTP client -> dashboard: `/healthz` and `/api/auth/login` unauthenticated; everything else behind `requireAuth` or an API key.
5. Bot -> repro sandbox and back: job inputs go out, results/screenshots come back (`./repro-jobs`, encrypted GitHub artifacts).
6. Container -> host: bot runs as `node`; sandbox has dropped capabilities, read-only filesystem, own network.

## Entry points and who can reach them

- Discord messages, forum threads, slash commands, buttons: **anyone on the internet; the server is public and open to join [user]**. Staff-only actions are gated by Discord permissions (`ManageMessages`, `ManageThreads`, `ManageGuild`, `ModerateMembers`).
- Dashboard (`:3000`): `docker-compose.yml` publishes it on `127.0.0.1` only; the app default bind is `0.0.0.0`. **Whether it is exposed to the internet in production is unknown [user: "dunno"]**, so findings are judged as if it may be reachable.
- Reports API and `/mcp`: holders of a `pbk_` key (issued from the dashboard), CORS `*`, 120 requests/minute per key.
- Outbound fetches triggered by members: `read_web_page`, search, repro URL checks.
- Repro inputs: versions and switches derived from bug reports.

## Assets

Named as most important by the owner **[user]**:

1. **Moderation power over the Discord server**: bans, timeouts, roles, announcements and broadcasts sent as the bot.
2. **Member data** in `perch.db` (messages, profiles, reports, solved-post memory) and its backups.
3. **The host**: root on the Linode, escape from the repro sandbox or the bot container.

Not picked as a top asset by the owner, still sensitive: secrets in `.env` (Discord token, AI, GitHub, Reddit keys, dashboard password), `pbk_` API keys (stored as SHA-256 hashes), AI quota.

## Attacker profiles

- **Discord member**: any internet user who joins the public server **[user]**. Primary attacker.
- **Unauthenticated web client**: matters wherever the dashboard port is reachable (exposure unknown).
- **API-key holder**: read-only by design; should not reach write paths, secrets or unscrubbed data.
- **Discord staff** and **dashboard password holder**: privileged, but **not declared trusted; the owner ruled no attacker out [user]**.
- **Malicious content source**: a web page, package or post the bot reads.

## Existing controls

- Dashboard: scrypt/timing-safe password check, weak passwords rejected, 8 login attempts per 15 minutes per IP, random 256-bit session tokens, `httpOnly` + `sameSite=strict` cookies, CSP, `X-Frame-Options: DENY`, `nosniff`.
- Reports API: hashed keys, rate limit, scrubbing of emails and key-like strings.
- Web fetch: http(s) only, no URL credentials, private/link-local/metadata/CGNAT ranges blocked, DNS re-checked at connect time through a pinned `undici.Agent`, 4 redirects, ~2 MB cap, phishing/IP-logger lists.
- Repro: fixed executables via `execFile`/`spawn`, host allowlist, sandbox container with `cap_drop`, `no-new-privileges`, read-only filesystem, resource limits, firewall rules blocking private ranges and metadata; GitHub workflow receives versions and switches only, results encrypted.
- Deployment: non-root container user, UFW, SSH key login only, unattended upgrades, `.env` and key files git-ignored.

## Out of scope / accepted risk

**Nothing. Every attacker and surface matters [user].** No finding is lowered for being post-authentication, staff-only, local-script-only or denial of service.

## Open questions

- Is the dashboard or the reports API reachable from the internet in production (reverse proxy), or only through an SSH tunnel? Owner does not know.
- Who holds `pbk_` API keys, and are any used by third parties?
- Are backups pulled to the owner's Mac encrypted at rest?
