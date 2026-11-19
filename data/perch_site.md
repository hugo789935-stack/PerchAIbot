<!-- Product pages from perchai.app, refreshed by the docs sync (src/services/docsSync.js → syncSitePages). -->

# About Perch

URL: https://www.perchai.app/about

About Perch

> We build agents, and we study the models behind them.

Perch is a small team building an AI agent you can hand real work to. Alongside it we run research: we serve open models on our own GPUs with real agent work, measure what holds up, and publish what we find.
- Web
- Desktop
- Terminal
- Cloud
- Phone
Agents
Hand it the job, not a prompt
Research
Models and hardware, tested on real work
Open models
Run on our own GPUs to learn
Published
What real traffic teaches us
How we got here

## An agent company that does its homework.

- Nov 6 to 8: First free, unlimited weekend, served on our own B300, MI355X and H200 GPUs.
- Nov 9: Our first serving study: what a weekend on our own GPUs taught us.
- Nov 11: The Unlimited pass launches.
What we build

## Hand it a job. It runs a team.

Perch splits big work across helper agents, runs them at once and checks what they found before it answers.
- Flock
- Sub-agents
- Routines
- Cloud agents
- Remote Control
- Local models
What we believe

## Four rules we build by.

01

**Agents should finish the job.**
Not suggest, not draft. Do the work, check it and hand it back done.
02

**Learn by running the models.**
We serve open models on our own GPUs to see what really works for agents, then share it.
- Open models
- Our GPUs
- Published
03

**Real traffic is the benchmark.**
We test models and hardware on the work people give Perch, and publish the numbers.
04

**Your work stays on your machine.**
Desktop and the CLI work on your own folders, and Perch can run on a model on your own computer.
Who we work with

## Studies from production, with the people who build the hardware.

We run joint studies with GPU clouds and chip makers on real agent traffic, not synthetic benchmarks. If you run hardware or serve models and want real-world numbers, talk to us.

# Perch Code: a multi-agent harness that codes

URL: https://www.perchai.app/code

Perch Code

> The full harness. On your codebase.

Shell, search, file editing, background jobs, and a sealed sandbox, with four multi-agent modes and permissions that know the difference between reversible and irreversible. Perch was built for work that gets audited. It turns out that is the same thing a codebase needs.
What it runs
The tools you would expect from a serious harness, on Desktop and in the CLI.

## Shell and search

Real bash, grep, and glob. Finding every call site means finding every call site, not a semantic guess at most of them.

## File editing

Read, write, edit in place, move, copy, delete. Every call validated against the approved roots for your workspace.

## Background jobs

Start a build or a test suite detached, then check it, wait on it, or kill it while Perch keeps working on something else.

## Sealed sandbox

Code runs with the network disabled under a macOS seatbelt profile, and every execution is recorded so a result traces back to what produced it.

## Plan mode

Perch inspects the repo and drafts a plan with mutating tools blocked. Nothing gets written while you read it.

## Todos and questions

A visible task list across long runs, and a real question when the decision is yours rather than a guess made on your behalf.
Four ways to run agents
Most harnesses have one. These are genuinely different shapes of work, so Perch keeps them separate rather than pretending one pattern fits everything.

## Workers

Spawned during a turn and run inside it. The turn finishes when they do.

## Flock

Plans a team, runs it in parallel, and synthesizes one answer. For big, splittable jobs.

## Delegate

Detached. Runs on its own, proposes file changes, and waits for your approval before anything is written.

## Background shell

An OS-level job you poll. The build keeps running while the conversation moves on.
Background agents propose changes. Nothing is written until you say so.
Git and GitHub
Perch works the repository, not just the files in it. Reading history is free; changing what other people see is not.

## Read the history

Status, diffs, and commit history, so a review starts from what actually changed rather than from a description of it.

## Review commits and PRs

Walk a pull request, trace a regression to the commit that introduced it, and report back with the files behind the claim.

## Debug failing checks

Read the failing CI check, reproduce it locally, and fix it, rather than telling you which log to go read.

## Publish with a gate

