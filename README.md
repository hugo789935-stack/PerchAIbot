# PerchBot — the Perch AI community bot for Discord

PerchBot is the support, moderation and community brain of the [Perch AI](https://www.perchai.app) Discord server, plus its web dashboard, a read-only public API and an MCP server.

Its signature feature: when a member reports a bug, **PerchBot actually reproduces it** — it replays the keystrokes in a real terminal inside a sandbox, records video, and has the screenshots read by an independent second model before it believes what it saw.

## What it does

### Answers questions, grounded in the documentation

```
message → analyzer (language, intent, complexity)
        → context: official docs (FTS5), pricing, media, thread history
        → model (NVIDIA / OpenRouter) with function calling (up to 4 rounds)
        → if the model fails: an honest answer linking the relevant doc page
        → telemetry (latency, tokens, tools, status) in SQLite
```

- Answers questions about Perch AI in any language, citing the official documentation (`perchai.app/llms-full.txt`, synced automatically every 6 hours and searched with SQLite FTS5).
- AI chain: NVIDIA Nemotron models first (vision-capable — reads screenshots members post), OpenRouter behind. If the main model takes more than 7 seconds, a backup races it in parallel and the first answer wins.
- No slash commands for members: mention it, reply to one of its messages, or start with "perchbot". It also answers questions aimed at the founder when nobody picks them up within a few minutes.
- Honest by design: when the models fail or the docs don't cover something, it says so and links the relevant page instead of making things up.

### Reproduces bug reports in a real sandbox

When someone posts a bug in the help forum, PerchBot doesn't just file it — it tests it:

- **Terminal replays.** The report is turned into keystrokes, typed into `perch` running in a real tmux/xterm session (Xvfb, Linux sandbox), and the screens are read by an AI judge. A "reproduced" verdict needs an independent second look; two readings that disagree get a tie-breaking third reading of the literal screen text — and if that can't settle it either, the honest answer is "couldn't tell", never a guess.
- **A CLI agent** explores the app on its own when the report has no exact steps; anything it claims is corroborated by replaying its own keystrokes before it counts.
- **Web checks** in headless Chromium: the pages the report mentions, plus an app agent that clicks through the web app signed out. Claims about what a page *says* (a price, a missing plan) are judged against the page's own text, quoted verbatim.
- **Windows and macOS** runners on GitHub-hosted machines for OS-specific reports.
- **Version bisect**: replays the same keys across every CLI release to find exactly which version introduced the bug, and whether the newest one still has it.
- **Evidence, not words**: screenshots and MP4 recordings with the key being pressed shown in the corner, posted to the staff card and the member's thread.
- **Regression radar**: fixed bugs are re-tested on every new release with their saved keystrokes; a fix is only announced when the old version is confirmed to fail and the new one to pass.
- Careful verdicts: `reproduced` / `not reproduced` / `not tested signed out` / `couldn't tell`. A page that loads is never "proof" that a bug about its content is false, and a member's own account problem is never tested with their data.
- Measured, not vibes: a benchmark suite of hand-verified bug reports (real and false) scores every change to the reproducer — right, wrong, undecided, and whether the same report gets the same answer every time.

### Watches Perch AI on its own

- **Release radar**: when a new CLI build hits npm or a new desktop build ships, it runs a battery of checks (startup screen, `/help`, `/model`, exit behavior, narrow terminals, `--help` and `status` on several Node versions, Windows install, desktop app launching and staying alive) and posts to the staff channel what broke, what got fixed and what's still broken — with screenshots.
- **Outage detector**: every 5 minutes it checks the web, chat, API and downloads. After consecutive failures it alerts staff, posts to a public status channel (editing the message when service returns) and makes the bot's answers mention the known outage.
- **Changelog nudge**: if a release goes out and nobody writes it up in #changelog within a few hours, the bot does.
- **Learns from X**: reads the official @PerchTerminal account every 2 hours and absorbs new posts into its knowledge.
- **Discord events**: when an announcement describes something with dates (a free weekend, a launch), it creates the scheduled event.
- **"I have this too" / "I want this too"** buttons on bug and idea posts — one vote per person, counted on the staff card. Marking a post solved or fixed closes it.

### Runs the community

- **Help forum triage**: automatic tags, first response, staff cards with full reproduction evidence, account/billing posts moved to private threads with their author.
- **AutoMod and anti-raid** — every non-staff message (and every edit) is checked:
  - ~40,000 phishing domains from two public lists refreshed every 6 hours, plus lookalike domains and Discord-impersonating scams
  - NSFW links, dangerous files (`.exe`, `.scr`, `.bat`, disguised `invoice.pdf.exe`)
  - leaked API keys and tokens (Google, OpenAI, Anthropic, GitHub, AWS, Stripe, Slack, xAI, Discord bot tokens…) — deleted instantly with a warning to the member
  - threats, hate, doxxing, console-paste token-theft scams, fake giveaways, account selling
  - floods, repeated messages, cross-channel spam, excessive mentions, scam nicknames
  - **raid mode**: joins-per-second and copy-paste detection lock the server down while it lasts
  - numbered cases in SQLite, an escalating strike ladder with automatic mutes, a DM to the user explaining exactly why, and a plain-text incident card in the staff log
- **Owner commands in plain language**: `@PerchBot mute @someone 1h spam`, `warn`, `pardon`, `kick`, `ban`, `give`/`take` roles, `purge`, `slowmode`, `lock`, `fixed #17` — only the configured owners can use them, they never apply to another owner, and every action is logged.
- **Tickets, welcome messages, announcements with native polls, reminders, official demo videos** attached when someone asks about a feature.
- **Reddit**: drafts and posts for the subreddit, reviewable before they go live.

### Exposes itself properly

- **Read-only public REST API and MCP server** (`api.perchaibot.com`): bugs, statuses, statistics — usable from mobile browsers and AI tools, with an OpenAPI schema, signed media links and strict origin checks.
- **Staff console** (`perchaibot.com/console`): search and read every report from anywhere.
- **Admin dashboard** (`admin.perchaibot.com`): owners sign in with Discord OAuth; every settings change is validated, rate-limited and audit-logged.
- **Legal pages** (`perchaibot.com/privacy`, `/terms`, `/security`…): what data is kept, for how long, which AI providers see what.

## Stack

Node 22+ (`node:sqlite`, no ORM), discord.js, Docker Compose, tmux/xterm/Xvfb + ffmpeg for the sandbox, Chromium for web checks, GitHub Actions for Windows/macOS runners, Cloudflare Tunnel and Pages. No framework, no build step — plain modern JavaScript.

## Running it yourself

```bash
npm install
cp .env.example .env   # fill in DISCORD_TOKEN, NVIDIA_API_KEY (or OPENROUTER_API_KEY)
npm start              # bot + dashboard
```

- Dashboard only, without connecting to Discord: `npm run dashboard`.
- Docker: `docker compose up -d --build` — the dashboard listens on `127.0.0.1:3000`; put an HTTPS proxy in front to expose it.
- One instance per token: never run two copies of the bot at once, or everything gets answered twice.

## Testing

- `npm test` — 450+ tests in a single suite, offline, never touching real data.
- `node scripts/live_test.js <channelId>` posts test questions into a channel and processes them exactly like member messages (AI, tools, images), including AutoMod cases with `.invalid` domains that never link anywhere real.
- The reproduction system is benchmarked against hand-verified bug reports — see `scripts/repro_eval.js` and the results in `scripts/repro_eval_results/`.

## Security and privacy

- No secrets in this repo: `.env`, databases, logs and runtime state are git-ignored. Keys found in `tests/` are synthetic fixtures used to test the leak-detection itself.
- Member data retention is explicit (messages 90 days, moderation 1 year, generated media 48 hours) and a full per-member erasure path exists.
- The public API is read-only by construction; admin routes never reach the public listener.
- Found a vulnerability? See `perchaibot.com/.well-known/security.txt`.
