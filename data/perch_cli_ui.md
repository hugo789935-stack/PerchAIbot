# Perch CLI

> The Perch CLI's interactive screens, commands and settings, exactly as they appear on screen. Mapped by PerchBot itself on its own test computer (Perch CLI v2.4.142, signed in with a Starter test account, Linux, inline screen) on November 28, 2026. Newer versions can add or rename commands: `/help` inside the CLI is always the source of truth.

<!--
Source for PerchBot's "how do I … in the CLI?" answers. Indexed into the knowledge base with
source = 'app_ui' and page "Perch CLI" (see src/services/docsSync.js → indexAppUi). One "## " heading
per screen; a "Docs:" line sets the page to cite. Never put personal data here (emails, thread ids,
account usage numbers, keys).
-->

## Starting the CLI and its command-line flags

Docs: https://www.perchai.app/docs/using-perch/cli

Install with `npm install -g perchai-cli` (Node.js 22 or newer), then run `perch` in a folder. `perch --version` prints the version; `perch update` updates it.

- `perch` (no arguments): opens an interactive chat in this terminal. With no flag it continues this folder's chat.
- `perch --continue` or `perch -c`: continue this folder's chat (same as no flag).
- `perch --new`: start a new chat instead of continuing this folder's.
- `perch --resume [id]`: pick a saved chat to open, or open the one with that id. Inside the CLI, `/resume`, `/continue` and `/thread` do the same.
- Launch options: `--cwd <dir>`, `--permission default|auto_review|take_the_wheel|plan`, `--mode ask|agents|plan`, `--persona saffron|quill`, `--fullscreen` or `--inline`, `--splash`.
- `perch login [google|github]`, `perch status`, `perch logout`.
- `perch run "<task>"`: one turn without the interactive screen. Options: `--json`, `--thread <id>`, `--cwd <dir>`, `--mode`, `--persona`, `--model standard|standard 1m|pro|pro 1m`, `--effort off|low|medium|high|xhigh|max|ultra`, `--skill <id>` (repeatable), `--attach <path>` (repeatable). It also reads the task, or extra text, from a pipe: `cat notes.txt | perch run "summarize this"` or `perch run -`.
- `perch acp`: run Perch inside an editor that supports the Agent Client Protocol (Zed, JetBrains, T3 Code).
- `perch skills [name]`, `perch skills new <name> [--personal]` (scaffold under `.perch/skills`), `perch skills eject <name>` (copy a built-in skill to edit), `perch skills disable|enable <name>` (built-in, user or plugin skills, `<plugin>:<skill>`).
- Accounts-payable audit tools: `perch ap evidence <folder>`, `perch ap packet <folder>`, `perch test ap <folder>` (pass/fail receipt).

## Local models, your own API keys and ChatGPT plans (byolm, byok, sub)

Docs: https://www.perchai.app/docs/using-perch/local-models

- **Local model (Ollama, LM Studio, llama.cpp):** `perch byolm detect` finds local models that are running; `perch byolm use <model>` picks one with no URL needed; `perch byolm set <baseUrl> <modelId> [--key <key>] [--window <tokens>]` sets one by address. `--all-tools` gives the local model every tool and the full prompt instead of the short list. `perch byolm status | clear | test`, and `perch byolm off | on` to stop or resume running turns on it. Local turns are not metered.
- **Your own cloud key (BYOK):** `perch byok set <provider> --key <key> [--url <baseUrl>] [--model <id> …]`, then `perch byok use <provider> [--model <id>]`, or `perch byok off` to go back to Perch. `perch byok list | status | test [provider] | remove <provider>`. Inside the CLI: `/byok`.
- **A provider plan you already pay for (ChatGPT):** `perch sub connect chatgpt` signs in on this device, `perch sub use chatgpt [--model <id>]` runs turns on that plan, `perch sub off` stops. `perch sub list | disconnect`, `perch sub catalog`, `perch sub show|hide <model-id>`.

## The main screen and composer

Docs: https://www.perchai.app/docs/using-perch/cli

- The composer box shows a hint ("describe a task…") and, under it, the current **persona · mode · permission** on the left (for example `saffron · agents · auto_review`) and the **Roost tier or model · effort** on the right (for example `standard · effort high`).
- The bottom line shows the folder, who you are signed in as, the connection ("connected to Perch") and the CLI version.
- Under the box: `/ commands`, `↑ history`, `/keys shortcuts`. Typing `/` opens a searchable list of commands (type to filter, Tab completes, Enter runs, Esc dismisses). Typing `@` mentions a file in this folder (Perch reads up to 10 mentioned files before it replies).
- While Perch is working: **Enter** adds your message to the running task, **Tab** queues it for after, **Esc** (with an empty input) or **Ctrl-C** stops, **Ctrl-O** expands details.
- `!command` runs a shell command in this folder and sends its output to Perch.
- Large pastes collapse into a `[Pasted text #N]` chip (the full text is still sent). Dragging or pasting a file path attaches it as `[Image #N]` or `[File #N: name]`; delete the chip to leave it out.