Committing, pushing, and opening a pull request are irreversible and outward-facing, so they sit behind an explicit permission boundary.
One model checking another

## The model that wrote it is the wrong one to grade it.

Perch is model-agnostic, so the helpers it spawns do not have to run on the model doing the main work. Point them at a different one and you get an actual second opinion instead of a model reviewing its own output and finding it excellent.
That is only possible because you are not locked to one vendor. Every model in the registry is available, metered at its published rate with no markup, and we published the nine-model benchmark rather than asserting the results.
Memory most harnesses do not ship
A project file is table stakes. Perch runs three memory systems, and every piece of context arrives with a recorded reason for why it is there.

## Project files

PERCH.md, memory notes, and rules live in your folder as plain markdown you own, read on every turn.

## Durable memory

Account-level cards retrieved by hybrid semantic and keyword search, fused with reciprocal rank fusion, then weighted by confidence and recency.

## Learning from corrections

Correct Perch once and that correction can become a permanent memory. You do not also have to go write it down.
How memory works, including how lanes and a token budget decide what reaches the model each turn.
The part nobody else has

## The same agent does the work around the code.

Coding agents stop at the repo. Perch was built for legal, financial, and document work where a confident wrong answer has consequences, and that machinery does not switch off when you open a codebase. The same session that fixes the reconciliation bug can audit the payments it was getting wrong, check the figures against the source documents, and draft the memo explaining it with a citation on every claim.
One agent, one workspace, one memory. You are not stitching a coding tool to a document tool and hoping they agree.

## Point it at a repo.

Perch Code runs on Desktop and in the CLI. Both work from your local folders, and both are included on every plan.

# Perch Roost: every model, zero switching

URL: https://www.perchai.app/roost

Perch Roost

> Every model. Zero switching.

Roost is the routing engine underneath Perch. It matches each task to a model that is good at it, races providers so a slow one never blocks you, and gives every model the ability to work with images, even the ones that cannot see. You do the work. Roost handles the lineup.
How it works

## Matches the task to the model

No single model is best at everything. Roost reads what you are asking for and sends it to one that is suited to it, so you get a good result without shopping for the right name yourself.

## Races providers for the answer

Roost can run more than one provider at once and take the first good answer. When a provider is slow or down, another one responds. A single bad provider never leaves you stuck waiting.

## Keeps one model on the job

The model chosen at the start of a task stays on it to the end. Work does not drift or change voice halfway through because something switched underneath you.

## Gives every model the ability to see

Some of the strongest models are text-only and cannot open an image at all. Perch reads the image for them, so a screenshot, a scanned invoice, or a photo works with any model you are running. On every plan, including the free one, at no extra charge.
Why it matters

## You are not betting on one lab.

Most AI tools tie you to a single vendor’s models. When that vendor has a bad quarter, so do you. Perch is model-agnostic by design, which means a new model reaching the frontier shows up in your lineup instead of in a competitor’s product, and the best model for the job is always one you already have.
It also means we can test the claim rather than assert it. We ran nine models through the same build task and published the whole leaderboard, open-weight models included. An open model won one of the two tasks outright.
The lineup
Roost routes across a registry that grows as models ship. A sample of what Pro reaches today:
- Gemini 4 Hydrogen
- Gemini 4 Carbon
- Gemini 4 Argon
- Claude Opus 5.5
- GPT-6.1 Sol
- GPT-6.1 Terra
- Kimi K3.1 Pro
- DeepSeek V4.1 Flash (1017)
- GPT-6 Luna
- Claude Sonnet 5.5
- Claude Haiku 5.5
- Kimi K3
- Grok 4.7
- Grok 4.6
- GLM 5.3
- GLM 5.3 Flash
- DeepSeek V4.1 Flash
- Qwen 3.8 Flash
- Qwen 3.8 Max
- Qwen 3.8 27B
- MiniMax M3
- Nemotron Ultra
- Nemotron 3.5 Lightning
- DeepSeek V4 Pro 0813
- DeepSeek V4 Flash 0731
- Qwen 3.7 Plus
- Inkling
- Beam 1.0
- Kimi K2.7 Code
- GLM 5.2
- GPT-6 Sol
- GPT-5.6 Sol
- GPT-5.6 Terra
- GPT-5.6 Luna
- Laguna S 2.1
The registry changes as we add and retire models. See the full list and published rates for what each plan includes.
When you want the wheel
Automatic is the right default for most work. It is not the only mode.

