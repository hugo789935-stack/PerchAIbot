# Perch Terminal app

> Where everything is in the Perch Terminal desktop app (macOS), screen by screen, with the exact click path. Mapped by hand from desktop app v2.5.8 (stable channel) in November 2026; the chat screen, composer, model picker, modes, side panel and Artifacts were re-checked by PerchBot itself on its own test computer (current Linux build, signed in with a Starter test account) on November 28, 2026. On Windows and Linux the run location reads "This computer" instead of "This Mac". Names can change in later versions.

<!--
Source for PerchBot's "where is X?" answers. Indexed into the knowledge base with
source = 'app_ui' (see src/services/docsSync.js → indexAppUi). One "## " heading per
screen; each section may carry a "Docs:" line with the official page to cite.
Never put personal data here (names, emails, chat titles, repos, keys, billing).
-->

## Quick index: where is X?

Docs: https://www.perchai.app/docs/using-perch/workspace

The window has two tabs at the top centre: **Chat** and **Account**. The **Account** tab is the Settings screen (its sidebar is titled "Settings"). The macOS menu bar also has Perch Terminal → Settings….

- Bring your own key (BYOK), provider API keys, OpenAI / Anthropic / OpenRouter keys, ChatGPT plan, Ollama / LM Studio / llama.cpp local models: **Account → Models**.
- MCP servers, connectors, custom MCP server, Slack app: **Account → Connections**.
- Usage, limits, Perch Tokens (PT), credits, plan, upgrade to Ultra, Unlimited DeepSeek pass, cloud agent hours: **Account → Plan & usage**.
- Billing / manage subscription: **Account → Plan & usage → Manage** (or **Account → Account → Manage plan**).
- Privacy / Starter Data Program, delete account, sign out, report a bug, contact support, app version: **Account → Account**.
- Theme, layout, wallpaper, language, dictation language, default voice (Saffron/Quill), default save folder, chat compaction, Flock in background, sub-session suggestions, git commit / PR attribution, show onboarding again: **Account → General**.
- Default permission mode for new chats (Default, Auto Review, Take the Wheel): **Account → Permissions**.
- Memory on/off, saved memories, global and project PERCH.md: **Account → Memory**.
- Desktop notifications and test notification: **Account → Notifications**.
- Model picker and effort (Off / Low / High / Max): the model pill in the chat composer.
- Ask / Plan / Agents mode: the mode pill in the composer. Per-chat permission mode: the pill right of it.
- Cloud agents, This Mac, Remote control switch: the first pill above the composer.
- Built-in browser, file browser, terminal: the side panel (button at the top right, or View → Side Panel).
- Artifacts library and Routines: left sidebar of the Chat tab.

Names in the web docs differ a little: "Settings → Models & Keys" is **Account → Models** in the desktop app; "Settings → Usage" and "Settings → Billing" are **Account → Plan & usage**; "Settings → Privacy" (Starter Data Program) is shown under **Account → Account**.

## Window layout and top bar

Docs: https://www.perchai.app/docs/using-perch/workspace

- Top centre: **Chat** tab (chats, composer, artifacts, routines) and **Account** tab (all settings).
- Top right: a light/dark switch (sun and moon) and the **Open panel** button that opens the side panel (Browser, Files, Terminal). The same button closes it.
- Top left: window buttons and the Perch logo.
- The left chat list can be hidden with the small arrow at its top left, or View → Toggle Chat List.

## Chat sidebar and chat list

Docs: https://www.perchai.app/docs/using-perch/workspace

Path: Chat tab → left sidebar (collapse it with the **‹** button).

- **Add a project folder** at the top (gives Perch a local folder to work in). Also File → Add Folder….
- **Search chats by title** box.
- Your chats, newest first, numbered. Hover one for **Options** (rename and more) and **Archive**. A chat that ran sub-agents shows a row like "3 agents" with status dots; click it to see each agent (done, failed or running).
- At the bottom: **New chat**, **Artifacts** (everything Perch produced), **Routines** (scheduled or API runs; shows a **Pro** badge on Starter) and **Archived** (archived chats, to bring one back).
- The top bar also has a **Menu** button, the **Chat** / **Account** tabs, a light/dark switch and **Open panel**.

## Chat composer (new chat screen)

