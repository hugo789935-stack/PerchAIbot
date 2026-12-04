# OpenCode Official Documentation (https://opencode.ai/docs/)



---
## Page: https://opencode.ai/docs/index.md

# Intro

OpenCode is an open source coding agent. It’s available as a terminal-based interface, desktop app, or web app.


## CLI

<CodeTabs
  id="install"
  label="Install method"
  tabs={[
    { label: "curl", code: "curl -fsSL https://opencode.ai/v2/install | bash" },
    { label: "homebrew", code: "brew install anomalyco/tap/opencode-v2" },
    { label: "npm", code: "npm install -g @opencode/cli" },
    { label: "bun", code: "bun install -g --trust @opencode/cli" },
    { label: "pnpm", code: "pnpm add -g --allow-build=@opencode/cli @opencode/cli" },
    { label: "yarn", code: "yarn global add @opencode/cli" },
    { label: "vite+", code: "vp install -g @opencode/cli" },
    { label: "aur", code: "paru -S opencode-beta" },
    { label: "mise", code: "mise use -g opencode" },
  ]}
/>

The npm package uses a postinstall script to select the native `opencode` binary for your platform. The Bun and pnpm commands
explicitly allow the required script; Vite+ requires no additional flag. The mise command requires mise 2026.10.9 or later;
older versions install OpenCode 1.

Windows package managers are not supported.


Download a standalone CLI binary for your platform.