## Pin a model by hand

On Pro, name any Pro model and Perch runs it. Pin it in Desktop or the CLI with /model, then drop back to automatic whenever you want.

## Four routing tiers

Starter runs the Standard and Standard Max tiers. Pro adds Pro and Pro Max, so heavier work reaches the stronger end of the registry automatically.

## One model checking another

In Perch Desktop you can set which model the helpers Perch spawns run on. That is how you have one model check another’s work instead of grading its own. Sub-agents.

## Or bring your own

Run Perch on your own cloud key, on any plan, or from the CLI on a model running on your own machine. Your inference, your costs, and no Perch usage limits on it.
What it costs

## Metered at list. No markup.

Every model bills against its provider’s published rate, and Perch does not add a margin on top. Starter includes up to $20 of usage each month. Pro includes up to $150, which covers fair-use Roost routing plus up to $75 of models you pin yourself.

## Stop shopping for models.

Roost runs on every plan, across Web, Desktop, and CLI, under one account.

# CLI: Agentic AI in your terminal

URL: https://www.perchai.app/cli

## Three commands to working.

**Install globally**

**Sign in**

**Work from the folder**
What it does

## The folder is the scope. The work happens in the background.

When you run perch, it reads the files in the current directory, accepts a task in plain language, and works through it step by step. It can draft memos, run audits, reconcile data, and verify citations against what it actually read. Long tasks run in the background; you get results when they finish.
The CLI also connects to MCP servers. It ships with CourtListener for legal research and Playwright for browser automation, and you can add your own in .perch/mcp.json. Connected tools show up alongside built-in ones, so the model can search case law or drive a browser without leaving the terminal. Learn about MCP servers.

## Example sessions

```
~/invoices $ perch
> "Check March payments for duplicates."

Reading 47 files in ~/invoices...
Found duplicate: INV-88421, $94,890, Greenfield Materials.
Processed March 8 and March 10. Source: bank-export-march.csv row 214, row 331.
```
```
~/cases/walden $ perch
> "Write the minimum-contacts section. Use the cases in this folder."

Reading 12 files...
Draft in canvas. Three claims verified against folder sources.
One claim marked [UNSOURCED]: no supporting material found for the Calder extension argument.
```

## When to add desktop

The CLI handles file-based work: reading, drafting, auditing, verifying. Add the desktop app when the task needs browser delivery: creating a Google Doc, sending an email through Gmail, or working inside a signed-in web app.
Run perch login once, pick Starter or Pro, and you are working in under a minute. No credit card for Starter.

# Desktop app for macOS, Windows and Linux

URL: https://www.perchai.app/desktop

Get started

## Install to first task in four steps.

**Download and install**

**Sign in**

**Choose a folder**

**Give it a task**
What desktop adds

## Browser, files, and workspace in one app.

Rather see it than read it? Watch the desktop app audit a folder of 100 invoices.
Troubleshooting

## If something blocks the install.

**macOS says the app is damaged**
Perch versions before 2.5.0 were not signed, so macOS can say they are damaged. Download the current version from this page: it is signed and notarized, so it opens normally. To keep using an older copy, drag it to Applications, open the Terminal app, run the command below, then open Perch again.

**Download blocked by browser**
Some browsers flag the Windows installer because it is not signed yet. Confirm the download URL starts with download.perchai.app and proceed.

**Windows SmartScreen warning**
Click More info, then Run anyway. The Windows build is not EV-signed during early access.

**The Linux AppImage won't start**
AppImages need FUSE 2: install libfuse2 (libfuse2t64 on Ubuntu 24.04 and later). On Ubuntu 24.04 and later, use the .deb instead: it installs the security profile Ubuntu needs to run Perch's sandbox.