Docs: https://www.perchai.app/docs/getting-started/quickstart

Path: Chat tab → New chat. The same composer sits at the bottom of every open chat.

Pills above the box, left to right:
- **Run location** ("This computer" / "This Mac", or "Cloud"): where the message runs, plus **Remote control**. See "Run location, cloud agents and remote control".
- **Workspace folder** ("Choose folder"): the folder Perch works in for this chat.
- **Skills** ("13 of 13 skills are on"): the skills on in this folder. The built-in ones are about-perch, browser-operator, data-quality, diagrams, documents, github, pdf, presentations, research, skill-creator, spreadsheets, wait-operator and workspace. From here you can also create a skill or add one from a folder.
- **Connectors** ("0 connectors"): the MCP connectors this chat can use.

The box ("Describe a task") and its bottom row:
- **Upload file**: attach files or images.
- **Model pill** ("Standard · High" = Roost tier or model, and effort): opens the model picker.
- **Mode pill** (shows the permission mode, e.g. "Auto Review"): one menu with the chat mode (Ask, Plan, Agents) and the permission mode (Default, Auto Review, Take the Wheel).
- **5-hour limits** (e.g. "Roost 1%"): how much of the current 5-hour block is used.
- **Start dictation** (microphone) and **Send message**.

Under the composer on the home screen: an **Activity** card (turns, tokens and active days this year) and the plan bar, e.g. "Starter · Weekly limit · 6% used · resets Wed 12:25 AM" (on Pro and Ultra it shows the manual-model lane); it opens Account → Plan & usage.

## Model picker, effort and context

Docs: https://www.perchai.app/docs/concepts/models

Path: composer → model pill (e.g. "Standard · High").

- **Search models** box at the top.
- **On this computer**: the CLI agents Claude, Codex and Droid (Pro). They show "Not installed" until the tool is on your PATH (install it, then quit and reopen Perch).
- **Roost**: automatic routing tiers, Roost Standard ("everyday", 200K context, "Everyday models, auto-route") and Roost Pro ("premium"; shows **Upgrade** on Starter).
- **Unlimited**: DeepSeek V4.1 Flash 1017 with the **Pass** badge ("No 5-hour or weekly limits"), which opens the pass page until you buy it; and **DeepSeek V4.1 Flash Unfiltered** ("Approval needed", needs the pass and an approved application: **Apply for access**).
- **Promo**: the model under promotion right now, e.g. "Kimi K3.1 Pro (Promo)".
- **Pro models** (33 on Pro; a collapsed group with a Pro badge on Starter), then **Ultra models** (marked "Ultra plan"): Gemini 4 Neon, Claude Fable 5.2, Claude Fable 5.1, GPT-6.2 Astra, GPT-6 Astra.
- **Starter models**: DeepSeek V4.1 Flash 1017 (Starter), ERNIE 5.5 Flash (Starter), Hy4 Flash (Starter), GLM 5.3 Flash (Starter).
- Footer: **Agents [Inherit]**, the model sub-agents use (Inherit = same as the chat; pick another to run helpers on a cheaper or faster model), and a **1M context** switch.

The card beside the list shows the highlighted model, its context size, "Pins this exact model for the chat", an **Effort** slider (Off, Low, High, Max; Max = maximum reasoning for quality-first tasks) and a **Context** slider. Models added with your own key appear in this picker too.

## Chat modes and permission modes

Docs: https://www.perchai.app/docs/using-perch/cli

Both live in one menu: composer → the **Mode** pill (it shows the current permission mode, e.g. "Auto Review").

Chat mode:
- **Ask**: questions and quick answers.
- **Plan**: inspects, drafts a plan and waits for your approval.
- **Agents**: runs the task (the default).

Permissions (per chat):
- **Default**: asks before any write, command, send or delete.
- **Auto Review** (recommended): runs reversible work on its own; a reviewer checks risky steps and asks only when unsure.
- **Take the Wheel**: never asks; can send, delete and change files on its own.

For a Cloud run the menu offers Auto Review and Take the Wheel. The default for new chats is set in **Account → Permissions**.

## Run location, cloud agents and remote control

Docs: https://www.perchai.app/docs/using-perch/cloud-agents

Path: composer → first pill above the box ("This Mac" / "Cloud").