- **macOS:** [Apple silicon](https://opencode.ai/update/api/latest/cli/opencode/opencode-darwin-arm64.zip) · [Intel](https://opencode.ai/update/api/latest/cli/opencode/opencode-darwin-x64.zip) · [Intel (baseline)](https://opencode.ai/update/api/latest/cli/opencode/opencode-darwin-x64-baseline.zip)
- **Windows:** [ARM64](https://opencode.ai/update/api/latest/cli/opencode/opencode-windows-arm64.zip) · [x64](https://opencode.ai/update/api/latest/cli/opencode/opencode-windows-x64.zip) · [x64 (baseline)](https://opencode.ai/update/api/latest/cli/opencode/opencode-windows-x64-baseline.zip)
- **Linux (glibc):** [ARM64](https://opencode.ai/update/api/latest/cli/opencode/opencode-linux-arm64.tar.gz) · [x64](https://opencode.ai/update/api/latest/cli/opencode/opencode-linux-x64.tar.gz) · [x64 (baseline)](https://opencode.ai/update/api/latest/cli/opencode/opencode-linux-x64-baseline.tar.gz)
- **Linux (musl):** [ARM64](https://opencode.ai/update/api/latest/cli/opencode/opencode-linux-arm64-musl.tar.gz) · [x64](https://opencode.ai/update/api/latest/cli/opencode/opencode-linux-x64-musl.tar.gz) · [x64 (baseline)](https://opencode.ai/update/api/latest/cli/opencode/opencode-linux-x64-baseline-musl.tar.gz)

## Desktop

Download the latest OpenCode Desktop build for your platform.

- **macOS:** [Apple silicon](https://opencode.ai/update/api/latest/desktop/opencode/opencode-desktop-mac-arm64.dmg) · [Intel](https://opencode.ai/update/api/latest/desktop/opencode/opencode-desktop-mac-x64.dmg)
- **Windows:** [x64](https://opencode.ai/update/api/latest/desktop/opencode/opencode-desktop-win-x64.exe) · [ARM64](https://opencode.ai/update/api/latest/desktop/opencode/opencode-desktop-win-arm64.exe)
- **Linux (.deb):** [x64](https://opencode.ai/update/api/latest/desktop/opencode/opencode-desktop-linux-amd64.deb) · [ARM64](https://opencode.ai/update/api/latest/desktop/opencode/opencode-desktop-linux-arm64.deb)
- **Linux (.rpm):** [x64](https://opencode.ai/update/api/latest/desktop/opencode/opencode-desktop-linux-x86_64.rpm) · [ARM64](https://opencode.ai/update/api/latest/desktop/opencode/opencode-desktop-linux-aarch64.rpm)
- **Linux (AppImage):** [x64](https://opencode.ai/update/api/latest/desktop/opencode/opencode-desktop-linux-x86_64.AppImage) · [ARM64](https://opencode.ai/update/api/latest/desktop/opencode/opencode-desktop-linux-arm64.AppImage)


## Web

Access the OpenCode web interface with the `opencode pair` command.

```bash
$ opencode pair

  Open a link to connect. Links work once and expire in 5 minutes.

  http://127.0.0.1:49374/auth/connect/...
```

## Docker

Docker images use versioned tags, for example `ghcr.io/anomalyco/opencode:2.0.0`.

---

## Connect

OpenCode has built-in support for many LLM providers. You can connect to them
directly [in the TUI](/cli/providers) with `/connect`.

See [Providers](/providers) to configure custom providers.

If you'd like easy access to the best coding models, you can try out
[OpenCode Console](/console).

You can also try [OpenCode Go](/console/go), a $10/month subscription
plan that grants you access to the best coding models.

---

## Customize

Make OpenCode your own by editing the [OpenCode config](/config), [loading plugins](/plugins), [connecting MCP
servers](/mcp-servers), or [creating commands](/commands). For terminal interface themes and keybindings, see [CLI
settings](/cli/config).

---

## Learn

If you are interested in an in-depth course on OpenCode, Boot.dev has created an excellent [AI Coding with
OpenCode](https://www.boot.dev/courses/learn-ai-coding) course in consultation with our team. All the information in the course is
free to read and watch, though some interactive features may require payment.


---
## Page: https://opencode.ai/docs/console/go.md

# Go

OpenCode Go gives you reliable access to popular open coding models, with three monthly plans:

| Plan         | Price                | Included usage                                                             |
| ------------ | -------------------- | -------------------------------------------------------------------------- |
| **Go**       | **$10/month**        | Lower-cost access to the models below                                      |
| **Go Plus**  | **$40/month**        | Higher usage limits across the models below                                |
| **Go Teams** | **$20/member/month** | Every member gets their own limits, $5/month higher than Go on every model |

Go works like any other provider in OpenCode. You subscribe to OpenCode Go and get your API key. It's **completely optional** and you don't need it to use OpenCode.

The service is designed primarily for international users and provides stable global access.

## How it works

1. Sign in to the [OpenCode Console](https://opencode.ai/console), subscribe to Go, Go Plus, or Go Teams, add your billing details, and copy your API key.
2. Run `/connect` in the TUI, select **OpenCode Go**, and paste your API key.

   ```text
   /connect
   ```

3. Run `/models` to select a model available through Go.

   ```text
   /models
   ```

<Callout>
  Go and Go Plus are for workspaces with a single member, such as the **Personal** workspace created when you sign up.
  Either can upgrade to Go Teams at any time, with the unused part of the month's allowance credited. Go Teams covers
  every member of a workspace with several members, at $20 per member per month. A member who joins mid-period is
  charged $20 and gets a full monthly allowance. Service accounts are not covered by Go Teams.
</Callout>

The current list of models includes:

- **Grok 4.7**
- **GLM-5.3-Flash**
- **GLM-5.3**
- **GLM-5.2**
- **GPT 6 Luna**
- **GPT 5.6 Luna**
- **Claude Haiku 5.5**
- **Gemini 4 Argon**
- **Kimi K3.1 Pro**
- **Kimi K3**
- **Kimi K2.7 Code**
- **LongCat-2.0**
- **Step 5 Preview**
- **Beam Free** (limited time, limited regions)
- **Iceman Contributor Free** (limited time)
- **LongCat 2.5 Free** (limited time)
- **MiMo-V2.6-Flash**
- **MiMo-V2.6-Pro**
- **MiMo-V2.5**
- **MiMo-V2.5-Pro**
- **MiniMax M3.1 Flash**
- **MiniMax M3**
- **Muse Spark 1.3 Contributor** ([limited regions](https://ai.developer.meta.com/legal/geographic-use-policy))
- **Muse Spark 1.2 Contributor** ([limited regions](https://ai.developer.meta.com/legal/geographic-use-policy))
- **Qwen3.8 Max**
- **Qwen3.8 Flash**
- **Qwen3.7 Plus**
- **DeepSeek V4.1 Flash**
- **DeepSeek V4 Pro**
- **Hy4**
- **Hy4 preview**
- **Hy3**

The list of models may change as we test and add new ones.

### Enable restricted models

Workspace privacy settings apply to Go. By default, paid endpoints that train on request data are blocked, and
allowed regions are **Europe & United States**. Workspaces without saved privacy settings also allow **Global**
for requests from China.

In **Settings › Privacy**, an owner or admin can enable:

- **DeepSeek V4.1 Flash and V4 Pro:** select **Global** under **Regions**.
- **LongCat 2.5 Free:** select **Global** under **Regions**.
- **Muse Spark 1.3 Contributor and Muse Spark 1.2 Contributor:** turn on **Allow paid endpoints that train on request data**.

See [Privacy](#privacy) for each model's training and retention terms.

## Pay with credit

Owners and admins can pay for Go, including renewals and upgrades, from the workspace's credit. Choose **Credit** as
the payment method when you subscribe, or later in **Manage subscription**. This is separate from
[Extra Usage](#usage-beyond-limits), which pays for usage past your limits.

- The full price comes from your credit balance. If the balance is short, you can add credit first.
- Renewals take the price from your credit when the period ends. If there isn't enough, Go stays active while the
  renewal retries 1, 3, and 7 days after the period ends, and again as soon as enough credit is added. If the last
  retry fails, Go ends.
- Workspaces on [invoiced billing](/console/billing#invoiced-billing) can't pay for Go with credit.
- A refund of a Go payment made with credit goes back to your credit and ends that Go period.

## Where can I use it?

OpenCode Go is designed for [OpenCode](https://opencode.ai) and other coding agents
that produce similar types of requests. Traffic is monitored for abuse that
degrades the experience for other users.

Your client should:

1. Send typical coding agent traffic
2. Identify itself with its own user agent, such as `my-coding-agent/1.0`, rather
   than a generic SDK or HTTP-library name.
3. Send a stable session ID in `x-opencode-session` for each conversation so we can optimize routing and
   prompt caching.

See [Harnesses](/console/harnesses) to set up Go in Claude Code, Codex, Hermes, Pi, and Raycast.

### Validated clients

Besides OpenCode, the following clients have been validated to work properly
with OpenCode Go, although we do not guarantee that they will continue to work in the future.

| Client            | Session support                                                                                                                                                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Hermes**        | Update to **v0.21.6 or later**, which sends the header on main and auxiliary OpenCode requests ([PR #101864](https://github.com/NousResearch/hermes-agent/pull/101864)).                                                                    |
| **Claude Code**   | Go recognizes its native session header. No custom-header wrapper is needed.                                                                                                                                                                |
| **Codex**         | Go recognizes its native session header. Some versions and proxy setups still omit it; preserve the session header when forwarding requests.                                                                                                |
| **ZCode**         | Go recognizes its native session header. Our [request for `x-opencode-session`](https://github.com/zai-org/feedback/issues/492) remains open, but it is no longer necessary to send that specific header.                                   |
| **Pi**            | Current builds send session information for OpenCode. Update older installations.                                                                                                                                                           |
| **jcode**         | Update to **v0.81.6 or later**, which includes the [session-header fix](https://github.com/1jehuang/jcode/issues/1167).                                                                                                                     |
| **Kilo Code CLI** | Builds containing [PR #13752](https://github.com/Kilo-Org/kilocode/pull/13752) restore OpenCode session headers. This fix covers the CLI, not the VS Code extension. See [issue #13723](https://github.com/Kilo-Org/kilocode/issues/13723). |

### Known problematic clients

These clients have missing or incomplete session support in the versions we
investigated. The linked reports track fixes and workarounds.

| Client                  | Status and tracking                                                                                                                                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **DeepSeek Harness**    | Session information arrives on some model paths, but is missing on others. We recognize its native header; the remaining work is to send it across all adapters. [Discussion #5495](https://github.com/deepseek-ai/deepseek-harness/discussions/5495). |
| **GitHub Copilot Chat** | Automatic session-header support is requested in [VS Code issue #334186](https://github.com/microsoft/vscode/issues/334186).                                                                                                                           |
| **Kimi Code**           | The session-header request in [issue #3506](https://github.com/MoonshotAI/kimi-code/issues/3506) was closed as not planned.                                                                                                                            |
| **MiMo Code**           | [Issue #2317](https://github.com/XiaomiMiMo/MiMo-Code/issues/2317) is closed, and [PR #2327](https://github.com/XiaomiMiMo/MiMo-Code/pull/2327) was closed without merging.                                                                            |

## Usage limits

Usage limits are defined as monthly dollar amounts. The table below shows the
monthly limit for each plan and the token costs for each model. Token pricing is
the same for Go, Go Plus, and Go Teams.

Each model has the following usage limits: 5-hour — 20% of the monthly limit;
weekly — 50%; and monthly — 100%.

Each model's monthly limit below determines how its usage counts toward those allowances. Each response reports how
much the request counted, as [`opencode.allowance`](/console/api/inference#cost).

Token prices are per 1M tokens.

<PlanTabs id="go-pricing" label="Go plan" syncKey="go-plan">
  <div slot="go">

    | Model                            | Input           | Output            | Cached Read     | Cached Write | Monthly limit                                  |
    | -------------------------------- | --------------- | ----------------- | --------------- | ------------ | ---------------------------------------------- |
    | GLM-5.3-Flash                    | $0.15           | $0.50             | $0.03           | -            | **$60**                                        |
    | GLM-5.3                          | $1.40           | $4.40             | $0.26           | -            | **$15**                                        |
    | GLM-5.2                          | $1.40           | $4.40             | $0.26           | -            | **$60**                                        |
    | Kimi K3.1 Pro                    | $2.00           | $10.00            | $0.20           | $2.00        | **$15**                                        |
    | Kimi K3                          | $3.00           | $15.00            | $0.30           | $3.00        | **$15**                                        |
    | Kimi K2.7 Code                   | $0.95           | $4.00             | $0.19           | -            | **$60**                                        |
    | LongCat-2.0                      | $0.30           | $1.20             | $0.006          | -            | **$60**                                        |
    | Step 5 Preview                   | $1.00           | $2.70             | $0.10           | -            | **$15**                                        |
    | Beam Free                        | Free            | Free              | Free            | -            | **Unlimited**<br /><small>limited time</small> |
    | Iceman Contributor Free          | Free            | Free              | Free            | -            | **Unlimited**<br /><small>limited time</small> |
    | LongCat 2.5 Free                 | Free            | Free              | Free            | -            | **Unlimited**<br /><small>limited time</small> |
    | MiMo-V2.6-Flash                  | $0.14           | $0.28             | $0.0028         | -            | **$60**                                        |
    | MiMo-V2.6-Pro                    | $0.435          | $0.87             | $0.003625       | -            | **$15**                                        |
    | MiMo-V2.5                        | $0.14           | $0.28             | $0.0028         | -            | **$60**                                        |
    | MiMo-V2.5-Pro                    | $0.435          | $0.87             | $0.003625       | -            | **$15**                                        |
    | MiniMax M3.1 Flash               | $0.15           | $0.60             | $0.015          | -            | **$20**                                        |
    | MiniMax M3 (≤ 512K tokens)       | $0.30           | $1.20             | $0.06           | -            | **$60**                                        |
    | MiniMax M3 (> 512K tokens)       | $0.60           | $2.40             | $0.12           | -            | **$60**                                        |
    | Muse Spark 1.3 Contributor       | $0.10           | $0.20             | $0.002          | -            | **$60**                                        |
    | Muse Spark 1.2 Contributor       | $0.10           | $0.20             | $0.002          | -            | **$60**                                        |
    | Qwen3.8 Max                      | $2.00           | $6.00             | $0.25           | $2.50        | **$15**                                        |
    | Qwen3.8 Flash                    | $0.15           | $0.47             | $0.016          | $0.20        | **$30**                                        |
    | Qwen3.7 Plus (≤ 256K tokens)     | $0.40           | $1.60             | $0.04           | $0.50        | **$60**                                        |
    | Qwen3.7 Plus (> 256K tokens)     | $1.20           | $4.80             | $0.12           | $1.50        | **$60**                                        |
    | DeepSeek V4.1 Flash (Off-Peak)   | $0.15           | $0.60             | $0.003          | -            | **$100**                                       |
    | DeepSeek V4.1 Flash (Peak)       | $0.30           | $1.20             | $0.006          | -            | **$100**                                       |
    | DeepSeek V4 Pro (Off-Peak)       | $0.66           | $1.98             | $0.022          | -            | **$15**                                        |
    | DeepSeek V4 Pro (Peak)           | $1.32           | $3.96             | $0.044          | -            | **$15**                                        |
    | Hy4                              | $0.834          | $2.501            | $0.042          | -            | **$60**                                        |
    | Hy4 preview                      | $0.834          | $2.501            | $0.042          | -            | **$30**                                        |
    | Hy3                              | $0.14           | $0.58             | $0.035          | -            | **$60**                                        |
    | Grok 4.7 (≤ 200K tokens)         | $2.00           | $6.00             | $0.50           | -            | **$15**                                        |
    | Grok 4.7 (> 200K tokens)         | $4.00           | $12.00            | $1.00           | -            | **$15**                                        |
    | GPT 6 Luna (≤ 272K tokens)       | $0.10           | $0.50             | $0.01           | $0.125       | **$15**                                        |
    | GPT 6 Luna (> 272K tokens)       | $0.20           | $0.75             | $0.02           | $0.25        | **$15**                                        |
    | GPT 5.6 Luna (≤ 272K tokens)     | $0.20           | $1.20             | $0.02           | $0.25        | **$15**                                        |
    | GPT 5.6 Luna (> 272K tokens)     | $0.40           | $1.80             | $0.04           | $0.50        | **$15**                                        |
    | Claude Haiku 5.5 (≤ 100K tokens) | $0.10           | $0.50             | $0.01           | $0.125       | **$15**                                        |
    | Claude Haiku 5.5 (> 100K tokens) | $0.50           | $2.50             | $0.05           | $0.625       | **$15**                                        |
    | Gemini 4 Argon (50% off)         | ~~$4.00~~ $2.00 | ~~$20.00~~ $10.00 | ~~$0.20~~ $0.10 | -            | **$30**                                        |

  </div>
  <div slot="go-plus">

    | Model                            | Input           | Output            | Cached Read     | Cached Write | Monthly limit                                  |
    | -------------------------------- | --------------- | ----------------- | --------------- | ------------ | ---------------------------------------------- |
    | GLM-5.3-Flash                    | $0.15           | $0.50             | $0.03           | -            | **$180**                                       |
    | GLM-5.3                          | $1.40           | $4.40             | $0.26           | -            | **$120**                                       |
    | GLM-5.2                          | $1.40           | $4.40             | $0.26           | -            | **$180**                                       |
    | Kimi K3.1 Pro                    | $2.00           | $10.00            | $0.20           | $2.00        | **$60**                                        |
    | Kimi K3                          | $3.00           | $15.00            | $0.30           | $3.00        | **$60**                                        |
    | Kimi K2.7 Code                   | $0.95           | $4.00             | $0.19           | -            | **$180**                                       |
    | LongCat-2.0                      | $0.30           | $1.20             | $0.006          | -            | **$240**                                       |
    | Step 5 Preview                   | $1.00           | $2.70             | $0.10           | -            | **$60**                                        |
    | Beam Free                        | Free            | Free              | Free            | -            | **Unlimited**<br /><small>limited time</small> |
    | Iceman Contributor Free          | Free            | Free              | Free            | -            | **Unlimited**<br /><small>limited time</small> |
    | LongCat 2.5 Free                 | Free            | Free              | Free            | -            | **Unlimited**<br /><small>limited time</small> |
    | MiMo-V2.6-Flash                  | $0.14           | $0.28             | $0.0028         | -            | **$120**                                       |
    | MiMo-V2.6-Pro                    | $0.435          | $0.87             | $0.003625       | -            | **$60**                                        |
    | MiMo-V2.5                        | $0.14           | $0.28             | $0.0028         | -            | **$120**                                       |
    | MiMo-V2.5-Pro                    | $0.435          | $0.87             | $0.003625       | -            | **$60**                                        |
    | MiniMax M3.1 Flash               | $0.15           | $0.60             | $0.015          | -            | **$80**                                        |
    | MiniMax M3 (≤ 512K tokens)       | $0.30           | $1.20             | $0.06           | -            | **$180**                                       |
    | MiniMax M3 (> 512K tokens)       | $0.60           | $2.40             | $0.12           | -            | **$180**                                       |
    | Muse Spark 1.3 Contributor       | $0.10           | $0.20             | $0.002          | -            | **$120**                                       |
    | Muse Spark 1.2 Contributor       | $0.10           | $0.20             | $0.002          | -            | **$120**                                       |
    | Qwen3.8 Max                      | $2.00           | $6.00             | $0.25           | $2.50        | **$60**                                        |
    | Qwen3.8 Flash                    | $0.15           | $0.47             | $0.016          | $0.20        | **$90**                                        |
    | Qwen3.7 Plus (≤ 256K tokens)     | $0.40           | $1.60             | $0.04           | $0.50        | **$180**                                       |
    | Qwen3.7 Plus (> 256K tokens)     | $1.20           | $4.80             | $0.12           | $1.50        | **$180**                                       |
    | DeepSeek V4.1 Flash (Off-Peak)   | $0.15           | $0.60             | $0.003          | -            | **$200**                                       |
    | DeepSeek V4.1 Flash (Peak)       | $0.30           | $1.20             | $0.006          | -            | **$200**                                       |
    | DeepSeek V4 Pro (Off-Peak)       | $0.66           | $1.98             | $0.022          | -            | **$60**                                        |
    | DeepSeek V4 Pro (Peak)           | $1.32           | $3.96             | $0.044          | -            | **$60**                                        |
    | Hy4                              | $0.834          | $2.501            | $0.042          | -            | **$240**                                       |
    | Hy4 preview                      | $0.834          | $2.501            | $0.042          | -            | **$120**                                       |
    | Hy3                              | $0.14           | $0.58             | $0.035          | -            | **$240**                                       |
    | Grok 4.7 (≤ 200K tokens)         | $2.00           | $6.00             | $0.50           | -            | **$60**                                        |
    | Grok 4.7 (> 200K tokens)         | $4.00           | $12.00            | $1.00           | -            | **$60**                                        |
    | GPT 6 Luna (≤ 272K tokens)       | $0.10           | $0.50             | $0.01           | $0.125       | **$60**                                        |
    | GPT 6 Luna (> 272K tokens)       | $0.20           | $0.75             | $0.02           | $0.25        | **$60**                                        |
    | GPT 5.6 Luna (≤ 272K tokens)     | $0.20           | $1.20             | $0.02           | $0.25        | **$60**                                        |
    | GPT 5.6 Luna (> 272K tokens)     | $0.40           | $1.80             | $0.04           | $0.50        | **$60**                                        |
    | Claude Haiku 5.5 (≤ 100K tokens) | $0.10           | $0.50             | $0.01           | $0.125       | **$60**                                        |
    | Claude Haiku 5.5 (> 100K tokens) | $0.50           | $2.50             | $0.05           | $0.625       | **$60**                                        |
    | Gemini 4 Argon (50% off)         | ~~$4.00~~ $2.00 | ~~$20.00~~ $10.00 | ~~$0.20~~ $0.10 | -            | **$120**                                       |

  </div>
  <div slot="go-teams">

    | Model                            | Input           | Output            | Cached Read     | Cached Write | Monthly limit                                  |
    | -------------------------------- | --------------- | ----------------- | --------------- | ------------ | ---------------------------------------------- |
    | GLM-5.3-Flash                    | $0.15           | $0.50             | $0.03           | -            | **$65**                                        |
    | GLM-5.3                          | $1.40           | $4.40             | $0.26           | -            | **$20**                                        |
    | GLM-5.2                          | $1.40           | $4.40             | $0.26           | -            | **$65**                                        |
    | Kimi K3.1 Pro                    | $2.00           | $10.00            | $0.20           | $2.00        | **$20**                                        |
    | Kimi K3                          | $3.00           | $15.00            | $0.30           | $3.00        | **$20**                                        |
    | Kimi K2.7 Code                   | $0.95           | $4.00             | $0.19           | -            | **$65**                                        |
    | LongCat-2.0                      | $0.30           | $1.20             | $0.006          | -            | **$65**                                        |
    | Step 5 Preview                   | $1.00           | $2.70             | $0.10           | -            | **$20**                                        |
    | Beam Free                        | Free            | Free              | Free            | -            | **Unlimited**<br /><small>limited time</small> |
    | Iceman Contributor Free          | Free            | Free              | Free            | -            | **Unlimited**<br /><small>limited time</small> |
    | LongCat 2.5 Free                 | Free            | Free              | Free            | -            | **Unlimited**<br /><small>limited time</small> |
    | MiMo-V2.6-Flash                  | $0.14           | $0.28             | $0.0028         | -            | **$65**                                        |
    | MiMo-V2.6-Pro                    | $0.435          | $0.87             | $0.003625       | -            | **$20**                                        |
    | MiMo-V2.5                        | $0.14           | $0.28             | $0.0028         | -            | **$65**                                        |
    | MiMo-V2.5-Pro                    | $0.435          | $0.87             | $0.003625       | -            | **$20**                                        |
    | MiniMax M3.1 Flash               | $0.15           | $0.60             | $0.015          | -            | **$25**                                        |
    | MiniMax M3 (≤ 512K tokens)       | $0.30           | $1.20             | $0.06           | -            | **$65**                                        |
    | MiniMax M3 (> 512K tokens)       | $0.60           | $2.40             | $0.12           | -            | **$65**                                        |
    | Muse Spark 1.3 Contributor       | $0.10           | $0.20             | $0.002          | -            | **$65**                                        |
    | Muse Spark 1.2 Contributor       | $0.10           | $0.20             | $0.002          | -            | **$65**                                        |
    | Qwen3.8 Max                      | $2.00           | $6.00             | $0.25           | $2.50        | **$20**                                        |
    | Qwen3.8 Flash                    | $0.15           | $0.47             | $0.016          | $0.20        | **$35**                                        |
    | Qwen3.7 Plus (≤ 256K tokens)     | $0.40           | $1.60             | $0.04           | $0.50        | **$65**                                        |
    | Qwen3.7 Plus (> 256K tokens)     | $1.20           | $4.80             | $0.12           | $1.50        | **$65**                                        |
    | DeepSeek V4.1 Flash (Off-Peak)   | $0.15           | $0.60             | $0.003          | -            | **$105**                                       |
    | DeepSeek V4.1 Flash (Peak)       | $0.30           | $1.20             | $0.006          | -            | **$105**                                       |
    | DeepSeek V4 Pro (Off-Peak)       | $0.66           | $1.98             | $0.022          | -            | **$20**                                        |
    | DeepSeek V4 Pro (Peak)           | $1.32           | $3.96             | $0.044          | -            | **$20**                                        |
    | Hy4                              | $0.834          | $2.501            | $0.042          | -            | **$65**                                        |
    | Hy4 preview                      | $0.834          | $2.501            | $0.042          | -            | **$35**                                        |
    | Hy3                              | $0.14           | $0.58             | $0.035          | -            | **$65**                                        |
    | Grok 4.7 (≤ 200K tokens)         | $2.00           | $6.00             | $0.50           | -            | **$20**                                        |
    | Grok 4.7 (> 200K tokens)         | $4.00           | $12.00            | $1.00           | -            | **$20**                                        |
    | GPT 6 Luna (≤ 272K tokens)       | $0.10           | $0.50             | $0.01           | $0.125       | **$20**                                        |
    | GPT 6 Luna (> 272K tokens)       | $0.20           | $0.75             | $0.02           | $0.25        | **$20**                                        |
    | GPT 5.6 Luna (≤ 272K tokens)     | $0.20           | $1.20             | $0.02           | $0.25        | **$20**                                        |
    | GPT 5.6 Luna (> 272K tokens)     | $0.40           | $1.80             | $0.04           | $0.50        | **$20**                                        |
    | Claude Haiku 5.5 (≤ 100K tokens) | $0.10           | $0.50             | $0.01           | $0.125       | **$20**                                        |
    | Claude Haiku 5.5 (> 100K tokens) | $0.50           | $2.50             | $0.05           | $0.625       | **$20**                                        |
    | Gemini 4 Argon (50% off)         | ~~$4.00~~ $2.00 | ~~$20.00~~ $10.00 | ~~$0.20~~ $0.10 | -            | **$35**                                        |

  </div>
</PlanTabs>

**Beam Free:** Free for a limited time. Not available in Angola, Belarus, Cambodia, China (including Hong Kong and Macau), Cuba, the Democratic Republic of the Congo, Equatorial Guinea, Iran, Iraq, Laos, Libya, Nigeria, North Korea, Russia, Syria, Turkmenistan, Uzbekistan, Venezuela, or the Crimea, Donetsk, and Luhansk regions of Ukraine.

**Iceman Contributor Free:** Free for a limited time.

**LongCat 2.5 Free:** Free for a limited time.

**Gemini 4 Argon:** The 50% discount applies through November 30, 2026.

**DeepSeek V4.1 Flash / V4 Pro:** Peak hours are 01:00-04:00 and 06:00-10:00 UTC, Monday through Friday; all other hours, including weekends, are Off-Peak. [Learn more](https://api-docs.deepseek.com/quick_start/pricing/).

### Estimated requests

The tables below estimate request counts based on typical Go usage patterns. Go
Plus and Go Teams estimates scale with each model's higher usage limit.

<PlanTabs id="go-requests" label="Go plan" syncKey="go-plan">
  <div slot="go">

    | Model                      | Requests per 5 hours | Requests per week | Requests per month |
    | -------------------------- | -------------------- | ----------------- | ------------------ |
    | GLM-5.3-Flash              | 6,320                | 15,790            | 31,580             |
    | GLM-5.3                    | 220                  | 540               | 1,080              |
    | GLM-5.2                    | 880                  | 2,150             | 4,300              |
    | Kimi K3.1 Pro              | 147                  | 368               | 735                |
    | Kimi K3                    | 110                  | 250               | 490                |
    | Kimi K2.7 Code             | 1,350                | 3,380             | 6,750              |
    | LongCat-2.0                | 11,400               | 28,600            | 57,200             |
    | Step 5 Preview             | 430                  | 1,070             | 2,130              |
    | Beam Free                  | Unlimited            | Unlimited         | Unlimited          |
    | Iceman Contributor Free    | Unlimited            | Unlimited         | Unlimited          |
    | LongCat 2.5 Free           | Unlimited            | Unlimited         | Unlimited          |
    | MiMo-V2.6-Flash            | 30,100               | 75,200            | 150,400            |
    | MiMo-V2.6-Pro              | 3,250                | 8,150             | 16,300             |
    | MiMo-V2.5                  | 30,100               | 75,200            | 150,400            |
    | MiMo-V2.5-Pro              | 3,250                | 8,150             | 16,300             |
    | MiniMax M3.1 Flash         | 3,880                | 9,690             | 19,380             |
    | MiniMax M3                 | 3,200                | 8,000             | 16,000             |
    | Muse Spark 1.3 Contributor | 45,300               | 113,300           | 226,600            |
    | Muse Spark 1.2 Contributor | 45,300               | 113,300           | 226,600            |
    | Qwen3.8 Max                | 160                  | 400               | 810                |
    | Qwen3.8 Flash              | 5,400                | 13,500            | 27,000             |
    | Qwen3.7 Plus               | 4,300                | 10,800            | 21,600             |
    | DeepSeek V4.1 Flash        | 43,330               | 108,330           | 216,670            |
    | DeepSeek V4 Pro            | 1,050                | 2,600             | 5,200              |
    | Hy4                        | 2,710                | 6,770             | 13,500             |
    | Hy4 preview                | 1,350                | 3,380             | 6,770              |
    | Hy3                        | 4,300                | 10,750            | 21,500             |
    | Grok 4.7                   | 169                  | 423               | 845                |
    | GPT 6 Luna                 | 4,230                | 10,560            | 21,130             |
    | GPT 5.6 Luna               | 2,050                | 5,100             | 10,250             |
    | Claude Haiku 5.5           | 3,850                | 9,620             | 19,230             |
    | Gemini 4 Argon             | 440                  | 1,080             | 2,120              |

  </div>
  <div slot="go-plus">

    | Model                      | Requests per 5 hours | Requests per week | Requests per month |
    | -------------------------- | -------------------- | ----------------- | ------------------ |
    | GLM-5.3-Flash              | 18,960               | 47,370            | 94,740             |
    | GLM-5.3                    | 1,760                | 4,320             | 8,640              |
    | GLM-5.2                    | 2,640                | 6,450             | 12,900             |
    | Kimi K3.1 Pro              | 588                  | 1,471             | 2,941              |
    | Kimi K3                    | 440                  | 1,000             | 1,960              |
    | Kimi K2.7 Code             | 4,050                | 10,140            | 20,250             |
    | LongCat-2.0                | 45,600               | 114,400           | 228,800            |
    | Step 5 Preview             | 1,720                | 4,280             | 8,520              |
    | Beam Free                  | Unlimited            | Unlimited         | Unlimited          |
    | Iceman Contributor Free    | Unlimited            | Unlimited         | Unlimited          |
    | LongCat 2.5 Free           | Unlimited            | Unlimited         | Unlimited          |
    | MiMo-V2.6-Flash            | 60,200               | 150,400           | 300,800            |
    | MiMo-V2.6-Pro              | 13,000               | 32,600            | 65,200             |
    | MiMo-V2.5                  | 60,200               | 150,400           | 300,800            |
    | MiMo-V2.5-Pro              | 13,000               | 32,600            | 65,200             |
    | MiniMax M3.1 Flash         | 15,500               | 38,760            | 77,520             |
    | MiniMax M3                 | 9,600                | 24,000            | 48,000             |
    | Muse Spark 1.3 Contributor | 90,600               | 226,600           | 453,200            |
    | Muse Spark 1.2 Contributor | 90,600               | 226,600           | 453,200            |
    | Qwen3.8 Max                | 640                  | 1,600             | 3,240              |
    | Qwen3.8 Flash              | 16,200               | 40,500            | 81,000             |
    | Qwen3.7 Plus               | 12,900               | 32,400            | 64,800             |
    | DeepSeek V4.1 Flash        | 86,670               | 216,670           | 433,330            |
    | DeepSeek V4 Pro            | 4,200                | 10,400            | 20,800             |
    | Hy4                        | 10,840               | 27,080            | 54,000             |
    | Hy4 preview                | 5,400                | 13,520            | 27,080             |
    | Hy3                        | 17,200               | 43,000            | 86,000             |
    | Grok 4.7                   | 676                  | 1,692             | 3,380              |
    | GPT 6 Luna                 | 16,920               | 42,240            | 84,520             |
    | GPT 5.6 Luna               | 8,200                | 20,400            | 41,000             |
    | Claude Haiku 5.5           | 15,380               | 38,460            | 76,920             |
    | Gemini 4 Argon             | 1,760                | 4,320             | 8,480              |

  </div>
  <div slot="go-teams">

    | Model                      | Requests per 5 hours | Requests per week | Requests per month |
    | -------------------------- | -------------------- | ----------------- | ------------------ |
    | GLM-5.3-Flash              | 6,847                | 17,110            | 34,210             |
    | GLM-5.3                    | 293                  | 720               | 1,440              |
    | GLM-5.2                    | 953                  | 2,330             | 4,660              |
    | Kimi K3.1 Pro              | 196                  | 491               | 980                |
    | Kimi K3                    | 147                  | 333               | 653                |
    | Kimi K2.7 Code             | 1,462                | 3,660             | 7,310              |
    | LongCat-2.0                | 12,350               | 30,980            | 61,970             |
    | Step 5 Preview             | 573                  | 1,430             | 2,840              |
    | Beam Free                  | Unlimited            | Unlimited         | Unlimited          |
    | Iceman Contributor Free    | Unlimited            | Unlimited         | Unlimited          |
    | LongCat 2.5 Free           | Unlimited            | Unlimited         | Unlimited          |
    | MiMo-V2.6-Flash            | 32,608               | 81,470            | 162,930            |
    | MiMo-V2.6-Pro              | 4,333                | 10,870            | 21,730             |
    | MiMo-V2.5                  | 32,608               | 81,470            | 162,930            |
    | MiMo-V2.5-Pro              | 4,333                | 10,870            | 21,730             |
    | MiniMax M3.1 Flash         | 4,850                | 12,110            | 24,230             |
    | MiniMax M3                 | 3,467                | 8,670             | 17,330             |
    | Muse Spark 1.3 Contributor | 49,075               | 122,740           | 245,480            |
    | Muse Spark 1.2 Contributor | 49,075               | 122,740           | 245,480            |
    | Qwen3.8 Max                | 213                  | 530               | 1,080              |
    | Qwen3.8 Flash              | 6,300                | 15,750            | 31,500             |
    | Qwen3.7 Plus               | 4,658                | 11,700            | 23,400             |
    | DeepSeek V4.1 Flash        | 45,500               | 113,750           | 227,500            |
    | DeepSeek V4 Pro            | 1,400                | 3,470             | 6,930              |
    | Hy4                        | 2,936                | 7,330             | 14,630             |
    | Hy4 preview                | 1,575                | 3,940             | 7,900              |
    | Hy3                        | 4,658                | 11,650            | 23,290             |
    | Grok 4.7                   | 225                  | 564               | 1,130              |
    | GPT 6 Luna                 | 5,640                | 14,080            | 28,170             |
    | GPT 5.6 Luna               | 2,733                | 6,800             | 13,670             |
    | Claude Haiku 5.5           | 5,133                | 12,830            | 25,640             |
    | Gemini 4 Argon             | 513                  | 1,260             | 2,470              |

  </div>
</PlanTabs>

The estimates use the following token counts per request; actual usage varies.

- Grok 4.7 — 390 input, 32,500 cached, 120 output tokens per request
- GLM-5.3-Flash — 1,000 input, 55,000 cached, 200 output tokens per request
- GLM-5.3/5.2 — 700 input, 52,000 cached, 150 output tokens per request
- GPT 6 Luna — 1,000 input, 50,000 cached, 220 output tokens per request
- GPT 5.6 Luna — 1,000 input, 50,000 cached, 220 output tokens per request
- Claude Haiku 5.5 — 1,100 input, 55,000 cached, 240 output tokens per request
- Kimi K3.1 Pro — 1,050 input, 76,500 cached, 300 output tokens per request
- Kimi K3 — 1,050 input, 76,500 cached, 300 output tokens per request
- Kimi K2.7 Code — 870 input, 55,000 cached, 200 output tokens per request
- LongCat-2.0 — 920 input, 88,900 cached, 200 output tokens per request
- Step 5 Preview — 1,000 input, 55,000 cached, 200 output tokens per request
- DeepSeek V4.1 Flash — 410 input, 71,300 cached, 310 output tokens per request
- DeepSeek V4 Pro — 750 input, 82,000 cached, 290 output tokens per request
- MiniMax M3.1 Flash — 500 input, 49,400 cached, 360 output tokens per request
- MiniMax M3 — 510 input, 56,000 cached, 190 output tokens per request
- Muse Spark 1.3 Contributor — 620 input, 71,400 cached, 300 output tokens per request
- Muse Spark 1.2 Contributor — 620 input, 71,400 cached, 300 output tokens per request
- MiMo-V2.6-Flash — 830 input, 71,500 cached, 295 output tokens per request
- MiMo-V2.6-Pro — 790 input, 86,000 cached, 305 output tokens per request
- MiMo-V2.5 — 830 input, 71,500 cached, 295 output tokens per request
- MiMo-V2.5-Pro — 790 input, 86,000 cached, 305 output tokens per request
- Qwen3.8 Max — 420 input, 66,000 cached, 200 output tokens per request
- Qwen3.8 Flash — 600 input, 58,000 cached, 200 output tokens per request
- Qwen3.7 Plus — 500 input, 57,000 cached, 190 output tokens per request
- Hy4 — 830 input, 71,500 cached, 295 output tokens per request
- Hy4 preview — 830 input, 71,500 cached, 295 output tokens per request
- Hy3 — 830 input, 71,500 cached, 295 output tokens per request

You can track your current usage in the [console](https://opencode.ai/console).

<Callout type="tip">If you reach the usage limit, you can continue using the free models.</Callout>

Usage limits may change as we learn from early usage and feedback.

---

### Usage beyond limits

If you also have credits in your Console balance, you can turn on **Extra Usage** on the
**Go** page. When enabled, Go will fall back to your [pay-as-you-go balance](/console/models#pricing)
after you've reached your usage limits instead of blocking requests.

Go Teams starts with **Extra Usage** on, and you can turn it off or on again on the **Go** page.

### Why some models have lower usage

With Go, the included monthly usage varies by model.

For most models, we make this work through bulk discounts and reserved GPU capacity. We then pass those savings on to you as higher monthly usage.

For some models, we haven't had the opportunity to negotiate a discount or host them at a lower cost, either because the model is new or because their public pricing is already discounted.

For these models, you still get a little more than if you paid the model providers directly; this is why their included monthly usage is lower.

## Endpoints

You can also access Go models through the following API endpoints. Each model is listed with its native API, but every
text model also works through the other APIs, which Console translates. See
[Base URLs](/console/harnesses#base-urls) for the full set.

<div class="docs-table-scroll" role="region" aria-label="Go model endpoints" tabIndex={0}>

| Model                      | Model ID                   | Endpoint                                                               | AI SDK Package              |
| -------------------------- | -------------------------- | ---------------------------------------------------------------------- | --------------------------- |
| Grok 4.7                   | grok-4.7                   | `https://opencode.ai/inference/go/openai/v1/responses`                 | `@ai-sdk/openai`            |
| GPT 6 Luna                 | gpt-6-luna                 | `https://opencode.ai/inference/go/openai/v1/responses`                 | `@ai-sdk/openai`            |
| GPT 5.6 Luna               | gpt-5.6-luna               | `https://opencode.ai/inference/go/openai/v1/responses`                 | `@ai-sdk/openai`            |
| Claude Haiku 5.5           | claude-haiku-5-5           | `https://opencode.ai/inference/go/anthropic/v1/messages`               | `@ai-sdk/anthropic`         |
| Gemini 4 Argon             | gemini-4-argon             | `https://opencode.ai/inference/go/google/v1beta/models/gemini-4-argon` | `@ai-sdk/google`            |
| GLM-5.3-Flash              | glm-5.3-flash              | `https://opencode.ai/inference/go/openai/v1/chat/completions`          | `@ai-sdk/openai-compatible` |
| GLM-5.3                    | glm-5.3                    | `https://opencode.ai/inference/go/openai/v1/chat/completions`          | `@ai-sdk/openai-compatible` |
| GLM-5.2                    | glm-5.2                    | `https://opencode.ai/inference/go/openai/v1/chat/completions`          | `@ai-sdk/openai-compatible` |
| Kimi K3.1 Pro              | kimi-k3.1-pro              | `https://opencode.ai/inference/go/openai/v1/chat/completions`          | `@ai-sdk/openai-compatible` |
| Kimi K3                    | kimi-k3                    | `https://opencode.ai/inference/go/openai/v1/chat/completions`          | `@ai-sdk/openai-compatible` |
| Kimi K2.7 Code             | kimi-k2.7-code             | `https://opencode.ai/inference/go/openai/v1/chat/completions`          | `@ai-sdk/openai-compatible` |
| LongCat-2.0                | longcat-2.0                | `https://opencode.ai/inference/go/openai/v1/chat/completions`          | `@ai-sdk/openai-compatible` |
| DeepSeek V4.1 Flash        | deepseek-v4.1-flash        | `https://opencode.ai/inference/go/openai/v1/chat/completions`          | `@ai-sdk/openai-compatible` |
| DeepSeek V4 Pro            | deepseek-v4-pro            | `https://opencode.ai/inference/go/openai/v1/chat/completions`          | `@ai-sdk/openai-compatible` |
| MiMo-V2.6-Flash            | mimo-v2.6-flash            | `https://opencode.ai/inference/go/openai/v1/chat/completions`          | `@ai-sdk/openai-compatible` |
| MiMo-V2.6-Pro              | mimo-v2.6-pro              | `https://opencode.ai/inference/go/openai/v1/chat/completions`          | `@ai-sdk/openai-compatible` |
| MiMo-V2.5                  | mimo-v2.5                  | `https://opencode.ai/inference/go/openai/v1/chat/completions`          | `@ai-sdk/openai-compatible` |
| MiMo-V2.5-Pro              | mimo-v2.5-pro              | `https://opencode.ai/inference/go/openai/v1/chat/completions`          | `@ai-sdk/openai-compatible` |
| MiniMax M3.1 Flash         | minimax-m3.1-flash         | `https://opencode.ai/inference/go/openai/v1/chat/completions`          | `@ai-sdk/openai-compatible` |
| MiniMax M3                 | minimax-m3                 | `https://opencode.ai/inference/go/anthropic/v1/messages`               | `@ai-sdk/anthropic`         |
| Muse Spark 1.3 Contributor | muse-spark-1.3-contributor | `https://opencode.ai/inference/go/openai/v1/responses`                 | `@ai-sdk/openai`            |
| Muse Spark 1.2 Contributor | muse-spark-1.2-contributor | `https://opencode.ai/inference/go/openai/v1/responses`                 | `@ai-sdk/openai`            |
| Qwen3.8 Max                | qwen3.8-max                | `https://opencode.ai/inference/go/anthropic/v1/messages`               | `@ai-sdk/anthropic`         |
| Qwen3.8 Flash              | qwen3.8-flash              | `https://opencode.ai/inference/go/anthropic/v1/messages`               | `@ai-sdk/anthropic`         |
| Qwen3.7 Plus               | qwen3.7-plus               | `https://opencode.ai/inference/go/anthropic/v1/messages`               | `@ai-sdk/anthropic`         |
| Hy4                        | hy4                        | `https://opencode.ai/inference/go/openai/v1/chat/completions`          | `@ai-sdk/openai-compatible` |
| Hy4 preview                | hy4-preview                | `https://opencode.ai/inference/go/openai/v1/chat/completions`          | `@ai-sdk/openai-compatible` |
| Hy3                        | hy3                        | `https://opencode.ai/inference/go/openai/v1/chat/completions`          | `@ai-sdk/openai-compatible` |
| Step 5 Preview             | step-5-preview             | `https://opencode.ai/inference/go/openai/v1/chat/completions`          | `@ai-sdk/openai-compatible` |
| Beam Free                  | beam-free                  | `https://opencode.ai/inference/go/openai/v1/chat/completions`          | `@ai-sdk/openai-compatible` |
| Iceman Contributor Free    | iceman-contributor-free    | `https://opencode.ai/inference/go/openai/v1/chat/completions`          | `@ai-sdk/openai-compatible` |
| LongCat 2.5 Free           | longcat-2.5-free           | `https://opencode.ai/inference/go/openai/v1/chat/completions`          | `@ai-sdk/openai-compatible` |

</div>

These AI SDK packages are for applications calling Go directly. To use Go in OpenCode, connect with `/connect` and set
the [model](/models) using the format `opencode-go/<model-id>`:

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "model": "opencode-go/kimi-k3",
}
```

### Models

Fetch the full list of available models and their metadata from the models endpoint:

```bash
curl https://opencode.ai/inference/go/v1/models
```

## Privacy

| Model                      | Model training | Data retention |
| -------------------------- | -------------- | -------------- |
| Grok 4.7                   | Not used       | 30 days        |
| GPT 6 Luna                 | Not used       | 30 days        |
| GPT 5.6 Luna               | Not used       | 30 days        |
| Claude Haiku 5.5           | Not used       | 30 days        |
| Gemini 4 Argon             | Not used       | 0 days         |
| GLM-5.3-Flash              | Not used       | 0 days         |
| GLM-5.3                    | Not used       | 0 days         |
| GLM-5.2                    | Not used       | 0 days         |
| Kimi K3.1 Pro              | Not used       | 0 days         |
| Kimi K3                    | Not used       | 0 days         |
| Kimi K2.7 Code             | Not used       | 0 days         |
| LongCat-2.0                | Not used       | 0 days         |
| MiMo-V2.6-Pro              | Not used       | 0 days         |
| MiMo-V2.6-Flash            | Not used       | 0 days         |
| MiMo-V2.5-Pro              | Not used       | 0 days         |
| MiMo-V2.5                  | Not used       | 0 days         |
| Qwen3.8 Max                | Not used       | 0 days         |
| Qwen3.8 Flash              | Not used       | 0 days         |
| Qwen3.7 Plus               | Not used       | 0 days         |
| MiniMax M3.1 Flash         | Not used       | 0 days         |
| MiniMax M3                 | Not used       | 0 days         |
| Muse Spark 1.3 Contributor | Yes            | Not ZDR        |
| Muse Spark 1.2 Contributor | Yes            | Not ZDR        |
| DeepSeek V4.1 Flash        | Not used       | 0 days\*       |
| DeepSeek V4 Pro            | Not used       | 0 days\*       |
| Hy4                        | Not used       | 0 days         |
| Hy4 preview                | Not used       | 0 days         |
| Hy3                        | Not used       | 0 days         |
| Step 5 Preview             | Not used       | 0 days         |
| Beam Free                  | Not used       | 30 days        |
| Iceman Contributor Free    | Yes            | Not ZDR        |
| LongCat 2.5 Free           | Not used       | 0 days         |

- **Grok 4.7:** ZDR disables important API features that depend on stored data, including the stateful Responses API, Files and Collections, and the Batch API. [Learn more](https://docs.x.ai/developers/faq/security#what-is-zero-data-retention-zdr).
- **GPT 6 Luna / GPT 5.6 Luna:** Abuse monitoring logs are generated for all API feature usage and retained for up to 30 days. [Learn more](https://developers.openai.com/api/docs/guides/your-data#data-retention-controls-for-abuse-monitoring).
- **Claude Haiku 5.5:** Requests are retained for 30 days in accordance with [Anthropic's Data Policies](https://docs.anthropic.com/en/docs/claude-code/data-usage).
- **Muse Spark 1.3 Contributor:** Heavily discounted token pricing in exchange for permission to use your prompts and completions to train future Meta models. Availability is limited to regions permitted by Meta's [Geographic Use Policy](https://ai.developer.meta.com/legal/geographic-use-policy). [Learn more](https://dev.meta.ai/docs/pricing-rate-limits#contributor-tier).
- **Muse Spark 1.2 Contributor:** Heavily discounted token pricing in exchange for permission to use your prompts and completions to train future Meta models. Availability is limited to regions permitted by Meta's [Geographic Use Policy](https://ai.developer.meta.com/legal/geographic-use-policy). [Learn more](https://dev.meta.ai/docs/pricing-rate-limits#contributor-tier).
- **Iceman Contributor Free:** Free for a limited time in exchange for permission to use your prompts and completions to improve the model.
- **LongCat 2.5 Free:** Hosted in China. Requires **Global** regions in your workspace privacy settings.
- **DeepSeek:** ZDR agreement is renewed monthly. The current agreement is valid through November 30, 2026.

## Background

Open models have gotten really good. They now reach performance close to proprietary models for coding tasks. Because many providers can serve them competitively, they are usually far cheaper.

However, getting reliable, low latency access to them can be difficult. Providers vary in quality and availability.

<Callout type="tip">We tested a select group of models and providers that work well with OpenCode.</Callout>

To fix this, we did a couple of things:

1. We tested a select group of open models and talked to their teams about how to best run them.
2. We worked with a few providers to make sure these were being served correctly.
3. We benchmarked the combination of the model/provider and came up with a list that we feel good recommending.

Go, Go Plus, and Go Teams all provide access to these models; choose the plan that fits how much you use them, or Go
Teams to cover your whole team.

## Goals

We created OpenCode Go to:

1. Make AI coding **accessible** to more people with a low cost subscription.
2. Provide **reliable** access to the best open coding models.
3. Curate models that are **tested and benchmarked** for coding agent use.
4. Have **no lock-in** by allowing you to use any other provider with OpenCode as well.


---
## Page: https://opencode.ai/docs/models.md

# Models

Choose a model for the current session with `/models`:

```text
/models
```

OpenCode lists models from [models.dev](https://models.dev), provider integrations, and your configuration. The selector
only shows enabled models whose provider is available in the current project. Connect providers in
[Providers](/providers).

## Select

Pick an entry from `/models` instead of guessing its provider or model ID. The selection applies to the current session
and does not change your configuration.

```text
anthropic/claude-sonnet-5-5
```

Availability is project-specific:

- The model must be enabled.
- Its provider must be available in the current project.
- Credentials and configuration from another project do not carry over automatically.

## Runs

Use `--model` to choose a model for one command-line run without changing the configured default:

```bash
opencode run --model anthropic/claude-sonnet-5-5 "Refactor parseToken"
```

Agents and commands can also choose their own model. See [Agents](/agents) and [Commands](/commands).

## Defaults

Set `model` in `opencode.json` or `opencode.jsonc` to choose the default for new work:

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "model": "anthropic/claude-sonnet-5-5",
}
```

The configured model becomes the catalog default when it is enabled and its provider is available. Otherwise, OpenCode
falls back to the newest available supported model.

- A model already selected for a session takes precedence over the configured default.
- Switching a session's model does not rewrite the config file.
- The root `model` currently retains only the default provider and model, not a variant.

See [Config](/config) for configuration locations and precedence.

## Free models

Set `OPENCODE_DISABLE_FREE_MODELS=1` (or `true`) on the server process to hide [free OpenCode models](/console/models#free-models):

```bash
OPENCODE_DISABLE_FREE_MODELS=1 opencode serve
```

For the shared background server:

```bash
opencode service set env OPENCODE_DISABLE_FREE_MODELS 1
```

Free means an `opencode` or `opencode-go` model with no input price. These models disappear from the catalog and defaults;
explicitly selecting one fails with `Model unavailable`. Signed out, the `opencode` provider is absent until you connect
an OpenCode Console account or set `OPENCODE_API_KEY`, which restores its paid models.

## Variants

Variants are named options for one model, often used for reasoning effort or token budgets. Add `#variant` when selecting
one for a run, session, agent, or command:

```bash
opencode run --model openai/gpt-6.1-sol#high "Review this migration plan"
```

Variant names come from the selected model's current catalog metadata. Names such as `low`, `high`, and `max` are not
available for every model, and an unknown variant produces a model-resolution error.

Define new variants, or replace catalog variants with the same ID, in the model's `variants` array:

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "providers": {
    "openai": {
      "models": {
        "gpt-6.1-sol": {
          "settings": {
            "reasoningEffort": "medium",
          },
          "variants": [
            {
              "id": "fast",
              "settings": {
                "reasoningEffort": "low",
              },
            },
            {
              "id": "deep",
              "settings": {
                "reasoningEffort": "high",
                "reasoningSummary": "auto",
              },
            },
          ],
        },
      },
    },
  },
}
```

Each variant can contain `settings`, `headers`, and `body`. Its values are applied after provider and model values.

To replace a model's reasoning variants, describe its reasoning controls in `capabilities.reasoning`, using the
[models.dev](https://models.dev) v2 shape. OpenCode builds the variants for the model's package from them:

```jsonc title="opencode.jsonc"
{
  "providers": {
    "openai": {
      "models": {
        "gpt-6.1-sol": {
          "capabilities": {
            "reasoning": {
              "supported": true,
              "effort": ["low", "medium", "high"],
            },
          },
        },
      },
    },
  },
}
```

| Field       | Purpose                                                                    |
| ----------- | -------------------------------------------------------------------------- |
| `supported` | Whether the model reasons. `false`, or `true` without controls, adds no variants. |
| `toggle`    | Adds a `none` variant that turns reasoning off.                             |
| `effort`    | Effort levels to offer. `default` keeps the provider default and adds no variant. |
| `budget`    | Optional `min` and `max` thinking tokens. Ignored when `effort` is set.     |

Variants listed in `variants` are applied on top of the ones built from `capabilities.reasoning`.

## Options

Provider and model entries can customize requests with `settings`, `headers`, and `body`:

```jsonc title="opencode.jsonc"
{
  "providers": {
    "openai": {
      "settings": {
        "baseURL": "https://api.example.com/v1",
      },
      "headers": {
        "X-Team": "platform",
      },
      "models": {
        "gpt-6.1-sol": {
          "settings": {
            "reasoningEffort": "high",
          },
          "body": {
            "store": false,
          },
        },
      },
    },
  },
}
```

| Field      | Purpose                                                            |
| ---------- | ------------------------------------------------------------------ |
| `settings` | Provider-package options such as `baseURL` or `reasoningEffort`.  |
| `headers`  | Additional HTTP request headers.                                 |
| `body`     | Provider-specific request body fields.                            |

OpenCode applies provider values first, model values second, and the selected variant last.

- Nested `settings` and `body` objects are merged.
- Later arrays and scalar values replace earlier values.
- Header names are matched case-insensitively.
- Options are provider-specific and may be ignored or rejected by another provider package.

## Aliases

Use `modelID` to give an API model a friendlier catalog ID:

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "model": "openai/coding-default",
  "providers": {
    "openai": {
      "models": {
        "coding-default": {
          "modelID": "gpt-6.1-sol",
          "name": "Coding default",
          "capabilities": {
            "tools": true,
            "freeform": ["text", "lark"],
            "input": ["text", "image"],
            "output": ["text"],
          },
          "limit": {
            "context": 200000,
            "output": 32000,
          },
        },
      },
    },
  },
}
```

Here, `openai/coding-default` is the selectable reference and `gpt-6.1-sol` is sent to the provider. For a model that is not
already in the catalog, OpenCode assumes:

- JSON tool support, text and image input, and text output. No freeform tool input unless `capabilities.freeform` lists the format.
- A 200,000-token context limit and 32,000-token output limit.
- An unspecified input limit.

OpenCode recognizes `text`, `regex`, and `lark`. Other format names from models.dev are ignored without dropping the model or its tools. If a proxy in front of a catalog model rejects freeform tools, set `capabilities.freeform` to `[]` on that model.

These are fallback assumptions, not detected capabilities. Set accurate `capabilities` and `limit` values when known;
explicit values replace the fallbacks. Add `disabled: true` to hide a model from the available catalog:

```jsonc title="opencode.jsonc"
{
  "providers": {
    "openai": {
      "models": {
        "legacy-model": {
          "disabled": true,
        },
      },
    },
  },
}
```

## Reasoning

For an OpenAI-compatible model that streams reasoning in a custom assistant-message field, set
`compatibility.reasoningField`:

```jsonc title="opencode.jsonc"
{
  "providers": {
    "local": {
      "models": {
        "reasoner": {
          "compatibility": {
            "reasoningField": "reasoning_content",
          },
        },
      },
    },
  },
}
```

OpenCode recognizes `reasoning`, `reasoning_content`, and `reasoning_text`, and also accepts another provider-specific
string. It reads streamed reasoning from that field and restores the field when sending prior assistant messages back to
the model. See [Compatibility](#compatibility) for the related `requireReasoning` field.

## Prompt caching

OpenCode places prompt-cache breakpoints automatically on routes that are known to need them, such as Anthropic. When
Claude models are served through an OpenAI-compatible proxy such as LiteLLM, OpenCode cannot tell that they need
Anthropic-style `cache_control` breakpoints. Set `compatibility.cacheFormat` on those Claude models:

```jsonc title="opencode.jsonc"
{
  "providers": {
    "litellm": {
      "package": "@opencode/ai/providers/openai-compatible",
      "settings": { "baseURL": "https://litellm.example.com/v1" },
      "models": {
        "claude-sonnet-5-5": {
          "compatibility": { "cacheFormat": "anthropic" },
        },
        "claude-opus-5-5": {
          "compatibility": { "cacheFormat": "anthropic" },
        },
        // Other models on the same proxy cache automatically and need no setting.
        "gpt-6.1-sol": {},
      },
    },
  },
}
```

OpenCode then marks the last tool definition, the system prompt, and the latest message with
`cache_control: { "type": "ephemeral" }`, which uses the endpoint's default five-minute cache lifetime. Use `"alibaba"`
for Alibaba Model Studio models, which accept the same markers but ignore them on tool definitions. Set
`compatibility.cacheFormat` on the provider instead when every model it serves accepts the same format. See
[Compatibility](#compatibility) for the other fields.

### Cache lifetime

OpenCode doesn't send a cache lifetime by default, so each provider uses its own default, such as five minutes on
Anthropic. Set `settings.cache.ttl` on a provider or model to request a different one. A model setting overrides the
provider setting.

```jsonc title="opencode.jsonc"
{
  "providers": {
    "anthropic": {
      "settings": { "cache": { "ttl": "1h" } },
      "models": {
        "claude-haiku-5-5": { "settings": { "cache": { "ttl": "5m" } } },
      },
    },
  },
}
```

`ttl` takes a number and a unit: `ms`, `s`, `m`, `h` or `d`, such as `"5m"`, `"1h"` or `"24h"`. OpenCode sends it as
given, so use a value the provider accepts:

| API | Where the lifetime goes |
| --- | --- |
| Anthropic Messages | `cache_control.ttl` on each cache marker. Anthropic accepts `"5m"` and `"1h"`. |
| Bedrock Converse | `ttl` on each `cachePoint`. Older Claude models that only cache for five minutes ignore `"1h"`. |
| OpenAI Chat and Responses | `"24h"` goes to `prompt_cache_retention`; other values go to `prompt_cache_options.ttl`. |

Providers that cache automatically without markers, such as Gemini, ignore it. A longer lifetime usually costs more to
write: Anthropic charges 2× the input price for a one-hour cache write and 1.25× for a five-minute one.

[Warming](/warming) can use the lifetime to time its requests with `interval: "auto"`.

## Compatibility

`compatibility` describes request and response quirks of the API a model is served through, such as which field carries
reasoning or whether the endpoint accepts `prompt_cache_key`. Each model is served through one API, and a field only
takes effect when that API reads it. Other fields are ignored.

```jsonc title="opencode.jsonc"
{
  "providers": {
    "local": {
      "compatibility": { "streamUsage": false },
      "models": {
        "reasoner": {
          "compatibility": { "reasoningField": "reasoning_content", "maxTokensField": "max_tokens" },
        },
      },
    },
  },
}
```

Provider `compatibility` applies to every model of that provider. A model's own `compatibility` overrides it field by
field: OpenCode starts from the values [models.dev](https://models.dev) publishes for the model's API (`reasoningField`,
`maxTokensField`, and `mediaInput`), then applies the model's configuration. Unset fields keep the provider package's
built-in default or detection. `supportsThinkingBlockBinding` and `supportsEffortUpdates` are model-only.

| Field | What it does | Read by | Values and default |
| --- | --- | --- | --- |
| `reasoningField` | Assistant-message field that carries reasoning. Checked first when reading streamed reasoning and used when sending prior reasoning back. | OpenAI Chat | Any field name except `role`, `content`, `refusal`, or `tool_calls`. Unset uses the field seen in the stream, else `reasoning_content`. |
| `requireReasoning` | Sends the reasoning field on every prior assistant message, as an empty string when there was no reasoning. | OpenAI Chat | `true` or `false`. Defaults to `true` when `reasoningField` is set or the model is DeepSeek, otherwise `false`. |
| `maxTokensField` | Body field that carries the output token limit. | OpenAI Chat | `max_completion_tokens` or `max_tokens`. Unset detects `max_tokens` for providers that need it, such as DeepSeek, Moonshot, Together AI, Z.AI, and Cerebras, otherwise `max_completion_tokens`. |
| `requireFinishReason` | Treats a stream that ends without `finish_reason` as an incomplete response error. `false` accepts it as finished. | OpenAI Chat | `true` or `false`. Defaults to `true`. |
| `requireAssistantAfterTool` | Inserts an assistant message between a tool result and the next user message, for endpoints that reject that order. | OpenAI Chat | `true` or `false`. Defaults to `true` for Mistral-family model IDs, otherwise `false`. |
| `supportsPromptCacheKey` | Whether the endpoint accepts the `prompt_cache_key` body field. | OpenAI Chat, OpenAI Responses, Mistral | `true` or `false`. OpenAI Chat only sends the key when `true`, which some provider packages set by default. Other APIs send it unless `false`. |
| `streamUsage` | Requests token usage in the stream with `stream_options.include_usage`. | OpenAI Chat | `true` or `false`. Defaults to `true`. |
| `cacheFormat` | Prompt-cache marker syntax the endpoint accepts. Overrides the provider's automatic breakpoint placement. `alibaba` skips tool definitions. | Every API with prompt-cache markers, including OpenAI Chat, Anthropic Messages, and Bedrock Converse | `anthropic` or `alibaba`. Unset uses the provider default. See [Prompt caching](#prompt-caching). |
| `supportsThinkingBlockBinding` | Asks the API to drop thinking blocks whose earlier context changed instead of rejecting the request. | Anthropic Messages, Bedrock Converse | `true` or `false`. Unset detects Claude 5.1 and later. |
| `supportsEffortUpdates` | Sends reasoning effort changes as per-message updates, which keep the prompt cache. Otherwise the effort changes for the whole request. | Anthropic Messages, OpenAI Responses | `true` or `false`. Unset detects Claude Opus 5, Claude 5.1 and later, and GPT-6 and later. |
| `mediaInput` | Where images and other media go in a decision request. | System One | `assets` (images referenced from the state), `state` (inline in the state), or `root` (top-level `images`, `audio`, and `videos` lists). Unset uses the provider default. |

## Local

OpenCode automatically discovers models from Ollama, LM Studio, and vLLM at their default local addresses. You can also
configure any OpenAI-compatible server manually.

```text
ollama/gemma3:4b
lmstudio/google/gemma-4-26b-a4b
vllm/Qwen/Qwen3-Coder-30B-A3B-Instruct
```

### Ollama

With Ollama listening at `http://127.0.0.1:11434`, select a discovered model with the `ollama` provider ID:

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "model": "ollama/gemma3:4b",
}
```

OpenCode refreshes the inventory in the background and reads context, vision, and tool-use capabilities from Ollama.
Embedding-only models are excluded.

For another host or port, set Ollama's OpenAI-compatible URL. Discovery still uses the native Ollama API at the same
path prefix:

```jsonc title="opencode.jsonc"
{
  "providers": {
    "ollama": {
      "settings": {
        "baseURL": "http://127.0.0.1:5678/v1",
        "apiKey": "{env:OLLAMA_API_KEY}",
      },
    },
  },
}
```

- Omit `apiKey` when the endpoint does not require bearer authentication.
- Disable discovery with `"plugins": ["-opencode.provider.ollama"]`.

### LM Studio

With an unauthenticated LM Studio server at `http://127.0.0.1:1234`, select a discovered model with the `lmstudio`
provider ID:

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "model": "lmstudio/google/gemma-4-26b-a4b",
}
```

OpenCode refreshes the inventory in the background and reads context, vision, and tool-use capabilities from LM Studio.
Embedding models are excluded.

For another host or port, set the OpenAI-compatible URL. Models are still discovered automatically:

```jsonc title="opencode.jsonc"
{
  "providers": {
    "lmstudio": {
      "settings": {
        "baseURL": "http://127.0.0.1:5678/v1",
        "apiKey": "{env:LMSTUDIO_API_KEY}",
      },
    },
  },
}
```

- Omit `apiKey` when LM Studio authentication is disabled.
- Disable discovery with `"plugins": ["-opencode.provider.lmstudio"]`.

### vLLM

With vLLM listening at `http://127.0.0.1:8000`, select a discovered model with the `vllm` provider ID:

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "model": "vllm/Qwen/Qwen3-Coder-30B-A3B-Instruct",
}
```

OpenCode checks `/health`, refreshes `/v1/models` in the background, uses the reported `max_model_len` as the context
limit, and includes only model cards owned by `vllm`.

Discovered models advertise text input and output, but not vision or tools. vLLM enables tool calling with server flags
such as `--enable-auto-tool-choice` and `--tool-call-parser`, which discovery does not report.

For another endpoint or an authenticated server, set its OpenAI-compatible URL:

```jsonc title="opencode.jsonc"
{
  "providers": {
    "vllm": {
      "settings": {
        "baseURL": "http://127.0.0.1:9000/v1",
        "apiKey": "{env:VLLM_API_KEY}",
      },
    },
  },
}
```

- Omit `apiKey` when authentication is disabled.
- Disable discovery with `"plugins": ["-opencode.provider.vllm"]`.
- Path-prefixed proxies are supported. For example, `https://example.com/vllm/v1` checks `/vllm/health` and discovers
  `/vllm/v1/models`.

### Compatible

For another OpenAI-compatible server, define its provider package, endpoint, and at least one model:

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "model": "local/coder",
  "providers": {
    "local": {
      "name": "Local server",
      "package": "@opencode/ai/providers/openai-compatible",
      "settings": {
        "baseURL": "http://127.0.0.1:1234/v1",
      },
      "models": {
        "coder": {
          "modelID": "model-name-on-server",
          "capabilities": {
            "tools": true,
            "input": ["text"],
            "output": ["text"],
          },
          "limit": {
            "context": 32768,
            "output": 8192,
          },
        },
      },
    },
  },
}
```

Use the server's real model name, limits, input and output types, and tool support. OpenCode cannot detect whether the
custom-model fallback values are accurate. If the endpoint requires a key, add `apiKey` to `settings` with an environment
substitution such as `"apiKey": "{env:LOCAL_API_KEY}"`; do not commit secrets.

## References

Model selectors use `provider/model` with an optional `#variant`:

```text
openai/gpt-6.1-sol
openai/gpt-6.1-sol#high
openrouter/anthropic/claude-sonnet-5.5#high
```

| Part       | Rule                                                       |
| ---------- | ---------------------------------------------------------- |
| Provider   | Ends at the first `/`; cannot contain `/` or `#`.          |
| Model      | May contain additional `/` characters; cannot contain `#`. |
| Variant    | Follows `#` when present.                                  |
| Casing     | Provider and model IDs are case-sensitive.                 |

Use catalog IDs rather than provider display names. Root, agent, and command `model` fields accept the string form above
or an expanded object:

```jsonc
{
  "model": {
    "providerID": "openrouter",
    "model": "anthropic/claude-sonnet-5.5",
  },
}
```

The expanded form is useful for generated or programmatic configuration.

## Caveats

Keep these rules in mind when configuring models:

```jsonc
{
  "model": "openai/gpt-6.1-sol"
}
```

- A selector object uses `model`; a provider catalog entry uses `modelID` for the ID sent to the provider.
- Although the root selection shape accepts a variant, the V2 catalog default does not retain it. Select variants for a
  session, run, agent, or command instead.
- Model options are provider-specific. Another provider package may ignore or reject them.
- Catalog data, credentials, and configuration are location-scoped. A model available in one project may be unavailable
  in another.
- Configuration files normally reload automatically. A model request already in progress keeps the settings it started
  with.


---
## Page: https://opencode.ai/docs/providers.md

# Providers

OpenCode includes a provider and model catalog from [models.dev](https://models.dev). For most providers, connect an
account first, then select a model.

## Setup

Run `/connect`, choose a provider, and enter its credentials. Then run `/models` to select one of its models.

```text
/connect
/models
```

## Go

[OpenCode Go](/console/go) is an optional subscription for coding models tested by the OpenCode team. Subscribe in the
[console](https://opencode.ai/console), copy your API key, then connect it as **OpenCode Go**.

```text
/connect
# Select OpenCode Go, then paste your API key.
/models
```

See the [Go guide](/console/go) for usage limits, endpoints, and privacy details.

## ChatGPT

Use a ChatGPT Plus or Pro plan instead of an OpenAI API key. Connect **OpenAI**, then choose **Sign in with ChatGPT**
or one of the legacy **Codex** sign-in methods. Usage counts against your plan, so these models show no cost.

```text
/connect
/models
```

### Context limits

By default, OpenCode caps the context window for these sign-ins below each model's real limit. The caps match the
defaults in Codex, so your plan usage is consumed at a similar rate as it would be in other OpenAI products.

| Model                 | Input limit |
| --------------------- | ----------- |
| GPT-6.1 Sol and newer | 500,000     |
| Older models          | 272,000     |

To opt out, disable the cap plugin in your config. The `-` prefix turns off a built-in plugin; all other plugins stay
enabled.

```jsonc title="opencode.jsonc"
{
  "plugins": ["-opencode.provider.openai-context-caps"],
}
```

## Custom

Add a provider when its API is not already in the catalog. This OpenAI-compatible example defines the credential,
runtime package, endpoint, and first model together.

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "providers": {
    "acme": {
      "name": "Acme",
      "env": ["ACME_API_KEY"],
      "package": "@opencode/ai/providers/openai-compatible",
      "settings": {
        "baseURL": "https://llm.acme.example/v1",
      },
      "models": {
        "qwen3-coder": {
          "name": "Qwen 3 Coder",
        },
      },
    },
  },
}
```

The `providers` object is keyed by the provider ID used in model references, such as `acme/qwen3-coder`.

| Field | Purpose |
| --- | --- |
| `name` | Display name. |
| `env` | Ordered environment variable names that can provide the credential. |
| `package` | Runtime provider package. |
| `canonical` | Built-in provider ID whose catalog defaults this provider inherits. |
| `compatibility` | API quirks shared by every model of this provider. See [Compatibility](/models#compatibility). |
| `settings` | Typed OpenCode controls and JSON options passed to the runtime package. |
| `headers` | String-valued HTTP headers added to requests. |
| `body` | JSON fields merged into request bodies. |
| `models` | Models to add or override, keyed by the OpenCode model ID. |

## Endpoint

Override `settings.baseURL` to send a catalog provider through a proxy or compatible endpoint. Its existing package,
models, and connection still apply.

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "providers": {
    "anthropic": {
      "settings": {
        "baseURL": "https://llm-proxy.example.com/anthropic",
      },
    },
  },
}
```

`settings` is package-specific. A field only has an effect when the selected package supports it.

## Requests

Use `headers` for additional HTTP headers and `body` for JSON fields that should be merged into every request body.

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "providers": {
    "openai": {
      "headers": {
        "X-Gateway-Tenant": "engineering",
      },
      "body": {
        "metadata": {
          "application": "opencode",
        },
      },
    },
  },
}
```

Both fields can also be set on a model or variant when only part of a provider's traffic needs the override.

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "providers": {
    "openai": {
      "models": {
        "gpt-6.1-sol": {
          "headers": { "X-Model-Tier": "coding" },
          "variants": [
            {
              "id": "batch",
              "body": { "service_tier": "flex" },
            },
          ],
        },
      },
    },
  },
}
```

## Timeouts

HTTP requests wait up to five minutes for response headers and up to fifteen minutes between streamed response chunks.
Set the provider's `settings.headerTimeout` or `settings.chunkTimeout` to a number of milliseconds to change a limit,
or to `false` to disable it. `settings.timeout` additionally bounds the whole request from send until the response
completes; it has no default. These configuration settings apply provider-wide, not per model or variant. On a
WebSocket transport, `chunkTimeout` bounds the gap between frames instead and defaults to thirty minutes.

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "providers": {
    "anthropic": {
      "settings": {
        "headerTimeout": 600000,
        "chunkTimeout": false,
      },
    },
  },
}
```

A request that exceeds either limit fails with a transport error. OpenCode retries a timed-out request up to three
times before giving up.

## Request encoding

`settings.encoding` compresses HTTP request bodies with `"zstd"` or `"gzip"`, or sends plain JSON with `"none"`. Set it
on a provider, model, or variant; the most specific value wins. Only enable an encoding the endpoint decodes: most
providers and gateways reject compressed bodies. OpenAI defaults to `"zstd"` when signed in with ChatGPT and no custom
`baseURL` is configured; API keys send plain JSON. WebSocket messages are unaffected.

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "providers": {
    "openai": {
      "settings": { "encoding": "none" },
    },
  },
}
```

## Packages

The `package` field selects the runtime that communicates with a provider. Use the compatible runtime for APIs that
implement the OpenAI request format.

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "providers": {
    "acme": {
      "package": "@opencode/ai/providers/openai-compatible",
      "settings": {
        "baseURL": "https://llm.acme.example/v1",
      },
      "models": {
        "qwen3-coder": {},
      },
    },
  },
}
```

Native package options include:

- `@opencode/ai/providers/openai`
- `@opencode/ai/providers/openai/chat`
- `@opencode/ai/providers/openai/responses`
- `@opencode/ai/providers/openai-compatible`
- `@opencode/ai/providers/openai-compatible/responses`
- `@opencode/ai/providers/anthropic`
- `@opencode/ai/providers/anthropic-compatible`
- `@opencode/ai/providers/google`
- `@opencode/ai/providers/google-vertex`
- `@opencode/ai/providers/google-vertex/gemini`
- `@opencode/ai/providers/google-vertex/chat`
- `@opencode/ai/providers/google-vertex/responses`
- `@opencode/ai/providers/google-vertex/messages`
- `@opencode/ai/providers/azure`
- `@opencode/ai/providers/azure/chat`
- `@opencode/ai/providers/azure/responses`
- `@opencode/ai/providers/amazon-bedrock`
- `@opencode/ai/providers/amazon-bedrock/mantle`
- `@opencode/ai/providers/amazon-bedrock/mantle/chat`
- `@opencode/ai/providers/amazon-bedrock/mantle/messages`
- `@opencode/ai/providers/amazon-bedrock/mantle/responses`
- `@opencode/ai/providers/openrouter`
- `@opencode/ai/providers/xai`

You can also use an npm package such as `@acme/opencode-provider` or an absolute `file://` URL for a local package.

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "providers": {
    "acme": {
      "package": "@acme/opencode-provider",
      "models": { "acme-coder": {} },
    },
  },
}
```

## Models

Add or override models in a provider's `models` map. The map key is the model ID used by OpenCode; `modelID` changes the
ID sent to the provider.

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "model": "openai/coding",
  "providers": {
    "openai": {
      "models": {
        "coding": {
          "modelID": "gpt-6.1-sol",
          "name": "GPT-6.1 Sol Coding",
        },
      },
    },
  },
}
```

| Field | Purpose |
| --- | --- |
| `modelID` | Model or deployment ID sent to the provider. |
| `name` | Display name. |
| `family` | Model family used for grouping related models. |
| `type` | What the model produces, such as `chat`, `image` or `decision`. Defaults to `chat`; only chat models are offered for sessions. |
| `releaseDate` | Release date as `YYYY-MM-DD` or `YYYY-MM`. |
| `package` | Runtime override for this model. |
| `settings` | Model-level OpenCode controls and package-specific JSON settings. |
| `headers` | Additional string-valued request headers. |
| `body` | Additional JSON request body fields. |
| `capabilities` | Tool support, accepted input and output media types, temperature support, and reasoning controls. |
| `compatibility` | API quirks for this model, overriding the provider's. See [Compatibility](/models#compatibility). |
| `variants` | Named variants with their own `settings`, `headers`, and `body`. |
| `cost` | Input, output, and optional cache pricing per million tokens. |
| `limit` | Context, input, and output token limits. |
| `disabled` | Removes the model from selection when `true`. |

See [Models](/models) for selection, defaults, capabilities, limits, costs, and variants.

## Azure

Azure's standard catalog endpoint needs a resource name in addition to its credential. Set `settings.resourceName`
once, then connect an API key or use the Microsoft Entra ID session from the Azure CLI as described in
[Provider accounts](/cli/providers).

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "providers": {
    "azure": {
      "settings": {
        "resourceName": "my-models",
      },
    },
  },
}
```

Find the **Resource name** in the [Azure portal](https://portal.azure.com/) or
[Microsoft Foundry](https://ai.azure.com/). It is also the first part of endpoints such as
`https://my-models.openai.azure.com/` and `https://my-models.services.ai.azure.com/`.

```bash
az cognitiveservices account list \
  --query "[].{name:name,resourceGroup:resourceGroup}" \
  --output table
```

To use Entra ID, install the [Azure CLI](https://learn.microsoft.com/en-us/cli/azure/install-azure-cli), sign in, then
choose **Microsoft Entra ID (Azure CLI)** when connecting Azure.

```bash
az login
```

Enter the resource name when connecting if it is not already supplied by configuration or the environment. A resource
name saved with a connection takes precedence over configuration; connect again to change it.

Azure CLI connections use the account selected in the Azure CLI. For a resource in another tenant or subscription,
select both explicitly.

```bash
az login --tenant TENANT_ID
az account set --subscription NAME_OR_ID
```

Instead of configuration, `AZURE_RESOURCE_NAME` supplies the resource name to the OpenCode server. The legacy
`AZURE_COGNITIVE_SERVICES_RESOURCE_NAME` variable also works.

### Deployments

Azure serves a model only through a deployment, so OpenCode lists the deployments of your resource and shows those
instead of the whole Azure catalog. The list loads in the background after startup, after connecting, and after
switching accounts. To pick up a deployment added later, restart OpenCode or connect again.

- Until the list loads for a connection, or if it fails, the whole catalog stays available.
- A failed reload for the same connection keeps its last complete inventory.
- Switching accounts never shows the previous account's inventory; the new account starts from the whole catalog.
- Deployments inherit limits, costs, and capabilities from their catalog models.

Deployment names are their model IDs, in lowercase because Azure ignores case in names, for example
`azure/gpt-production`. A deployment named after its model, such as `gpt-6-luna`, keeps the catalog ID. These IDs stay
stable when other deployments are added or removed.

OpenCode matches a deployment to the catalog by the model it deploys, or by its name when Azure spells the model
differently, as with `gpt-4` for GPT-4 Turbo. A deployment named after another model, such as `gpt-6.1-sol` deploying
`gpt-6-luna`, shows that model's name, limits, and costs.

With the Azure CLI, OpenCode lists deployments through the Azure management API, which needs read access to the
resource. If that fails, and always with an API key, it uses the resource's legacy deployment inventory. Discovery reads
every page before publishing the list. A custom `settings.baseURL` keeps the catalog.

Configure a deployment explicitly when its model is not in the catalog, such as a fine-tuned model, or to map a model ID
to a deployment yourself. OpenCode logs a warning naming such deployments. Explicitly configured models are always
kept.

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "providers": {
    "azure": {
      "models": {
        "gpt-6-luna": {
          "modelID": "gpt-production",
        },
      },
    },
  },
}
```

Your identity needs one of these roles:

- **Cognitive Services OpenAI User** for Azure OpenAI models.
- **Cognitive Services User** for other Foundry models.

If a request uses a token from the wrong tenant, sign in again with the required tenant.

```bash
az login --tenant TENANT_ID
```

## Bedrock

Amazon Bedrock uses the AWS default credential chain. A named AWS profile is the simplest durable setup; OpenCode also
recognizes access-key environments, web identity, and container credentials.

```bash
aws configure sso --profile work
aws sso login --profile work
```

Select the profile and region in provider settings. A configured `profile`, `AWS_PROFILE`, `AWS_ACCESS_KEY_ID`, web
identity token file, or container credential URI activates the provider; a region alone does not.

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "providers": {
    "amazon-bedrock": {
      "settings": {
        "profile": "work",
        "region": "us-west-2",
      },
    },
  },
}
```

Without an explicit region, OpenCode uses `AWS_REGION`, then `AWS_DEFAULT_REGION`, then `us-east-1`. For a private or
VPC endpoint, set `baseURL` while keeping the same profile and region.

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "providers": {
    "amazon-bedrock": {
      "settings": {
        "profile": "work",
        "region": "us-west-2",
        "baseURL": "https://bedrock-runtime.vpce.example.com",
      },
    },
  },
}
```

Bedrock API keys use `AWS_BEARER_TOKEN_BEDROCK`. Other AWS variables feed SigV4 and are not stored as OpenCode API-key
accounts.

## Vertex

Google Vertex uses Application Default Credentials (ADC) and needs a project before its models become available.
Create local ADC, then set the project and location in provider settings.

```bash
gcloud auth application-default login
```

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "providers": {
    "google-vertex": {
      "settings": {
        "project": "my-project",
        "location": "us-central1",
      },
    },
  },
}
```

OpenCode also resolves the project from `GOOGLE_VERTEX_PROJECT`, `GOOGLE_CLOUD_PROJECT`, `GCP_PROJECT`, or
`GCLOUD_PROJECT`, in that order. It resolves the location from `GOOGLE_VERTEX_LOCATION`, `GOOGLE_CLOUD_LOCATION`, or
`VERTEX_LOCATION`, and defaults to `us-central1`.

```bash
GOOGLE_CLOUD_PROJECT=my-project GOOGLE_VERTEX_LOCATION=europe-west4 opencode --standalone
```

Service accounts work through the same ADC path. Point `GOOGLE_APPLICATION_CREDENTIALS` at the service-account JSON
file and still provide a project through settings or one of the project variables above.

```bash
GOOGLE_APPLICATION_CREDENTIALS=/secure/vertex.json \
GOOGLE_CLOUD_PROJECT=my-project \
opencode --standalone
```

Use the single `google-vertex` provider ID for Gemini, Anthropic, and OpenAI-compatible Vertex catalog models. The old
`google-vertex-anthropic` provider ID is unavailable in V2.

## Copilot

GitHub Copilot supports device OAuth rather than manual API-key entry. Connect **GitHub Copilot**, choose GitHub.com or
GitHub Enterprise, finish the device flow, then open `/models`.

```text
/connect
# Select GitHub Copilot, then Login with GitHub Copilot.
/models
```

For GitHub Enterprise, enter the deployment URL or domain when prompted. OpenCode uses a Copilot API endpoint returned
by GitHub when available; otherwise it derives the endpoint from the enterprise domain.

```text
company.ghe.com
```

The connected account needs Copilot Chat access. If GitHub reports no entitlement, sign up for Copilot Free or ask the
organization to assign a Copilot seat, then connect again. OpenCode fetches the account's current model list after login
and whenever the active Copilot account changes.

## Ollama

Start Ollama and pull a model. OpenCode probes `http://127.0.0.1:11434`, discovers completion models, and adds them to
`/models` without an account connection.

```bash
ollama serve
ollama pull qwen3:8b
```

Point OpenCode at a remote or proxied Ollama server with `settings.baseURL`. Include `/v1`; OpenCode derives the native
`/api/tags` and `/api/show` discovery paths from it. `apiKey` is optional and is sent as a bearer token to discovery and
model requests.

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "providers": {
    "ollama": {
      "settings": {
        "baseURL": "https://ollama.example.com/v1",
        "apiKey": "{env:OLLAMA_API_KEY}",
      },
    },
  },
}
```

Discovery refreshes periodically and keeps the last successful inventory during a temporary outage. Embedding-only
models do not appear because OpenCode only adds models whose Ollama metadata includes the `completion` capability.

## Runtimes

LM Studio and vLLM also have built-in local discovery. Their default endpoints are
`http://127.0.0.1:1234/v1` and `http://127.0.0.1:8000/v1`.

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "providers": {
    "lmstudio": {
      "settings": { "baseURL": "http://gpu-host:1234/v1" },
    },
    "vllm": {
      "settings": { "baseURL": "http://gpu-host:8000/v1" },
    },
  },
}
```

LM Studio discovers language models from `/api/v1/models`. vLLM checks `/health` before reading `/v1/models`; its
discovery cannot infer tool support, so discovered vLLM models start with tools disabled. For another OpenAI-compatible
runtime, use the [custom provider](#custom) recipe and list its models explicitly.

## Gateways

OpenRouter uses its native runtime and catalog. Provide `OPENROUTER_API_KEY` to the OpenCode server or connect an
OpenRouter account, then refer to models with the full OpenRouter model ID after the provider prefix.

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "model": "openrouter/anthropic/claude-sonnet-5.5",
}
```

Keep the native OpenRouter package when overriding its endpoint or routing through an OpenRouter-compatible gateway.
This preserves OpenRouter request and reasoning behavior.

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "providers": {
    "openrouter": {
      "settings": {
        "baseURL": "https://openrouter-gateway.example.com/api/v1",
      },
      "headers": {
        "X-Gateway-Tenant": "engineering",
      },
    },
  },
}
```

For a gateway that exposes an OpenAI-compatible API but has its own model inventory, define a custom provider instead.
The configuration key becomes the provider prefix and each `models` key becomes a selectable model ID.

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "model": "company/coder",
  "providers": {
    "company": {
      "env": ["COMPANY_GATEWAY_KEY"],
      "package": "@opencode/ai/providers/openai-compatible",
      "settings": {
        "baseURL": "https://gateway.example.com/v1",
      },
      "models": {
        "coder": { "modelID": "upstream/coder-v2" },
      },
    },
  },
}
```

## Errors

Provider and model errors usually identify the failed stage. Check the server process environment and the exact model
ID before changing packages.

| Error or symptom | Check |
| --- | --- |
| `No model is available for session ...` | No enabled model is currently selectable. Finish the provider-specific setup, then choose a model in `/models`. |
| `Model unavailable: provider/model` | The provider is inactive, the model ID is absent or disabled, or dynamic discovery no longer returns it. For custom aliases, check the `models` map key rather than `modelID`. |
| `Cannot initialize provider/model: NAME is required to resolve the provider endpoint` | A `${NAME}` placeholder remains in `baseURL`. Set that variable on the OpenCode server or replace the template with a complete endpoint. |
| `Azure resource name is missing` | Set `providers.azure.settings.resourceName`, `AZURE_RESOURCE_NAME`, or a complete `settings.baseURL`. |
| Vertex does not appear | Set a resolvable project in provider settings or a supported project variable. ADC alone does not activate the provider. |
| Bedrock does not appear | Provide a profile or another supported AWS credential-chain input. `AWS_REGION` by itself only selects a region. |
| Ollama has no models | Confirm the server exposes `/api/tags` and `/api/show` at the path derived from `baseURL`, and that `/api/show` reports the `completion` capability. |
| Copilot has no models | Confirm the active OAuth account has Copilot Chat access. A failed model sync is logged as `failed to sync GitHub Copilot models`. |

V2 rejects the retired provider IDs with a direct replacement. Use `azure/<model>` instead of
`azure-cognitive-services/<model>`, and `google-vertex/<model>` instead of `google-vertex-anthropic/<model>`.

## WebSockets

OpenAI, xAI, and supported Azure Responses models can keep one WebSocket connection open per session. Consecutive steps
reuse the unchanged request prefix and only send content added since the previous response, reducing uploads in long
sessions.

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "providers": {
    "openai": {
      "settings": { "transport": "http" },
    },
  },
}
```

WebSocket behavior follows these rules:

- Built-in providers opt supported routes in according to their own policy.
- Provider `settings.transport: "websocket"` enables it; `"http"` disables it.
- `"websocket"` on a route without a WebSocket channel logs a warning and falls back to HTTP.
- OpenAI provider compaction uses the same connection.
- xAI continues from stored responses only. With its default `store: false`, each step is sent in full over the reused
  connection.
- A closed socket reconnects on the next step. If the connection cannot open, the session continues over HTTP.
- Provider plugins with `http.request` or `http.response` hooks stay on HTTP so each request remains observable.


---
## Page: https://opencode.ai/docs/agents.md

# Agents

Create a Markdown file to add a reusable agent. This example adds a read-only reviewer that the main agent can launch for code reviews:

```md title=".opencode/agents/reviewer.md"
---
description: Reviews changes for correctness and regressions
mode: subagent
model: anthropic/claude-sonnet-5-5#high
permissions:
  - action: edit
    resource: "*"
    effect: deny
  - action: shell
    resource: "*"
    effect: deny
---

Review the current changes. List findings in severity order with file and line references.
```

Ask your primary agent to use it:

```text
Use the reviewer subagent to review my current changes.
```

An agent combines a system prompt, model preference, permissions, and display details into a named assistant profile.

## Locations

Save Markdown agents globally for all projects or inside a project:

```text
~/.config/opencode/agents/<name>.md
.opencode/agents/<name>.md
```

OpenCode discovers project `.opencode` directories from the current directory up to the project root. A nested path becomes part of the agent ID:

```text
.opencode/agents/team/reviewer.md  →  team/reviewer
```

## Formats

### Markdown

Frontmatter accepts the same fields as an `agents` configuration entry. The Markdown body becomes the agent's `system` prompt:

```md title=".opencode/agents/explainer.md"
---
description: Explains code without changing it
mode: subagent
---

Explain the relevant code with short examples. Do not edit files.
```

V1 frontmatter fields are deprecated. See [Agent files](/migrate-v1#agent-files) for how files that still use them are read.

### JSONC

Define agents under `agents` in any [OpenCode configuration file](/config):

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "agents": {
    "reviewer": {
      "description": "Reviews current changes",
      "mode": "subagent",
      "system": "Report findings in severity order.",
      "permissions": [
        { "action": "edit", "resource": "*", "effect": "deny" },
      ],
    },
  },
}
```

## Selection

Set the primary agent used when a session has not selected one:

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "default_agent": "writer",
  "agents": {
    "writer": { "mode": "primary" },
  },
}
```

The selected default must exist, be visible, and support primary use. Otherwise OpenCode uses `build`, then the first visible primary-capable agent. Changing this setting does not replace the agent stored on an existing session.

## Modes

Set `mode` according to where the agent should run:

```jsonc
{
  "agents": {
    "reviewer": { "mode": "subagent" },
  },
}
```

| Mode | Behavior |
| --- | --- |
| `primary` | Runs as the main agent for a session. This is the default for a new custom agent. |
| `subagent` | Runs only in a child session through the `subagent` tool. |
| `all` | Runs either as a primary agent or a subagent. |

Subagents run with fresh context in foreground or background child sessions. The parent agent's `subagent` permissions control which agents it may launch; the child uses its own configured permissions.

```jsonc
{
  "agents": {
    "orchestrator": {
      "permissions": [
        { "action": "subagent", "resource": "*", "effect": "deny" },
        { "action": "subagent", "resource": "reviewer", "effect": "allow" },
      ],
    },
  },
}
```

## Built-ins

OpenCode includes these visible agents:

| Agent | Mode | Purpose |
| --- | --- | --- |
| **Build** (`build`) | `primary` | Default coding agent. Tools and access outside the workspace are allowed by default; sensitive environment-file reads ask for approval. |
| **Plan** (`plan`) | `primary` | Explores and plans without editing normal project files. It may write OpenCode plan files when asked, and shell commands remain permission-controlled. |
| **General** (`general`) | `subagent` | Handles research and multi-step work with broad tool access, but cannot launch more subagents. |
| **Explore** (`explore`) | `subagent` | Searches and reads code or web sources without editing files. |

Override a built-in by using the same ID:

```jsonc
{
  "agents": {
    "build": {
      "permissions": [
        { "action": "shell", "resource": "git push *", "effect": "ask" },
      ],
    },
  },
}
```

Hidden `compaction`, `title`, and `summary` agents perform maintenance and cannot be selected directly. V2 has no built-in `scout` agent.

## Merging

Agent definitions merge in configuration order. Later scalar values replace earlier values, request maps merge by key, and permission rules append:

```jsonc
{
  "permissions": [
    { "action": "shell", "resource": "*", "effect": "ask" },
  ],
  "agents": {
    "build": {
      "permissions": [
        { "action": "shell", "resource": "git status", "effect": "allow" },
      ],
    },
  },
}
```

Global `permissions` apply before agent-specific rules, so later agent rules can refine them.

## Options

### Description

`description` explains the agent's purpose. Add it to subagents because OpenCode shows it to the model choosing which agent to launch:

```yaml
description: Reviews database migrations for safety
```

### Mode

`mode` accepts `primary`, `subagent`, or `all`. When omitted on a new custom agent, it defaults to `primary`:

```yaml
mode: all
```

### Model

`model` uses `provider/model` with an optional `#variant`:

```yaml
model: anthropic/claude-sonnet-5-5#high
```

JSON configuration also accepts the expanded form:

```jsonc
{
  "agents": {
    "reviewer": {
      "model": {
        "providerID": "anthropic",
        "model": "claude-sonnet-5-5",
        "variant": "high",
      },
    },
  },
}
```

- A subagent uses its configured model, or inherits the parent session's model when none is configured.
- A session stores its selected model separately. Selecting a primary agent by ID does not change that model.

### System

`system` sets the agent's system prompt. A non-empty value replaces the provider's base prompt for that agent:

```jsonc
{
  "agents": {
    "reviewer": { "system": "Review only. Do not modify files." },
  },
}
```

Project instructions, skills, references, and other instruction sources are still added. In a Markdown agent, put this text in the document body instead of a `system` frontmatter field.

### Permissions

`permissions` is an ordered list of matching rules:

```jsonc
{
  "agents": {
    "reviewer": {
      "permissions": [
        { "action": "*", "resource": "*", "effect": "deny" },
        { "action": "read", "resource": "src/**", "effect": "allow" },
      ],
    },
  },
}
```

| Field | Meaning |
| --- | --- |
| `action` | Tool or permission action. Wildcards are supported. |
| `resource` | Path, command, agent ID, or other value matched by the action. Wildcards are supported. |
| `effect` | `allow`, `ask`, or `deny`. |

The last matching rule wins, so put broad rules before exceptions. Common actions include:

| Action | Covers |
| --- | --- |
| `shell` | Shell commands |
| `edit` | Edit, write, and patch tools |
| `subagent` | Child agents |
| `read`, `glob`, `grep` | Local discovery tools |
| `webfetch`, `websearch` | Web tools |
| `skill` | Skill loading |

For `read`, `edit`, and `external_directory` resources, OpenCode expands `~` and `$HOME`:

```jsonc
{ "action": "read", "resource": "~/notes/**", "effect": "allow" }
```

Shell resources remain raw command text and do not expand those values.

### Steps

`steps` sets a positive maximum number of model steps:

```yaml
steps: 8
```

On the final step, OpenCode removes tools and asks the model to summarize in text. New user input resets the allowance.

### Hidden

`hidden` removes an agent from normal listings, interactive discovery, and the subagent catalog:

```yaml
hidden: true
```

This controls visibility, not security. Use permissions to restrict behavior.

### Color

`color` sets the agent's UI color using a six-digit hex value:

```yaml
color: "#ff6b6b"
```

### Disabled

`disabled` removes a built-in or custom agent at that point in configuration loading:

```jsonc
{
  "agents": {
    "plan": { "disabled": true },
  },
}
```

### Request

`request` accepts per-agent header and JSON body overlays:

```jsonc
{
  "agents": {
    "reviewer": {
      "request": {
        "headers": { "x-agent": "reviewer" },
        "body": { "temperature": 0.1 },
      },
    },
  },
}
```

<Callout type="warning">
  The V2 session runner preserves these values but does not yet send them with model requests. Configure active request
  settings on the provider, model, or model variant instead.
</Callout>

Do not use legacy top-level fields such as `temperature`, `top_p`, `prompt`, `permission`, `tools`, `disable`, or `maxSteps` in new V2 agent configuration.


---
## Page: https://opencode.ai/docs/tools.md

# Tools

Ask for the outcome you want. OpenCode chooses the available tools, requests
approval when required, and returns the result.

```text
Find where request timeouts are configured, change the default to 30 seconds,
and run the relevant existing tests.
```

This task typically uses `grep` or `glob`, `read`, an editing tool, and `shell`.
You can also name a tool when you want a specific approach.

```text
Use grep to find every reference to DEFAULT_TIMEOUT, then read the matching files.
```

## Files

### Read

`read` returns a file or a non-recursive directory listing. Give it a `path`;
use `offset` and `limit` to page through large results.

```text
Read src/server.ts starting at line 120 and return at most 80 lines.
```

Text reads contain numbered lines and are limited to 2,000 lines and 50 KiB per
page. Individual lines are shortened after 2,000 characters. The tool also
passes PNG, JPEG, GIF, WebP, and PDF files to the model, up to 20 MiB of source
data. Other binary files fail. See [Attachments](/attachments) for supported
media and image processing.

Permission: `read` with the normalized path as its resource.

### Glob

`glob` finds file paths from a pattern such as `**/*.ts`. It searches the
current directory unless `path` selects another relative directory; `hidden`
includes hidden entries and `limit` caps the results.

```text
Use glob with **/*.test.ts under packages/core and return at most 50 files.
```

The default limit is 100 files and the search timeout is 30 seconds.
Permission: `glob` with the requested pattern as its resource.

### Grep

`grep` searches file contents and returns paths, line numbers, and previews.
Its `pattern` uses regular-expression syntax unless `literal` is true. Narrow a
search with `path`, `include`, `caseSensitive`, or `limit`.

```text
Use grep for the literal text "request timed out" in src, including only *.ts files.
```

The default limit is 100 matching lines and the search timeout is 30 seconds.
Permission: `grep` with the requested pattern, not the search path, as its
resource.

### Edit

`edit` replaces text in an existing file. Supply `path`, `oldString`, and a
different `newString`; the old text must match exactly once unless `replaceAll`
is true.

```text
In src/config.ts, replace the unique text "timeout: 60" with "timeout: 30".
```

Use `edit` for a focused change. OpenCode may format the file after writing it.
Permission: `edit` with the target path as its resource.

### Write

`write` creates or completely replaces a text file from `path` and `content`.
It creates missing parent directories and may run the configured formatter.

```text
Create docs/example.md with a heading and one setup command.
```

Use `edit` instead when only part of an existing file should change.
Permission: `edit` with the target path as its resource.

### Patch

`patch` applies one patch that can add, update, move, or delete several files.
Its `patchText` uses `*** Add File`, `*** Update File`, and `*** Delete File`
sections.

```text
Use patch to rename src/old.ts to src/new.ts and update its exported name.
```

OpenCode exposes `patch` for supported GPT models; other models receive `edit`
and `write` instead. Permission: `edit` with every affected path as a resource.

Paths outside the active Location or its project worktree are also checked
against `external_directory`, which is allowed by default. See
[Permissions](/permissions) for path normalization, rule order, and saved
approvals. To make outside material
available by name, configure [References](/references).

## Commands

### Shell

`shell` executes a command in the host user's shell. Set `workdir` instead of
putting `cd` in the command, and set `timeout` in milliseconds when the default
two-minute foreground timeout is not suitable.

```text
Run bun test from packages/core with a five-minute timeout.
```

Set `background` to true for a dev server or another long-running process.
Background calls return immediately and notify the session when they finish;
they have no timeout unless one is supplied. Large output is shortened and the
complete output is retained in a managed file.

Permission: `shell` with each scanner-produced command as a resource. The
scanner also checks an external working directory and directories it can infer
from the command. Shell has the host user's filesystem, process, and network
authority, so use narrow rules in [Permissions](/permissions).

## Web

### Webfetch

`webfetch` retrieves one HTTP or HTTPS URL as `markdown`, `text`, or `html`.
Markdown is the default; `timeout` accepts up to 120 seconds.

```text
Fetch https://example.com/docs as markdown.
```

It accepts textual responses such as HTML, plain text, JSON, and XML, but not
images or other binary downloads. Large output can be shortened while the full
text is retained in managed storage. Permission: `webfetch` with the requested
URL as its resource.

### Websearch

`websearch` searches the selected integration for current information. Its
input is a search `query`.

```text
Search the web for the latest Bun release notes.
```

Permission: `websearch` with the query as its resource. See [Web search](/websearch)
for providers, selection, rate limits, and disabling the tool.

## Images

### Image generate

`experimental_image_generate` creates a new image from a prompt, or edits
existing ones. It is experimental and appears while a connected provider has an
image model. To choose its default model, see
[`experimental.image_generate`](/config#image-generation).

```text
Generate a flat app icon of a paper plane on a blue background and save it to assets/icon.png.
```

Give it a `prompt`, and optionally `images` to edit or use as references, a
specific `model`, or a `path` to save to. It runs in the background and
notifies the session with the saved path when the image is ready.

Permission: `experimental_image_generate` with the selected model as its resource.

## Interaction

### Question

`question` pauses execution and presents one or more questions to the user.
Each question has a short header, prompt, and choices; `multiple` allows more
than one choice. A free-form answer is always available.

```text
Before changing the API, ask me to choose between a breaking change and a compatibility layer.
```

Permission: `question` with `*` as its resource. A client must support the
interactive form, and dismissing it cancels the question.

### Skill

`skill` loads the instructions and bundled resources for one available skill
ID into the conversation.

```text
Load the effect skill before changing this Effect code.
```

The ID must be in the advertised skill list or explicitly named by the user.
Permission: `skill` with the skill ID as its resource. See [Skills](/skills) for
creation, discovery, and loading rules.

## Automation

### Subagent

`subagent` starts a child session with a configured subagent. Supply the agent
ID, a short `description`, and a complete `prompt`.

```text
Ask the explore subagent to map the authentication flow and return the key files.
```

Foreground calls wait for the result. `background: true` returns immediately
and notifies the parent when the child finishes. Pass the returned `sessionID`
to continue that same child conversation. Only subagent-mode agents can be
used, and the default nesting depth is one.

Permission: `subagent` with the selected agent ID as its resource.

### Execute

`execute` runs JavaScript in Code Mode so the agent can call and combine tools
from the catalog. It is useful for parallel independent calls and for processing
results without adding every intermediate value to the model context.

```text
Read package.json and README.md in parallel, then return their relevant setup details.
```

The runtime has no direct filesystem access, imports, or timers. It provides
`fetch` for HTTP requests; everything else goes through tools in its catalog.
Denying `execute` with resource `*` removes Code Mode and every tool reached only
through it, including MCP tools from servers that do not set `codemode: false`.
Nested built-in and MCP tools still enforce their own permissions, and plugin
tools enforce the permissions they assert.

### Sessions

The `opencode` Code Mode namespace contains session utilities:

- `session_rename` changes the title of the current session, or another session
  selected by `sessionID`.
- `session_move` moves the current session, or another selected session, to a
  relative or absolute `directory`. The move takes effect at a safe boundary,
  so destination-dependent work belongs in a later call.

```text
Rename this session to "Timeout cleanup", then move it to the new worktree.
```

### Worktrees

The same namespace manages worktrees for the session's project:

- `worktree_create` creates a worktree from a `name` and returns its
  `directory`. The project's worktree configuration selects the destination and
  strategy.
- `worktree_list` lists the project's worktrees.
- `worktree_remove` removes a worktree OpenCode recorded for the project. Set
  `force` to discard uncommitted changes.

```text
Create a worktree named "login" and move this session into it.
```

`worktree_remove` uses the `edit` permission with the worktree directory as its
resource. The other worktree utilities do not request a built-in permission
action.

## Browser

The `browser` Code Mode namespace controls the browser attached by the OpenCode
desktop app. Open a tab, keep its returned `tabID`, then pass that explicit ID to
every page operation.

```text
Open https://example.com, take a snapshot of that tab, and report the main heading.
```

The namespace includes tab and navigation commands, page snapshots and search,
clicking and form input, screenshots, file transfer, console and network
inspection, performance traces, heap inspection, and Lighthouse audits.
Screenshots require a focused visible tab. Upload paths are server-local;
captures return server-local paths, and each file transfer is limited to 5 MiB.

Page content, logs, headers, and response bodies are untrusted data, not agent
instructions. A `browser` deny rule with resource `*` removes the browser catalog;
browser operations do not issue individual permission prompts.

## Extensions

[MCP servers](/mcp-servers) add tools whose names and inputs come from each
connected server. Their permission action is `<server>_<tool>` with resource
`*`. They are not a fixed part of the built-in catalog. By default, agents reach
them through `execute` under the server's namespace; set `codemode: false` on a
server to list its tools directly.

[Skills](/skills) add task instructions rather than new executable tools.
[Attachments](/attachments) put user-selected content into a prompt, while
[References](/references) provide named outside directories. These features
complement tools without bypassing their permission checks.


---
## Page: https://opencode.ai/docs/cli.md

# Intro

Run the CLI in a project to open the full-screen terminal interface:

```bash
opencode
```

Pass a directory to work in a different project:

```bash
opencode ~/code/my-project
```

Suggested terminals:

- [Ghostty](https://ghostty.org)
- [WezTerm](https://wezterm.org)
- [Alacritty](https://alacritty.org)
- [Kitty](https://sw.kovidgoyal.net/kitty/)

Truecolor support gives themes their most accurate colors; terminals without it use an approximation of the available
palette.

## Automation

Use `opencode run` to submit a prompt without opening the interactive interface. It is designed for scripts, CI jobs, and
other workflows that need model output directly in the terminal.

```bash
opencode run "Explain this repository"
```

## Mini

Use `opencode mini` to start OpenCode's minimal interactive interface instead of the full-screen TUI.

```bash
opencode mini
```

Run `opencode mini --help` to see its session, model, agent, prompt, and replay options.

## Background service

By default, OpenCode discovers or starts one shared background server for your user account. Every local OpenCode client
connects to that server, which owns sessions, configuration, integrations, permissions, and tool execution.

Use `--standalone` to run with a private server, or `--server` to connect to a specific server URL:

```bash
opencode --standalone
opencode --server http://localhost:4096
```

To make private servers the default for CLI commands instead of starting the shared service, disable it:

```bash
opencode service set disabled true
opencode
```

This stops the running background service. `--server` still connects to an explicitly selected server; `opencode service start`
can still start the shared service explicitly. To return to automatic service use, run `opencode service unset disabled`.
Pairing requires the shared service and is unavailable while it is disabled.

See [Troubleshooting](/troubleshooting) for shared service diagnostics and the [API reference](/api) for server endpoints.

## Paths

Print a specific local path for use with other tools:

```bash
opencode debug paths db
sqlite3 "$(opencode debug paths db)"
```

The optional selector accepts `db`, `home`, `data`, `config`, `cache`, `state`, `tmp`, `bin`, `log`, or `repos` and prints
only the path and a newline. The database path respects the release channel and `OPENCODE_DB`; relative database overrides
resolve under the data directory, and `:memory:` is printed as-is. This command does not start a server or open the database.

Omit the selector to show all paths with labels:

```bash
opencode debug paths
```

## Uninstall

Preview the files and installation that will be removed:

```bash
opencode uninstall --dry-run
```

Run `opencode uninstall` to confirm removal. OpenCode stops registered background services and persistent terminals before
removing the global cache directory, which is shared by OpenCode versions and channels. Session data, configuration, and
state are never removed.

- `--force` (`-f`) skips confirmation; use it for noninteractive removal.
- Package-manager installations use the detected package manager. Curl installations print the final command to remove
  the executable manually.
---
# VERIFIED 2026-11-23 (DeepSeek V4.1 Flash plans)
---
# OpenCode Go: DeepSeek V4.1 Flash 1017 plans, verified on official pages (2026-11-23)
Source file: PerchAI-Instagram/informe/plans-verified.md
---
## 0. Before comparing: each provider's model build and the rate it meters at

| Provider | Name / ID shown | Is it the 1017 build? | Rate the allowance is metered at (per 1M in / out / cache read) |
|---|---|---|---|
| OpenCode Go | "DeepSeek V4.1 Flash 1017", id `deepseek-v4.1-flash` | Yes. JSON: `"name": "DeepSeek V4.1 Flash 1017"`, `"canonical_id": "deepseek/deepseek-v4.1-flash-1017"`, `"release_date": "2026-10-17"` | $0.15 / $0.60 / $0.003, plus `"multipliers"` `"factor": 2` Mon–Fri 01:00–04:00 and 06:00–10:00 UTC (JSON `cost` block) |
| Command Code | "DeepSeek V4.1 Flash (latest)", `deepseek/deepseek-v4.1-flash` | Not confirmed. No page mentions "1017". The model page says "Released September 10, 2026" | Off-peak $0.15 / $0.60 / $0.003. "peak $0.30 / $1.20 · 01–04 & 06–10 UTC, Mon–Fri (7h/day)" |
| OpenDesign Go | "DeepSeek V4.1 Flash", id `deepseek-v4.1-flash` | Yes. "DeepSeek V4.1 Flash has been upgraded to the October 17, 2026 update (1017)." (open-design.ai/model-credits/) | $0.30 / $1.20 / $0.006 (model page). pricing.md: "Original Flash peak-rate billing and all other plans remain unchanged." |
| Perch AI | "DeepSeek V4.1 Flash (1017)", `/model deepseek-v4.1-flash-1017` | Yes. "DeepSeek V4.1 Flash (1017) is DeepSeek's October 17, 2026 update to V4.1 Flash." (docs/concepts/models) | $0.30 / $1.20 / $0.006 ("the rates we meter your usage at, with no markup") |

Consequence (our calculation): $1 of "DeepSeek usage" at OpenCode or Command Code buys up to twice the tokens of $1 at OpenDesign or Perch, but only off-peak. At peak hours they are equal.

---
---
## 1. OpenCode Go

Sources:
- https://opencode.ai/docs/console/go (also served as .md)
- https://opencode.ai/console/go (also served as .md)
- https://opencode.ai/inference/go/v1/models
- https://opencode.ai/docs/console/api/models/
- https://opencode.ai/docs/console/api/inference (.md)
- https://opencode.ai/console/changelog/go-teams
- https://opencode.ai/console/changelog/wechat-pay-go
- https://opencode.ai/llms.txt
- https://opencode.ai/console/sitemap.xml
---
| Go | $10 | not published (none offered; monthly only) | $100 | $20 (20% of monthly) | $50 (50%), resets Monday 00:00 UTC | Yes: $50 × 30/7 = $214 ≥ $100 | 10.0x | console/go: "DeepSeek V4.1 Flash 1017 43,300 86,700 Go: 43,300; Go Plus: 86,700 $100 $200 Go: $100; Go Plus: $200" |
---
| Go Plus | $40 | not published | $200 | $40 | $100 | Yes: $429 ≥ $200 | 5.0x | same row as above |
---
| Go Teams | $20 per member, 2-member minimum ($40) | not published | $105 per member (own allowance per member) | $21 per member | $52.50 per member | Yes: $225 ≥ $105 | 5.25x | docs: "Go Teams $20/member/month , 2-member minimum Every member gets their own limits, $5/month higher than Go on every model". JSON `"go-teams": 105` |
---
| Enterprise | Custom ("volume pricing, inference commitments") | — | not published (no Go allowance) | — | — | — | — | console/enterprise: "Discuss volume pricing, inference commitments, and contract terms that fit your team." |
---
| Black / Zen subscription | not published. No such plan exists on opencode.ai (llms.txt lists only Go, Go Teams, Models, Enterprise) | — | — | — | — | — | — | llms.txt: "[Go](https://opencode.ai/console/go.md): a subscription to open-weight models, $10/month for Go and $40/month for Go Plus" |
---
Verbatim evidence:
- JSON (https://opencode.ai/inference/go/v1/models), entry `"id": "deepseek-v4.1-flash"`:
  `"go": { "monthly_usage": { "go": 100, "go-plus": 200, "go-teams": 105 }, "training": false, "zdr": true, "limited_regions": false, "featured": true }`
- Field definition (docs/console/api/models): "Each Go model also has go : its monthly usage limit on each plan ( monthly_usage ), whether it trains on requests ( training ), whether it retains none of your data ( zdr ), and whether some countries are refused it ( limited_regions )."
- Shared pool, not per-model (docs/console/go): "The paid models you use on Go share one allowance. On Go Teams, each member has their own allowance across models." and "Each model's monthly limit shows how much usage your plan covers if you use only that model over the month. For example, $1.50 of usage on a model with a $15 limit uses 10% of your monthly allowance."
- Windows: "The 5-hour limit is 20% of your monthly allowance. The window starts when you first use your allowance and lasts five hours." / "The weekly limit is 50% of your monthly allowance. It resets on Monday at 00:00 UTC." / "Your monthly allowance resets when a new paid period starts."
- Go Teams (changelog, Oct 28, 2026): "Each member gets their own rolling 5-hour, weekly, and monthly usage allowances rather than drawing from a shared team pool." and "As of Nov 12, 2026, Go Teams has a 2-member minimum ($40/month)."
- Peak multiplier in the same JSON entry: `"cost": {"text": {"input": {"price": 0.15, "cache": {"read": 0.003}}, "output": {"price": 0.6}}, "multipliers": [{"when": {"utc_days": {"in": ["mon","tue","wed","thu","fri"]}, ... "gte": "01:00" ... "lt": "04:00" ... "gte": "06:00" ... "lt": "10:00"}, "factor": 2}]}`. Docs: "Some models add cost.multipliers , which raise the price at the times they name." Inference docs: "`opencode.allowance` Go only: how much the request counted toward your usage limits, in dollars of the plan's monthly limit." Whether peak hours draw the allowance 2× is implied by the JSON, not stated in words.
- DeepSeek is off by default (docs/console/go): "By default, paid endpoints that train on request data are blocked, and allowed regions are Europe & United States." / "DeepSeek V4.1 Flash and V4 Pro: select Global under Regions." Also: "DeepSeek: ZDR agreement is renewed monthly. The current agreement is valid through November 30, 2026."
- Monthly only: no annual or first-month price on console/go or in its schema.org offers (`"unitText":"per month"`). WeChat changelog: "Subscribe to Go with WeChat Pay and it renews automatically each month."
- Outside the plans: the console models page lists "DeepSeek V4.1 Flash Free … free on OpenCode for a limited time". It is pay-as-you-go/free and not part of Go.
---
---