**App looks stale or frozen**
Quit and reopen. If the issue persists, download the current build from this page. From version 2.5.0 on, the app updates itself.
Current build

## Early access. Updates itself.

- Early-access desktop app for local folders, Quill, Saffron, and browser tools.
- macOS DMGs for Apple silicon and Intel (signed and notarized), Windows x64 installer, and Linux x64 .deb and AppImage (beta).
- Updates itself on Mac, Windows and Linux from version 2.5.0 on. On Windows, SmartScreen may warn on first install.
From version 2.5.0 on, Perch downloads updates in the background and offers Restart to update. On an older version, download the latest build from this page once and replace the existing app.
Team rollout or business pilot? Contact us.

# Perch Cloud Agents: Perch keeps working after you close the laptop

URL: https://www.perchai.app/cloud-agents

Cloud Agents Beta for Pro

> Go live your life. Perch keeps working.

A private cloud workspace for every task. No laptop required.
From the real documentation task above. The 36-second video is time compressed.
Start it anywhereWeb, phone, Slack

## Start it on the train.Review it at your desk.

Perch Terminal runs in any browser and fits a phone. Choose Cloud, pick a repository if the job needs one, and describe it. The thread follows you to whichever screen you open next.
WebPhoneDesktopSlack
Put Perch on your phone
Point your phone’s camera at the code. Perch opens with the steps to add it to your Home Screen. Or go to chat.perchai.app/agents/desktop on your phone.
Opens Perch with the steps to add it to your Home Screen, so it gets its own icon. With Pro, it can also notify you when a run needs you.
Works your reposGitHub

## A real diff. A draft PR. Your review.

Connect GitHub once and pick a repository and branch. Here Perch read the actual repo files, wrote a contributing guide, and checked the diff and Markdown. Its Changes panel published the branch and created a draft PR. Lint and build were not run for this documentation task.
+51 −0 CONTRIBUTING.mddraft PR #5
Brings your toolsMCP, Slack

## Your connections come with it.

Remote MCP servers you connect in Settings work in the cloud too. Connect Slack and you can DM Perch or mention it in a channel; it runs the task in the cloud and answers in the thread.
Settings › Connections
Same agentSame tools, same thread

## The Perch you know.Somewhere else.

Nothing new to learn. It is the agent you already use on Desktop, running on a machine that does not need yours switched on.

**Its own workspace**
Every session gets a private cloud sandbox with its own files and terminal. The work happens there, not on your computer.

**Keeps going without you**
Close the tab, quit the app, put the phone away. The thread is waiting with the result when you come back.

**Live on every screen**
One thread, streaming wherever it is open. Watch from Desktop, check in from your phone.

**Steer it any time**
Send a follow-up in the same thread and it picks up where it left off, with the conversation so far.

## In beta for Pro.

Rolling out account by account. If you see Cloud where you choose where a message runs, it is on for you.
Cloud agents come with the Pro plan while they are in beta.
Of cloud workspace time each billing period. Settings › Usage shows what you have used.
Model usage counts toward your plan’s normal limits, like any other chat.

## Hand it the job. Walk away.

Open Perch Terminal on the web, choose Cloud, and send the task.

# Perch Remote Control: run Perch on your computer from anywhere

URL: https://www.perchai.app/remote-control

Remote Control Beta for Pro

> Your computer, from anywhere.

Send it from your phone. It runs at home, on your files.

## Three steps.Then leave the desk.

Remote control starts on the computer you want to reach. After that, any browser will do.

**Switch it on**

**Send from anywhere**

**It runs at home**
Auto, by defaultWeb and phone

## It goes to your computer when it can.

Leave the menu on Auto and a message runs on your computer while it is awake with Perch open, and in the cloud otherwise. The pill always says where the next message will go, so nothing moves without you seeing it.
AutoYour computersCloud
Put Perch on your phone
Point your phone’s camera at the code. Perch opens with the steps to add it to your Home Screen. Or go to chat.perchai.app/agents/desktop on your phone.
Opens Perch with the steps to add it to your Home Screen, so it gets its own icon. With Pro, it can also notify you when a run needs you.
What stays putYour files, your machine