- **This computer** ("This Mac" on macOS): runs with this computer's files and tools.
- **Cloud** (beta, Pro): a private cloud workspace that keeps going if you close Perch. This is how you start a cloud agent. Pick a repository with the pill next to it.
- **Remote control** (beta, Pro) at the bottom of the same menu: "Messages you send from the web can run on this computer." Turn it on here, keep the computer awake with Perch open, then send messages from Perch Terminal on the web or your phone.

Cloud agent hours used this billing period are in **Account → Plan & usage → Cloud agents**.

## Inside a chat

Docs: https://www.perchai.app/docs/using-perch/steer-and-queue

Path: Chat tab → click a chat in the sidebar.

- The chat title is at the top.
- Agent runs show a summary line such as "Worked 29 min · 37 commands · 2 agents · 2 files" (click to expand) and a card like "Ran 2 agents · 2 done" with the run time.
- Each reply is labelled with the voice that wrote it (Saffron or Quill).
- The composer stays at the bottom with the same pills. On the right it shows the context in use, e.g. "20k / 1.05M" tokens.

## Side panel: Browser, Files and Terminal

Docs: https://www.perchai.app/docs/concepts/browser

Path: **Open panel** button (top right) or View → Side Panel → Browser / Files / Terminal. Close it with the × at its top right.

- **Browser**: Perch's agent browser. Back, Forward, Reload, an address bar ("Enter a URL or search"), a **Page size** menu (Desktop, Laptop, Tablet, Phone, Fit panel) and **Open in its own window**. When idle it reads "Agent browser ready". You can drive it yourself at any time.
- **Files**: browse and open files of the workspace folder. With no folder it shows **Add workspace folder**.
- **Terminal**: the workspace terminal with **Clear**, **Restart** and **Stop** buttons. It shows "not started" until something runs.

## Artifacts library

Docs: https://www.perchai.app/docs/using-perch/artifacts

Path: Chat tab → sidebar → **Artifacts**. The arrow at the top left goes back to chat.

- Filter tabs: **All, Documents, Pages, Code, Tables, Files**.
- **Search titles** box (search artifacts by title).
- **Grid / List** view toggle at the top right.

## Routines (scheduled and API runs)

Docs: https://www.perchai.app/docs/using-perch/routines

Path: Chat tab → sidebar → **Routines**.