## Keyboard shortcuts (/keys)

Docs: https://www.perchai.app/docs/using-perch/cli

- Enter send · Shift/Alt+Enter new line (also Ctrl-J, or `\` then Enter) · Ctrl-R search history · Ctrl-_ undo the last edit · Ctrl-G edit the draft in `$VISUAL`/`$EDITOR`.
- Ctrl-V attaches an image or copied files from the clipboard (Alt-V on Windows) · Ctrl-L clears the screen · Ctrl-Z suspends to the shell (macOS/Linux).
- Ctrl-O opens the transcript (inline: expands the last details) · Ctrl-T toggles the current to-do list.
- Ctrl-X Ctrl-S: read my message now (also Ctrl+Enter when supported) · Ctrl-X Ctrl-K: stop running agents in this chat · Ctrl-B: send the running command to the background.
- Ctrl-X B: show or hide the side panel (full-screen) · Ctrl-X L: go to the chats rail (inline: pick a chat) · Ctrl-X N: new chat · Ctrl-X A: Agents tab (inline: list agents).
- **Shift+Tab cycles permission modes** when no picker is open · `?` toggles shortcuts on an empty input.
- **Esc Esc**: clears the draft into history; on an empty input it opens **rewind**.
- Ctrl-C clears the draft (twice on an empty line exits) · Ctrl-D exits on an empty line.

## CLI slash commands: info, status and settings

Docs: https://www.perchai.app/docs/using-perch/cli

In the CLI, type `/` to search every command (`/help` lists them all with what they do).

- `/help` lists every command; `/keys` shows the keyboard shortcuts.
- `/status` shows the version, folder, sign-in, connection, memory, number of tools, skills, permission, mode, persona, model, byok, byolm, effort, the **thread id** and the sub-agent model.
- `/usage` shows the plan's allowance and what this session used. `/context` shows the context meter and compaction details.
- `/settings [name] [value]` opens Settings. `/connectors [add <url>]` chooses where each connector runs (this computer or the cloud), signs in, adds or removes one.
- `/theme [auto|dark|light]`, `/tui [fullscreen|inline]` (switch the screen), `/panels [rail|panel|show|hide]` (full-screen chats rail and side panel), `/local-tools [on|off]` (local shell and file tools).

## CLI slash commands: model, effort, permissions and modes

Docs: https://www.perchai.app/docs/using-perch/cli

- `/model` opens the model picker; `/model auto|standard|standard 1m|pro|pro 1m` sets the Roost tier; `/model <name>` pins an exact model (premium rate).
- `/effort [off|low|medium|high|xhigh|max|ultra]` sets how hard the model thinks (`/thinking on|off` is the old alias).
- `/subagent-model [name]` sets the model sub-agents run on (`inherit` follows the chat again).
- `/byok [provider [model]|off]` switches the saved cloud key your turns run on.
- `/permission [mode]` opens the autonomy picker or sets default, auto_review, take_the_wheel or plan; **Shift+Tab** cycles them. `/permissions [clear|revoke <n>]` lists or revokes the commands and tools you allowed this session.
- `/mode [ask|agents|plan]`, `/persona [saffron|quill]`, `/cwd [dir]` (show or change the working folder).

## CLI slash commands: background tasks, agents and sub-sessions (/tasks, /agents, /sessions, /delegate)

Docs: https://www.perchai.app/docs/using-perch/cli

- `/tasks` lists this chat's **background commands** (shell commands sent to the background with Ctrl-B or started by Perch); `/tasks <n>` prints one's last lines of output; `/tasks stop <n>` or `/tasks stop all` stops them. Aliases: `/ps` and `/bashes`.
- `/agents` lists this chat's agents (sub-agents); `/agents <id>` prints one's steps and report; `/agents stop <id>` stops one. **Ctrl-X Ctrl-K** stops all running agents in the chat; **Ctrl-X A** opens the Agents tab.
- `/sessions [n|start n|stop n]` lists, starts or stops this chat's sub-sessions.
- `/delegate <task>` (alias `/bg`) hands a scoped task to a background agent that works on its own and comes back for review.

## CLI slash commands: goals, Flock, deep research and verify

Docs: https://www.perchai.app/docs/using-perch/cli

- `/goal <objective>` keeps working across turns until a completion audit passes; `/goal status|pause|resume|clear` controls it.
- `/flock <task>` splits one task across a small team of agents working side by side; you see the plan before it runs, unless Take the Wheel is on.
- `/deepresearch <question>` researches the web and your own files and reports with a claim ledger.
- `/verify [text]` re-checks the last answer (or pasted text) against your indexed sources; `/verify --changed` re-checks only claims whose sources moved since the last check.
- `/btw <question>` asks a quick side question while Perch keeps working (answered from the chat, without tools, not added to it); `/btw keep` adds it to the chat.

## CLI slash commands: chats, threads, files and undo

Docs: https://www.perchai.app/docs/using-perch/cli

- **Reopen or switch chats:** `/thread` shows the current thread id, `/thread new` starts a new one, `/thread <id>` switches to it; `/resume [id]`, `/continue` and `/new` are aliases. From the shell: `perch --resume [id]`, `perch --continue`, `perch --new`, or `perch run "<task>" --thread <id>`.
- `/fork` starts a new chat from this conversation and moves to it (this one stays as it is). `/clear` clears local conversation memory for this terminal session. `/compact` summarizes older turns to free up context.
- `/copy [n]` copies Perch's last (or an earlier) reply as Markdown; `/export [file]` writes the conversation to a Markdown file.
- **Undo file changes:** `/undo` restores your files to how they were before the latest message that changed them; `/rewind` lists the messages whose changes can be undone and `/rewind <n>` restores to before one. **Esc Esc** on an empty input also opens rewind.
- `/attach [path]` attaches a file to the next message (or lists attachments); `/detach [name|#N]` removes one. `/init` has Perch read the project and write (or improve) its PERCH.md.

## CLI slash commands: skills, feedback, sign-in and exit

Docs: https://www.perchai.app/docs/using-perch/cli

- `/skills [name]` lists Perch's core skills or shows one skill's body.
- `/feedback <message>` (alias `/bug`) sends a message to the Perch team with the CLI version, your system and your terminal's name; nothing from the conversation is sent.
- `/login [google|github]` (Google always asks which account), `/logout` (clears CLI sign-in; browser sessions are left alone), `/exit`.

## The model picker (/model)

Docs: https://www.perchai.app/docs/concepts/models

`/model` opens a list: **Roost** tiers first (Standard "everyday · 200K", Standard 1M "everyday · 1M", Pro "premium · 200K", Pro 1M "premium · 1M"), then a **Promo** group when a promotion runs (for example "Kimi K3.1 Pro (Promo)"), then **Models**, every named model your plan can pin (on Starter the ones marked "(Starter)": DeepSeek V4.1 Flash 1017, ERNIE 5.5 Flash, Hy4 Flash, GLM 5.3 Flash), with "↓ N more" to scroll. ↑/↓ moves, Enter selects, Esc cancels. Pinning a model by name runs at the premium rate; a Roost tier picks the model for you.

## Usage (/usage)

Docs: https://www.perchai.app/docs/plans/starter

`/usage` prints the plan and its allowance (for example "Plan: Starter · 20,000 PT / month (up to $20 API usage)"), then bars for **Month** (PT used of the monthly allowance), **5h** (percent used and when it resets) and **Weekly** (percent used and when it resets), an **Activity** line (chats this month, PT in 7 days, model tokens), and **Usage this session** (calls, tokens, estimated cost).

## Settings screen (/settings)

Docs: https://www.perchai.app/docs/using-perch/cli

`/settings` opens a panel with seven sections; **Tab** moves between them, ↑/↓ picks a setting, ←/→ changes it, Enter chooses, Esc closes, and typing searches.

- **General** (how Perch sounds and looks here, and when long chats are summarized): Voice (Saffron or Quill; shortcut `/persona`), Chat mode (Ask, Agents, Plan), Theme (Auto, Dark, Light), Language, Screen (Inline or Full-screen), Compact chats at (90% by default). Saved on this computer.
- **Permissions** (how much Perch can do before it checks with you, and what it can reach): Permission mode (Default, Auto Review, Take the Wheel, Plan; shortcut `/permission`), Local tools (on/off), Connectors (opens the connectors screen).
- **Models** (which model answers, how hard it thinks, and what sub-agents run on): Model (a Roost tier or a pinned model; shortcut `/model`), Effort, **Sub-agent model** ("Same as chat" by default), Your API keys (BYOK).
- **Agents** (flocks, sub-sessions and commit credit): **Flocks** ("Wait for them", or keep the chat free and show the result when they finish), **Suggest sub-sessions** (on/off), **Commit attribution** (on/off), **Pull request attribution** (on/off). Turning attribution off here stops the "Co-authored-by: Perch" lines from this computer.
- **Memory** (what Perch remembers about you, the workspace and the folder): Use memory, Learn new memories, Saved memories (opens in the browser). Saved to your account, for every app.
- **Terminal**: Notify (a desktop notification when Perch is done or needs you, the terminal bell elsewhere; Auto by default) and Tab title (on/off).
- **Account**: who you are signed in as (Enter signs you out of the CLI; chats on this computer stay), Plan (opens in the browser), Usage (percent of this week), Starter Data Program (opens in the browser), More settings (opens in the browser).