## Nothing moves to the cloud.The messages do.

Files are read and commands run on your computer, the same as when you are sitting at it. Only the conversation travels.

**Outbound only**
Perch Desktop opens the connection itself. Your computer accepts no inbound connections and opens no ports.

**Approvals come to you**
Anything that needs a yes waits for you, on the web or your phone, before it runs on your computer.

**Off means off**
Switch Remote control off in Desktop, or remove the computer from the web menu, and it stops taking messages.

## Two places to run.

Pick per message. Same agent, same thread, either way.

**Your computer**
Remote control. Best when the job needs what only lives on your machine.
- Your local folders, files, and apps
- Needs the computer awake with Perch Desktop open
- Never counts toward cloud workspace hours

**The cloud**
Cloud agents. Best when the laptop is shut.
- A fresh private workspace for each session
- Your GitHub repositories and connected tools
- Keeps going with every device closed

## Leave the desk. Keep the desk.

In beta for Pro. Turn it on in Perch Desktop, then pick up from any browser.

# Flock: multi-agent AI that checks its own work

URL: https://www.perchai.app/flock

Flock · Perch's most powerful mode

> A team of AI minds that checks its own work.

Give Perch a hard task and it plans a custom team of agents, runs them together, and has a verifier catch and fix mistakes before it ever answers you. Many minds, one flock.
Why a team

## What one model can't do alone.

One model
Gives you one confident answer.
There is no second pair of eyes. If it is wrong, it is wrong with conviction, and you are the one who finds out later.
A flock
Plans a team, runs it, and checks the result.
An independent verifier attacks the work, catches its own team's mistakes, and revises before the answer reaches you. You get a checked result, not a guess.
A run, in the open

## Watch the team catch its own mistake.

Every worker gets a role and a callsign. You see the team form, run in phases, and finish, and you see the verifier flag a failing test, trigger a revision, and recheck to green before the result is ever handed to you.
How a flock runs

## Perch plans the team

Given a hard task, Perch designs a team for it, from two to ten workers with specific roles such as Source Scout, Patch Worker, or Citation Checker. The plan is built for your task, not a fixed template.

## The team runs together

Workers run in phases, and in parallel where their work allows. Each one has its own focused context and a bounded objective, so a large task moves in pieces instead of one overloaded request.

## The work checks itself

Verifier workers review what the team produced. When they find unsupported claims or gaps, the draft is revised once and rechecked before it reaches you. The verdict travels with the result.
The critic

## A reviewer whose only job is to find what's wrong.

A flock can include verifier workers whose sole purpose is to attack the result: unsupported claims, missing citations, failing tests, contradictions. They run with their own isolated context, so they check the work instead of defending it. When they find something, the draft is revised once and rechecked before you see it, and nothing unverified slips through quietly.
When it matters, you can even put the critic on a different model than the workers, so a blind spot in one model does not pass unchecked by another.
What you can hand it

## Built for the work one pass can't finish.

Review a branch
Hunt for regressions across the diff and verify the tests still pass before you merge.
Map a repository
Trace a large codebase and surface its top architectural risks, with the files behind each one.
Audit a folder
Reconcile invoices and payments, with duplicates flagged and every finding tied to a record.
Draft with citations
Produce a memo where every claim is checked against the source the team actually read.
Bounded on purpose

## Power you can trust to stay in its lane.

Bounded
Two to ten workers, with hard time and tool-call caps on every run.
No recursion
Workers cannot spawn their own agents. Orchestration tools are stripped.
Honest
A partial result is reported as partial, never dressed up as finished.
Yours to stop
Cancel any run mid-flight, on the desktop or in the CLI.

## Run a flock.

In Perch Terminal, start any task with /flock followed by what you want done.
```
/flock review this branch for regressions and verify the tests
```
A flock run takes longer than a normal turn because a whole team is working, and a verifier reviews the result before you see it.