- Each routine row shows its name, a badge with new results, its schedule (e.g. a custom cron), the next run, the last status (e.g. "Answered 4h ago") and an on/off switch.
- Limit shown on the page: up to 20 routines can be on at once, and a routine runs at most once an hour.
- **+ New routine** (top right) opens the form:
  - **Name**, **Instructions** (with its own model picker), **Repository**.
  - **Select a trigger**: **Schedule** (run on a schedule or once at a future time) or **API** (start it from your own code with a POST request).
  - **Repeats**: Every hour, Every day, Weekdays, Every week, Custom, Once; plus **Time** and **Time zone**. A "First run" preview appears below.
  - Tab **Connections**: the routine can use only the connections you add here (**Add connection**).
  - Tab **Behavior**: **Ask before risky actions** or **Run without asking**; **New chat each run** or **Keep one chat** (each run continues the last one so it can say what changed).
  - Tab **Notifications**: **Tell me** (After every run, Only when there's something to report, Only when a run fails, Never), **Phone notification**, **Email**. Perch always emails you when a run fails, waits for your approval or can't start.
  - **Create routine** / **Cancel**.

## Settings → Account (privacy, sign out, delete account, support)

Docs: https://www.perchai.app/docs/concepts/security

Path: **Account** tab → **Account**.

- Profile card with your plan badge and **Manage plan**.
- **Workspace**: Status, Role, and **Desktop app** with the installed version, channel (e.g. stable) and "Up to date". Updates: Perch Terminal menu → Check for Updates….
- **Starter Data Program**: on Pro, Ultra and Enterprise it says "Your plan is protected" (excluded from training and dataset licensing). Bring-your-own-key and self-hosted use are excluded on every plan. On Starter this is where the program is turned off.
- **Delete account**: locks the account at once and erases it for good 3 days later.
- **Help**: **Report a bug** (sends a short report with app diagnostics) and **Contact support** (support@perchai.app, for plan changes, billing and anything else). Also in the Help menu.
- **Sign out** button at the bottom.

## Settings → General

Docs: https://www.perchai.app/docs/using-perch/personas

Path: **Account** tab → **General**.

- **Appearance** (saved to your account): **Layout** New or Classic (web and desktop match); **Wallpaper** (experimental) None, Ember or Ink, shown in dark mode with the New layout; **Theme** System, Light or Dark.
- **Language**: **Display language** for menus and buttons. Perch replies in the language you write in.
- **Dictation**: **Dictation language** (Detect automatically by default). Set it if dictation writes the wrong language or script.
- **Voice** (new chats only): **Default voice** Saffron (direct and dry) or Quill (warm).
- **Documents**: **Default save location** (e.g. ~/Documents/Perch), used when a folder has no save path of its own.
- **Long chats** (this device): **Compact chats at** 50, 60, 70, 80 or 90% of the model's context window. Perch then summarizes older messages; lower keeps long chats sharper.
- **Flock** (this device): **Run flocks in the background**, so the chat stays free while the agents work (on by default in the desktop app).
- **Sub-sessions**: **Suggest sub-sessions**. Perch can offer separate work it notices as a card that starts it in its own chat; nothing runs until you press Start.
- **Git**: **Commit attribution** (you as author, Perch as co-author on agent commits) and **Pull request attribution** (adds a "Made with Perch" footer to PRs).
- **Onboarding**: **Show first-run setup again** → Show on next launch. Folders, chats and memories stay.

## Settings → Notifications

Docs: https://www.perchai.app/docs/using-perch/mobile

Path: **Account** tab → **Notifications**.

- Get a notification when a run needs you or finishes.
- **This device**: **Notifications** (shown while Perch is open) and **Send a test notification** → Send.
- Routine notifications (phone, email) are set per routine in its **Notifications** tab.

## Settings → Permissions

Docs: https://www.perchai.app/docs/concepts/security

Path: **Account** tab → **Permissions** → "Default for new chats".

- **Default**: asks before any write, command, send or delete.
- **Auto Review** (recommended): runs reversible work on its own; a reviewer checks risky steps and asks only when unsure.
- **Take the Wheel**: never asks; can send, delete and change files on its own. A note reminds you to switch back to Default or Auto Review for a guardrailed mode.

You can still change the mode per chat from the permission pill in the composer.

## Settings → Memory

Docs: https://www.perchai.app/docs/concepts/memory

Path: **Account** tab → **Memory**.

- **Use memory** switch: saved notes reach your chats.
- **Learn new memories** switch: Perch can save, correct and delete notes when you ask or when it learns something that will matter later.
- **Durable memory**: the list of saved memories and how many there are.
- **Guidance files** (click to expand):
  - **Global PERCH.md**: personal guidance read before every turn, stored at ~/Documents/Perch/PERCH.md. Edit it in the box and press **Save global memory**.
  - **Project PERCH.md**: rules for the active folder. Choose a local folder first, then **Create project memory**.
  - **Project files**: project rules or memory files found in the active folder.

## Settings → Connections (MCP connectors)

Docs: https://www.perchai.app/docs/concepts/mcp-servers

Path: **Account** tab → **Connections**. **Refresh** at the top right.

- Status cards: **Account** (signed in), **Desktop** (local files and tools), **Folders** (approved folders and files), **Browser** (opens on demand).
- **Connectors** list with **Reconnect all** and **+ Custom server**. Each connector shows its status, tool count, **Test**, a delete (bin) button and **Runs on: Computer / Cloud** toggles: on your computer (desktop app and CLI), in the cloud (cloud agents, routines and cloud chats) or both. Playwright is the built-in browser automation.
- **+ Custom server** (add your own MCP server): Name, **Transport** (default "stdio (local command)"), Command (e.g. npx), Arguments (one per line), Environment (KEY=value per line; ${VAR} reads from your shell), then **Add server** or Cancel.
- **Add connectors**: search box and filters (All, Developer, Data, Design, Games and 3D, Security, Productivity, Payments, Search and web). Hosted apps sign in with your browser; local tools run on this computer. Press **+** on a card to add it.
- **Messaging apps**: **Slack** → Add to Slack. Message the Perch AI app in Slack or mention it in a channel and a cloud agent replies in the thread, as you, on your plan.

## Connector catalog

Docs: https://www.perchai.app/docs/concepts/mcp-servers

Path: **Account** tab → **Connections** → Add connectors. How each one connects:

- Sign in: Sentry, Cloudflare, Netlify, Hugging Face, Supabase, Neon, Prisma, Webflow, Canva, Linear, Notion, Atlassian (Jira and Confluence), Intercom, Stripe, PayPal, Firecrawl.
- Token: GitHub, Zapier.
- Runs locally: Chrome DevTools, Docker, Postgres, Figma, Blender, Unity, Roblox Studio, IDA Pro, Ghidra, Burp Suite.
- No sign-in: Context7 (up-to-date library docs), Exa (web search for AI).
- Built in: Playwright (browser automation).

## Settings → Models (bring your own key, local models)

Docs: https://www.perchai.app/docs/using-perch/bring-your-own-key

Path: **Account** tab → **Models**. This is the desktop app's BYOK screen (the web calls it Settings → Models & Keys). Turns here are not billed by Perch.

- **Subscriptions**: **ChatGPT** → Connect to run turns on your own ChatGPT plan. The sign-in stays on this device and is not metered.
- **Provider keys**: **Add a provider key** → **Add a key**. Pick the provider (OpenAI, Anthropic, OpenRouter and others, or any OpenAI-compatible address), paste the **API key**, list **Model ids** (comma separated, exactly as the provider names them; the first is the default), then **Test** and **Save**. Usage is billed by the provider, not metered against Perch Tokens. Keys are encrypted at rest and never shown again. The models appear in the composer's model picker.
- **Local models**: run Perch on a model on this computer via **Ollama** (Get Ollama), **LM Studio** (Get LM Studio; its local server must be on) or **A model at another address** → Enter an address (URL such as http://localhost:8080/v1, model name, optional key) → **Test and save**. **Check again** re-detects installed apps. Local turns are not metered; chats are still saved to your account.

## Settings → Plan & usage (limits, credits, billing)

Docs: https://www.perchai.app/docs/plans/pro

Path: **Account** tab → **Plan & usage** (the web docs call it Settings → Usage / Billing).

- **Total tokens** used on Perch since you joined.
- **Plan**: your current plan (price and renewal date) with **Manage** for billing; an **Ultra** card with **Upgrade** ($30/mo: no 5-hour limit, 3x Pro's weekly room, Claude Fable 5.2 and GPT-6 Astra).
- **Unlimited DeepSeek** pass: 7 days ($29.99) or 30 days ($99.99) of DeepSeek V4.1 Flash 1017 with no 5-hour or weekly limits, on any plan. One-time payment (card, Alipay, WeChat Pay or stablecoin); buying again adds time.
- **Credits**: balance in PT and **Add $5 · 5,000 PT** / **Add $20 · 20,000 PT**. Credits are used only after the plan allowance runs out and do not expire.
- **Allowance** (in Perch Tokens, PT): **Roost** (fair use, with 5-hour and weekly bars), **Manual** (pinned models, with 5-hour and weekly bars and the billing-period total) and any **Bonus** pool, each with when it resets.
- **On this computer**: plan limits reported by CLI agents (Claude, Codex, Droid) after their first reply.
- **Where your usage went**: this billing period split by Roost (auto-routed), Manual pins and Bonus, plus usage per pinned model.
- **Cloud agents** (beta): turns in the cloud vs on your computer, **Workspace time** used of the period's allowance (a cloud workspace stays ready 5 minutes after each turn, and that wait counts) and model usage.

## macOS menu bar

Docs: https://www.perchai.app/docs/using-perch/troubleshooting

- **Perch Terminal**: About Perch Terminal, Check for Updates…, Settings…, Hide, Quit.
- **File**: New Chat, Add Folder…, Close Chat, Close Window.
- **Edit**: Undo, Redo, Cut, Copy, Paste, Paste and Match Style, Select All (plus the macOS dictation and emoji items).
- **View**: Focus Message Box, Toggle Chat List, Side Panel → Browser / Files / Terminal, Actual Size, Zoom In, Zoom Out, Toggle Full Screen.
- **Window**: Minimize, Zoom, Bring All to Front.
- **Help**: Perch Docs, Keyboard Shortcuts, What's New, Report a Bug…, Contact Support.
