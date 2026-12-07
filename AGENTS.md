# PerchBot: notes for agents

## Commands
- Tests: `npm test` (tests/tools.js, then tests/dashboard.js; a few minutes). Add tests next to related ones with `await test('name', async () => { ... })`. `TEST_ONLY=<words> node tests/tools.js` runs only the tests whose name contains the words (some tests use state an earlier test made: the full run decides). A test that creates tickets leaves no open bug behind (re-check passes and the board go through every open bug).
- Deploy to production: `scripts/deploy_ssh.sh` (`--skip-tests` only right after a green `npm test`). The host is in `.perch-host`; SSH key `~/.ssh/perch_repro_ed25519`.
- Legal pages (perchaibot.com/privacy, /terms): `node scripts/build_legal_site.js`, then `npx wrangler pages deploy legal/site --project-name=perchbot --branch=main`.
- API keys: `docker exec perchbot node scripts/api_key.js create "<name>" [--expires <days>] | list | revoke <id>` (20 keys at most; an expired key is refused).
- Repro evaluation (live, 33 reports with known answers): `docker exec perchbot node scripts/repro_eval.js --repeat 3` (see its header).
- Erasure request from a member: `docker exec perchbot node scripts/erase_member.js <discord id>` (dry run; `--yes` erases).
- A secret on the server without it passing through a chat: `scripts/set_server_secret.sh NAME` (asks with hidden typing, writes ~/perchbot/.env, restarts the bot).
- Website (perchaibot.com: home, legal pages, security.txt): edit legal/*.md and legal/home.html, then the two legal-site commands above.

## Production
- /root/perchbot, containers `perchbot` (bot, dashboard :3000 = admin.perchaibot.com, public API :3100, both loopback-only ports, reached from outside only through the tunnel), `perch-repro` (sandbox), `perch-search`, `perch-tunnel` (Cloudflare Tunnel → perchbot:3100 = api.perchaibot.com).
- Run a script inside the bot: pipe it to a file under /root/perchbot/data/ (mounted as /app/data) and `docker exec perchbot node /app/data/<file>`; delete it afterwards.

## Rules
- The public listener (src/web/publicApi.js) exposes only the read-only reports API, MCP and the staff console. Admin routes never go there. Every async route in src/web/reportsApi.js is registered through `wrap()`.
- The admin dashboard (src/web/server.js, public/) is on the internet at admin.perchaibot.com. Every request passes `dashboardAccess.hostCheck` (unknown Host: 421). Sessions come only from src/web/dashboardAccess.js: Sign in with Discord for the bot's owners; the password only on local hosts (SSH tunnel) unless DASHBOARD_PASSWORD_LOGIN=true. Every POST/PUT/PATCH/DELETE needs the dashboard's own Origin and a JSON body (`guardWrites`) and is recorded as `dashboard_change` (never the body). Every config write goes through `configGuard.validateUpdate`; a new setting for the Settings tab goes in `configGuard.SETTINGS` with its type, range and help line. Tests: tests/dashboard.js (part of `npm test`).
- No inline scripts or `style=` in public-console/ (strict CSP). The `hidden` attribute is enforced by `[hidden] { display: none !important }`.
- "forget me" deletes the optional profile only (legal/privacy.md); full erasure is the operator script above.
- Privacy policy section 5 must list every AI provider configured in production (`AI_FREE_ORDER`, `TEXT_AI_BASE_URL`).

## Reports API and MCP (src/web/reportsApi.js, src/web/publicApi.js)
- Read-only, version `API_VERSION`. A new route goes in `mount()` AND in `openApi()` (a test compares the two), with its answer's schema; a JSON MCP tool gets an entry in `OUTPUT`/`SCHEMAS` (a test checks real output against it).
- A caller's mistake is `throw bad('...')` (400 in REST, a tool error in MCP). Filter values come from `STATUSES`, `CATEGORIES`, `SEVERITIES`, `AREAS` (the console's selects are tested against them).
- MCP answers must stay small: `get_report` bounds the thread (`thread_limit`) and inlines at most 2 screenshots under 1 MB; everything else is a signed link.
- /mcp checks `MCP-Protocol-Version` and the `Origin` of browser requests (`MCP_ALLOWED_ORIGINS` adds origins).
- Protocol 2025-06-18 has no JSON-RPC batching: with that header an array body is a 400. Signed media links carry the attachment id (`a=`), not just its position. Member-provided strings (names, file names, text) go through `scrub` (mentions, raw ids, home paths, emails, keys).
- REST report detail without `?thread=` returns the latest 200 messages plus `thread_total`/`thread_omitted`.

## Bug reproduction (src/services/repro.js, repro/runner.js)
- A "reproduced" from the replay needs a second look; a "reproduced" from the CLI agent needs its keys replayed (corroboration), otherwise it is "unclear".
- Screen-reading facts shared by every prompt that reads the terminal: `TUI_READING` in src/services/repro.js. Check ground truth in the sandbox with tmux before trusting an AI reading.
- Verify changes with real runs: `repro.runChecks({ title, content, analysis: { area, category: 'bug' }, noBisect: true }, { remote: { available: () => false } })` inside the bot container, with cases whose answer is known (true and false reports).
- The web agent never opens money/account pages (`appBlocked` in repro/runner.js); the public pricing page is readable signed out only.
- Every CLI report goes to the keystroke planner (no keyword gate); a clean exit (code 0) is a fact for the judge, only a crash is "reproduced" by itself.
- The report's own commands run when the tested or the newest release's `--help` lists them; an AI judge reads the output and must quote it (`judgeCommands`: a quote that is not in the output is "unclear"). Reproduced on an old version: the same command runs on the newest release and the member is told when updating fixes it.
- `repro.outcome(result)`: reproduced | needs_account | not_reproduced | inconclusive ("couldn't tell"). Never present "nothing tested" as "not reproduced".
- Re-checks (reproWatch.js): `fixedIn` only when the run was sure; an unsure one is "couldn't tell" and changes nothing; nothing tested is never "fixed".
- Measure before and after any change here with `scripts/repro_eval.js` (right / wrong / undecided and same-answer-every-time). Three banks: `repro_eval_cases.json` (used while tuning: it measures fit), `repro_eval_heldout.json` and `repro_eval_fresh.json` (never tune prompts to their cases; when one has been used to find a cause, make a new set for the next clean number). Every case's `truth` is checked by hand in the sandbox (tmux / curl). Results go to `scripts/repro_eval_results/`.
- Commands from member text run only in read-only shapes (`readOnlyArgs` in repro.js, used by the runner too): the longest read-only prefix runs, never a changing verb.
- A visual "reproduced" needs the second look to answer yes; two readings of the same keys that disagree, or a judge and its second look that disagree, are `disputed` ("couldn't tell"). A crash counts by itself only when the report is about the CLI stopping; other crashes go to `staffFindings` (never told to the member).
- Re-checks never use the staff account unless `helpForum.repro.recheckSignedIn` is true; a plan found signed in is then "couldn't tell". Auto-close needs `autoCloseFixed` and `closeOnFixed` and two sure runs.
- A bug that is still there always gets its recording: a replay's video is never dropped as "still" when the screen text changed or the bug was confirmed, and a bug shown by the report's own command is recorded typed in a real terminal (the runner types only `perch <plain-word args>` and its own `echo "exit code: $?"`; never member text into a shell).
- A page that loads, a link that answers or an app that opens only rules out a report about loading/opening it (`loadVerdict`). A claim about what a public Perch page says (a price, a plan, something missing) is judged on the page's own text (`judgePage`): the quote must be on the page, a "reproduced" needs a second look, and for something said to be missing a verbatim quote of it beats an app agent that didn't find it.
- A report about a redirect ("sends me to", "redirects to") is judged by where the link ends up (`REDIRECT_TALK`), not by its final status.
- A report about the member's own key or token is "not tested signed out" every time (`OWN_KEY_TALK`); a complaint about the sign-in message itself is still tested.
- Two readings of the same replay that disagree get a third reading of the literal screen text (`tieBreak`, quote checked): it can settle only toward "not reproduced"; otherwise the answer stays "couldn't tell". The "not reproduced" headline carries the evidence of the check that cleared it.
