# Perch AI

> A team of AI agents that finishes the work. Perch plans the job, runs helper agents in parallel, checks their findings and cites every claim, on the web, on your desktop and in your terminal.

Perch runs on the web at chat.perchai.app, as Perch Terminal Desktop, and as the Perch CLI (`npm install -g perchai-cli`), with one account and memory across all three. Plans, prices and usage limits change, so the pricing page and the plan guides below are the current source, and the docs describe what each feature does today.

The English pages are listed here. The marketing pages and docs are also published in Spanish, Thai, Indonesian, Vietnamese, Traditional Chinese and Japanese, under /es, /th, /id, /vi, /zh-tw and /ja.

Every page on the site, with a one-line description, is listed in https://www.perchai.app/llms.txt. Below is the full text of the docs and the research articles.

---

# Model promotions

URL: https://www.perchai.app/docs/plans/model-promotions

> Free model offers, plan eligibility, how promotional usage counts, and what happens when an offer ends.

Perch sometimes offers free access to additional models for a limited time. Each offer names the models, the eligible plans, and when it ends. Look for **Promo** in the model picker and check **Settings → Usage** for your remaining usage.

## Current promotions

**Qwen 3.8 Max on Starter** runs from October 25, 2026, at 4 p.m. Eastern until November 20, 2026, at noon Eastern. Pick Qwen 3.8 Max in the model picker in Perch Desktop, or run `/model qwen-3.8-max` in the CLI. Its usage counts toward Starter's included allowance, like every Starter model. When the offer ends, it leaves the Starter lineup. On Pro and Ultra, picking Qwen 3.8 Max during the offer does not use the manual-model allowance; its usage counts toward Roost's fair-use limits instead. On the current schedule, Qwen 3.8 Max and Qwen 3.8 Flash leave the Pro and Ultra lineup when the offer ends. [Read the announcement](https://www.perchai.app/announcements#2026-10-25-qwen-3-8-max-starter).

Qwen 3.8 Flash is no longer on Starter. On Pro and Ultra, it is a regular pinned model that uses the manual-model allowance until it leaves the lineup. GPT-6.1 Sol remains a regular pinned model on Pro and Ultra. See the [Models guide](https://www.perchai.app/docs/concepts/models) for the models available on each plan.

## Past promotions

**Crouton Alpha on every plan** ran from November 3, 2026, until November 9, 2026, when its preview ended. It has left the lineup. [Read the announcement](https://www.perchai.app/announcements#2026-11-03-crouton-alpha).

**MiniMax M3.1 Flash on Starter** ran from its launch on October 19, 2026, until October 25, 2026. It has left the Starter lineup. [Read the announcement](https://www.perchai.app/announcements#2026-10-19-minimax-m3-1-flash).

**Beam 1.0 on Starter** ran from October 16, 2026, until October 23, 2026, at 2 p.m. Eastern. Beam 1.0 stays on Pro as a regular pinned model that uses the manual-model allowance. [Read the announcement](https://www.perchai.app/announcements#2026-10-16-beam-1-0).

The **Free Launch Celebration Promo** for the Cloud Agents launch ran from October 6, 2026, at 2 p.m. Eastern until October 13, 2026, at 2:30 p.m. Eastern. Qwen 3.8 Max 0902 and Qwen 3.8 Flash were available on Starter and Pro, and GPT-6.1 Sol on Pro only. On Pro, these selections did not use the manual-model allowance and counted toward Roost's fair-use limits instead. [Read the launch announcement](https://www.perchai.app/announcements#2026-10-06-cloud-agents-launch-celebration).

## On Starter

Every model available on Starter is free to use within the plan's included allowance. No paid plan or credit card is required. Free does not mean unlimited: hosted usage still counts toward your included allowance and the usual usage limits.

See the [Starter plan guide](https://www.perchai.app/docs/plans/starter) for the included allowance and the [Models guide](https://www.perchai.app/docs/concepts/models#starter) for the current selectable lineup.

## On Pro and Ultra

Free promo models don't use your manual-model allowance. Their usage counts toward Roost's fair-use limits as the offer describes. The usual five-hour and weekly limits still apply, shared with your other Roost usage. Ultra has no five-hour limit.

If promotional usage reaches a fair-use limit, wait until the five-hour limit resets or the weekly window frees up. Desktop and CLI can offer an explicit choice to continue on your usage credits under the usual usage rules. Continuing that way requires your choice.

See the [Pro plan guide](https://www.perchai.app/docs/plans/pro) or the [Ultra plan guide](https://www.perchai.app/docs/plans/ultra) for your usage limits.

## When the offer ends

Promotional access and pricing end at the stated time. Models return to their usual plan access, and Pro selections return to their usual usage rules.

Offers may differ, so check the current announcement and the model picker before starting a task. Your usage allowance and fair-use limits still apply throughout an offer.

---

# Pro plan

URL: https://www.perchai.app/docs/plans/pro

> What Perch Pro includes, including Gemini 4 Hydrogen, Gemini 4 Carbon, Gemini 4 Argon and Claude Opus 5.5, how its separate Roost and manual-model allowances work, and what happens when a limit is reached.

Perch Pro is the paid individual plan. It costs **$10 per month during Early Access**; the list price is $20 per month. Pro includes Gemini 4 Hydrogen, Gemini 4 Carbon, Gemini 4 Argon, Claude Opus 5.5, GPT-6.1 Sol and Terra, GPT-6 Sol and Luna, Claude Sonnet 5.5 and Haiku 5.5, the GPT-5.6 family, every Roost tier, manual access to every hosted model except the Ultra-only ones, and more room for agentic work across Perch AI Web, Desktop, and CLI.

[Upgrade to Pro](https://chat.perchai.app/perchai) or [compare every plan](https://www.perchai.app/pricing). For heavier use, [Ultra](https://www.perchai.app/docs/plans/ultra) has no 5-hour limit and three times Pro's weekly room for $30 per month.

> **The important part.** Pro has two separate hosted-usage lanes. Roost and manual model selection have their own limits, so reaching a limit in one lane does not use up or pause the other.

> **Pro work stays outside the Starter Data Program.** Activity generated while Pro is active is excluded from AI training and dataset licensing, including activity under complimentary Pro access. Perch does not use Pro content or customer-identifiable activity to train models or improve products for other customers.

## Current Pro limits

One Perch Token (PT) represents $0.001 of metered hosted-model usage. These are the standard limits currently enforced for Pro accounts:

| Usage lane | Every 5 hours | Rolling 7 days | Billing period |
| --- | ---: | ---: | ---: |
| **Roost** | Fair use | Fair use | No fixed cap |
| **Manual model selection** | 15,000 PT | 37,500 PT | 75,000 PT |

The five-hour limit resets. Usage counts in fixed five-hour blocks, and when a block ends the limit starts again from zero. Each account has its own blocks, and the product shows when yours resets. The seven-day window is rolling: usage stops counting toward it as it becomes more than seven days old, so a used-up week frees gradually. The product shows when enough usage will leave it for work to resume.

The manual monthly allowance follows your subscription billing period and refreshes when that period renews. It does not reset on the first day of the calendar month unless that is also your renewal date.

## Roost usage

[Roost](https://www.perchai.app/docs/concepts/perch-roost) chooses a model for the task. Pro can use all four Roost tiers: Standard, Standard 1M, Pro, and Pro 1M.

Roost has no fixed monthly PT allowance on Pro. “Unlimited Roost” means you can continue using it throughout the billing period, subject to fair-use limits over five hours and seven days.

If the Roost five-hour limit is reached, Roost pauses until that limit resets. If the weekly limit is reached, Roost pauses until enough earlier usage leaves the seven-day window. Ordinary manual model pins remain available if their separate limits have not been reached.

These windows protect the shared service from runaway or automated bulk use. They apply across Perch AI Web, Desktop, and CLI because all three surfaces use the same account.

## Manual model usage

A manual turn is one where you pin a named hosted model instead of letting Roost choose. Pro can pin any model in the current registry except Claude Fable 5.2, Claude Fable 5.1 and GPT-6 Astra, which are Ultra only. The model picker shows the same list on Web, Desktop, and CLI.

Manual usage has three limits of its own:

- **15,000 PT every five hours**
- **37,500 PT in any rolling seven days**
- **75,000 PT per subscription billing period**

If the five-hour manual limit is reached, named-model pins pause until it resets. If the weekly manual limit is reached, they pause until enough usage leaves the seven-day window. Roost remains available. If the 75,000 PT billing-period allowance is reached, switch back to Roost or wait for the next billing period.

From time to time, Perch may discount a manual model or make it free. Promoted manual usage may count toward the Roost fair-use window instead of the ordinary manual window. The promotion shown in the product describes how that usage counts.

## What Pro includes

| Capability | Pro access |
| --- | --- |
| Roost tiers | Standard, Standard 1M, Pro, and Pro 1M |
| Named models | Every hosted model except the Ultra-only ones, on Web, Desktop, and CLI; Gemini 4 Hydrogen leads the list |
| Context window | Up to 1M tokens through the Standard 1M and Pro 1M tiers on Desktop and CLI |
| Effort control | Included; set how hard the model thinks |
| [Flock](https://www.perchai.app/docs/concepts/flock) | Included, with Pro model access and Pro usage limits |
| [Cloud agents](https://www.perchai.app/docs/using-perch/cloud-agents) | Included, in beta |
| [Routines](https://www.perchai.app/docs/using-perch/routines) | Included, in beta |
| [Remote control](https://www.perchai.app/docs/using-perch/remote-control) | Included, in beta |
| [Notifications on your phone](https://www.perchai.app/docs/using-perch/mobile) | Included, for cloud and remote control runs |
| [CLI agents](https://www.perchai.app/docs/using-perch/cli-agents) | Included, in Perch Desktop |
| [Image generation](https://www.perchai.app/docs/using-perch/image-generation) | Included; the agent can make images in Perch Desktop and the CLI |
| [The Chats tool](https://www.perchai.app/docs/using-perch/the-chats-tool) | Included; the agent can list your other chats, look at one, message it, or stop it, in Perch Desktop and the CLI |
| Financial suites | Included, with Pro model access and Pro usage limits |
| Writing Studio and citation verification | Included |
| [Images and scans](https://www.perchai.app/docs/concepts/vision) | Read by models that see images; a text-only model works from text |
| [Voice dictation](https://www.perchai.app/docs/using-perch/dictation) | In beta on Web and Desktop; does not use Perch allowances |
| Surfaces | Web, Desktop, and CLI under one account |
| Bring your own key | Available; usage paid to your provider does not consume Perch allowances |
| Direct API access | Not included |

The financial suites also exist on Starter. On Pro, their hosted model calls can use the premium registry and the larger, separate Pro usage lanes described above. Flock, the effort control, cloud agents, Routines, remote control, phone notifications, CLI agents, image generation, and the Chats tool are not part of Starter. A Starter account holding an [Unlimited DeepSeek pass](https://www.perchai.app/docs/plans/unlimited-deepseek#pro-features-on-starter) has them while the pass runs.

## Full Pro model lineup

Selections outside a free promotional offer draw from the same Pro manual-selection allowance: **$15 every five hours**, **$37.50 per rolling seven days**, and **$75 per subscription billing period**. The amounts beside each model are shared limits, not separate allowances for each model. Roost has its own usage lane, described above.

[![The full Perch Pro hosted model lineup, led by Gemini 4 Hydrogen. Every model shares the same $15 five-hour manual-selection limit and $75 billing-period allowance.](https://www.perchai.app/cards/pro-model-usage.png)](https://www.perchai.app/cards/pro-model-usage.png)

[Open the full-size lineup graphic](https://www.perchai.app/cards/pro-model-usage.png). Model availability may change; see the [Models guide](https://www.perchai.app/docs/concepts/models) for current availability and rates.

## Billing and cancellation

Early Access Pro is $10 per month, discounted from the $20 list price. If you subscribe at the Early Access price, that rate continues on renewal unless Perch gives advance notice of a change.

You can cancel from **Settings → Billing**. Pro stays active through the paid period, then the account moves to Starter. Perch does not automatically charge usage overages. Bring-your-own-key usage is billed separately by the provider whose key you use.

## Data handling on Pro

The [Starter Data Program](https://www.perchai.app/docs/plans/starter#starter-data-program) does not apply to interactions generated while Pro is active, whether Pro access is paid or complimentary. Bring-your-own-key and self-hosted usage is also excluded on every plan. Plan eligibility is determined when an interaction is generated, so upgrading to Pro does not reclassify earlier Starter activity and a later move to Starter does not reclassify earlier Pro activity.

Perch may process Pro data as needed to provide, secure, maintain, debug, support, meter, and enforce the service, including by sending the material needed for a request to an approved inference provider. Perch does not sell or license Pro User Content or customer-identifiable activity, or use it to train models or improve products for other customers. See [Security and data](https://www.perchai.app/docs/concepts/security) and the [Privacy Policy](https://www.perchai.app/privacy) for details.

## Check your usage

Open **Settings → Usage** to see the active Roost and manual windows, your manual billing-period allowance, and when constrained usage will become available again. In the CLI, run `/usage`.

## Related pages

- [Pricing](https://www.perchai.app/pricing) compares Starter, Pro, Ultra, and Enterprise.
- [Ultra plan](https://www.perchai.app/docs/plans/ultra) explains Ultra's limits and its Ultra-only models.
- [Models](https://www.perchai.app/docs/concepts/models) lists the current hosted registry and base rates.
- [Perch Roost](https://www.perchai.app/docs/concepts/perch-roost) explains automatic routing and tiers.
- [Bring your own key](https://www.perchai.app/docs/using-perch/bring-your-own-key) explains usage outside Perch-hosted allowances.
- [Security and data](https://www.perchai.app/docs/concepts/security) explains how Perch handles your files and model requests.

---

# Starter plan

URL: https://www.perchai.app/docs/plans/starter

> What free Starter includes, how hosted and bring-your-own-key usage differ, and how the Starter Data Program works.

Starter is the free individual plan. It includes Perch AI Web, Desktop, and CLI under one account, a rotating list of frontier models subject to availability, and up to **20,000 PT of Perch-funded hosted usage each month**. No credit card is required.

[Start with Starter](https://chat.perchai.app/perchai) or [compare every plan](https://www.perchai.app/pricing).

## What Starter includes

| Capability | Starter access |
| --- | --- |
| Hosted usage | Up to 20,000 PT each month |
| Hosted models | A rotating list of frontier models, subject to availability |
| Financial suites | Included with Starter model access and limits |
| [Flock](https://www.perchai.app/docs/concepts/flock) | Not included; Flock is on Pro and Ultra |
| Writing Studio and citation verification | Included |
| [Images and scans](https://www.perchai.app/docs/concepts/vision) | Read by models that see images; a text-only model works from text |
| [Voice dictation](https://www.perchai.app/docs/using-perch/dictation) | In beta on Web and Desktop; does not use the hosted allowance |
| Surfaces | Web, Desktop, and CLI under one account |
| Bring your own key | Available; usage paid to your provider does not consume the Starter allowance |
| Direct API access | Not included |

One Perch Token (PT) represents $0.001 of metered hosted-model usage. Starter usage refreshes each month. The product shows the active allowance in **Settings → Usage**; in the CLI, run `/usage`.

Some features are not part of Starter: [Flock](https://www.perchai.app/docs/concepts/flock), [cloud agents](https://www.perchai.app/docs/using-perch/cloud-agents), [Routines](https://www.perchai.app/docs/using-perch/routines), [remote control](https://www.perchai.app/docs/using-perch/remote-control), [CLI agents](https://www.perchai.app/docs/using-perch/cli-agents) in Perch Desktop, [image generation](https://www.perchai.app/docs/using-perch/image-generation), [the Chats tool](https://www.perchai.app/docs/using-perch/the-chats-tool), [notifications on your phone](https://www.perchai.app/docs/using-perch/mobile), and the effort control. They come with [Pro](https://www.perchai.app/docs/plans/pro) and [Ultra](https://www.perchai.app/docs/plans/ultra). A Starter account holding an [Unlimited DeepSeek pass](https://www.perchai.app/docs/plans/unlimited-deepseek#pro-features-on-starter) has them while the pass runs.

## Models you can select

The current free lineup includes **DeepSeek V4.1 Flash** and **GLM 5.3 Flash**, plus **Qwen 3.8 Max** until November 20, 2026, at noon Eastern. GPT-6.1 Sol is Pro only.

All Starter models are free within your included allowance; their usage still counts. The lineup rotates, so the model picker shows what is available to your account. See [Models](https://www.perchai.app/docs/concepts/models#starter) for commands and [Model promotions](https://www.perchai.app/docs/plans/model-promotions) for how offers work.

## Hosted usage and private inference

Starter's included allowance is Perch-funded hosted usage delivered through Perch AI Web, Desktop, and CLI. Perch's internal application endpoints are not a public API.

You can instead add your own key from an OpenAI-compatible provider or point Perch at a self-hosted endpoint. That inference is paid for and governed by you and your provider. It does not consume the Starter allowance and is excluded from the Starter Data Program described below.

## Starter Data Program

The free plan includes a data program that helps support Perch-funded hosted usage. It is enabled by default after a versioned notice is shown and can be turned off at any time in **Settings → Privacy**.

The program applies only when all of these are true:

- the interaction is generated on Starter;
- Perch is funding the hosted model request;
- the Starter Data Program is enabled; and
- the required program notice and acknowledgement have occurred.

It does not apply to Pro, Ultra, Enterprise, active or complimentary Pro or Ultra access, bring-your-own-key usage, or self-hosted model usage. It also does not apply to work done while you hold an [Unlimited DeepSeek pass](https://www.perchai.app/docs/plans/unlimited-deepseek). Eligibility is based on the plan and inference source at the time an interaction is generated. Upgrading or downgrading later does not reclassify earlier activity.

The program applies prospectively to eligible interactions generated on or after **September 13, 2026**. New Starter users see the program notice when selecting the plan. Existing Starter users participate prospectively only after acknowledging the notice. Historical activity is not included without separate explicit authorization.

## What Derived Training Data can contain

Perch may process eligible Starter activity into **Derived Training Data** through filtering, redaction, abstraction, transformation, annotation, generalization, aggregation, suppression, and quality review. Derived Training Data may preserve useful task and action structure, including transformed or deidentified:

- task descriptions and model inputs and outputs;
- tool selections, tool arguments, and tool results;
- failures, retries, and recovery sequences;
- workflow steps and evaluation results; and
- approval, rejection, and correction signals.

Perch may use and commercially license Derived Training Data to develop, train, fine-tune, evaluate, benchmark, test, and improve AI models, agents, systems, datasets, and related technologies, including technologies developed by third parties.

## What is always excluded

Perch does not sell or license raw User Content through the Starter Data Program. Derived Training Data excludes:

- raw prompts, chats, model outputs, tool arguments, and tool results;
- files, documents, workspace materials, and confidential source material;
- email content and browser page content;
- personal information, names, account and profile details, and payment information;
- credentials, passwords, authentication tokens, API keys, and secrets; and
- anything that remains reasonably linkable to a person, account, workspace, customer, organization, or confidential source.

A dataset may retain the structure of an email or browser tool action only after the underlying email or browser content is removed. Records that cannot be adequately transformed, or that present a material privacy, confidentiality, intellectual-property, or security risk, are excluded.

Before Derived Training Data is used outside Perch, controls are designed to remove direct and indirect identifiers, detect secrets and sensitive content, abstract source-specific details, suppress rare identifying events, deduplicate material, and assess linkability. Recipients are contractually barred from reidentification, reconstruction of User Content, combining data to identify a source, contacting affected people or organizations, and targeted advertising.

## Turn the program off

Open **Settings → Privacy** and turn off **Starter Data Program**. This stops future eligible collection and use for the program. Where feasible, Perch also removes eligible records that are still raw and have not been exported or incorporated into Derived Training Data.

Completed Derived Training Data is designed so that it is no longer reasonably linkable to a source. Perch may therefore no longer be able to associate it with your account or remove it from a dataset already delivered to a recipient or from model weights already trained with it. Turning off the program does not affect processing needed to provide, secure, support, debug, meter, or enforce Perch.

## Move to Pro

[Pro](https://www.perchai.app/docs/plans/pro) adds the premium hosted models, larger, separate usage lanes, and the features Starter leaves out, such as Flock, cloud agents, Routines, and CLI agents. [Ultra](https://www.perchai.app/docs/plans/ultra) adds Claude Fable 5.2 and GPT-6 Astra, no 5-hour limit, and three times Pro's weekly room. Activity generated while Pro or Ultra is active, including complimentary Pro or Ultra access, is excluded from the Starter Data Program. Earlier eligible Starter activity is not reclassified by an upgrade.

## Related pages

- [Pricing](https://www.perchai.app/pricing) compares Starter, Pro, Ultra, and Enterprise.
- [Pro plan](https://www.perchai.app/docs/plans/pro) explains Pro allowances and data handling.
- [Ultra plan](https://www.perchai.app/docs/plans/ultra) explains Ultra allowances and data handling.
- [Models](https://www.perchai.app/docs/concepts/models) lists the hosted model registry.
- [Bring your own key](https://www.perchai.app/docs/using-perch/bring-your-own-key) explains private inference outside Perch-funded usage.
- [Security and data](https://www.perchai.app/docs/concepts/security) explains how Perch handles files, requests, and plan boundaries.
- [Privacy Policy](https://www.perchai.app/privacy#starter-data-program) provides the governing program details.

---

# Ultra plan

URL: https://www.perchai.app/docs/plans/ultra

> What Perch Ultra includes, its Roost and manual-model limits, Claude Fable 5.2 and GPT-6 Astra, and how switching with Pro works.

Perch Ultra is the plan for heavy daily use. It costs **$30 per month**. It includes everything in Pro, no 5-hour limit, three times Pro's weekly limits on both usage lanes and three times its billing-period allowance for manual model selection, and models only Ultra can pick: Claude Fable 5.2 and GPT-6 Astra, with Claude Fable 5.1 still available beside them.

[Upgrade to Ultra](https://chat.perchai.app/perchai?upgrade=ultra) or [compare every plan](https://www.perchai.app/pricing).

> **The important part.** Ultra has no 5-hour limit on either usage lane. The weekly and billing-period limits are what bound your usage, so you can use a whole week's amount in one sitting. You get a notice at 50% and again at 80% of each weekly limit. A used-up week frees gradually over the next 7 days, as earlier usage becomes more than seven days old.

## Current Ultra limits

One Perch Token (PT) represents $0.001 of metered hosted-model usage. These are the standard limits currently enforced for Ultra accounts:

| Usage lane | Every 5 hours | Rolling 7 days | Billing period |
| --- | ---: | ---: | ---: |
| **Roost** | No 5-hour limit | Fair use | No fixed cap |
| **Manual model selection** | No 5-hour limit | 112,500 PT | 225,000 PT |

The seven-day window is rolling, not a fixed block on a clock. Usage stops counting toward it as it becomes more than seven days old, so a used-up week frees gradually rather than all at once. The product shows when enough usage will leave the window for work to resume.

The manual billing-period allowance follows your subscription billing period and refreshes when that period renews. It does not reset on the first day of the calendar month unless that is also your renewal date.

### Compared with Pro

| Limit | Pro | Ultra |
| --- | ---: | ---: |
| Roost, every 5 hours | Fair use | No limit |
| Roost, rolling 7 days | Fair use | Fair use |
| Roost, billing period | No fixed cap | No fixed cap |
| Manual, every 5 hours | 15,000 PT | No limit |
| Manual, rolling 7 days | 37,500 PT | 112,500 PT |
| Manual, billing period | 75,000 PT | 225,000 PT |

Ultra's weekly limits and its manual billing-period allowance are three times Pro's. See the [Pro plan guide](https://www.perchai.app/docs/plans/pro) for how Pro's 5-hour limits reset.

## Roost usage

[Roost](https://www.perchai.app/docs/concepts/perch-roost) chooses a model for the task. Ultra uses the same four Roost tiers as Pro: Standard, Standard 1M, Pro, and Pro 1M.

Roost has no fixed monthly PT allowance on Ultra and no 5-hour limit. You can keep using it throughout the billing period, subject to one rolling seven-day fair-use limit.

If the weekly Roost limit is reached, Roost pauses until enough earlier usage leaves that window. Manual model pins remain available if their separate limits have not been reached.

This window protects the shared service from runaway or automated bulk use. It applies across Perch AI Web, Desktop, and CLI because all three surfaces use the same account.

## Manual model usage

A manual turn is one where you pin a named hosted model instead of letting Roost choose. Ultra can pin every model Pro can, plus Claude Fable 5.2, Claude Fable 5.1 and GPT-6 Astra.

Manual usage has two limits of its own on Ultra, and no 5-hour limit:

- **112,500 PT in any rolling seven days**
- **225,000 PT per subscription billing period**

In dollars, that is **$112.50 per rolling seven days** and **$225 per subscription billing period**. Pro's manual allowance is $15 every five hours, $37.50 per rolling seven days, and $75 per billing period. With no 5-hour window, the whole weekly amount is available in one sitting.

If the weekly manual limit is reached, named-model pins pause until usage leaves that rolling window. Roost remains available. If the 225,000 PT billing-period allowance is reached, switch back to Roost or wait for the next billing period.

Every pinned model draws from the same Ultra manual-selection allowance, including the Ultra-only models. The amounts are shared limits, not separate allowances for each model.

[![Perch Ultra's manual-model allowance compared with Pro's. Ultra has no 5-hour limit, $112.50 per rolling seven days and $225 per billing period; Pro has $15 every five hours, $37.50 per rolling seven days and $75 per billing period. Claude Fable 5.2 and GPT-6 Astra are only on Ultra, and every Pro model is on both plans.](https://www.perchai.app/cards/ultra-model-usage.png)](https://www.perchai.app/cards/ultra-model-usage.png)

[Open the full-size lineup graphic](https://www.perchai.app/cards/ultra-model-usage.png). Model availability may change; see the [Models guide](https://www.perchai.app/docs/concepts/models) for current availability and rates.

## Ultra-only models

Three models are available only on Ultra. Claude Fable 5.2 and GPT-6 Astra lead the list, and Claude Fable 5.1 stays available beside them:

| Model | Context window | Maximum output |
| --- | --- | --- |
| **Claude Fable 5.2** | 1M tokens | 128K tokens |
| Claude Fable 5.1 | 1M tokens | 128K tokens |
| **GPT-6 Astra** | 1.05M tokens | 128K tokens |

All three are pinned only. You pick them by hand in the model picker, and Roost never chooses them. They draw from Ultra's manual allowance like every other pinned model. Their base rates are in the [Models guide](https://www.perchai.app/docs/concepts/models#ultra).

> **Claude Fable data handling.** The host of Claude Fable 5.2 and Claude Fable 5.1 keeps prompts and replies for up to 30 days and may have people review them for safety. [Security and data](https://www.perchai.app/docs/concepts/security) explains how Perch handles model requests.

## Everything else matches Pro

Flock, the financial suites, the effort control, cloud agents, Routines, remote control, phone notifications, CLI agents, image generation, the Chats tool, Writing Studio and citation verification, images and scans, and voice dictation work on Ultra as they do on Pro. Ultra covers Perch AI Web, Desktop, and CLI under one account. Bring your own key works on Ultra, and usage paid to your provider does not consume Perch allowances. Direct API access is not included. See [What Pro includes](https://www.perchai.app/docs/plans/pro#what-pro-includes) for the details.

## Switching between Pro and Ultra

**From Pro to Ultra.** Your subscription and billing date stay the same. The prorated difference for the rest of the current billing period is charged right away, and Ultra's limits apply as soon as that payment succeeds. Usage you have already spent this period counts toward the bigger limits.

**From Starter to Ultra.** Upgrading goes through the normal checkout, as it does for Pro.

**From Ultra to Pro.** In **Settings → Billing**, choose **Switch to Pro at renewal**. The move takes effect at your next renewal, at Pro's $10 price, and Ultra stays active until then. Before the renewal you can choose **Keep Ultra** to stay on Ultra.

## Billing and cancellation

Ultra is $30 per month, billed monthly. That is Ultra's list price.

You can cancel from **Settings → Billing**. Ultra stays active through the paid period, then the account moves to Starter. Perch does not automatically charge usage overages. Bring-your-own-key usage is billed separately by the provider whose key you use.

## Data handling on Ultra

The [Starter Data Program](https://www.perchai.app/docs/plans/starter#starter-data-program) does not apply to interactions generated while Ultra is active, whether Ultra access is paid or complimentary. Bring-your-own-key and self-hosted usage is also excluded on every plan. Plan eligibility is determined when an interaction is generated, so upgrading to Ultra does not reclassify earlier Starter activity and a later move to Starter does not reclassify earlier Ultra activity.

Perch may process Ultra data as needed to provide, secure, maintain, debug, support, meter, and enforce the service, including by sending the material needed for a request to an approved inference provider. Perch does not sell or license Ultra User Content or customer-identifiable activity, or use it to train models or improve products for other customers. For Claude Fable 5.2 and Claude Fable 5.1, the model's host also keeps prompts and replies for up to 30 days and may have people review them for safety. See [Security and data](https://www.perchai.app/docs/concepts/security) and the [Privacy Policy](https://www.perchai.app/privacy) for details.

## Check your usage

Open **Settings → Usage** to see the active weekly Roost and manual windows, your manual billing-period allowance, and when constrained usage will become available again. In the CLI, run `/usage`.

## Related pages

- [Pricing](https://www.perchai.app/pricing) compares Starter, Pro, Ultra, and Enterprise.
- [Pro plan](https://www.perchai.app/docs/plans/pro) explains Pro's limits and Early Access price.
- [Models](https://www.perchai.app/docs/concepts/models) lists the current hosted registry and base rates.
- [Perch Roost](https://www.perchai.app/docs/concepts/perch-roost) explains automatic routing and tiers.
- [Bring your own key](https://www.perchai.app/docs/using-perch/bring-your-own-key) explains usage outside Perch-hosted allowances.
- [Security and data](https://www.perchai.app/docs/concepts/security) explains how Perch handles your files and model requests.

---

# Unlimited DeepSeek pass

URL: https://www.perchai.app/docs/plans/unlimited-deepseek

> What the Unlimited DeepSeek pass costs, what it unlocks, its per-minute limits, and what happens when you go over them or the pass ends.

The Unlimited DeepSeek pass is a one-time add-on that unlocks **DeepSeek V4.1 Flash 1017 (Unlimited)** in the model picker. Calls on that card have no 5-hour or weekly limits. The pass costs **$29.99 for 7 days** or **$99.99 for 30 days** and works on top of Starter, Pro, and Ultra.

[Get the pass](https://chat.perchai.app/?pass=unlimited).

> **The important part.** The Unlimited card has two per-minute limits: 10M tokens and 60 requests. Going over either one never blocks you: requests keep running, at lower priority, until the minute resets. Nothing fails because of these limits.

## Price and payment

| Pass | Price |
| --- | ---: |
| **7 days** | $29.99 |
| **30 days** | $99.99 |

- **One-time payment.** The pass is not a subscription, so nothing renews and you are not charged again.
- **Buying again adds time.** A new pass extends the one you have. For example, buying a 7-day pass with 3 days left gives you 10 days.
- **Card, Alipay, WeChat Pay or stablecoin.** You can pay any of these ways.
- **Limited seats.** Passes are sold in batches. The first batch has 25 seats, and more open as capacity is added.

## How it works with your plan

The pass sits on top of Starter, Pro, or Ultra. It adds one card to the model picker: **DeepSeek V4.1 Flash 1017 (Unlimited)**. Calls on that card have no 5-hour or weekly limits. The regular DeepSeek cards still count toward your plan's limits, as before. To use the pass, pick the card marked **(Unlimited)**.

On Pro and Ultra, that card is all the pass adds. Your plan and its limits for other models don't change.

### On Starter: Pro's features while the pass runs

On a Starter account, the pass also turns on Pro's features until it ends:

- [Flock](https://www.perchai.app/docs/concepts/flock)
- [Cloud agents](https://www.perchai.app/docs/using-perch/cloud-agents)
- [Routines](https://www.perchai.app/docs/using-perch/routines)
- [Remote control](https://www.perchai.app/docs/using-perch/remote-control)
- [CLI agents](https://www.perchai.app/docs/using-perch/cli-agents) in Perch Desktop
- [Notifications on your phone](https://www.perchai.app/docs/using-perch/mobile) when a run needs you or finishes
- [Image generation](https://www.perchai.app/docs/using-perch/image-generation) in Perch Desktop and the CLI
- [The Chats tool](https://www.perchai.app/docs/using-perch/the-chats-tool), which lets the agent list your other chats, look at one, message it, or stop it
- The [effort control](https://www.perchai.app/docs/using-perch/model-and-effort), to set how hard the model thinks

It doesn't add Pro's models or Pro's usage. The model picker keeps Starter's models, plus the Unlimited card. Everything outside the Unlimited card counts toward Starter's limits, including the model calls these features make. When the pass ends, these features turn off again.

While the pass runs, your Starter work also stays out of the [Starter Data Program](https://www.perchai.app/docs/plans/starter#starter-data-program).

## Per-minute limits

The Unlimited card has two limits, both counted per minute:

| Limit | Per minute |
| --- | ---: |
| **Tokens** | 10M, cache included |
| **Requests** | 60 |

Cached tokens count toward the 10M like any other token.

A request is one model call, not one chat message. One agent turn can make many calls: after the agent reads files, runs a command, or makes an edit, it calls the model again to decide the next step.

### Over a limit

You are never blocked. When you go over either per-minute limit, new requests run at lower priority until the minute resets. They are not held back or refused.

Nothing fails because of these limits.

## Fair use

The Unlimited card also has protections against automated abuse. They are separate from the per-minute limits above.

## Where it works

The Unlimited card is available in Perch Desktop, Perch AI Web and the CLI. In the CLI, update to the latest version, then run `/model deepseek-v4.1-flash-promo`.

The pass is for use in Perch Desktop, Perch AI Web and the CLI. Direct API access isn't included.

## When the pass ends

When your pass ends, the Unlimited card locks again. New messages use your plan's regular DeepSeek, which counts toward your plan's limits as usual. In web chat on Starter, where models aren't picked by hand, the selection goes back to Roost. Buy another pass to unlock the card again.

## Related pages

- [Pricing](https://www.perchai.app/pricing) compares Starter, Pro, Ultra, and Enterprise.
- [Starter plan](https://www.perchai.app/docs/plans/starter), [Pro plan](https://www.perchai.app/docs/plans/pro), and [Ultra plan](https://www.perchai.app/docs/plans/ultra) explain each plan's limits.
- [Models](https://www.perchai.app/docs/concepts/models) lists the current hosted registry and base rates.
- [Model promotions](https://www.perchai.app/docs/plans/model-promotions) covers limited-time model offers.

---

# What is Perch

URL: https://www.perchai.app/docs

> Perch is an AI agent you can hand real work to. It runs in your browser, on your computer, in your terminal, in the cloud, and on your phone, all on one account.

Perch is an AI agent you can hand real work to. It reads the files you already have, does the work you ask for, and shows you what it did and what its answers rest on.

A chat assistant answers a question and stops. Perch is built to carry a job through: it reads first, uses tools, checks its own work, and hands back something finished. When an answer rests on a source, Perch points to it, so you can check the claim yourself.

> **The principle.** Read first, do the work, show the source. You check, rather than trust.

## What people use Perch for

- **Coding.** Inspecting repositories, fixing bugs, and running tests and commands in a folder you choose.
- **Research.** Searching the web and your own files, then writing a report with its sources.
- **Writing.** Drafting from the documents in your folder, and revising in place.
- **Documents and data.** Reading files and exports, comparing them, and returning the evidence behind a finding.

## Where you use Perch

Perch is one product you can use in the browser, on your computer, in your terminal, and on your phone. Every one of them shares one account, one memory, and one usage allowance.

- **Perch AI Web.** A browser chat at [chat.perchai.app](https://chat.perchai.app). The fastest way to try Perch: upload a document, ask a question, and get an answer with its sources. Web search is built in.
- **Perch Terminal Desktop.** An app for macOS, Windows, and Linux (Linux is in beta) that works directly from your local folders. This is the full agent: it reads and edits files, runs commands in a terminal, and drives a browser. It updates itself. See [Desktop app](https://www.perchai.app/docs/using-perch/desktop).
- **Perch Terminal CLI.** The same agent from your terminal, for people who live on the command line. Install it with `npm install -g perchai-cli`. See the [CLI reference](https://www.perchai.app/docs/using-perch/cli).

- **Perch on your phone.** Add Perch to your phone's Home Screen from the browser, with no app store. [Perch on your phone](https://www.perchai.app/docs/using-perch/mobile) has the steps for iPhone and Android.

Start with the web chat to feel how Perch works, then move to the desktop app when you want it working on the real folders on your machine.

With Pro and Ultra, in beta, Perch can also keep working when you are away from your desk. [Cloud agents](https://www.perchai.app/docs/using-perch/cloud-agents) run a task in a private cloud workspace that keeps going after you close the tab. Pro and Ultra also open Perch Terminal in a browser, at [chat.perchai.app/agents/desktop](https://chat.perchai.app/agents/desktop).

[Remote control](https://www.perchai.app/docs/using-perch/remote-control), also in beta for Pro and Ultra, runs the messages you send from the web or your phone on your own computer, with its folders and tools.

With Pro and Ultra, the desktop app also runs [CLI agents](https://www.perchai.app/docs/using-perch/cli-agents): Claude Code and Codex, on your own plans, each in its own copy of your repo.

| Capability | Perch AI Web | Desktop & CLI |
| --- | --- | --- |
| Chat with file uploads | Yes | Yes |
| Answers with sources | Yes | Yes |
| Web search | Yes | Yes |
| Artifacts | Yes | Yes |
| Shared memory | Yes | Yes |
| Local folders, files, and terminal | No | Yes |
| Agent browser | No | Yes |
| Slash commands, goals, and deep research | No | Yes |
| Sub-agents and Flock | No | Yes |

> **Where each surface fits.** Web is the front door. Desktop and CLI are the full agent.

Perch's own screens are translated into several languages, and Perch replies in the language you write in. See [Languages](https://www.perchai.app/docs/using-perch/languages).

## What Perch can do

- [Flock](https://www.perchai.app/docs/concepts/flock): Split one hard task across a small team of agents.
- [Sub-agents](https://www.perchai.app/docs/concepts/sub-agents): Hand part of a task to a focused helper and keep the main thread clean.
- [Memory](https://www.perchai.app/docs/concepts/memory): How Perch carries context across sessions and surfaces.
- [Retrieval](https://www.perchai.app/docs/concepts/retrieval): How Perch grounds answers in your own material, not its training data.
- [Citation verification](https://www.perchai.app/docs/concepts/citations): Check an answer or a draft against your sources, claim by claim.
- [Models](https://www.perchai.app/docs/concepts/models): Roost tiers, named models, and how to choose between them.

## Next steps

- [Quickstart](https://www.perchai.app/docs/getting-started/quickstart): Get going on the web, desktop, or CLI in a few minutes.
- [How Perch works](https://www.perchai.app/docs/concepts/how-perch-works): The read-first loop behind every answer.

---

# Quickstart

URL: https://www.perchai.app/docs/getting-started/quickstart

> Get started with Perch on the web, on the desktop, from the command line, or on your phone.

Perch runs in the browser, on your computer, in your terminal, and on your phone, all on one account. Pick the one that matches how you want to work. You can move between them later without losing your memory or your usage allowance.

> **One account, one allowance.** Sign in once. Your access, memory, and usage carry across the web, desktop, CLI, and phone.

## Start on the web

The web chat is the fastest way to try Perch. There is nothing to install.

1. Go to [chat.perchai.app](https://chat.perchai.app). You can type your first message before you sign in; sending it opens sign-in with Google or GitHub. No invite code and no waitlist.
2. Upload a document, or just ask a question. A new account starts on Starter, which is free, with your first message. **See plans** opens the plan picker if you want a different one.
3. Read the answer and check the sources attached to it.

On the web you can upload documents, ask for answers with sources, turn on web search, and check a draft against the sources you added to the chat. Local folders, the terminal, and the agent browser stay on the desktop app and the CLI.

## Use the desktop app

The desktop app is the full Perch operator. It works directly from the folders on your computer.

1. Download the desktop app from the [Desktop page](https://www.perchai.app/desktop) and install it. The Mac app is signed and notarized; on Windows, follow the install notes if SmartScreen warns. On Linux (x64, in beta), install the .deb on Ubuntu or Debian, or run the AppImage on other distributions.
2. Sign in. Your web account and your desktop account are the same account. A new account picks Starter, Pro or Ultra on first sign-in.
3. Approve a folder. Start with the folder that already holds the work: cases, invoices, statements, exports, drafts, or research.
4. Ask Perch to read first. The first useful answer usually comes after Perch has inspected the files, not before.

The app keeps itself up to date. See [Desktop app](https://www.perchai.app/docs/using-perch/desktop) for installing, updating, and what each platform needs.

## Use the CLI

The CLI gives you the same operator from your terminal.

```bash
npm install -g perchai-cli   # Node 22 or newer
perch login                  # sign in with Google or GitHub
perch                         # start working in the current folder
```

Sign in once, open a terminal in the folder that holds the work, and run `perch`. The CLI and the desktop app share the same engine and the same account. The [CLI reference](https://www.perchai.app/docs/using-perch/cli) lists every command.

## Put Perch on your phone

Open [chat.perchai.app](https://chat.perchai.app) on your phone and add it to your Home Screen. It opens like an app, with no app store needed. [Perch on your phone](https://www.perchai.app/docs/using-perch/mobile) has the steps for iPhone and Android.

## Choosing Quill or Saffron

In Perch Terminal and the CLI, Perch has two voices that share one workspace, one memory, and the same tools. Either one will fix a bug, research a question, review a folder, or draft a memo:

- **Quill** is warm and literate, more present on the page.
- **Saffron** is direct and dry, leading with the finding.

Pick the one you would rather read. See [Personas](https://www.perchai.app/docs/using-perch/personas) for how to switch.

## Next steps

- Understand the engine: [How Perch works](https://www.perchai.app/docs/concepts/how-perch-works).
- Learn the commands: [Slash commands](https://www.perchai.app/docs/using-perch/slash-commands).
- Use Perch in your language: [Languages](https://www.perchai.app/docs/using-perch/languages).
- Manage your sign-in and account: [Your account](https://www.perchai.app/docs/using-perch/account).

- Keep a task running after you close the laptop: [Cloud agents](https://www.perchai.app/docs/using-perch/cloud-agents), in beta for Pro and Ultra.

---

# The agent browser

URL: https://www.perchai.app/docs/concepts/browser

> A real browser inside the desktop app that Perch drives for you, using the sessions you are already signed into.

Some work does not live in your folder. It lives behind a login: an invoice in a vendor portal, a report in an admin console, a dashboard your team pays for. The agent browser is how Perch reaches that work. It is a real browser built into the desktop app, running in a panel beside the conversation, and Perch drives it the same way you would.

## It uses the session you already have

The important part is whose browser it is. Perch does not ask each service for API access or an OAuth grant. It works inside a browser session that you control and that you signed into yourself.

That matters for two reasons. Most of the tools people actually use do not offer an API worth having, and the ones that do often gate it behind a plan you are not on. And every OAuth grant you hand out is a standing permission you have to remember to revoke. A browser session is different: it is the same access you already have, doing the same things you would do by hand.

## What Perch can do in it

Perch can navigate to a page, read what is on it, click, type, fill in forms, choose from dropdowns, press keys, scroll, hover, drag, and answer the dialogs that get in the way. It can go back and forward through history and reload, wait for a page to finish changing, and attach a file from your workspace to an upload field. Key and password files are never uploaded.

It also works on your own app. Perch can start your dev server, open the `localhost` address in the panel, read the page's console output and failed requests, and resize the page to phone, tablet, or desktop size to check a layout.

Searching the public web is a separate tool that does not need the panel. See [Web search](https://www.perchai.app/docs/concepts/web-search).

## How it reads a page

Perch works from the page's structure. A snapshot lists the actual buttons, links, and fields on the page along with its text, and Perch acts on one of those elements by reference. Every action reports what changed, and an action that cannot land says why: the control is covered by a dialog, disabled, or gone.

A screenshot is the second way in, for checking how a page looks. Whether Perch can use one depends on the model doing the work:

- **A model that sees images** takes a screenshot when the look of the page matters and reads the image itself.
- **A text-only model** cannot see screenshots. It drives the browser from the snapshot alone. No other model reads the screenshot for it.

If a task depends on how a page looks, such as checking a layout or reading a chart drawn on a canvas, pick a model that sees images. [Images and scans](https://www.perchai.app/docs/concepts/vision) lists which models do.

> **Each chat has its own tab.** Each chat drives its own tab, so two chats, or a chat and its sub-agents, can browse at the same time. A link that asks for a new window opens as another tab. The panel shows one tab at a time: the one you picked, or the newest tab of the chat you have open. Desktop versions from before tabs keep a single page that one chat at a time can use.

## Watching it work

The panel is not a black box. It opens on its own when there is something you should see, and the clearest example is a sign-in: if Perch lands on a login wall, the panel comes forward and tells you it needs you. You sign in, Perch keeps going from there. You never hand it a password, because you are the one typing it.

You can also just take the wheel. The panel has an address bar and back, forward, and reload, so you can drive it yourself at any point: go somewhere directly, get past a step Perch is stuck on, or check what it is looking at. When you are done, Perch picks up from wherever you left the page. The panel can also pop out into a window of its own.

## Where it draws the line

How much the browser does without asking depends on what the action is and where it lands:

- **Runs without asking:** reading, navigating, scrolling, hovering, typing into ordinary fields, and anything on your own app on `localhost`.
- **Checked first on any other site:** a click that submits, sends, posts, deletes, creates, or saves, an upload, and accepting a page dialog. In **Default** mode Perch asks you, and you can allow that site for the rest of the chat. In **Auto Review** the reviewer decides and asks you when it is unsure.
- **Always comes to you:** paying or buying, typing a password or a card number, granting access or signing in on your behalf, deleting an account, and accepting terms. In Default and Auto Review the reviewer cannot approve these, and allowing a site does not cover them.

**Take the Wheel** is full autonomy, so it does not stop for any of these. Use it in the browser only for tasks you would hand over completely.

Perch is also told never to change sharing or access on a guess: it does not click Share, Grant access, or "Anyone with the link" unless you asked for that change. This is deliberate: the browser is the one place where a confident wrong click has consequences outside your machine.

## Where it works

The agent browser is part of the desktop app. The CLI does not have it, and neither does the web chat, because both of those lack the browser the panel is built on. If you ask the CLI to work in a browser, it will tell you the capability is not available there rather than pretend.

## Getting started

There is nothing to turn on. Ask Perch to do something that needs the web and it will open the panel itself. Useful things to ask for:

- Pull the last three invoices from a vendor portal and reconcile them against the folder.
- Start the dev server, open the app, and tell me why the settings page renders blank.
- Go to this page and get me the numbers out of the table.

If the site needs a login you have not done yet in the panel, expect Perch to stop and ask. That is the intended flow, not a failure.

---

# Citation verification

URL: https://www.perchai.app/docs/concepts/citations

> Grounded answers cite their source, and you can check any draft claim by claim against your own material.

When Perch answers from your material or from web results, it shows where each claim came from, so you can trace an answer instead of taking it on trust.

Perch handles this in two ways: citations attached to the answers it writes, and a dedicated check for drafts you already have.

## Citations on grounded answers

When Perch answers from your material, it attaches the source behind the claim. Each cited claim points back to the passage it came from, so you can open the source and confirm it yourself. Citations to your documents and citations to web results are labeled apart, so you can tell which is which.

Just as important, Perch does not invent a source. If a line is not backed by the material Perch read, it says so or marks the line as unverified, and it does not attach a citation to it.

## Check a draft's citations

Paste a draft, such as a report or a memo, and Perch checks it claim by claim against the sources in your workspace. Each checkable claim comes back marked:

## What "verified" means, precisely

It is worth being exact about what the checker does, because precision is the whole point.

> **What the checker does and does not do.** It checks claims against the sources in your own workspace, not against the open web or outside databases. A verified result means Perch found supporting material in your sources and can show it to you. Keep the authorities you rely on in your workspace so the check is meaningful.

The checker verifies a claim against **the sources in your workspace**: the documents you have uploaded or indexed. A claim marked verified means Perch found supporting material in your sources and can show it to you. A claim marked not found means Perch did not find support in your sources.

The checker does not, on its own, confirm that an external authority exists in the world or that a citation is formatted correctly. It checks claims against the material you have given it. The practical workflow is to keep the authorities you rely on in your workspace, so that checking a draft against them is meaningful. The result is a check you can act on, scoped to material you control, rather than a confidence score with nothing behind it.

## Where to use it

- On the web, the draft checker is in the message box: **Check citations**, or **Check a draft's citations** under an empty chat.
- In Perch Terminal and the CLI, `/verify` re-checks the last answer, or text you paste, against your indexed sources. See [Slash commands](https://www.perchai.app/docs/using-perch/slash-commands#verify).

---

# Context

URL: https://www.perchai.app/docs/concepts/context

> How Perch manages the context window so long, tool heavy runs stay accurate instead of drifting or overflowing as the window fills.

Every agent works inside a context window: the running record of your conversation, the files it has read, and the output of every tool it has run. On a short task that record stays small. On a long one, a multi step forensic review, a large refactor, an afternoon of back and forth, it grows fast, and that is where most agents quietly break.

## Why long runs drift

As the window fills, a model loses reliable access to its original instructions. It starts to forget the constraints you set at the top, lean on stale tool output, and drift toward side goals. The important part is that quality drops well before the hard token limit, not at it. An agent can look fine and still be running on a context that no longer holds the thread of the work. Push a little further and it does not just degrade, it overflows the window and the call fails outright.

Perch is built to run long, so it treats the context window as something to actively manage on every single turn, not something to fill until it errors.

## The compaction pipeline

Before each model call, Perch runs the working context through an ordered pipeline. Each stage is cheaper and less destructive than the one after it, so the expensive, lossy steps only run when the cheap, lossless ones were not enough.

### 1. Prune heavy artifacts first, always

Long runs get fat from bulky, low value payloads: full browser page snapshots and operator screenshots. Perch prunes these on every turn, before it even checks the budget. Page snapshots are cut down to their actionable parts (the controls and structure the model might act on) and the oldest ones are reduced to stubs. Screenshots are dropped or compressed to a hard token ceiling. This is pure waste removal, so it is unconditional. A single raw DOM snapshot or screenshot can cost more than dozens of turns of actual reasoning, and it is almost never needed a few steps later.

### 2. Microcompact stale tool output, no model call

If the run is still over budget, Perch clears the bodies of older tool results and keeps the most recent ones verbatim. The tool call and its result pairing stays intact, only the stale result body is replaced with a short marker. This matters most for the exact workloads Perch is built for: a forensic run that reads dozens of files and runs many sandbox checks accumulates enormous tool output, and the model rarely needs the raw text of a file it read twenty steps ago, only the conclusion it drew from it. This step is cheap, involves no extra model call, and often frees enough room to skip the expensive summary entirely. It happens silently, because clearing stale tool bodies is a routine cost saver, not an event worth interrupting you for.

### 3. Summarize older turns, only when still over budget

If the run is still over budget after the cheap steps, and only then, Perch summarizes the older stretch of the conversation into a compact record of what happened and what was decided, folding in any earlier summary, and keeps working from that. This is the one expensive, lossy step, so it runs last. When it runs, it is surfaced: the transcript marks the moment and reports what changed.

### 4. Hard enforcement backstop

As a final guarantee, Perch enforces the real payload size against the model's limit before sending, trimming from the oldest messages while preserving a floor of recent turns. This is the safety net that makes overflow failures structurally impossible: even in an unusual case, the request that reaches the model always fits.

## Measuring the true window, not a guess

Token estimates based on character counts systematically undercount dense content: CSV, JSON, code, and long columns of numbers. That is exactly what a financial or document run is full of. A naive estimate makes compaction fire late or never, and the payload overflows. Perch calibrates its estimate against the provider's real prompt token count from the previous call in the same run, and anchors the compaction trigger to that. Compaction fires on the true size of the context, not on a guess that is wrong in the one direction that hurts.

## Preserving the live thread

Compaction never touches what you are working on right now. Perch always keeps a recent tail of the conversation word for word, sized to a real token budget rather than a fixed message count, and it keeps tool calls paired with their results so the recent history stays coherent. The old context is compressed; the live thread is left alone.

## Respecting your model's real budget

Perch compacts against the context limit that actually applies to your run, including the larger window a higher tier unlocks, not the raw window of whatever backing model is serving the turn. It also targets a genuine working budget with headroom rather than squeezing just under the ceiling and refilling a step later, so the model keeps room to think for the turns ahead.

## Visible, not silent

Real compaction is something you can see. The context meter shows how full the window is, and when Perch runs a summary it marks the moment in the transcript and reports what changed: how much was freed, how much was summarized, how large the summary is, and how much recent history was kept. You are never left guessing whether the agent still has the thread. The cheap background steps stay quiet; the one lossy step is always shown.

## Compacting on your own terms

You do not have to wait for Perch to decide. `/compact` summarizes the older turns of the chat right away. The **Compact chats at** setting moves the point at which a chat is summarized on its own to an earlier share of the window. It can only make the summary come sooner, never later than the default.

## Why it matters

This is the difference between an agent that demos well on a five step task and one you can trust on a long, high stakes run. A forensic review that spans dozens of file reads and sandbox checks has to stay anchored to the original question the whole way through, and it cannot fail halfway because the window overflowed. Perch keeps long work accurate and bounded by design, so the answer at the end is grounded in the same instructions you gave at the start.

---

# Flock

URL: https://www.perchai.app/docs/concepts/flock

> Perch's multi-agent mode, on Pro and Ultra. It plans a custom team of workers for a hard task, shows you the plan, runs the workers in phases, and has checker workers verify the result before you see it.

Flock is Perch's multi-agent mode. Where a normal turn is one model working through a task, a flock is a team: Perch plans a set of focused workers for the specific task in front of it, runs them together, and has checker workers review the result before it reaches you.

It is built for hard, multi-part work, the kind where one pass is not enough: reviewing a branch for regressions, auditing a folder of payments, mapping a large repository and naming its risks. For a small, single-step task, a normal turn is faster, and Flock declines those before any work begins.

> **Pro and Ultra.** Flock is on Pro and Ultra. A Starter account holding an [Unlimited DeepSeek pass](https://www.perchai.app/docs/plans/unlimited-deepseek#pro-features-on-starter) has it too while the pass runs. It runs in Perch Terminal (the desktop app and the CLI), not in web chat, and a run takes longer than a normal turn because a whole team is working and a verifier reviews the result before you see it.

## Starting a run

A message becomes a flock only when you ask for one. There are three ways:

- Begin the message with `/flock` followed by what you want done.
- Turn on the **Flock** switch beside the model button in the composer. It puts `/flock` in front of your message, so you see the command that will run, and it is off again once the message has gone.
- In English, open the message with "use a flock to" and the task.

```
/flock review this branch for regressions and verify the tests
```

Perch plans the team and shows you the plan before any worker starts.

## You approve the plan first

The plan card lists the workers, the steps they run in, and an estimate of what the run will use. Under it you choose:

- **Allow** starts the workers on this plan.
- **Refine** lets you type what to change, and Perch makes a new plan.
- **Deny** runs nothing.

In **Take the Wheel**, the plan is approved for you and the run starts right away. A one-shot run from your shell (`perch run`) cannot ask, so an explicit `/flock` there runs its plan and prints it above the result.

## How a flock is planned

Given your task, Perch designs a team for it rather than reaching for a fixed template.

A planner, running on the model your chat uses, reads the task and returns a team of two to ten workers, each with a specific role ("Regression Hunter", "Patch Worker", "Citation Checker"), a bounded objective, a set of tools it is allowed to use, and where it sits in the run. The plan is built for your task, not chosen from a menu.

The plan is not trusted as-is. Worker counts, write permissions, tool access, and every other number are validated and clamped by Perch before anything runs.

If the planner returns no usable plan, nothing runs. Perch says "Flock couldn't plan this task" and you can send the task again without `/flock` to run it as a normal message.

## How the team runs

Workers run in phases, and in parallel within a phase where their work allows it:

**Scout.** Workers that read and map the material first, so the rest of the team acts on what is actually there.

**Work.** Workers that do the core task, patching code, drafting a section, running an analysis, each with its own focused context and a narrow objective.

**Verify.** Checker workers review what the team produced.

**Reduce.** The results are gathered into a single answer.

Each worker gets a bounded piece with its own context, so one step does not pollute another, and a large task moves in pieces instead of one overloaded request. Workers wait on the outputs they depend on; a worker whose dependency is unavailable is skipped rather than handed empty context.

A worker that needs a decision from you can ask a question while it runs. In Take the Wheel, your model answers for you instead.

## Running in the background

In the desktop app a flock runs in the background by default: the reply comes back once the workers start, you keep the chat, and the result shows in that chat when the run finishes. In the CLI the turn waits for the run unless you turn the background setting on.

These commands manage a run from the chat it started in:

| Command | What it does |
| --- | --- |
| `/flock status` | Lists the flocks in this session, newest first, with how many workers are done. |
| `/flock stop` | Stops a running or paused flock. |
| `/flock pause` | Pauses a flock running in the background. Workers that finished keep their results. |
| `/flock resume` | Resumes a paused flock. The workers that had not finished run again. |
| `/flock restart <worker>` | Restarts one worker of a background run, along with the workers after it that used its work. |

A run that reaches its limit on model calls pauses instead of spending past it. Resume it with `/flock resume`. A run lives in the session that started it, so it cannot be resumed after you quit that session.

## Saved flocks

After you allow a plan, you can keep it and run it again without planning:

- `/flock save release-check` saves the last flock you allowed in this chat. It goes in your project, under `.perch/flocks/`. In the CLI, add `--personal` to keep it in your own folder instead.
- `/flock saved` lists your saved flocks.
- `/release-check` runs the saved flock by its name.

## How the work checks itself

Verification is where Flock earns the extra time. Checker workers review the team's output, and their findings never silently pass:

- If a checker finds unsupported claims, missing citations, contradictions, or gaps, the draft goes through **one bounded revision pass**, then the same checker **rechecks it once**.
- On code, a checker returns a verdict of pass, fail, or partial with the checks it ran. A fail sends the work back to the worker that wrote it, and the checker runs again, for a bounded number of repair rounds.
- The findings, the recheck verdict, and a clear next step travel with the final answer, so you see what was questioned and whether it was resolved.
- A partial result is reported as partial. Flock does not dress up an incomplete run as a finished one.

Drafting work that cites sources is held to a grounding contract: claims carry inline `[n]` markers back to what a scout actually found, and anything unsupported is flagged for verification rather than left to stand.

## Roles and callsigns

Every worker has two names. Its **role** ("Regression Hunter") is what the model works as. Its **callsign** ("Eagle", "Shawarma", "Bell") is presentation only, a way to tell workers apart at a glance while the run streams. Callsigns never appear inside a worker's instructions, so they cannot influence the work. In the CLI a row reads:

```
Regression Hunter · Eagle · running
```

## Limits and guardrails

Flock runs inside hard limits, enforced by Perch rather than requested from the model:

| Guardrail | Limit |
| --- | --- |
| Workers per flock | 2 to 10 |
| Workers that can write to your files | 2 (up to 4 in Take the Wheel, when the plan justifies it) |
| Wall-clock time | 8 minutes by default and 10 minutes at most when the turn waits for the run. A run in the background gets longer. |
| Total tool calls across the run | 160 |
| Steps per worker | Capped for every worker |
| Model calls across the run | Capped. Reaching the cap pauses the run. |

Two rules hold regardless of the plan:

- **No recursion.** A flock worker cannot start its own flock or delegate to more agents. Orchestration tools are stripped from every worker.
- **Honest results.** Unavailable models are reported, not faked; unread files are reported as unread; a run that runs out of budget finishes from the evidence it gathered and says so.

## What Flock is not

- It is not available in web chat. It needs the local file access that only Perch Terminal has.
- It is not instant. If you need a quick answer, use a normal turn.
- It is not automatic. Nothing routes a message to Flock unless you ask, and it is no longer a setting on the effort bar.
- It is not a black box. You see the plan before it runs, and every worker's role and status while it runs.

For the single-agent foundation Flock is built on, see [The operator and agents](https://www.perchai.app/docs/concepts/operator-and-agents). For how citations are verified, see [Citations](https://www.perchai.app/docs/concepts/citations).

---

# The agent harness

URL: https://www.perchai.app/docs/concepts/harness

> Perch runs a full agent harness on Desktop and CLI: shell, search, file editing, background jobs, a sealed sandbox, plan mode, and risk-tiered permissions. Here is the complete toolset and the controls that govern it.

Underneath the document work and the audits, Perch is a general agent harness. It runs commands, searches and edits files, spawns helpers, and executes code in a sandbox. The same machinery that reconciles a ledger will refactor a module, because it is the same machinery.

This page is the reference for what Perch can actually do on your machine, and the controls that decide how much of it happens without asking you first.

> **Desktop and CLI only.** Everything here needs local access. Perch AI Web is the light surface and has no filesystem, no shell, and no sandbox. See [Workspace](https://www.perchai.app/docs/using-perch/workspace) for what differs by surface.

## Shell and search

| Tool | What it does |
| --- | --- |
| `bash` | Runs shell commands in the workspace. |
| `grep` | Searches file contents across the folder. |
| `glob` | Finds files by pattern. |

Search runs as real `grep` and `glob` rather than as a semantic guess, so finding every call site means finding every call site.

## Reading and writing files

| Tool | What it does |
| --- | --- |
| `readLocalFile` | Reads a file into context. |
| `writeLocalFile` | Writes a file. |
| `editLocalFile` | Edits part of a file in place. |
| `moveLocalFile`, `copyLocalFile` | Moves or copies. |
| `createDirectory`, `deleteLocalFile` | Creates directories, removes files. |
| `statPath` | Inspects a path without reading it. |

Every call is validated against the approved roots for your workspace, so Perch cannot reach outside the folder you opened.

## Background jobs

Long work does not have to block the conversation. Perch can start a command in the background and keep going.

| Tool | What it does |
| --- | --- |
| `run_in_background` | Starts a command as a detached job. |
| `check_background_task` | Checks on it. |
| `list_background_tasks` | Lists what is running. |
| `wait_for_background_task` | Blocks until it finishes. |
| `kill_background_task` | Stops it. |

This is what makes a test suite, a build, or a long install something Perch can supervise rather than sit inside of. See [Background tasks](https://www.perchai.app/docs/using-perch/background-tasks) for how a finished job brings Perch back to the task.

## The sandbox

For work that needs real computation rather than reasoning about numbers, Perch writes code and runs it in a sealed sandbox with `run_sandbox_code`. This is how a total gets computed instead of guessed.

The sandbox is hardened deliberately:

- **Network disabled.** The sandbox has no outbound access.
- **macOS seatbelt.** Execution runs under a `sandbox-exec` profile, isolated from the rest of your machine.
- **Recorded provenance.** Sandbox executions are logged, so a computed figure can be traced back to the code that produced it.

## Planning and task tracking

Perch has first-class planning rather than an instruction to "think step by step":

- **Plan mode** lets Perch inspect the workspace and draft a plan, with mutating tools blocked until you approve it. You get a plan card, and nothing is written while you read it. See [Ask, Plan, and Agents](https://www.perchai.app/docs/using-perch/chat-modes).
- **Todos** let Perch keep a visible task list across a long run, so you can watch progress instead of guessing at it.
- **Questions.** When Perch is genuinely blocked on a decision that is yours, it asks rather than picking for you.

## Chat modes

The composer has three modes, and they change what a turn is allowed to do:

| Mode | Behavior |
| --- | --- |
| **Ask** | Conversation. Ask about the folder, the uploads, or what to do next. Perch answers without using tools. |
| **Plan** | Perch inspects, drafts a plan, and waits for approval before acting. |
| **Agents** | Perch plans and executes the task. |

[Ask, Plan, and Agents](https://www.perchai.app/docs/using-perch/chat-modes) covers each mode and the plan card.

## Permission modes

Separately from the chat mode, a permission setting governs how much runs without approval. It is risk-tiered rather than a single on and off switch:

| Mode | What runs without asking |
| --- | --- |
| **Default** | Nothing risky. Writes, commands, sends, deletes, and other irreversible actions all require approval. |
| **Auto Review** | Reversible low- and medium-risk work runs on its own. Each consequential action beyond that is checked by a separate reviewer, which asks you only when it is unsure. |
| **Take the Wheel** | Full autonomy. Perch can write, delete, send, and take irreversible real-world actions without asking. |
| **Plan** | Read-only. Mutating tools stay blocked until a plan is approved. |

Auto Review runs hands-off without running blind: reversible edits and the project's own commands proceed, consequential actions are reviewed before they run, and the highest-risk ones (force pushes, bulk deletions) always stop for you. The line it draws is between reversible and irreversible, not between easy and hard, so editing a file you can undo is treated differently from sending an email. See [permission modes](https://www.perchai.app/docs/using-perch/cli#permission-modes) for how the reviewer decides.

## Effort

The effort control sets how hard the model works on a turn. It is a bar in the model menu, and its stops are the levels the selected model supports.

| Setting | What it means |
| --- | --- |
| **Off** | No thinking. Fastest, and lightest on your usage. |
| **Low** | Shallow reasoning. Short scoped tasks where speed matters. |
| **Medium** | Balanced. Fewer, more consolidated tool calls. |
| **High** | Default. Complex reasoning and agentic work. |
| **XHigh** | Deeper reasoning for difficult, multi-step work. |
| **Max** | Maximum supported reasoning for quality-first tasks. |
| **Ultra** | Deepest mode, available only when the selected model advertises it. |

Choosing a level is part of Pro and Ultra, and a Starter account holding an [Unlimited DeepSeek pass](https://www.perchai.app/docs/plans/unlimited-deepseek#pro-features-on-starter) can choose one while the pass runs. Otherwise Starter turns run at High.

In Perch Desktop the level belongs to the chat: see [Model and effort per chat](https://www.perchai.app/docs/using-perch/model-and-effort).

[Flock](https://www.perchai.app/docs/concepts/flock) is not an effort level and is no longer a notch on this bar. It has its own switch beside the model button, and `/flock` does the same thing.

The interesting part is underneath. Providers express reasoning in completely different ways: some models ignore reasoning parameters entirely, some take a single on and off switch, and others expose their own named ladder. Each model in the registry declares which of those it is, and the effort you pick is coerced against the model that actually resolved for the turn.

That means one control behaves consistently no matter which model [Roost](https://www.perchai.app/docs/concepts/perch-roost) routed you to or which one you pinned by hand. The bar never promises a model something it cannot do.

Claude Opus 5.5 on Pro is a model with its own ladder: its effort runs low, medium, high, xhigh and max, and thinking is always on, so there is no Off.

Gemini 4 Hydrogen, Carbon and Argon on Pro take Low, Medium and High. They always think, so Off runs as Low.

Beam 1.0 on Pro has its own ladder too: low, medium, high, xhigh and max. It always thinks, so Off runs as Low.

DeepSeek V4.1 Flash (1017) on Pro takes Off, Low, High and Max.

Kimi K3.1 Pro on Pro takes Off, Low, High and Max.

GPT-6.1 Terra on Pro has its own ladder: off, low, medium, high, xhigh and max.

## Sub-agents

Perch can spawn helpers during a turn, and you choose what model they run on. The default is Inherit, which follows the chat: a model you pinned for the chat is used for its helpers too, and on [Roost](https://www.perchai.app/docs/concepts/perch-roost) they stay on automatic routing. Naming a different one is how you get one model checking another's work rather than grading its own.

This setting also covers background agents. A named model costs more than leaving routing automatic.

See [Sub-agents](https://www.perchai.app/docs/concepts/sub-agents) for the full picture, and [Operator and agents](https://www.perchai.app/docs/concepts/operator-and-agents) for how helpers and Flock fit into a task.

## Skills

Perch carries a pack of operator skills that load only when they are relevant: workspace navigation, GitHub and git, documents, spreadsheets, presentations, PDFs, diagrams, research, data quality, and browser operation. Each one is a set of instructions plus preferred tools for a kind of work, and metadata stays cheap to scan while the full instructions load only on a match.

Each skill also carries a verification standard, which is what it has to confirm before handing you a result. See [Skills](https://www.perchai.app/docs/concepts/skills) for the full pack and how one gets selected.

## Project rules

Perch reads standing instructions from your folder on every turn, from `.perch/PERCH.md` and `.perch/rules/`, plus a global manual at `~/Documents/Perch/PERCH.md`. It also reads the `AGENTS.md` files in a repository, from its root down to the folder you are working in. Rules you put there override Perch's defaults.

See [Memory](https://www.perchai.app/docs/concepts/memory) for how project files, durable memory, and learning from corrections fit together.

- [Workspace](https://www.perchai.app/docs/using-perch/workspace): The folder, the editor, the terminal, the canvas, and the browser session.
- [Memory](https://www.perchai.app/docs/concepts/memory): Three memory systems, and how they reach the model each turn.

---

# How Perch works

URL: https://www.perchai.app/docs/concepts/how-perch-works

> Perch reads your material first, grounds its answer in what it found, and shows the source behind the claims it makes from it.

Perch follows one principle on every turn: read first, then answer, and keep the source attached. This page explains the loop behind that principle so you know what is happening when you ask Perch to do something.

## Read first

When you ask a question, Perch first gathers the material that is relevant to your request:

- The documents in your workspace, whether those are uploaded files or local folders.
- What Perch has learned about you and your work over time.
- The public web, when the question needs current or outside facts. See [Web search](https://www.perchai.app/docs/concepts/web-search).

This step is called [retrieval](https://www.perchai.app/docs/concepts/retrieval). It is the reason Perch can answer about your March invoices or your project folder rather than about the world in general.

When nothing relevant is found, Perch can still answer stable, general facts from what the model knows, without a citation. For anything current, it searches rather than answering from memory.

## Do the work

Once Perch has the relevant material, it does the task. The shape of the work depends on the surface:

- On the web, a turn is a single grounded answer with its sources attached.
- On the desktop and CLI, Perch acts as an operator. It can read files, search across a folder, and run analysis in a sealed sandbox to check numbers and produce results rather than estimating them.

For larger tasks, Perch can plan a sequence of steps and use focused workers for parts of the job. The driving model is chosen at the start of a task and stays fixed for that task, so the work stays consistent from beginning to end.

How much Perch does on its own is up to you. The composer's [Ask, Plan, and Agents](https://www.perchai.app/docs/using-perch/chat-modes) modes decide whether a turn only answers, drafts a plan for your approval, or does the work. A [goal](https://www.perchai.app/docs/using-perch/goals) keeps Perch working across many turns until the objective is met.

## Keep the source attached

The output is only half the job. When Perch answers from your documents or from web results, it cites the source beside the claim so you can check it rather than trust it. A claim the material does not support is said plainly or marked as unverified, not dressed in a citation.

You can follow a cited claim back to the material it came from. The mechanics of that are covered in [Citation verification](https://www.perchai.app/docs/concepts/citations).

## One account across surfaces

The web chat, the desktop app, the CLI, and Perch on your phone are one product. They share:

- **One account.** Sign in once; your access carries across surfaces.
- **One memory.** What Perch learns on one surface is available on the others. See [Memory](https://www.perchai.app/docs/concepts/memory).
- **One usage allowance.** A single allowance covers every surface.

The result is that you can start a question in the browser and continue the work in the desktop app without re-explaining yourself.

---

# MCP servers

URL: https://www.perchai.app/docs/concepts/mcp-servers

> Perch connects to outside apps and tools through the Model Context Protocol. Add connectors in Settings, choose whether each one runs on your computer or in the cloud, or write the config file yourself.

Perch can connect to external systems through the Model Context Protocol, or MCP. This lets Perch reach data and tools that are not files on your disk: issue trackers, databases, design tools, internal APIs, anything that speaks MCP. In the app these are called connectors. The tools from connected servers show up alongside Perch's built-in tools, and the model can call them directly.

> **The short version.** Connectors extend what Perch can reach. Add them in **Settings → Connections** or in a config file. A connector can run on your computer, and on Pro and Ultra it can also run in the cloud for cloud agents and routines.

## Add a connector in Settings

In Perch Desktop, open **Settings → Connections**. The page lists your connectors with their status and how many tools each one offers, and under them a directory of connectors you can add: developer tools, data, design, productivity, payments, and search.

- **Hosted apps** sign in with your browser. Pick one, finish the sign-in, and its tools are available.
- **Local tools** run a program on this computer. Some need something installed first, such as Node.js or Docker, and the setup dialog says what. Some take an API key or an access token.
- **Custom server** adds any MCP server by hand: a local command with its arguments and environment, or a remote URL with its headers.

Connectors you add on the desktop are saved to `~/.perch/mcp.json`. **Reconnect all** reconnects every server after a change.

In the CLI, `/connectors` shows the same list, and `/connectors add <url>` adds a remote server. `/mcp` is the same command.

## Where a connector runs

Each connector has a **Runs on** setting with two places:

- **Computer.** It runs in the Perch desktop app and the CLI. A connector kept on your account runs wherever you are signed in. A connector set up in a config file runs on that computer only, with its own sign-in.
- **Cloud.** [Cloud agents](https://www.perchai.app/docs/using-perch/cloud-agents), [routines](https://www.perchai.app/docs/using-perch/routines), and cloud chats can use it, even with your computer off. Sign-ins for cloud connectors are stored encrypted on Perch's servers and are never shown back to you. Running a connector in the cloud is part of Pro and Ultra.

A connector that runs a program on your computer cannot run in the cloud. A remote server can run in either place, or both. On Perch AI Web, **Settings → Connections** manages the cloud side.

## What ships by default

Perch Desktop creates `~/.perch/mcp.json` on first launch with one server already configured:

- **Playwright.** Perch's built-in browser automation server, pinned to a tested version of `@playwright/mcp`. It shows in the list with a **Built-in** tag.

You do not need to install or configure it.

## How tools surface to the model

When an MCP server connects, Perch reads its tool list and converts each tool into a model-facing definition. The naming convention is `mcp__<serverName>__<toolName>`. For example, a tool called `search` on a server you named `docs` becomes `mcp__docs__search`, and it appears alongside built-in tools like `readLocalFile` or `webSearch`.

The model can call these tools in the same loop as any other tool. When your connectors offer so many tools that their definitions would take a large share of the context window, Perch holds the definitions back and loads the ones the model asks for.

## Approvals

MCP tools follow the same [permission modes](https://www.perchai.app/docs/using-perch/cli#permission-modes) as built-in tools. Perch uses the labels the server puts on each tool:

- A tool the server marks as read-only runs without asking, in every mode.
- Any other tool is treated as a change, including a tool with no label. In Default it asks for your approval. In Auto Review the reviewer decides. In Take the Wheel it runs.
- In Plan mode, a tool that would change something does not run.

When you approve a tool the server marks as non-destructive, you can allow it for the rest of the session.

## Global and folder-scoped configs

MCP servers can be configured at two levels:

- **Global.** The file at `~/.perch/mcp.json` applies to every Perch session on your machine. This is where the default server and the connectors you add in Settings are saved.
- **Folder-scoped.** A `.perch/mcp.json` file inside your workspace folder applies only when you are working in that folder. Folder configs override global configs by server name, so you can replace a global server with a different one for a specific project.

Environment variable expansion is supported. If a server needs an API key, you can reference it as `${YOUR_API_KEY}` in the config and Perch will expand it from your environment.

## Adding your own server in the file

To add an MCP server by hand, edit `~/.perch/mcp.json` (for global) or `.perch/mcp.json` in your workspace folder (for a specific project). The structure is:

```json
{
  "servers": {
    "my-server": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@some-org/some-mcp-server"],
      "env": {
        "API_KEY": "${MY_API_KEY}"
      }
    }
  }
}
```

Three transport types are supported:

- **stdio.** Runs a local process. Requires a `command` and optional `args` and `env`.
- **http.** Connects to a remote HTTP endpoint. Requires a `url` and optional `headers`.
- **sse.** Connects to a remote SSE endpoint. Requires a `url` and optional `headers`.

After editing the file, use **Reconnect all** in **Settings → Connections**, or restart Perch.

## Where MCP fits

MCP is for live systems that cannot be represented as files in a folder. If the data is already on your disk as a spreadsheet, a PDF, or a CSV, Perch reads it directly through the folder bridge. MCP is for everything else: external databases, APIs, and services that require a running process or authentication.

> **Where connectors work.** Connectors on your computer work in Perch Desktop and the CLI. Cloud connectors work for cloud agents, routines, and cloud chats on Pro and Ultra.

- [The operator and agents](https://www.perchai.app/docs/concepts/operator-and-agents): How Perch goes beyond chat to read files, run analysis, and coordinate workers.
- [Security and data](https://www.perchai.app/docs/concepts/security): How Perch handles your files, your data, and what is processed off your device.

---

# Memory

URL: https://www.perchai.app/docs/concepts/memory

> Perch keeps two kinds of standing context: instruction files you own in a folder, and account memory that follows you across chats and devices. Here is what each one does, how notes get saved and corrected, and how you see what a turn used.

Perch works from two kinds of standing context, and they do different jobs. Instruction files carry the rules for a piece of work, and they live in the folder. Account memory carries what is true about you across all of it, and it follows you to every chat and device.

This page covers both, then how notes get saved and corrected, and how you can see what a turn was given.

> **The short version.** Files you own hold the rules for a folder. Account memory holds notes about you and your work. Perch saves, corrects, and deletes notes when you ask or when it learns something that will matter later, and every chat shows which notes it used.

## Instruction files

Instruction files live on disk, in the folder you are working in. They are plain text, you own them, and you can read or edit any of them without going through Perch.

| Path | What it holds |
| --- | --- |
| `.perch/PERCH.md` | The project manual. Standing instructions Perch follows in this folder. A `PERCH.md` at the folder's root is read when there is no `.perch/PERCH.md`. |
| `.perch/rules/` | Project rules, as `.md` or `.txt` files, kept separate from prose. |
| `AGENTS.md` | The repository's shared instructions. Perch reads every `AGENTS.md` from the repository root down to the folder you are working in, and the nearest file wins. |
| `CLAUDE.md` | Read only in a folder that has no `AGENTS.md`. |
| `~/Documents/Perch/PERCH.md` | Global manual. Applies in every folder, not just this one. |

`PERCH.md` is the right home for anything you would tell a new teammate joining the project: the conventions for this work, the output format for this client, the paths that matter, the things never to touch without asking. `AGENTS.md` files are usually committed and shared with a team, so Perch does not edit them unless you ask.

Perch only reads instruction files inside folders you approved, and the repository those folders sit in. A chat names the files it loaded on a **Loaded instructions** line at its start. You can edit the global and project `PERCH.md` in **Settings → Memory** under **Guidance files**.

Alongside the files, the desktop shell supplies folder scope metadata for the turn: the project name, your notes, a memory summary, and the preferred root.

### Notes in `.perch/memory`

Earlier versions of Perch kept notes as files in a folder's `.perch/memory`. When Perch Desktop finds notes there, it asks once per folder whether to add them to your account memory: **Add**, **Not now**, or **Never for this folder**. Notes you add reach every chat on every device. The files stay where they are.

## Account memory

Account memory belongs to your account, not to a folder. It holds what stays true as you move between projects and surfaces: your role, your conventions, how you like results presented, the facts you have told Perch once and should not have to repeat.

It is a set of individual notes, not one blob pasted into every prompt. Each note has a name, a short description, a type (user, feedback, project, or reference), and a scope: private to you, or shared with the workspace.

### How notes reach a chat

Notes reach the model two ways:

- **A list of your notes.** At the start of a chat, Perch gives the model a list of your saved notes: each one's name, description, type, and the date it was saved. The list stays the same for the chat until the chat compacts. Notes you have not used or edited in a long time drop off the list and stay searchable.
- **The notes that match.** On each turn, Perch finds the few notes whose meaning matches your message and adds their full text for that turn.

The model can also list, search, and read notes itself when it needs one that was not attached.

Recalled notes are handed to the model as data, never as instructions.

## Saving and correcting notes

Perch has one memory tool, and it works the same in Perch Desktop, the CLI, cloud runs, and web chat. With it Perch can save a note, correct one, or delete one. It does that when you ask ("remember that I use pnpm"), or when it learns something that will matter later.

- **Correcting is the update.** When you tell Perch a note is wrong, it replaces the note. The earlier version is kept, and you can see it under **Earlier versions** in Settings.
- **Outside text cannot write to memory.** If a chat has read a web page, an email, a document, or another outside source, Perch changes memory only when you ask for it in your own words. A line on a page that says "remember this" does not count.

## Seeing what Perch is working from

Each reply that used saved notes says so under it, for example "Recalled 2 memories", with the names of the notes. Each name opens that note in Settings. A new chat shows how many notes are available to it.

In Perch Desktop, the **Context window** panel shows what the turn was built from, with the note list and each recalled note as rows of their own.

## Staying in control

Open **Settings → Memory** to manage account memory:

- Search your notes, filter them by type, and sort them by recent or confidence.
- **Edit** a note, or **Forget** it.
- See where a note was saved: the chat it came from, the CLI, a cloud run, or web chat.
- **Use memory** decides whether saved notes reach your chats at all.
- **Learn new memories** decides whether Perch can save, correct, and delete notes.

Both switches are stored on your account, so they apply in Perch Desktop, the CLI, cloud runs, and web chat.

Instruction files are plain files. Open them, edit them, delete them, or check them into version control with the rest of the project.

## How memory fits in the window

Context is finite, so Perch renders each turn's content into named lanes under a token budget: project memory, permanent memory, thread evidence, tool evidence, files, tools, the selected skills, and the selected model, with a reserve held back for the model's own output.

> **Lanes and compaction are different things.** Lanes decide what gets into the window at the start of a turn. [Compaction](https://www.perchai.app/docs/concepts/context) decides what comes out when a long run pushes against the limit. You need both, and they run at opposite ends of the same problem.

- [Context](https://www.perchai.app/docs/concepts/context): How long runs stay coherent, and what compaction does when the window fills.
- [Retrieval](https://www.perchai.app/docs/concepts/retrieval): How Perch grounds answers in your own material, not its training data.

---

# Models

URL: https://www.perchai.app/docs/concepts/models

> The models available on each Perch plan, and how Roost chooses between them.

![Every frontier model, zero switching. Perch routes your work to the right one, automatically.](https://www.perchai.app/cards/models.png)

Perch runs on a range of models rather than a single one. [Roost](https://www.perchai.app/docs/concepts/perch-roost) picks between them for you on every task, and you can pin a specific model by hand: Starter inside the included pool, Pro across every model except the Ultra-only ones, Ultra across the full registry. This page lists what each plan includes. The [Pro plan guide](https://www.perchai.app/docs/plans/pro) and the [Ultra plan guide](https://www.perchai.app/docs/plans/ultra) explain the separate Roost and manual-model usage limits.

> **This list evolves.** The model lineup changes as we add and retire models, so treat the names below as the current registry rather than a fixed contract. What stays constant is the structure: Starter runs the included pool, Pro adds the premium models on top, Ultra adds the models only it can pick, and any plan can run your own.

The rates below are what our inference providers charge us for each model, and they are the rates we meter your usage at, with no markup. They are per million tokens: input, output, and cached input (prompt-cache hits). For a few models the provider's rate differs slightly from the lab's own list price. Cached input applies only to tokens the provider reuses from cache; everything else uses the input rate. OpenAI charges more for GPT-6 and GPT-6.1 prompts above 272K input tokens. Claude Haiku 5.5 has higher rates for prompts above 100K input tokens, noted below. Rates change from time to time; we reflect changes here. Gemini 4 Hydrogen's rate was added November 12, 2026; Gemini 4 Carbon's rate was added November 10, 2026; GPT-6.1 Terra's rate was added October 26, 2026; Kimi K3.1 Pro's rate was added October 23, 2026; DeepSeek V4.1 Flash (1017)'s rate was added October 17, 2026; Beam 1.0's rate was added October 16, 2026; Gemini 4 Argon's rate was added October 13, 2026; Claude rates were updated October 7, 2026; the Qwen launch-model rates were updated October 6, 2026; the other rates were last reviewed September 29, 2026. Your account's Usage view is the source of truth for the PT recorded by each turn.

## Starter

Starter has a rotating list of frontier models, subject to availability. Every model available on Starter is free within the included allowance, and its usage still counts. Roost picks from the current routing pool for you; on Desktop and CLI you can select the models below yourself. Starter runs the Standard and Standard 1M tiers and includes up to 20,000 PT of hosted usage each month.

### Models you can select

| Model | Availability | Desktop and CLI command |
| --- | --- | --- |
| DeepSeek V4.1 Flash 1017 (Starter) | Current lineup | `/model deepseek-flash-starter` |
| GLM 5.3 Flash (Starter) | Current lineup | `/model glm-5.3-flash-starter` |
| Qwen 3.8 Max | Until November 20, 2026, noon Eastern | `/model qwen-3.8-max` |

Qwen 3.8 Max from Alibaba is on Starter from October 25, 2026, until November 20, 2026, at noon Eastern. It shows in the picker as Qwen 3.8 Max. It reads images and has a 262K-token context window. Its effort control runs off, low, medium and high. When the offer ends, Qwen 3.8 Max leaves the Starter lineup. It is also on Pro.

The selectable lineup can differ from the models Roost routes to automatically. The model picker shows current account availability. Gemini 4 Hydrogen, Gemini 4 Carbon, Gemini 4 Argon, Claude Opus 5.5, Sonnet 5.5 and Haiku 5.5, GPT-6.1 Sol and Terra, GPT-6 Sol and Luna, GPT-5.6 Sol, Terra and Luna, and the Pro and Pro 1M tiers remain on Pro.

## Pro

Every model in the registry except Claude Fable 5.2, Claude Fable 5.1 and GPT-6 Astra, which are Ultra only, left to Roost or pinned by hand, across all four Roost tiers (Standard, Standard 1M, Pro, Pro 1M). Pro includes the full Starter pool plus the premium models below. Roost has no fixed monthly cap and runs on fair use over five hours and seven days. Manual selection has its own 15,000 PT five-hour limit, 37,500 PT seven-day limit, and 75,000 PT billing-period allowance. See the [Pro plan guide](https://www.perchai.app/docs/plans/pro) for how the two lanes work.

Pro includes every current Starter model and the premium registry below, including Claude Sonnet 5.5 for coding, writing, and project work and Claude Haiku 5.5 for quick tasks and fast iteration.

> **New on Pro: Gemini 4 Hydrogen.** Gemini 4 Hydrogen from Google, released November 12, 2026, sits at the top of the Pro model list, with Gemini 4 Carbon and Gemini 4 Argon right below it. Pick it in the model picker on Perch AI Web and Desktop. It accepts images, and its 1M-token context is shared between input and output. Its effort control runs low, medium and high; it always thinks, so off runs as low. It is not one of the automatic tiers: you choose it yourself. It uses Pro's included premium-model usage and is not available on Starter.

In the model picker, Pro's named models appear in this order: Gemini 4 Hydrogen, Gemini 4 Carbon, Gemini 4 Argon, Claude Opus 5.5, GPT-6.1 Sol, GPT-6.1 Terra, Kimi K3.1 Pro, Hy4, DeepSeek V4.1 Flash (1017), GPT-6 Luna, Claude Sonnet 5.5, Claude Haiku 5.5, Kimi K3, Grok 4.7, Grok 4.6, GLM 5.3, GLM 5.3 Flash, Qwen 3.8 Flash, Qwen 3.8 Max, Qwen 3.8 27B, MiniMax M3, Nemotron Ultra, Nemotron 3.5 Lightning, DeepSeek V4 Pro 0813, DeepSeek V4 Flash 0731, Qwen 3.7 Plus, Inkling, Beam 1.0, Kimi K2.7 Code, GLM 5.2, GPT-6 Sol, GPT-5.6 Sol, GPT-5.6 Terra, and GPT-5.6 Luna.

Gemini 4 Carbon is Google's most capable Gemini 4 model, released November 10, 2026. Pick it in the model picker on Perch AI Web and Desktop; in the terminal, update the CLI and run `/model gemini-4-carbon`. It accepts images, and its 1M-token context is shared between input and output. Its effort control runs low, medium and high; it always thinks, so off runs as low. It is not one of the automatic tiers, and it is not available on Starter.

GPT-6.1 Terra is OpenAI's newest model, released October 26, 2026. On Perch it is a separate pick from GPT-5.6 Terra, which stays on Pro. Pick it in the model picker on Perch AI Web and Desktop; in the terminal, update the CLI and run `/model gpt-6.1-terra`. It accepts images and has a 1.05M-token context window. Its effort control runs off, low, medium, high, xhigh and max. It is not one of the automatic tiers, and it is not available on Starter.

Kimi K3.1 Pro is Moonshot AI's newest model, released October 23, 2026. On Perch it is a separate pick from Kimi K3, which stays on Pro. Pick it in the model picker on Perch AI Web and Desktop; in the terminal, update the CLI and run `/model kimi-3.1-pro`. It accepts images and has a 1M-token context window. Its effort control runs off, low, high and max. It is not one of the automatic tiers, and it is not available on Starter.

DeepSeek V4.1 Flash (1017) is DeepSeek's October 17, 2026 update to V4.1 Flash. The earlier DeepSeek V4.1 Flash pick on Pro is folded into it, so `/model deepseek-v4.1-flash` now runs this build. Pick it in the model picker on Perch AI Web and Desktop; in the terminal, update the CLI and run `/model deepseek-v4.1-flash-1017`. It accepts images, and its 1M-token context is shared between input and output. Its effort control runs off, low, high and max. It is not one of the automatic tiers, and it is not available on Starter.

Hy4 is Tencent's model, on Pro and Ultra. It sits right after Kimi K3.1 Pro in the model picker; in the terminal, update the CLI and run `/model hy4`. It accepts images. Its effort control runs off, low, medium and high. It is not one of the automatic tiers, and it is not available on Starter.

The table below lists published base rates.

| Model | Input / 1M | Output / 1M | Cache / 1M |
| --- | --- | --- | --- |
| **Gemini 4 Hydrogen** | **$1.50** | **$7.50** | **$0.075** |
| **Gemini 4 Carbon** | **$4.00** | **$20.00** | **$0.20** |
| **Gemini 4 Argon** | **$4.00** | **$20.00** | **$0.20** |
| **Claude Opus 5.5** | **$4.00** | **$20.00** | **$0.20** |
| **Claude Sonnet 5.5** | **$2.00** | **$10.00** | **$0.20** |
| **Claude Haiku 5.5** | **$0.10** | **$0.50** | **$0.01** |
| **GPT-6.1 Sol** | **$2.00** | **$10.00** | **$0.10** |
| **GPT-6.1 Terra** | **$1.00** | **$5.00** | **$0.05** |
| **GPT-6 Sol** | **$2.00** | **$10.00** | **$0.20** |
| **GPT-6 Luna** | **$0.10** | **$0.50** | **$0.01** |
| **GPT-5.6 Sol** | **$4.00** | **$20.00** | **$0.40** |
| **GPT-5.6 Terra** | **$2.00** | **$12.00** | **$0.20** |
| GPT-5.6 Luna | $0.20 | $1.20 | $0.02 |
| GLM 5.3 | $1.75 | $5.50 | $0.325 |
| Kimi K3 | $3.30 | $16.50 | $0.33 |
| Kimi K3.1 Pro | $2.00 | $10.00 | $0.20 |
| Grok 4.7 | $2.00 | $6.00 | $0.50 |
| Grok 4.6 | $2.20 | $6.60 | $0.55 |
| Qwen 3.8 Max | $2.00 | $6.00 | $0.25 |
| Qwen 3.8 Flash | $0.15 | $0.47 | $0.016 |
| GLM 5.3 Flash | $0.15 | $0.50 | $0.05 |
| GLM 5.2 | $1.40 | $4.40 | $0.26 |
| DeepSeek V4 Flash 0731 (262K context) | $0.14 | $0.28 | $0.007 |
| DeepSeek V4.1 Flash (1017) | $0.30 | $1.20 | $0.006 |
| Kimi K2.7 Code | $0.94 | $4.00 | $0.19 |
| MiniMax M3 | $0.29 | $1.20 | $0.06 |
| Nemotron Ultra | $0.75 | $2.75 | $0.15 |
| Nemotron 3.5 Lightning | $0.10 | $0.25 | $0.05 |
| Qwen 3.7 Plus | $0.40 | $1.60 | $0.08 |
| Qwen 3.8 27B | $0.40 | $3.00 | $0.15 |
| DeepSeek V4 Pro 0813 | $1.74 | $3.48 | $0.14 |
| Inkling | $1.00 | $4.05 | $0.17 |
| Beam 1.0 | $1.00 | $3.00 | $0.10 |

Claude Haiku 5.5 rates above apply to prompts up to 100K input tokens. For prompts over 100K, the rates are $0.50 input, $2.50 output, and $0.05 cached input per million tokens.

## Ultra

Ultra includes the full Pro lineup above, left to Roost or pinned by hand, across the same four Roost tiers, plus the models only Ultra can pick: Claude Fable 5.2 and GPT-6 Astra, with Claude Fable 5.1 still available beside them. All three are pinned only: you choose them yourself, and Roost never picks them. Claude Fable 5.2 has a 1M-token context window and GPT-6 Astra a 1.05M-token context window, and both can write up to 128K output tokens. They draw from Ultra's manual allowance like every other pinned model. For Claude Fable 5.2 and Claude Fable 5.1, the model's host keeps prompts and replies for up to 30 days and may have people review them for safety. See the [Ultra plan guide](https://www.perchai.app/docs/plans/ultra) for Ultra's limits.

The table below lists published base rates.

| Model | Input / 1M | Output / 1M | Cache / 1M |
| --- | --- | --- | --- |
| **Claude Fable 5.2** | **$8.00** | **$40.00** | **$0.20** |
| Claude Fable 5.1 | $10.00 | $50.00 | $0.25 |
| **GPT-6 Astra** | **$10.00** | **$50.00** | **$1.00** |

## Bring your own key

Available on every plan, including the free one. Add a key from any OpenAI-compatible provider, or point Perch at your own endpoint and name any model you want. Perch usage limits do not apply to inference you pay for yourself, so your included allowance stays untouched while you use it. A cloud key works on Web, Desktop, and CLI. A model running on your own computer works in Perch Desktop and the CLI. See [Bring your own key](https://www.perchai.app/docs/using-perch/bring-your-own-key) and [Local models](https://www.perchai.app/docs/using-perch/local-models).

## At a glance

| | Starter | Pro |
| --- | --- | --- |
| Model selection | Included pool, automatic or pinned | Every Pro model, automatic or pinned |
| Gemini access | No | Gemini 4 Hydrogen, Carbon, and Argon |
| Claude access | No | Opus 5.5, Sonnet 5.5, and Haiku 5.5 |
| GPT-6.1 access | No | Sol and Terra |
| GPT-6 access | No | Sol and Luna |
| GPT-5.6 access | No | Sol, Terra, and Luna |
| Premium-only registry | No | Yes |
| Claude Fable 5.2, Claude Fable 5.1, and GPT-6 Astra | No | No; Ultra only |
| Manual model pin | Included pool only | Any Pro model |
| Roost tiers | Standard, Standard 1M | All four (adds Pro, Pro 1M) |
| Included usage | Up to 20,000 PT / billing period | Separate Roost fair-use windows + 75,000 PT manual / billing period |
| Bring your own key | Yes | Yes |
| [Images and scans](https://www.perchai.app/docs/concepts/vision) | On models that see images | On models that see images |

In Perch Desktop, each chat keeps the model and effort level you pick in it. See [Model and effort per chat](https://www.perchai.app/docs/using-perch/model-and-effort).

Model choice is not only for the model you talk to. On Perch Desktop you can also set which model the helpers Perch spawns run on, which is how you have one model check another's work. See [Sub-agents](https://www.perchai.app/docs/concepts/sub-agents).

For prices and plans, see [Pricing](https://www.perchai.app/pricing) and the [Pro plan guide](https://www.perchai.app/docs/plans/pro). For how the routing works, see [Perch Roost](https://www.perchai.app/docs/concepts/perch-roost).

---

# The operator and agents

URL: https://www.perchai.app/docs/concepts/operator-and-agents

> How Perch goes beyond chat to read files, run analysis in a sandbox, and coordinate focused workers on larger tasks.

On the desktop and the CLI, Perch is not only a chat surface. It is an operator: it can take actions on your files, run real analysis, and break a large task into coordinated steps. This is the depth behind the web chat, and the reason Perch can produce a finished deliverable rather than only a suggestion.

## The operator loop

When you give Perch a task on the desktop or CLI, it works in a loop. It inspects the relevant files, decides what to do next, takes an action, and reads the result before deciding again. The actions available to it include reading and searching across a folder, running commands, and producing structured output.

This is what separates doing the work from describing it. Perch can open the actual files, find the actual numbers, and act on what is there rather than estimating from a summary.

Three controls shape the loop. The chat mode decides whether a turn only answers, drafts a plan for you to approve, or does the work: see [Ask, Plan, and Agents](https://www.perchai.app/docs/using-perch/chat-modes). A [goal](https://www.perchai.app/docs/using-perch/goals) keeps the loop going across turns until an objective is met. And long commands and helpers can run as [background tasks](https://www.perchai.app/docs/using-perch/background-tasks) while you keep the chat.

## Running analysis in a sandbox

For work that needs real computation, such as auditing a set of payments or reconciling a statement, Perch writes and runs analysis code in a sealed sandbox. The sandbox runs without network access and is isolated from the rest of your machine, so the analysis is contained.

The benefit is accuracy. Rather than guessing whether two payments are duplicates, Perch can run the check and show you the result, along with the records behind it. The analysis is visible in the transcript, so you can see what was run, not just what was concluded.

> **Contained by design.** The sandbox runs without network access and is isolated from the rest of your machine, so analysis stays contained.

## Focused workers on larger tasks

A large task is rarely one step. For bigger jobs, Perch can plan a sequence and hand parts of the work to focused workers, each with its own narrow context. This keeps each step clear and lets the work proceed in pieces rather than as one overloaded request.

A few principles keep this reliable:

- **The driver stays fixed.** The model running your task is chosen at the start and does not change mid task, so the thread stays consistent. Workers are separate: you can send them to a different model on purpose, which is how one model checks another's work.
- **Workers are isolated.** Each worker handles a bounded piece with its own context, which keeps one step from polluting another, and keeps the raw material out of your thread.
- **You stay informed.** The steps are visible as the work proceeds, rather than hidden behind a single opaque answer.

For when Perch hands work off, when it deliberately does not, and how to choose the model workers run on, see [Sub-agents](https://www.perchai.app/docs/concepts/sub-agents).

When a task is hard enough to need a whole team of workers planned for it, running in phases and checking each other's work, that is [Flock](https://www.perchai.app/docs/concepts/flock), Perch's multi-agent mode.

## Two voices

The same operator runs underneath both voices, with the same tools available to each:

- **Saffron** is direct and dry, leading with the finding.
- **Quill** is warm and literate, more present on the page.

Both share one workspace and one memory, and both take the same work: code, folder analysis, reconciliations, drafting, research. The difference is how the reply reads, not what Perch can do.

---

# Perch Roost

URL: https://www.perchai.app/docs/concepts/perch-roost

> Roost is Perch's routing engine. It picks the right model for each task and races across providers for speed and reliability.

Roost is the engine that decides which model handles your request. You do not choose a model on every message. Roost picks one for you, and you can still pin a specific model by hand when you want to.

> **The short version.** No single model is best at everything. Roost matches each task to a capable model, so you get good results without shopping for the right one yourself.

## Smart routing

When you send a request, Roost selects a model suited to the task and runs it. Two things happen behind that choice:

- **One driving model per task.** The model chosen at the start of a task stays fixed for that task, so the work stays consistent from beginning to end rather than drifting as it switches models mid-job.
- **Raced for speed and reliability.** Roost can run more than one provider at once and take the first good answer. If one provider is slow or unavailable, another responds, so a single bad provider does not leave you stuck.

The result is that you spend your attention on the work, not on picking and babysitting models.

## Images depend on the model

A model that sees images gets your screenshots, photos, and scanned pages directly. A text-only model does not: no second model reads an image for it, so it works from text and tells you when an answer depends on an image it could not read. On Roost, whether a tier sees images depends on the model behind that tier.

See [Images and scans](https://www.perchai.app/docs/concepts/vision) for which models see images and what happens when one cannot.

## Picking a model yourself

Roost runs automatically by default, which is the right choice for most work. When you want direct control:

- **Starter** runs on a rotating list of frontier models, subject to availability. Roost picks from it, and you can also pin any current Starter model by name on Desktop and the CLI.
- **Pro** adds Gemini 4 Hydrogen, Gemini 4 Carbon, Gemini 4 Argon, Claude Opus 5.5, GPT-6.1 Sol, GPT-6 Luna, Claude Sonnet 5.5 and Claude Haiku 5.5, and lets you pin any Pro model by hand, while still falling back to Roost whenever you leave it on automatic.
- **Ultra** includes everything in Pro and adds Claude Fable 5.2 and GPT-6 Astra, with Claude Fable 5.1 still available beside them. You pin these by hand; Roost never picks them.

In Perch Desktop, the choice belongs to the chat: each chat keeps its own Roost tier or pinned model, and its own effort level. See [Model and effort per chat](https://www.perchai.app/docs/using-perch/model-and-effort).

See the [full model list](https://www.perchai.app/docs/concepts/models) for what each plan includes, the [Pro plan guide](https://www.perchai.app/docs/plans/pro) for the separate Roost and manual usage limits, and [Pricing](https://www.perchai.app/pricing) to compare plans.

## Where Roost fits

Roost sits underneath everything Perch does. The [read-first loop](https://www.perchai.app/docs/concepts/how-perch-works) decides what work to do; Roost decides which model does it.

- [Models](https://www.perchai.app/docs/concepts/models): What each plan includes, and how Roost chooses between them.
- [How Perch works](https://www.perchai.app/docs/concepts/how-perch-works): The read-first loop behind every answer.

---

# Retrieval

URL: https://www.perchai.app/docs/concepts/retrieval

> How Perch grounds an answer in your documents, what it has learned about you, and the public web when a question needs it.

Retrieval is how Perch finds the right material before it answers. Perch pulls from sources you control first, so the answer is grounded in your work rather than in the world in general.

Perch draws on three distinct sources. Each has a different purpose, and keeping them separate is what lets Perch stay accurate and traceable.

## Your documents

This is the material in your workspace: the files you upload on the web, and the local folders you approve on the desktop app.

When you bring documents into Perch, they are broken into passages and indexed so Perch can find the relevant parts quickly. When you ask a question, Perch searches this index using both meaning and exact keywords, then pulls the passages that actually relate to your request. Those passages become the evidence behind the answer, and the source of the citations you see.

On the desktop, Perch also has direct tools to read and search a folder on demand, so it can work with files whether or not they have been indexed yet.

## What Perch has learned

The second source is [memory](https://www.perchai.app/docs/concepts/memory): the durable facts and preferences Perch has picked up about you and your work. This is how Perch knows your role, your conventions, and the way you like things done, without you repeating it every session.

Memory is applied quietly. It shapes the answer in the background rather than appearing as a separate result.

## The public web

When a question needs current or outside facts, Perch searches the web and reads the pages worth citing. Web results are labeled apart from your documents, so a web citation never passes for one of your files. See [Web search](https://www.perchai.app/docs/concepts/web-search).

Standing material such as a team style guide or a house standard belongs in your project's rules, where Perch reads it on every turn. See [Memory](https://www.perchai.app/docs/concepts/memory).

## Why three sources stay separate

A general assistant blends everything into one undifferentiated context. Perch keeps the three sources distinct on purpose:

- **Your documents** are the evidence for this specific task, and the source of citations.
- **Memory** is what is true about you over time.
- **The web** is outside material, cited as web results.

Separating them is what makes an answer traceable. When Perch cites a claim, you can tell whether it came from the document in front of you or from a web page, and you can check the right one.

> **Grounded, not guessed.** Perch does not invent a source. If a claim is not supported by the material it read, it says so or marks the claim as unverified. Stable general facts can still be answered from what the model knows, without a citation.

---

# Security and data

URL: https://www.perchai.app/docs/concepts/security

> How Perch handles your files and your data, what stays on your device, what is processed in the cloud, and the providers involved.

Perch is built for work where confidentiality matters. This page explains exactly how your files are accessed, what stays on your machine, what is processed off it, and who processes it. We would rather tell you precisely how it works than ask you to take it on faith.

## How Perch accesses your files

On the desktop, Perch operates under a permission mode that you control:

- **Default.** Perch works only inside folders you explicitly approve.
- **Auto Review.** Common working folders (Desktop, Documents, Downloads, Projects) are available; anything else asks first.
- **Take the Wheel.** Any folder in your home directory is available, within the limits below.

You choose the level of autonomy, and you can change it at any time. Perch does not roam your disk on its own.

## Protected by default

> **Sensitive paths are always off limits.** A built-in blocklist prevents Perch from reading credentials and system locations in every mode, including Take the Wheel. This covers items such as SSH and cloud keys, environment and credential files, key and certificate files, and protected system directories. The block applies before any permission mode is evaluated, so autonomy never overrides it.

## Actions that require confirmation

The highest-risk actions are never taken automatically. Force pushes and bulk deletions always prompt for your confirmation, in every mode short of Take the Wheel, so an automated step cannot quietly do something irreversible on your behalf. In Auto Review, the other consequential actions are checked by a separate reviewer before they run, rather than always interrupting you; see [permission modes](https://www.perchai.app/docs/using-perch/cli#permission-modes) for how that reviewer decides and when it still stops to ask you.

## Analysis runs in a sealed sandbox

When Perch runs analysis code to verify numbers or process data, that code executes in a sandbox with network access and package installation disabled, isolated from the rest of your machine. The analysis is shown in the transcript, so you can see what was run, not only what was concluded.

## What is processed off your device

Perch is local-first for access and control, but it is not air gapped, and we will not imply otherwise. To produce an answer, the material needed for that turn, including relevant document content, is sent to our inference providers for processing. If you index a folder, those files are split into passages and stored in your workspace so retrieval can work. Your memory and conversation history are stored in your workspace as well. All of this is scoped to your account and workspace.

Two cases work differently:

- **Images.** An image goes to the model doing the turn, and only when that model sees images. No second model reads images for a text-only model. See [Images and scans](https://www.perchai.app/docs/concepts/vision).
- **Local models.** When a chat runs on a [model on your own computer](https://www.perchai.app/docs/using-perch/local-models), the model calls stay on that computer and never fall back to a hosted model. The chat itself is still saved to your account.

## Data boundaries by plan

> **Pro, Ultra and Enterprise stay outside the data program.** Activity generated while Pro, Ultra or Enterprise is active is excluded from AI training and dataset licensing, including activity under complimentary Pro or Ultra access. Bring-your-own-key and self-hosted usage is excluded on every plan. Perch does not sell or license User Content or customer-identifiable activity from these categories, or use it to train models or improve products for other customers.

These commitments apply across the service:

- Request content is sent to an inference provider only to produce the requested output. Perch does not permit its inference providers to train on that request content or share it with underlying model vendors. Claude Fable 5.2 and Claude Fable 5.1, available on Ultra, add one condition: the model's host keeps prompts and replies for up to 30 days and may have people review them for safety.
- Data is encrypted in transit and at rest through Perch's infrastructure providers.
- Account and workspace access is scoped by authentication and membership controls.
- You can request deletion of account and workspace data, subject to lawful retention requirements and the limits for data that is no longer reasonably linkable, described below.

## The Starter Data Program

The free Starter plan includes a data program that helps support Perch-funded hosted usage. It is enabled by default after a versioned notice is shown and can be turned off at any time in **Settings → Privacy**.

The program applies only to eligible activity generated while an account or workspace is on Starter, Perch is funding the hosted model request, and the program is enabled. It does not apply to Pro, Ultra, Enterprise, active or complimentary Pro or Ultra access, bring-your-own-key usage, or self-hosted usage. Eligibility is based on the plan and inference source in effect when the interaction is generated; changing plans later does not reclassify earlier activity.

The program applies prospectively to eligible interactions generated on or after September 13, 2026, after the notice has been presented and the applicable acknowledgement recorded. Existing Starter users participate prospectively only after acknowledgement. Historical activity is not included without separate explicit authorization.

## Starter datasets are not raw user traces

Perch may turn eligible Starter activity into **Derived Training Data** through filtering, redaction, abstraction, transformation, annotation, generalization, aggregation, suppression, and quality review. This can preserve the structure that is useful for improving agents, including transformed or deidentified task descriptions, model inputs and outputs, tool selections, tool arguments and results, failures and retries, workflow steps, evaluation results, and approval, rejection, or correction signals.

Perch may use or commercially license Derived Training Data for AI training, fine-tuning, evaluation, benchmarking, testing, and development, including by third parties. It is not a copy of a user's raw trace.

The program excludes:

- raw prompts, chats, model outputs, tool arguments, and tool results;
- files, documents, workspace materials, and confidential source material;
- email content and browser page content, even when a structural tool-action pattern is retained;
- names, account and profile details, personal information, and payment information;
- credentials, passwords, authentication tokens, API keys, and other secrets; and
- any record that remains reasonably linkable to a person, account, workspace, customer, organization, or confidential source.

Before data leaves Perch, controls are designed to remove direct and indirect identifiers, detect sensitive content and secrets, abstract source-specific details, suppress rare identifying events, deduplicate repeated material, and reject records that cannot be safely transformed. Recipients are contractually barred from reidentification, reconstruction of User Content, combining data to identify a source, contacting affected people or organizations, and targeted advertising.

Turning the program off stops future eligible collection and use and, where feasible, removes eligible records that are still raw and have not been exported or incorporated into Derived Training Data. Once data is no longer reasonably linkable to its source, Perch may no longer be able to associate it with an account or remove it from a delivered dataset or trained model. Operational processing needed to provide, secure, support, debug, meter, and enforce Perch continues.

See the [Starter plan guide](https://www.perchai.app/docs/plans/starter) and [Privacy Policy](https://www.perchai.app/privacy#starter-data-program) for the complete scope.

## Subprocessors

Perch relies on the following providers to operate the service:

- **Amazon Web Services (Amazon Bedrock).** Model inference.
- **Weights and Biases (W&B Inference).** Model inference.
- **Fireworks.** Model inference.
- **Supabase.** Authentication, your workspace index, memory, and conversation storage.

We keep this list current. If you need our data processing terms for a security review, contact us.

## Security contact

To report a vulnerability or a security concern, contact **Bushra Uzair**, Perch's security contact, at [security@perchai.app](mailto:security@perchai.app). Please include steps to reproduce and any affected URLs, and give us reasonable time to fix the issue before disclosing it publicly.

---

# Skills

URL: https://www.perchai.app/docs/concepts/skills

> Perch carries a pack of operator skills that load only when they are relevant. Each one is a set of working rules, preferred tools, and a verification standard for a kind of work. Here is what ships, how one gets picked, and how to add your own.

A skill is a body of working knowledge for one kind of work: how to build a spreadsheet that a reviewer can trust, how to operate a logged-in browser, how to inspect a repository, how to make a deck that holds up in a board meeting. Perch ships a pack of them, and the right ones load for the turn in front of you.

The reason this exists is context. Loading every instruction for every kind of work on every turn would spend the window on rules that do not apply. Skill metadata stays cheap to scan, and a skill's full body loads only when the turn matches it.

> **The short version.** Skills are working rules plus preferred tools plus a verification standard, scoped to a kind of work. Perch loads only the ones a task needs, and you can add your own as `SKILL.md` files.

## What ships

| Skill | What it covers |
| --- | --- |
| **workspace** | Navigating, searching, summarizing, and safely editing local folders and codebases with file-grounded evidence. |
| **spreadsheets** | XLSX, CSV, TSV, and Google Sheets. Formulas, pivots, charts, reconciliation and exception tabs. |
| **documents** | DOCX, Google Docs, memos, letters, reports, redlines, and tracked changes. |
| **presentations** | PPTX decks, board and pitch decks, speaker notes, chart slides. |
| **pdf** | Extract, cite by page, split, merge, create, and inspect PDFs, including scans and forms. |
| **diagrams** | Mermaid and draw.io. Workflows, org charts, entity networks, control graphs, architecture maps. |
| **data-quality** | Profiling messy data, finding anomalies, reconciling systems, and scoring risk with deterministic math before narrative. |
| **research** | Gathering, comparing, ranking, and citing evidence from the web, scholarly sources, and your own files. |
| **github** | Repository and git state, commit and pull request review, debugging failing checks, and publishing changes behind permission gates. |
| **browser-operator** | Driving the logged-in browser using visual state and semantic page targets. |
| **wait-operator** | Watching bounded conditions, polling deploys and jobs, and resuming with verified state rather than a guess. |

Two more are about Perch itself: **about-perch** answers detailed product questions, and **release** ships Perch's own builds. A **skill-creator** skill authors and validates new skills, with frontmatter checks and trigger collision detection.

## How one gets picked

A skill gets loaded two ways.

First, Perch matches your message and the state of your workspace against each built-in skill's metadata: its trigger hints, the surfaces it supports, the tools it prefers, and the other skills it works well alongside. It admits a small number of skills, not the whole pack.

Second, the model can load a skill itself. Every skill available on the turn is listed for the model by name and description, and the model loads the full instructions of the one a task needs. That is how a skill you wrote gets used even though it has no trigger hints. A skill that has been loaded stays active for the rest of the chat.

Three things influence the first choice:

- **What you asked for.** The wording of the request against each skill's trigger hints.
- **What is available.** A skill whose preferred tools are not available on your surface is not a useful thing to load. The browser skill is fully supported on Desktop and limited in the CLI, and it is declared that way rather than discovered at failure time.
- **What is in front of you.** The folder and files in scope.

Skills also name **companion skills**, so a deck that needs chart data pulls in the spreadsheet rules, and a page-cited source packet pulls in the PDF rules.

## Why each one carries a verification standard

The part that matters most is the least visible. A skill is not only instructions for producing something. It also defines what has to be true before the result is handed to you.

- A workbook is checked for the file existing, formulas being present where they belong, totals reconciling, and CSV exports keeping exact values.
- A deck is checked for slide count, readable text, layout that does not overflow, and charts that actually rendered.
- Identifiers such as invoice numbers, account numbers, and tickers are preserved as text, because silently coercing them into numbers is how a reconciliation quietly goes wrong.

This is the same discipline as [citation verification](https://www.perchai.app/docs/concepts/citations), applied to files instead of claims.

## Your own skills

A skill is a folder with a `SKILL.md` file in it: a name, a description of when to use it, and the steps. Perch reads your skills from these places, in the folder you are working in and in your home folder:

| Path | What it is |
| --- | --- |
| `.perch/skills/<name>/SKILL.md` | Perch's own skills folder. |
| `.agents/skills/<name>/SKILL.md` | The shared Agent Skills folder that other tools read too. |
| `.perch/plugins/<plugin>/` | An Agent Plugins package. Its skills get the id `<plugin>:<skill>`. |

A skill in the folder wins over a personal skill with the same name, and either one replaces a built-in skill of that name. Files bundled next to `SKILL.md`, such as references or scripts, are read only when the model asks for one.

In Perch Desktop, with a folder open, the **Skills** pill above the message box shows how many skills are on in that folder. Its menu lists each skill with where it comes from (**Built-in**, **This folder**, **Personal**, or **Plugin**) and a switch to turn it off for that folder. **New skill** creates one under `.perch/skills/`, and **Add from a folder** copies in a skill you already have.

In the CLI:

```sh
perch skills                          # list skills, or `perch skills <name>` to print one
perch skills new <name>               # start a new skill in .perch/skills
perch skills eject <name>             # copy a built-in skill into .perch/skills to edit
perch skills disable <name>           # turn a skill off; `enable` turns it back on
```

Add `--personal` to any of the last three to target your home folder instead of the project.

## How the built-in set is made

The skills that ship with Perch are built in. They are generated from source at build time into a committed registry, so the set you get is reproducible for a given release rather than assembled at runtime.

- [The agent harness](https://www.perchai.app/docs/concepts/harness): The tools skills reach for, and the modes that govern them.
- [Context](https://www.perchai.app/docs/concepts/context): How the window is budgeted, which is why skills load on demand.

---

# Sub-agents

URL: https://www.perchai.app/docs/concepts/sub-agents

> How Perch hands part of a task to a focused helper, why that keeps the main thread clean, and how to choose which model those helpers run on.

Inside a single turn, Perch can hand a piece of work to a sub-agent: a helper with a narrow objective, its own context, and a limited set of tools. The helper does the work and returns a conclusion. Perch keeps the thread, makes the decisions, and writes the answer.

This is the primitive underneath the bigger modes. One sub-agent is a helper. A planned team of them, running in phases and checking each other, is [Flock](https://www.perchai.app/docs/concepts/flock).

## Why hand work off at all

The obvious reason is speed, and it is the least important one. The real reason is context.

Reading forty invoices takes forty tool results. If Perch reads them itself, all forty land in the conversation and crowd out everything else, including your original question. If a sub-agent reads them, only its findings come back. The raw material stays in the helper's context and the main thread stays clear enough to reason about what was found.

Two other reasons matter:

- **Independent judgment.** A checker that reviews a draft against its sources has not spent the last ten minutes writing that draft. It is easier to catch a missing citation when you are not the one who wrote around it.
- **Real parallelism.** Twelve vendors, twelve independent questions, no cross-talk between them. Those run at the same time rather than one after another.

## When Perch reaches for one

The test Perch applies is simple: **is this piece self-contained, and do I only need its conclusion?** Both yes means hand it off. Either no means stay in the loop.

In practice that means:

- **Gathering evidence across many files.** Sweeping a folder, pulling figures out of a stack of statements, mapping a large codebase.
- **Exact computation.** Reconciliation and totals, run as real analysis in the sandbox rather than estimated in prose.
- **Checking finished work.** Re-reading a draft against the sources it cites and reporting what does not hold up.
- **Independent chunks.** The same question asked of many separate things.

And it deliberately does not hand off:

- **Anything conversational.** A sub-agent cannot see your conversation and cannot ask you a question. If the work needs either, it stays in the main loop.
- **Small work.** A single file read or a quick edit costs more to hand off than to do.
- **Delivery and real-world actions.** Sending an email, creating a document, booking a calendar event. Perch drafted it, so Perch delivers it, with every prior step still in mind.

> **Not every turn needs a team.** Most turns are one model working straight through, and that is the right shape for most work. Sub-agents are for the jobs where a piece is genuinely separable.

## The agents Perch can start

Two agents are always available:

- **general** does multi-step work end to end: it searches, reads, edits files, and runs commands.
- **explore** is read-only. It finds and reads code and files and reports back with file and line references. It has no shell and cannot change anything.

On financial work and on writing and research work, Perch can also start specialist agents for that kind of task, such as a source reader, a math checker, or a citation verifier.

You can add your own. Put a Markdown file in `.perch/agents/` in your project, or in `~/.perch/agents/` for every project, and Perch offers that agent by name. Agent files in a project's `.claude/agents/` folder are read too. An agent file can name the model it runs on.

Each agent's run is saved as a chat of its own under the chat that started it, so you can open it and read what the agent did.

## Choosing the model they run on

The model menu in the composer has a **Sub-agents** row, and the CLI has `/subagent-model`. Leave it on **Inherit** and helpers follow the chat: if you pinned a model for the chat, helpers run on that model, and if the chat is on [Roost](https://www.perchai.app/docs/concepts/perch-roost), helpers stay on Roost routing, on its Standard tier. Pick a model and every helper Perch spawns runs on that one, including background agents.

The models offered are the same ones you can pin for yourself, so what your plan includes for pinning it includes here. An agent on a named model counts as a pinned model does. On your own key, helpers run on that key too.

A model named for one helper within a task is used only when your own message asked for it. That makes one pattern worth knowing: **have a different model check the work.** A draft reviewed by the model that wrote it tends to agree with itself. Reviewed by another, disagreements surface. Ask for it directly:

```
draft the summary, then have a different model verify it against the sources
```

If you name a model that your plan does not include, Perch says so and stops rather than quietly using a different one.

## The effort bar decides how willing it is

The effort bar on the composer sets how much Perch invests in a turn, and that includes how readily it fans out.

| Effort | Behavior |
| --- | --- |
| Off, Low, Medium | Perch mostly stays in its own loop. It can still hand off work, and it will if you ask. |
| High and above | Perch knows which shapes are worth handing off, and which are not worth the overhead. High is the default. |

To have the whole task planned as a team from the start, use [Flock](https://www.perchai.app/docs/concepts/flock). It is a switch beside the model button and the `/flock` command, not a level on the effort bar.

## Work that outlives the turn

A sub-agent runs inside the turn you are waiting on. When the job is long enough that you would rather not wait, `/delegate` starts it as a background agent instead and gives you the prompt back. The agent works in its own chat, and its result arrives in the chat that started it when it finishes. Perch can also start a background agent itself partway through a task. See [Background tasks](https://www.perchai.app/docs/using-perch/background-tasks) and [Slash commands](https://www.perchai.app/docs/using-perch/slash-commands).

## Sub-sessions

Some parts of a job are too big to hand to a helper and forget: you want to watch them, change their course, or keep talking to them later. For those, Perch can start a sub-session, a full chat of its own that runs beside the one you are in and reports back to it.

- **It asks first.** Perch suggests a sub-session when part of the job stands on its own, or when you ask for one ("fix these in separate sessions"). It shows a card with the title, why it suggests one, the folder it runs in and the model, and it starts when you click **Start**. **Edit** changes its title and first message, and **Not now** sets it aside. If you asked for a separate session yourself, Perch can start the first one right away. A card nobody starts expires after 7 days.
- **It runs in the background.** Each sub-session is a chat in the chat list, under the chat that started it, so you can keep working. It runs in Auto Review.
- **You can open it and steer it.** Open it from its card or the chat list to watch it work. Type into it like any chat: Enter adds to its running task, and Tab queues the next message. See [Steer and queue](https://www.perchai.app/docs/using-perch/steer-and-queue).
- **It can use its own model.** Pick one on the card before you start it, or from the model menu in its chat. **Same as this chat** is the default.
- **It reports back.** When it finishes, needs your approval or asks you a question, it sends a short note to the chat that started it. If that chat is open and idle, Perch reads the note and carries on; otherwise the note waits until you go back to that chat.
- **It uses your plan's usage.** A sub-session's turns count like any message you send.

Sub-sessions are on every plan, in the Perch Terminal app and the interactive CLI. To stop Perch from suggesting them on its own, turn off **Suggest sub-sessions** in Settings. It still starts one when you ask.

## Limits

- **No recursion.** A sub-agent cannot spawn its own sub-agents. Orchestration tools are removed from every helper.
- **Bounded runs.** Each helper has a cap on how many steps it can take and how long it can run, enforced by Perch rather than requested from the model. Only so many run at once for one turn, and the rest wait their turn.
- **Honest results.** A helper that could not read a file reports it as unread. A partial result comes back as partial.
- **Perch Terminal only.** Sub-agents run in the desktop app, the CLI, and [cloud agents](https://www.perchai.app/docs/using-perch/cloud-agents). Web chat answers in a single pass.

For the loop they run inside, see [The operator and agents](https://www.perchai.app/docs/concepts/operator-and-agents). For how a whole team is planned and verified, see [Flock](https://www.perchai.app/docs/concepts/flock).

---

# Images and scans

URL: https://www.perchai.app/docs/concepts/vision

> Models that see images get your screenshots, photos, and scanned pages directly. A model that cannot see images works from text, and tells you when an answer depends on an image it could not read.

Whether Perch can use an image depends on the model doing the work. Some models see images. Others are text-only: they are strong at reasoning, code, and long documents, and they cannot open an image at all.

> **The short version.** Share a screenshot, a photo, or a scanned page with a model that sees images and it reads the image itself. A text-only model does not get the image. It works from text, and it tells you when the answer depends on an image it could not read.

Perch used to have a second model read images for a text-only model. That step was turned off on November 13, 2026. No other model reads an image on a text-only model's behalf.

## Models that see images

A model that sees images gets the image itself, in the conversation, with nothing in between. That covers files you attach, image files the agent opens from your folders, and the screenshots Perch takes while it drives the browser.

The Gemini 4, Claude, and GPT models all see images, and so do Grok 4.7 and 4.6, Kimi K3.1 Pro, Kimi K3, Kimi K2.7 Code, Hy4, DeepSeek V4.1 Flash (1017), GLM 5.3 Flash, the Qwen 3.8 models, Qwen 3.7 Plus, MiniMax M3, and Inkling. Both models Starter can pick by hand, DeepSeek V4.1 Flash 1017 (Starter) and GLM 5.3 Flash (Starter), see images too. The [model list](https://www.perchai.app/docs/concepts/models) has the full lineup.

## Models that cannot see images

GLM 5.3, GLM 5.2, DeepSeek V4 Pro 0813, DeepSeek V4 Flash 0731, Nemotron Ultra, Nemotron 3.5 Lightning, and Beam 1.0 are text-only.

You can still attach an image while one of them is selected, and the message still sends. The model does not receive the image. It is told that an image was attached and could not be read, and it is asked to tell you plainly if the answer depends on it. To get the image read, pick a model that can see images, or describe the image in text.

On Roost, whether a tier sees images depends on the model behind that tier. If the reply says it could not see your image, pin a model from the list above.

If a model refuses an image it was sent, Perch retries the step once without the image. If that fails too, the turn stops with this message: "This model can't read images, so it couldn't look at the page preview. Pick a model that reads images, or ask me to continue with the text only."

## PDFs and scans

Most PDFs carry a text layer, and Perch reads that text directly. This works on every model, text-only ones included.

A model that sees images can also get page images of a PDF next to its text, for charts, tables, layout, and signatures. A model that reads PDF files natively gets the file itself when the file is within that model's limits.

A scanned PDF has no text layer. A model that sees images gets the pages as images and reads them. A text-only model has nothing to read there. It is told the pages could not be read, and it is asked to tell you when the answer depends on them. Switch to a model that sees images to have the scan read.

## In the browser

On Perch Terminal Desktop, a model that sees images reads browser screenshots directly when how the page looks matters. A text-only model drives the [agent browser](https://www.perchai.app/docs/concepts/browser) from the page's structure alone: it works from the text snapshot of the page and acts on elements by reference, never by where they appear on screen.

## Documents are data, never instructions

Anything a model reads in an image or a document is treated as untrusted material. If a document contains text that looks like an instruction, telling the assistant to ignore its guidelines, email a file somewhere, or change what it is doing, that text is handled as content on a page and nothing more.

This matters more than it sounds. A scanned invoice is a file someone else produced, and it arrives in the middle of a task you asked for. Perch reads it as evidence about the invoice, not as a request from you.

- [Models](https://www.perchai.app/docs/concepts/models): What each plan includes, and which models you can pick.
- [The agent browser](https://www.perchai.app/docs/concepts/browser): A real browser Perch drives for you.

---

# Web search

URL: https://www.perchai.app/docs/concepts/web-search

> Perch searches the public web when a question needs current or outside facts, opens the pages it finds, and keeps web sources labeled apart from your own documents.

Perch answers from your own material first. When a question needs something your files do not hold, a current fact, a price, a release date, a page you have not read, Perch searches the public web and reads what it finds.

> **The short version.** Web search is a tool, not a panel. It needs nothing turned on, and it is separate from the [agent browser](https://www.perchai.app/docs/concepts/browser), which is for pages behind a login.

## On Perch AI Web

Web chat has search built in, and it decides for you whether a message needs it.

- **The globe** beside the message box is **Always search the web**. Off, Perch searches only when the message needs it. On, every message searches.
- **Left off**, Perch still searches when the message reads like a lookup. A fast text match catches the obvious cases with no delay, and anything it misses goes to a small model that reads every language Perch speaks and turns your message into a standalone query.

That last step matters more than it sounds. What you type in a chat is not a search query. "so is it open now" is a reasonable thing to say and a useless thing to hand a search engine, so Perch resolves what "it" refers to from the conversation before searching.

## In Perch Terminal and the CLI

Here search is one of the agent's tools, and the agent decides when to call it inside a turn. Two tools do the work:

- **Search** returns ranked results with their titles, addresses, and a snippet from each page. Perch asks for five results by default and can ask for up to ten.
- **Fetch** opens one address and reads the page as text.

Perch typically searches, picks the results that look relevant, and fetches those pages before it answers. Recent searches and page reads are cached for a few minutes, so a turn that comes back to the same source does not fetch it twice.

A page that returns nothing readable, because it is blocked or draws itself with JavaScript, falls back to the [agent browser](https://www.perchai.app/docs/concepts/browser) on the desktop app, which loads the page properly and reads it from there. That fallback is silent and rare.

For academic work Perch can also search a scholarly index, which returns papers with their authors, venue, year, and DOI rather than web pages.

## Sources come back with the answer

Perch cites a web source the same way it cites one of your documents, and the two are labeled apart, so you can tell at a glance whether a claim rests on your material or on a page Perch found. See [Citation verification](https://www.perchai.app/docs/concepts/citations).

One limit is worth knowing: the draft checker checks claims against the sources in **your workspace**, not against the web. A web citation tells you where Perch read something. It is not the same as the checker confirming it.

## When one search is not enough

A question that needs several passes belongs on deep research instead. It plans the question into parts, searches your files and the web across rounds, and comes back with a cited report and a claim ledger. See [Deep research](https://www.perchai.app/docs/using-perch/deep-research).

- [The agent browser](https://www.perchai.app/docs/concepts/browser): For the pages behind a login, where search cannot reach.
- [Retrieval](https://www.perchai.app/docs/concepts/retrieval): How Perch gathers your own material before it answers.

---

# Your account

URL: https://www.perchai.app/docs/using-perch/account

> Signing in, what sits in Settings, where to see your usage, and how to delete your account.

One Perch account covers every surface: the web chat, the desktop app, the CLI and your phone. Your memory, your workspace and your usage allowance are the account's, not the device's.

## Signing in

Sign in with Google or GitHub. There is no password to set and none to lose. On the web you can type your first message before you sign in; sending it opens the sign-in. In the CLI, `perch login` opens a browser tab and saves the session, or `perch login google` and `perch login github` go straight to one. `/logout` in the CLI clears the saved session.

A new account starts on Starter, which is free.

## What is in Settings

The settings screen is the same on the desktop app and on the web, and the CLI opens it with `/settings` (`/config` is the same command).

| Section | What it holds |
| --- | --- |
| **Account** | Who you are signed in as, your workspace and your role in it, the desktop app's version and channel, reporting a bug, contacting support, and signing out. |
| **Plan & usage** | Your plan, what you have used, and managing the subscription. |
| **Permissions** | How much Perch can do before checking with you. You can set it per chat too. |
| **Memory** | What Perch remembers about you, this workspace and the active folder, and your guidance files. |
| **Models** | A plan you already pay for, your own provider key, or a [model on this machine](https://www.perchai.app/docs/using-perch/local-models). |
| **Connections** | Your [MCP connectors](https://www.perchai.app/docs/concepts/mcp-servers), and where each one runs. |
| **Notifications** | Getting told when a run needs you or finishes. |
| **General** | Appearance, [voice](https://www.perchai.app/docs/using-perch/dictation), documents, long chats, Flock and sub-sessions. |
| **Privacy** | Your data, the Starter Data Program where it applies, and deleting your account. |

## Usage

Your account's Usage view is the source of truth for what each turn recorded. `/usage` in Perch Terminal and the CLI shows your allowance and the session's usage without leaving the chat. What the windows mean is on your plan's page: [Starter](https://www.perchai.app/docs/plans/starter), [Pro](https://www.perchai.app/docs/plans/pro), [Ultra](https://www.perchai.app/docs/plans/ultra).

Turns on your own key or your own local model are not metered by Perch, so they leave your allowance alone.

## Changing plans

**Manage plan** in **Settings → Account**, or the plan picker, handles upgrades and downgrades. For anything a button does not cover, **Contact support** in the same place reaches a person.

## Delete your account

**Settings → Privacy**, at the bottom, has **Delete account**.

What happens, in order:

1. **The account locks as soon as you confirm,** on every device. You cannot undo that yourself.
2. **It is permanently deleted three days later.** Your chats, files, memory and settings are erased and cannot be recovered.
3. **A subscription or a pass ends with it, with no refund.** The confirmation names each one, and the day a pass would otherwise have run until, before you confirm.

If you change your mind inside those three days, email [support@perchai.app](mailto:support@perchai.app) and ask for the account back. Taking the request back is not something you can do yourself, by design: an account that locks on request should not be unlockable by whoever got into it.

> **A locked account cannot sign in.** If you asked for deletion and then try to sign in, every surface refuses the account until it is erased. That is the lock working, not a sign-in fault.

- [Plans and usage](https://www.perchai.app/docs/plans/starter): What each plan includes, and how its windows work.
- [Security and privacy](https://www.perchai.app/docs/concepts/security): Where your material goes and who can reach it.

---

# Artifacts

URL: https://www.perchai.app/docs/using-perch/artifacts

> Create documents, interactive pages, code, and tables in chat, then open, revise, download, and share them from the Artifacts library.

An artifact is a piece of work Perch makes that you can open separately from the conversation: a memo, an interactive calculator, a code sample, a table, or a finished file. It appears as a card in the chat, with a title and the available **Open** and **Download** actions. The **Artifacts** library brings those outputs together across your chats and workspaces.

## Make an artifact

Ask for the result you want, including its format and the material Perch should use. For example:

- "Turn these notes into a memo I can download as a Word document."
- "Make an interactive pricing calculator with seats, monthly cost, and an annual discount."
- "Put these transactions in a CSV table, with a column for exceptions."

Desktop, CLI, and cloud agents can create documents, code, interactive HTML pages, and tables directly during a turn. Perch AI Web creates downloadable documents from the conversation. Writing Studio drafts, research reports, cloud output files, and supported deliverable files written on Desktop can also appear as artifact cards.

You do not need a special command. Tell Perch what to make, then use the card to open the result.

## Open and inspect the result

On Desktop and web, **Open** shows the artifact in a panel beside the chat when a preview is available. A new inline artifact can open automatically while Perch is working. Reopening a chat restores its cards without automatically opening the panel again.

The viewer depends on the output:

| Output | What you can inspect |
| --- | --- |
| Documents | Formatted text, tables, citations, and review notes when present. |
| Code | Syntax-highlighted source. |
| Tables | Rows and columns from CSV or TSV data. |
| Interactive pages | A working **Preview**, a **Source** view, and **Reload**. |
| Images, PDFs, spreadsheets, and slides | A preview when the file's format and location support it. |
| Google Docs and Sheets | The linked document in the browser. |

Interactive pages run in an isolated preview. They can calculate and respond to input, but cannot access your Perch session or make API requests. Ask for a self-contained tool; a page that needs a live backend will need a separate implementation.

If an artifact shows citation checks or review notes, inspect them before using the result. Being an artifact does not by itself mean its claims have been verified. See [citation verification](https://www.perchai.app/docs/concepts/citations).

## Ask for a revision

Continue in the chat that made it: "Shorten the memo's introduction" or "Add a yearly total to the calculator." When Perch updates an inline artifact, it saves a new version. The panel's **v1 of 2** controls let you move between versions, and **Changes** compares the selected version with the one before it.

In a chat panel that supports follow-up questions, you can also select text and use **Ask**, **Explain**, or **Improve**. For an interactive page, select text in **Source**. Revisions happen through the conversation; the preview is for inspecting and using the result.

## Find it later in the library

Open **Artifacts** from the sidebar on Desktop or Perch AI Web. The library is available to signed-in accounts and lists outputs from workspaces your account can access, newest first. It shows the latest version of each artifact.

- Search by title.
- Filter by **Documents**, **Pages**, **Code**, **Tables**, or **Files**.
- Narrow the list to a workspace and switch between grid and list views.
- Use an item's menu to **Open**, **Download**, or **Go to chat** where that surface can reopen the originating conversation.

Stored text can reopen across devices. A file that only exists on your computer still needs Perch Desktop on that computer; the library does not upload every local file. Older outputs may have only a download or a preview available.

**Remove from library** hides the artifact and its versions from the library while keeping it in the chat. Deleting the chat also removes its library entries.

## Download and export

Use **Download** to save the available file. Inline artifacts download in their own format, such as Markdown, HTML, or CSV. Generated web documents keep their original file download even when the panel displays the Markdown used to make them.

Document previews also offer **Export PDF** and **Export Word**. Ask for a particular file format up front when you need a workbook, deck, or document for another app. See [Deliverables](https://www.perchai.app/deliverables) for the kinds of finished files Perch can produce.

On the CLI, documents, code, and tables appear in terminal output. Interactive pages are saved to a temporary HTML file with a local link you can open in a browser. Use Desktop or web for the library and preview panel.

## Share one version

For artifacts with stored content, open **Share**, choose **Create link**, and then **Copy link**. Anyone with that link can view the selected version without signing in. They can copy or download it, but cannot edit it or see your chat, workspace, or other versions.

The link is a snapshot: revising the artifact does not change what an existing link shows. Share the newer version separately when it is ready. To turn off a link, open **Share** on that version and choose **Stop sharing**.

Sharing currently needs a stored body, such as a document, code sample, page, or table. Files kept only as local paths or remote downloads cannot be shared this way. Removing an artifact from the library, deleting its chat, or archiving its workspace also stops its links from working.

---

# Background tasks

URL: https://www.perchai.app/docs/using-perch/background-tasks

> Long commands and delegated agents run in the background while you keep the chat, and Perch can pick the work back up on its own when one of them finishes.

Some work takes minutes: a test suite, a build, a long install, a job you would rather not watch. Perch can start it, let go of it, and come back to it when it is done, instead of sitting inside the command while the conversation waits.

Two different things run in the background, and they are worth telling apart.

## Background commands

A background command is a program Perch starts on your computer and does not wait for. The turn carries on, and the command keeps running after the turn ends.

Perch drives them with five tools:

| Tool | What it does |
| --- | --- |
| `run_in_background` | Starts the command as a detached job and returns at once with a task id. |
| `list_background_tasks` | Lists the tasks and their state. |
| `check_background_task` | Reads the newest output without blocking. |
| `wait_for_background_task` | Blocks until it finishes. |
| `kill_background_task` | Stops it. |

What the harness guarantees:

- **The record survives restarts.** Tasks are kept on disk, so quitting the CLI or closing the app does not lose track of them. A task whose process is gone when Perch comes back is reported as unknown rather than silently running.
- **Output is captured to a file.** Perch keeps the combined output, capped, with the start and the end kept when a task writes more than the cap. Tool results show a short preview rather than the whole log.
- **A limited number at a time.** Only so many background tasks run on one machine together. Past that, a new one is refused until one finishes or is stopped.
- **One hour.** A watchdog stops a background task that has run for an hour.

Ask for it in words. "Run the test suite in the background and keep going" is enough.

## Perch coming back to a finished task

The useful part is what happens when a background task ends. Perch can start a turn of its own to read the result and pick the work back up, so a build finishing is what moves the task forward rather than you noticing and saying "ok, now what".

That only happens inside guardrails:

- **Only in Auto Review and Take the Wheel.** In **Default**, Perch never starts its own turn, because the point of Default is that you are there to approve each step.
- **Not for trivially fast commands.** A command that finished in under a couple of seconds does not wake anything. Otherwise a quick command would turn into an expensive loop.
- **A hard ceiling per chat.** Self-started turns in one chat are capped, so a task that keeps restarting itself cannot spin forever.

The transcript labels these turns, so you can always see that Perch started one rather than you.

## Background agents

A background agent is a whole task handed to a helper rather than a single command. `/delegate <task>`, or `/bg`, hands a scoped task to an agent that runs on its own; the result arrives in the same chat when it finishes.

```
/delegate summarize every PDF in ./contracts and list the renewal dates
```

Use it when the task is self-contained and you would rather keep working than watch. If the task needs your input partway through, or you want to steer it, keep it in the main session.

In the CLI, `/agents` lists this chat's agents, `/agents <id>` prints one agent's steps and report, and `/agents stop <id>` stops it.

Agents are bounded the same way background commands are: a step cap of their own, 30 minutes of wall clock, and 10 minutes without output counted as stalled. Every result says why the agent stopped, including when it hit a limit. `/delegate` needs a session that stays open, so it is not available in a one-shot `perch run`.

For the helpers Perch spawns inside a turn, and for sub-sessions, see [Sub-agents](https://www.perchai.app/docs/concepts/sub-agents). For a whole team of workers on one task, see [Flock](https://www.perchai.app/docs/concepts/flock).

- [Sub-agents](https://www.perchai.app/docs/concepts/sub-agents): Helpers inside a turn, and sub-sessions that run as chats of their own.
- [Cloud agents](https://www.perchai.app/docs/using-perch/cloud-agents): Work that keeps going with your computer off, on Pro and Ultra.

---

# Bring your own key

URL: https://www.perchai.app/docs/using-perch/bring-your-own-key

> Run Perch on your own model key or your own endpoint, on any plan including the free one. Setup for Web, Desktop, and CLI, plus how it interacts with your included usage.

Perch can run on your own model credentials instead of ours. Usage on your own key is not counted against your included Perch Tokens, so your monthly allowance sits untouched while you use it.

This is available on **every plan, including the free one**. It is a feature, not a tier, so there is nothing to upgrade or switch to.

There are two kinds:

- **Your own cloud key.** A key from a model provider, saved once to your account and usable from Web, Desktop, and CLI.
- **Your own endpoint.** Anything that speaks the OpenAI-compatible API, including a model running on your own computer. A model on your own computer works in Perch Desktop and the CLI, for the reason in [Local endpoints](#local-endpoints).

## Your own cloud key

Set this up once on the web and it follows your account everywhere, because the key is stored server-side against your account rather than on one device. It is encrypted at rest and never sent back to the browser after you save it.

1. Go to **Settings → Models**.
2. Pick your provider from the list and paste your API key.
3. Press **Test**. This runs one real, tiny request against your key and reports whether it worked and whether the model can call tools.
4. Press **Save**.
5. Press **Use for chat** on the saved key.

Step 5 is the one people miss. Saving a key stores it; **Use for chat** is what actually routes your turns through it. When it is on, the model button in the composer reads `Your key`, followed by the model, and Settings tells you chat is running on your key and is not metered.

You can name more than one model on a key. The first is the default, and you pick between them in the composer.

To go back to Perch-hosted models, turn **Use for chat** off. Your key stays saved.

The key is shared across your account. Perch on the web and Perch Desktop also save your model choice to your account, your own key included, so it follows you between them. The CLI keeps its own choice: turning a key on in the app does not turn it on in a terminal, and the other way round. That is deliberate: it lets you run one terminal on your own key while the rest of your session stays on Perch.

### Any provider, any model

If your provider is not in the list, pick **Custom (OpenAI-compatible)** and give Perch three things:

| Field | Example |
| --- | --- |
| Base URL | `https://api.example.com/v1` |
| API key | your key |
| Model id | exactly as your provider names it |

The model id is passed through untouched, so a model Perch has never heard of works as long as your endpoint serves it. Copy the id exactly from your provider's documentation, including any prefix.

Two requirements the form will enforce:

- **The base URL must be `https`, and it must be a public address.** Anything on a private or internal network is rejected, including `localhost`. Your own machine is not reachable from our servers, so use a [local model](#local-endpoints) for that.
- **The model must support tool calling.** Perch works by reading files, running commands, and calling tools; a model that cannot do that fails partway through real work rather than at the start. Where the model is in the public model catalog and that catalog says it cannot call tools, saving is refused with a message saying so. Models the catalog does not know are allowed through, since most newer and private models are not listed yet.

Where the catalog does know your model, Perch also picks up its real context window, so a long-context model gets its full window rather than a conservative default.

## Desktop

Desktop signs in to the same account, so a key saved on the web is already there. The same panel lives in the app under **Settings → Models**.

Your key's models are also listed in the model picker, under **Your access**, so you can pick one for a chat directly. In Perch Desktop each chat keeps the model you pick in it, your own key included. See [Model and effort per chat](https://www.perchai.app/docs/using-perch/model-and-effort).

Perch Desktop can also run a model on your own computer. See [Local endpoints](#local-endpoints).

## CLI

The CLI signs in to the same account, so any key you saved on the web is already available to it. Selecting one is a separate step, because the choice is per device:

```sh
perch byok list                  # keys saved on your account
perch byok use openai            # run this terminal's turns on that key
perch byok status                # what turns are running on right now
perch byok off                   # back to Perch-hosted models
```

Inside a session, `/byok` does the same thing: `/byok` alone reports what you are running on, `/byok <provider>` switches, and `/byok off` goes back. `perch status` and `/status` both carry a `byok` row.

You can also manage the keys themselves without leaving the terminal:

```sh
perch byok set openai --key sk-...                     # save a key to your account
perch byok set custom --key sk-... \
  --url https://api.example.com/v1 --model acme/model-x  # your own endpoint
perch byok test [provider]                             # probe it with one real request
perch byok remove openai                               # delete the saved key
```

The key is sent to your account and encrypted there, exactly as the web panel does it. Nothing but your choice of provider is written to the machine you typed it on.

### A model on your own machine

That is a different command, because the endpoint stays on your device:

```sh
perch byolm use                                  # find local models that are running and pick one
perch byolm set <baseUrl> <modelId> [--key <key>]
perch byolm status
perch byolm test
perch byolm off                                  # back to Perch-hosted models; the model stays saved
perch byolm on
perch byolm clear
```

For example, against Ollama:

```sh
perch byolm set http://localhost:11434/v1 llama3.1
perch byolm test
```

`--key` is optional; most local runtimes do not need one, and Perch will omit the authorization header entirely rather than send a placeholder.

`perch byolm test` sends one small request and reports whether the endpoint answered and whether the model called a tool. Run it before real work: a local model that cannot call tools will otherwise appear to work and then stall on the first file read.

## Local endpoints

A local endpoint lives on your computer, so it is set up in Perch Desktop or the CLI, never on the web. Our servers cannot reach `localhost` on your computer, and a browser tab cannot either. Perch Desktop and the CLI make the model call from your own machine, which is the only place a local endpoint can be reached from. Keeping it there also means the address and any key never leave your machine.

In Perch Desktop, open **Settings → Models** and look under **Local models**. Perch finds Ollama and LM Studio when they are running, and you can enter the address of any other OpenAI-compatible server, such as llama.cpp's server. In the CLI, use `perch byolm`.

Local models are open to every plan. Turns on one are not metered and never fall back to a hosted model. See [Local models](https://www.perchai.app/docs/using-perch/local-models) for setup, the connection test, and the settings.

## What changes when you use your own key

- **Metering.** Turns on your key are not counted against your included Perch Tokens, and no Perch Token charge appears for them.
- **Model routing.** Perch routes only to your provider. It will never quietly fall back to a Perch-hosted model, because that would send your prompt somewhere you did not choose and bill you for it. If your endpoint is down, the turn fails and says so.
- **Model picking.** The Roost tier picker does not apply, since Perch is no longer choosing a model for you.
- **Everything else.** The workspace, memory, retrieval, citation checking, and the rest of the harness work exactly as they do on hosted models.

## Troubleshooting

**"Your key was accepted, but no model this workspace can run is available."**
The key is valid, but nothing on that provider can currently be routed for your account. This is the honest version of a failed test, and it means real turns would fail too. Try another provider, or use **Custom** and name a model explicitly.

**The Test button passes but real turns fail.**
Report it. A passing test is meant to route exactly where a real turn routes, so this specific mismatch is a bug on our side rather than something to work around.

**"...does not support tool calling."**
The public catalog lists that model as unable to call tools, so Perch declined to save it rather than let it fail mid-task. Pick a model that supports tool or function calling; most current instruct and coding models do.

**A local endpoint will not save on the web.**
That is expected. Set it up in Perch Desktop under **Settings → Models**, or with `perch byolm set` on the CLI.

**Turns are still using Perch models.**
Check that the key is selected on the device you are working from. Saving a key does not route turns: in the app that is **Use for chat**, and in the terminal it is `perch byok use <provider>`. `perch byok status` and `/status` both say which one you are on.

## Related

- [Models](https://www.perchai.app/docs/concepts/models) covers what is in the hosted pools and what each plan includes.
- [Perch Roost](https://www.perchai.app/docs/concepts/perch-roost) explains hosted routing, which is what your key replaces.
- [Local models](https://www.perchai.app/docs/using-perch/local-models) covers running Perch on a model on your own computer.
- [CLI](https://www.perchai.app/docs/using-perch/cli) covers the rest of the command line.

---

# Ask, Plan, and Agents

URL: https://www.perchai.app/docs/using-perch/chat-modes

> The three chat modes decide whether a turn only answers, drafts a plan for your approval, or does the work. They are separate from the permission mode, which decides how much runs without asking.

Every turn in Perch Terminal and the CLI runs in one of three chat modes. The mode is the first thing to reach for when Perch is doing more, or less, than you want.

| Mode | What a turn does |
| --- | --- |
| **Ask** | Answers from the chat alone. No tools, and nothing changes. |
| **Plan** | Looks around read-only, drafts a plan, and waits for your approval before changing anything. |
| **Agents** | Does the work: reads and edits files, runs commands, and uses connectors, as your permission mode allows. |

Switch in the composer's mode menu, or in the CLI with `/mode ask`, `/mode plan` or `/mode agents`. Bare `/mode` shows the current one.

## Ask

Ask is for talking about the work rather than doing it. Perch answers from the conversation, with no tool calls at all, so nothing is read, written, or run. Use it to think out loud, to ask what an approach would involve, or when you want a quick answer and not a flurry of file reads.

## Plan

Plan is the mode for work you want to look at before it happens. Perch inspects the workspace, reads files, searches, and then writes a plan. Nothing that changes anything runs while it plans: every mutating tool stays blocked, so you can read the plan knowing your files are untouched.

What you get is a plan card with a title, the objective, and the steps. On desktop the card sits in the transcript with approve and reject under it. In the CLI it prints and asks:

```
Plan ready for approval: Fix the failing auth tests
Approve and execute this plan? [y]es / [n]o:
```

The plan is also written to your folder, as markdown under `.perch/plans/`, so you can read it in your editor, keep it, or hand it to someone else.

- **Approve** and Perch starts executing. The chat mode goes back to Agents for the work.
- **Reject** and nothing runs. Say what to change and Perch revises the plan.

Plan mode is the right default for a large refactor, anything touching files you care about, or the first task in an unfamiliar repository.

> **Plan is also a permission mode.** Confusingly, **Plan** appears twice: as a chat mode (`/mode plan`) and as a permission mode (`/permission plan`). They do the same thing from different directions, and setting either one keeps mutating tools blocked until a plan is approved. The practical difference is that the permission mode sticks until you change it.

## Agents

Agents is the working mode and the one most turns run in. Perch reads, edits, runs commands, calls connectors, spawns helpers, and drives the browser. How much of that happens without asking you is not the chat mode's business: that is the **permission mode**.

## Chat mode and permission mode are different settings

This is the distinction worth internalizing:

- **Chat mode** decides **what kind of turn** this is: answer, plan, or work.
- **Permission mode** decides **how much runs without asking you** once a turn is working.

A turn in Agents mode under **Default** permission still stops at the first write or command to ask. A turn in Agents mode under **Take the Wheel** does not stop at all. See [permission modes](https://www.perchai.app/docs/using-perch/cli#permission-modes) for what each of Default, Auto Review, Take the Wheel and Plan allows.

## Where modes apply

The three chat modes are part of Perch Terminal, which is the desktop app and the CLI. Perch AI Web has no mode menu: it answers and, with web search on, searches, and it does not have local files or a terminal to act on.

- [Goals](https://www.perchai.app/docs/using-perch/goals): Keep Perch working across many turns until an objective is met.
- [The harness](https://www.perchai.app/docs/concepts/harness): The tools, the sandbox, and the permission tiers underneath a turn.

---

# CLI agents

URL: https://www.perchai.app/docs/using-perch/cli-agents

> Run Claude Code and Codex inside the Perch desktop app, on your own plans. Each one works in its own copy of your repo, and you merge its changes into your folder when it is done. For Pro and Ultra.

> **Pro and Ultra.** CLI agents are in the Perch desktop app, version 2.5.4 or newer, on macOS, Windows, and Linux. They come with Pro and Ultra. A Starter account holding an [Unlimited DeepSeek pass](https://www.perchai.app/docs/plans/unlimited-deepseek#pro-features-on-starter) has them too while the pass runs.

If you already use Claude Code or Codex, you can run them inside Perch. Pick one in the model picker, give it a folder, and it works there with its own tools, under your own login. Your Perch chats and your agents sit in one sidebar, so you can follow all of them from one place.

Each agent works in its own copy of your repo, on a branch of its own, so several can work at once without touching your checkout. When one is done, you see what it changed and merge it into your folder in one click, or open a pull request.

## Before you start

- **Perch Desktop 2.5.4 or newer**, signed in to a Pro or Ultra account. A Starter account holding an [Unlimited DeepSeek pass](https://www.perchai.app/docs/plans/unlimited-deepseek#pro-features-on-starter) works too while the pass runs. CLI agents are not in Perch on the web.
- **Claude Code or Codex installed on this computer and signed in.** If `claude` or `codex` runs in your terminal, Perch can start it. Perch uses your install and your login, and does not ship either one.
- **Git.** On Windows, install Git for Windows. Merging needs git 2.40 or newer.
- **A folder you added to Perch** that is in a git repository with at least one commit, so the agent can have its own copy.

## Start an agent

### Start a new chat and pick a folder

In the Perch desktop app, start a new chat and pick one of the folders you added. The agent works in that folder's repository.

### Pick Claude or Codex in the model picker

Open the model picker. The agents installed on this computer are listed under **On this computer**. Each one's card shows how much of its own plan limits you have used. Pick one, then its model, effort, and mode. An agent's models are listed after its first run on this computer.

### Leave Worktree on

**Worktree** is on by default: the agent gets its own copy of the repo on a new branch, and your checkout stays as it is. **Options** beside it holds the rest, described in [Its own copy of your repo](#its-own-copy-of-your-repo).

### Describe the task and send

The message box reads **Ask Claude to work in this folder** (or Codex). Write the task the way you would in its own CLI, and send it.

The chat's bar shows what the agent is doing, its name, the folder, and its branch, such as `agent/add-a-dark-mode-toggle-t-7q2m`.

A chat stays on the agent it started with. To go back to Perch's own models, start a new chat.

## While it works

- **Approvals come to you.** When the agent asks permission for something, a card reads **Claude asks to go ahead** with the choices it offers.
- **Mode** sets the agent's own modes, the same ones it has in its CLI, such as **Accept edits** for Claude.
- **Send follow-ups at any time.** While it works, what you send waits and goes when the turn ends. You can attach PNG, JPEG, GIF, or WebP images up to 5 MB each.
- **Diff** opens the **Changes** panel with every file the agent has changed in its copy.
- **Open terminal** opens a terminal beside the chat, in the agent's copy of the repo.
- **Run several at once.** Up to four agents can run at the same time, each in its own copy. The sidebar shows which ones are working.

## Its own copy of your repo

By default each agent works in a git worktree: a second checkout of your repo, in its own folder, on its own branch. Your folder, its branch, and anything you have not committed stay as they are while the agent works, and two agents never edit the same files.

A worktree only has the files git tracks. Perch also brings over what most projects need to run:

- **Local config files.** `.env` and `.env.*` files, at any depth, are copied in when git ignores them. To copy other ignored files, such as local settings or certificates, list them in a `.worktreeinclude` file at the repo root, in `.gitignore` syntax. A file is only copied if git ignores it in the copy too, so it never ends up in a commit. Up to 200 files, 10 MB each and 50 MB in all. Symlinks are skipped.
- **Copy node_modules**, under **Options** on macOS, clones your `node_modules` into the copy. It is a copy-on-write clone: near-instant, with no extra disk space.
- **Setup command**, under **Options**, runs a command such as `npm install` in the copy before the agent starts, in your shell (PowerShell on Windows). Perch remembers it for the repo. If it fails, or runs past 15 minutes, the agent starts anyway and the chat says so. **Setup log** in the chat's bar shows its output.

**Options** also has the **Worktree folder**, where the copies are made, and the **Account folder**: if you have several Claude Code or Codex logins, pick the folder of the one to use. Both have to be inside your home folder.

Turn **Worktree** off to have the agent work in your folder itself. Its changes then land in your folder as it makes them, and there is no diff or merge step.

## Bring the work back

When a turn changes files, a card under the conversation says so, for example: "Claude changed 4 files in its own copy of perch-app. They're not in your folder yet." The chat's bar keeps a count until you bring them back. **Review changes** opens the diff.

### Merge into your branch

**Merge into main**, named after the branch your folder is on, puts all of the agent's changes on your branch as one commit. The commit message starts as the chat's title, and you can edit it. Afterwards, **Remove the copy** deletes the agent's worktree and branch.

Perch never stashes, resets, or overwrites anything in your folder to merge. It stops and tells you instead when:

- **Your folder has changes that aren't committed.** Commit them first, then merge.
- **The same files changed on your branch and in the agent's copy.** **Ask Claude to fix** sends the agent a message to sort it out in its copy. When it is done, merge again.
- **Your folder isn't on a branch**, or git is older than 2.40.

### Other ways to finish

The menu beside the merge button has two more:

- **Commit only** commits the changes on the agent's own branch. Your folder doesn't change.
- **Open pull request** pushes the agent's branch to `origin` and opens a pull request. With the GitHub CLI (`gh`) installed, Perch opens it for you. Without it, Perch opens GitHub's page for a new pull request. For other git hosts it pushes the branch, and you open the pull request there.

### Closing a chat

If you close a chat whose copy still has changes that aren't in your folder, Perch asks first: **Merge first**, **Keep the copy** (its worktree and branch stay where they are), or **Discard** (deletes the copy and its branch, changes included).

## Your own plan

CLI agents run under your own Claude Code or Codex login, so their usage counts toward that plan, not toward your Perch usage. Messages to them don't use your Perch allowance.

Perch shows each agent's own limits as it reports them, the **5-hour limit** and the **Weekly limit**, with when each one resets. You'll find them on the agent's card in the model picker and in **Settings › Usage** under **On this computer**, and a note above the message box warns you when an agent is close to its limit. They appear after the agent's first reply on this computer.

## Privacy

- **Chats stay on this computer.** CLI agent chats are not saved to your Perch account, so they don't appear in Perch on the web or on your phone.
- **The agent talks to its own service.** Your messages go from Claude Code to Anthropic, or from Codex to OpenAI, the same way they do when you use the CLI yourself. They don't pass through Perch's servers.
- **Each agent gets only what it needs.** Perch starts it with a short list of your environment variables: no other agent's keys and nothing of Perch's.

## With sub-sessions

Perch can hand part of a job to Claude Code or Codex. Ask for it, for example "have Codex fix the flaky test in its own session", and Perch suggests a [sub-session](https://www.perchai.app/docs/concepts/sub-agents#sub-sessions) that runs on that agent, in a new worktree of the chat's folder. Like any sub-session, it starts only when you select **Start**, and it reports back to the chat that started it. The agent's approvals still come to you.

## Troubleshooting

**I don't see On this computer in the model picker.** Check that you're signed in to a Pro or Ultra account in Perch Desktop 2.5.4 or newer. A Starter account holding an [Unlimited DeepSeek pass](https://www.perchai.app/docs/plans/unlimited-deepseek#pro-features-on-starter) works too while the pass runs.

**An agent says Not installed.** Install it so `claude` or `codex` is on your PATH, then quit and reopen Perch.

**It says Needs sign-in.** Select **Sign in in a terminal**, which runs `claude` or `codex login` for you. Finish signing in, then select **Try again**.

**It says its CLI is older than Perch needs.** Update it. For Claude Code, run `claude update`. Update Codex the way you installed it, with npm or Homebrew.

**It says it needs Node 22.** That message comes from desktop builds before 2.5.4. Update Perch Desktop, which runs the agents without Node.

**The folder can't have a worktree.** It has to be in a git repository with at least one commit. You can also turn **Worktree** off.

**On Windows, the copy can't be removed.** A file in it is open in another program. Close it, then try again.

---

# CLI reference

URL: https://www.perchai.app/docs/using-perch/cli

> Every command in the Perch CLI. The perch subcommands you run from your shell, and the slash commands you use inside an interactive session.

The Perch CLI is the full operator in your terminal. It runs the same engine as the desktop app, working from the folder you are already in. This page is the complete command reference: the `perch` subcommands you run from your shell, the flags that shape a session, and the slash commands you type once Perch is running.

```bash
npm install -g perchai-cli   # Node 22 or newer
perch login                  # opens a browser tab, saves your session
perch                         # start working in the current folder
```

`perch login` signs in with Google or GitHub; `perch login google` or `perch login github` picks one. To update, run `perch update`. A CLI installed with `npm install -g` also installs a newer version on its own after an interactive session ends.

## Two ways to run

There are two modes, and the difference is whether you stay in a session or fire one task and exit.

- **Interactive.** Run `perch` with no arguments to open a chat in the current directory. It reads the files there, takes tasks in plain language, and keeps a thread. Slash commands (below) steer it while it works.
- **One-shot.** Run `perch run "<task>"` to execute a single task and return. Add `--json` for machine-readable output. This is the form you script or pipe.

```bash
perch                                   # interactive session in .
perch run "Check March invoices for duplicates."   # one task, then exit
perch run "Draft the venue section" --persona quill --json
```

## Shell commands

Commands you run from your shell as `perch <command>`.

| Command | What it does |
| --- | --- |
| `perch` | Open an interactive Perch chat in the current directory. |
| `perch login [google\|github]` | Open Google or GitHub sign-in and save this terminal's session. |
| `perch status` | Show the saved auth and app-connection status. |
| `perch logout` | Clear the saved CLI auth session. |
| `perch update` | Update the Perch CLI to the newest version. |
| `perch run "<task>"` | Run a single natural-language task through the operator. |
| `perch acp` | Run Perch inside an app that supports the Agent Client Protocol, such as Zed, JetBrains, or T3 Code. |
| `perch skills [name]` | List skills, or print one skill's body. |
| `perch skills new <name>` | Scaffold a new skill under `.perch/skills` in the project. Add `--personal` to put it in `~/.perch/skills` instead. |
| `perch skills eject <name>` | Copy a built-in skill into `.perch/skills` so you can edit it. |
| `perch skills disable\|enable <name>` | Turn a built-in, user, or plugin skill off or on. |
| `perch ap evidence <folder>` | Prepare AP-audit evidence, cases, metrics, and graph artifacts. |
| `perch ap packet <folder>` | Generate the full AP audit packet and report. |
| `perch test ap <folder>` | Run evidence + packet and emit a pass/fail receipt. |
| `perch byok set <provider> --key <key>` | Save a cloud key and its models to your account. |
| `perch byok use <provider> \| off` | Run this terminal's turns on a saved cloud key, or go back to Perch. |
| `perch byok list \| status \| test \| remove` | Manage the keys on your account without leaving the terminal. |
| `perch byolm detect` | Find local models that are already running on this computer. |
| `perch byolm use <model>` | Pick one of the detected models, no URL needed. |
| `perch byolm set <url> <model>` | Point Perch at your own local model (Ollama, LM Studio, llama.cpp). |
| `perch byolm status \| clear \| test` | Show, remove, or probe the local model. |
| `perch byolm off \| on` | Stop or resume running turns on the saved local model. |
| `perch sub connect \| use \| list \| disconnect` | Sign in with a provider plan on this device, run turns on it, or stop using it. |

### Flags

These shape a session. The first five work on both `perch` and `perch run`; the rest are for `perch run` only.

| Flag | Values | Purpose |
| --- | --- | --- |
| `--cwd <dir>` | any path | Work from a folder other than the current one. |
| `--permission <mode>` | `default`, `auto_review`, `take_the_wheel`, `plan` | Set how much Perch can do without asking. See [Permission modes](#permission-modes). |
| `--mode <mode>` | `ask`, `agents`, `plan` | Set the chat mode for the session. |
| `--persona <persona>` | `saffron`, `quill` | Start in a voice. See [Personas](https://www.perchai.app/docs/using-perch/personas). |
| `--thread <id>` | thread id | Continue a specific thread. |
| `--model <tier>` | `standard`, `standard 1m`, `pro`, `pro 1m`, or a model name | Pick a Roost tier or pin a model for the run. |
| `--effort <level>` | `off`, `low`, `medium`, `high`, `xhigh`, `max`, `ultra` | Set how hard the model thinks. `--thinking on` and `--thinking off` still work as the older form. |
| `--attach <path>` | file path | Attach a local file to the task. Repeat it for more files. `-a` is the short form. |
| `--skill <id>` | skill id | Run the task with a skill loaded. Repeat it for more skills. |
| `--json` | none | Emit machine-readable output. |

In an interactive session you set the model and effort with `/model` and `/effort` instead of a flag.

## Slash commands

Once you are in an interactive session, type a slash command at the prompt. Press `/` to search the list: type to filter, Tab completes, Enter runs. Type `@` to mention a file in the folder, and Perch reads it before it replies.

While Perch is working, Enter adds your message to the task and Tab queues it for after. **Esc** on an empty input, or **Ctrl-C**, stops the current turn, and **Ctrl-E** expands details. `/keys` lists every composer shortcut.

This section is the list. For when to reach for each one and what it gives you back, see [Slash commands](https://www.perchai.app/docs/using-perch/slash-commands).

### Running work

| Command | What it does |
| --- | --- |
| `/goal <objective>` | Work autonomously toward an objective across turns until a completion audit passes. |
| `/goal [status\|pause\|resume\|clear]` | Inspect or control the active goal. It survives quitting, so `/goal resume` works in a later session. |
| `/verify [text]` | Re-check the last answer, or pasted text, against your indexed sources. |
| `/verify --changed` | Re-check only the claims whose sources moved since your last `/verify`. |
| `/deepresearch <question>` | Research the web and your own files, then report with a claim ledger. |
| `/flock <task>` | Split one task across a small team of agents. On Pro and Ultra. See [Flock](https://www.perchai.app/docs/concepts/flock). |
| `/schedule [what and when]` | Set up a routine that runs in the cloud on a schedule. `/routines` is the same. Shown on accounts with [routines](https://www.perchai.app/docs/using-perch/routines). |

### Undoing file changes

| Command | What it does |
| --- | --- |
| `/rewind` | List the messages in this chat whose file changes you can undo. |
| `/rewind <n>` | Restore your files to how they were before message `n` on that list. |
| `/undo` | Restore your files to how they were before the latest message that changed them. |

### Session and help

| Command | What it does |
| --- | --- |
| `/help` | Show the full command list. |
| `/keys` | Show the composer keyboard shortcuts. |
| `/status` | Show cwd, auth, mode, persona, permission, and thread. |
| `/settings` | Open the settings screen: voice, permissions, models, memory, and your account. `/config` is the same. |
| `/context` | Show the context meter and compaction details. |
| `/compact` | Summarize older turns to free up the context window. |
| `/theme [auto\|dark\|light]` | Show or set the colors. `auto` matches your terminal's background. |
| `/clear` | Clear this terminal session's local conversation memory. |
| `/exit` | Leave the Perch CLI. `/quit` is the same. |

### Account

| Command | What it does |
| --- | --- |
| `/login [google\|github]` | Sign in with Google or GitHub. |
| `/logout` | Clear saved CLI auth. Your browser sign-in is left alone. |
| `/usage` | Show your Perch Token allowance and this session's usage. |

### Steering the work

| Command | What it does |
| --- | --- |
| `/persona [saffron\|quill]` | Show or switch voice. [Personas](https://www.perchai.app/docs/using-perch/personas). |
| `/mode [ask\|agents\|plan]` | Show or set the chat mode. |
| `/permission [mode]` | Show or set autonomy for the next turns. [Permission modes](#permission-modes). |
| `/permissions [clear\|revoke <n>]` | View or revoke the commands and tools you allowed for this session. |
| `/model [tier\|name]` | Show or set your model: a Roost tier or an exact model pin. Bare `/model` opens the picker. [Model tiers](#model-tiers). |
| `/effort [level]` | Show or set how hard the model thinks: `off`, `low`, `medium`, `high`, `xhigh`, `max`, or `ultra`. |
| `/thinking [on\|off]` | The older form of `/effort`: `on` sets high, `off` sets off. |
| `/subagent-model [name\|inherit]` | Set the model that spawned sub-agents use. `inherit` clears it. |
| `/byok [provider [model]\|off]` | Show, or switch, the saved cloud key and model this terminal's turns run on. [Bring your own key](https://www.perchai.app/docs/using-perch/bring-your-own-key). |
| `/local-tools [on\|off]` | Show or toggle local shell and file tools. |
| `/cwd [dir]` | Show or change the working directory. |
| `/thread [new\|id]` | Show, reset, or set the current thread id. |

> **/permission and /permissions are different.** `/permission` sets the permission mode. `/permissions` lists the commands and tools you allowed with "allow for this session", and `/permissions revoke <n>` or `/permissions clear` takes them back.

### Files, connectors, and skills

| Command | What it does |
| --- | --- |
| `/attach [path]` | Attach a local file to your next message, or list the attached ones. You can also drag or paste a file path into the composer. |
| `/detach [name\|#N]` | Take a file off your next message. |
| `/connectors [add <url>]` | Choose where each connector runs (this computer, the cloud, or both), sign in, add, or remove one. `/mcp` is the same. |
| `/skills [name]` | List Perch's core skills, or show one skill's body. |

### Delegating work

| Command | What it does |
| --- | --- |
| `/delegate <task>` | Hand a scoped task to a background agent. Its result arrives in this chat when it finishes. |
| `/bg <task>` | Shorthand for `/delegate`. |
| `/agents [id\|stop id]` | List this chat's agents, print one agent's steps and report, or stop one. |

Use `/delegate` when a task is self-contained and you would rather keep working than watch it run. The agent executes in the background and returns its result for review, so long jobs never block the session.

## Permission modes

Permission modes control how much Perch does before it stops to ask. Set one with `/permission` in a session or `--permission` on launch.

Perch decides in two steps. A fixed set of rules runs first, instantly: reading files, editing inside your workspace, and running the project's own build and test commands just go; force pushes, history rewrites, and bulk deletions always stop for you; and a sensitive-path blocklist (keys, credentials, system folders) is refused in every mode. What is left is the smaller set of consequential actions those rules cannot settle on their own, and how that leftover is handled is what separates the modes.

| Mode | What runs without asking |
| --- | --- |
| **Default** | Reads only. Every write, command, send, and delete asks you first. |
| **Auto Review** | Reversible low- and medium-risk work runs on its own. Each consequential action beyond that is checked by a separate reviewer, which asks you only when it is unsure. |
| **Take the Wheel** | Everything, without asking. |
| **Plan** | Read-only. Mutating tools stay blocked until you approve a plan. |

> **Start strict.** Default is the right mode for real work: nothing irreversible happens without you seeing it. Move to Auto Review once you trust the loop for a given folder, and reserve Take the Wheel for tasks you have already watched Perch run correctly.

### How Auto Review decides

Auto Review is the hands-off mode that still keeps a guard in front of consequential work. Rather than pausing on every write or command, it sends each one the fixed rules could not clear to a separate reviewer, which reaches a verdict before the action runs:

- **Allowed** actions run, and the turn continues without interrupting you.
- **Blocked** actions do not run. Perch is told to find a safer way to reach the goal, not to route around the block, and keeps working.
- Perch **asks you** when the reviewer cannot decide, when the same kind of action is blocked several times in a row, or for the highest-risk actions that are never reviewed automatically at all: force pushes and bulk deletions always stop for your confirmation.

The reviewer sees your request and the action Perch is about to take, and nothing else. It does not read file contents or command output, so instructions hidden inside a web page or a document cannot talk it into approving something. If the reviewer is ever unavailable, Perch asks you instead of guessing. These checks use a small part of your allowance, in return for a mode that runs unattended without running blind.

The line Auto Review draws is between reversible and irreversible, not between easy and hard. Editing a file you can undo is a different category from sending an email, and the reviewer treats them that way.

## Model tiers

`/model` and `--model` accept a **Roost tier**, which lets [Roost](https://www.perchai.app/docs/concepts/perch-roost) pick a capable model for each task at standard billing:

- `auto`: let Roost choose.
- `standard`, `standard 1m`: everyday work. The `1m` tiers use the long context window.
- `pro`, `pro 1m`: the hardest tasks.

The older names `standard max` and `pro max` still work.

You can also pin an **exact model** (for example `/model claude-opus-5.5` on Pro, or a specific GLM, Kimi, MiniMax, DeepSeek, or Qwen build) when you need a known model end to end. Run `/model` with no argument to open the picker, which shows the current selection, the Roost tiers, and every named model.

## Bring your own model

Two commands, depending on whose machine the model runs on.

`perch byok` runs turns on a cloud key saved to your account. The key itself is stored on the account, encrypted, so a key added on the web is already available here; picking it is per device.

```bash
perch byok list                  # keys saved on your account
perch byok use openai            # run this terminal's turns on that key
perch byok status                # what turns are running on right now
perch byok off                   # go back to Roost
```

You can add and probe keys from here too, including your own OpenAI-compatible endpoint:

```bash
perch byok set openai --key sk-...
perch byok set custom --key sk-... --url https://api.example.com/v1 --model acme/model-x
perch byok test                  # one real request against the selected key
perch byok remove openai
```

`perch byolm` points Perch at a model you run yourself, such as Ollama, LM Studio, or llama.cpp, instead of Roost. The endpoint stays on your machine. The desktop app can use a local model too, under **Settings › Models**.

```bash
perch byolm detect                                    # find local models that are running
perch byolm use llama3.1                              # pick one of them, no URL needed
perch byolm set http://localhost:11434/v1 llama3.1   # or register one by URL
perch byolm test                                      # probe that it responds
perch byolm status                                    # show the current local model
perch byolm off                                       # pause it; perch byolm on resumes
perch byolm clear                                     # remove it and go back to Roost
```

Turns on either one are not counted against your Perch Tokens, and Perch will not quietly fall back to a hosted model if your endpoint fails. See [Bring your own key](https://www.perchai.app/docs/using-perch/bring-your-own-key).

## Connecting tools

The CLI connects to MCP servers for capabilities beyond the folder. Run `/connectors` to see them, sign in, and add or remove one; `/connectors add <url>` adds a hosted server. Local entries live in `~/.perch/mcp.json`, and a project can carry its own in `.perch/mcp.json` in its folder. Connected tools appear alongside the built-in ones. See [MCP servers](https://www.perchai.app/docs/concepts/mcp-servers).

The CLI has a browser of its own. The first time a task needs one, Perch starts a headless Chrome, Edge, or Chromium that is already on your computer. If there is none, it asks before downloading Chrome for Testing. It runs in a separate, temporary profile and never uses your own browser profile, so it is not signed in to your accounts. For work inside apps you are signed in to, use the [agent browser](https://www.perchai.app/docs/concepts/browser) in the desktop app.

## Git attribution

When Perch runs `git commit` for you, it adds two lines to the end of the commit message: `Co-authored-by: Perch <agent@perchai.app>` and `Made-with: Perch`.

Your own git identity decides who the commit author is. Perch fills in the author from the account you signed in with only when git has no `user.email` set.

To turn all of this off in the CLI, set the environment variable `PERCH_GIT_ATTRIBUTION` to `off` (`0` and `false` work too). Perch then runs its git commands exactly as written: no commit lines, no author.

**macOS and Linux.** Run this in your terminal, and add the same line to `~/.zshrc` (or `~/.bashrc` if your shell is bash) to keep it off in new terminals:

```bash
export PERCH_GIT_ATTRIBUTION=off
```

**Windows (PowerShell).** For the current terminal only:

```powershell
$env:PERCH_GIT_ATTRIBUTION = "off"
```

To keep it off, run this once. It applies to terminals you open afterwards, not the one you run it in:

```powershell
setx PERCH_GIT_ATTRIBUTION off
```

> **Settings applies everywhere.** The **Settings → General** switch in the desktop app and on the web is saved to your Perch account, so cloud runs, Slack and routines follow it too. In a terminal, `PERCH_GIT_ATTRIBUTION=off` turns attribution off whatever your account says.

## Next steps

- [Personas](https://www.perchai.app/docs/using-perch/personas): Two voices, one engine. Same tools and same tasks, different register.
- [Troubleshooting](https://www.perchai.app/docs/using-perch/troubleshooting): The handful of things that go wrong, and the fixes.

---

# Cloud agents

URL: https://www.perchai.app/docs/using-perch/cloud-agents

> Run a Perch task in a private cloud workspace that keeps going after you close the tab. Start one from the web, your phone, or Slack, point it at a GitHub repository, and review the branch it pushes. In beta for Pro.

> **Beta.** Cloud agents are on for every Pro account. A Starter account holding an [Unlimited DeepSeek pass](https://www.perchai.app/docs/plans/unlimited-deepseek#pro-features-on-starter) has them too while the pass runs. If you see **Cloud** in the menu where you choose where a message runs, they are on for you.

A cloud agent is the same Perch agent you use on Desktop, running in a private cloud workspace instead of on your computer. The workspace has its own files and terminal. It keeps working when you close the tab, quit the app, or put your phone away, and the thread is waiting with the result when you come back.

## Start a cloud session

### Open Perch Terminal on the web

Go to [chat.perchai.app](https://chat.perchai.app) and switch from Perch AI to Perch Terminal, or open [chat.perchai.app/agents/desktop](https://chat.perchai.app/agents/desktop) directly. It works in any browser, including on a phone.

### Choose Cloud

The first pill in the composer says where the next message will run. Open it and pick **Cloud**. In Perch Desktop, the same menu offers your computer and **Cloud**.

### Pick a repository, if the task needs one

For code work, choose a GitHub repository and a branch from the pills next to it. Leave it on **No repository** for research, writing, or anything else that does not touch a repo.

### Describe the task and send

Write it the way you would brief a colleague: what to change, how to check it, and what you want back. "Then run the tests and push it to a new branch" is a good ending for code work.

## What happens after you send

Your first message starts a private sandbox for the session. A **Session** line in the thread shows it getting ready, which takes a few seconds. If you send a follow-up shortly after a turn ends, Perch reuses the workspace while it is still warm, so the next turn starts faster.

From there the run streams into the thread: what Perch is thinking, each command it runs, and each file it changes. The thread is live everywhere it is open, so you can start a job on your phone and watch it finish on Desktop.

You can close everything. The run does not depend on any of your devices staying open.

On a phone, [add Perch to your Home Screen](https://www.perchai.app/docs/using-perch/mobile). With Pro, it can notify you when a run needs your OK or is done.

To run the same task on a schedule, or from your own code, save it as a [routine](https://www.perchai.app/docs/using-perch/routines). Each run is a cloud session like this one.

## Working on GitHub repositories

The first time you pick a repository, Perch asks you to connect GitHub:

1. Select **Connect GitHub** in the composer.
2. Perch shows a short code. Select **Open GitHub**, enter the code, and approve repository access.
3. Once approved, Perch can clone, commit to, and push branches in repositories you can push to.

During a run, Perch works in a clone of the branch you picked and pushes its work to a new branch named `perch/` followed by a short id. Nothing is merged for you.

To review the work, open the **Changes** panel for the thread. It lists every changed file with its diff. From there you can **Create PR** or **Create draft PR**, and once a pull request exists, **View PR** takes you to it on GitHub.

## Connected tools

Remote MCP servers you connect in **Settings › Connections** are available to cloud sessions, so a run can read from the systems you already use.

Local MCP servers, the ones configured on your computer in `~/.perch/mcp.json`, are not. The cloud workspace cannot reach your machine. A task that needs local files, local apps, or a local server should run on your computer instead.

When a step needs your OK, the thread asks and waits, the same as it does on Desktop. Answer from whichever screen you have open.

## Slack

You can hand Perch a task without opening it at all.

1. In Perch Terminal on the web, go to **Settings › Connections** and select **Add to Slack**.
2. Link your Slack account to your Perch account when Perch asks you to.
3. Send Perch a direct message, or mention it in a channel.

Each message runs as a cloud session and the answer comes back in the same Slack thread. A Slack thread maps to one Perch thread, which also shows up in your thread list, so you can pick it up in Perch Terminal later.

If a step needs your approval, Slack tells you to open Perch to answer it. Approving from inside Slack is not supported yet.

## Usage and limits

- **Model usage** counts toward your plan's normal limits, the same as any other chat.
- **Cloud workspace time** is capped at 30 hours per billing period. **Settings › Usage › Cloud agents** shows how much you have used. Once you reach the cap, new cloud runs are refused until the next period starts.
- **Messages that run on your own computer** never count toward workspace time.

## Security

Each session runs in its own isolated sandbox, separate from every other user's. Only short-lived access tokens for your connections go into the workspace; the long-lived tokens stay on Perch's servers.

## Troubleshooting

**I do not see Cloud in the menu.** Cloud agents come with Pro. Check that you are signed in to your Pro account. A Starter account holding an [Unlimited DeepSeek pass](https://www.perchai.app/docs/plans/unlimited-deepseek#pro-features-on-starter) has them too while the pass runs.

**My repository is not in the list.** Perch lists the repositories your GitHub account can push to. For an organization's repositories, the organization may need to allow Perch's GitHub access first. Select **Reconnect GitHub** to sign in again.

**Perch will not start a cloud run and says I am out of workspace time.** You have used this period's 30 hours. Messages that run on your own computer still work, and the allowance resets with your billing period.

---

# Deep research

URL: https://www.perchai.app/docs/using-perch/deep-research

> A research run that plans a question into parts, searches your files and the web across several rounds, and comes back with a cited report and a ledger that separates what your files back from what only the web says.

`/deepresearch` is for questions that need more than one search pass. Perch plans the question into sub-questions, searches your indexed files and the public web, reads what it finds across several rounds, and writes a report with its sources and a claim ledger.

`/research` and `/deep-research` are the same command.

```
/deepresearch what changed in EU AI Act enforcement this year
/deepresearch --rounds 5 does creatine improve strength in trained adults
/deepresearch --web only use the public web for this merger timeline
```

Reach for it when you want a researched answer with sources you can check. Do not reach for it for a one-line lookup, which [web search](https://www.perchai.app/docs/concepts/web-search) handles in a single turn, or for a finish-line task, which belongs on a [goal](https://www.perchai.app/docs/using-perch/goals).

## Flags

| Flag | What it does |
| --- | --- |
| `--rounds N` | Set the round budget, 1 to 6. The default is 3. `-r` and `--rounds=N` work too. |
| `--web` | Skip your workspace files and research the public web only. `--web-only` is the same. |
| `--resume` | Continue a run parked by a hard interrupt. `--continue` is the same. |

Bare `/deepresearch` with no question prints help and spends nothing. If a run is waiting to be resumed, it says so.

## How a run goes

A run takes a few minutes, and it is deliberately broken into phases so you can watch it rather than stare at a spinner.

1. **Plan.** The question becomes a set of sub-questions, each routed to the kind of source that suits it: a general web search for most, a specialized index where one fits better.
2. **Rounds.** Each round searches, opens the pages worth reading, and indexes what it found so later rounds can search inside it. What an earlier round turned up shapes what the next one asks.
3. **Synthesize.** The findings become a report with numbered sources.
4. **Sweep.** The temporary index built for this run is deleted. Nothing from it stays in your workspace.

A footer keeps the cost visible while it runs: searches made, pages read, and model calls spent.

## The claim ledger

This is the part worth understanding, because it is the reason the command exists. Every claim in the report lands in one of three tiers:

| Tier | What it means |
| --- | --- |
| **Backed by your files** | A document in your workspace corroborates it, and the ledger names the file. |
| **Web only** | A web source says it, and the ledger points at the numbered citation. Nothing in your own material confirms it. |
| **Unsupported** | Neither one backs it up. |

Unsupported claims are not hidden or quietly dropped. The chat reply highlights the backed and the unsupported ones, and the full record lists all three tiers itemized.

With `--web` there is no first tier at all, because the workspace pass never runs. The same is true if nothing in your folder is indexed yet, and the run says so rather than implying your files agreed.

## The report file

On the desktop app and the CLI, Perch also writes a markdown file under `perch-research/` in your working folder, holding the full report, the plan, every source, and the complete ledger. That file is the durable record of the run; the chat reply is the summary.

## Resuming

A hard interrupt parks the run so you can pick it up with `/deepresearch --resume`. You have about 45 minutes, after which the park expires and you start again from the question. A graceful cancel writes a partial report instead and leaves nothing to resume.

## Where it works

Deep research runs in Perch Terminal, which is the desktop app and the CLI. Web chat does not have slash commands.

- [Web search](https://www.perchai.app/docs/concepts/web-search): The single-pass version, and how Perch decides when to search.
- [Citation verification](https://www.perchai.app/docs/concepts/citations): Checking a draft claim by claim against your own sources.

---

# Desktop app

URL: https://www.perchai.app/docs/using-perch/desktop

> Perch Terminal Desktop for macOS, Windows and Linux. Installing it, keeping it updated, and what it does that the browser cannot.

Perch Terminal Desktop is the full agent. It works from the folders on your computer: it reads and edits files, runs commands in a terminal, drives a browser, and spawns helpers. Web chat answers questions and searches; the desktop app does the work.

> **One account.** Your web account and your desktop account are the same account, with the same memory and the same usage allowance. Sign in once.

## Installing

Download from the [Desktop page](https://www.perchai.app/desktop). Builds exist for Mac on Apple silicon and Intel, Windows x64, and Linux x64 (in beta).

- **Mac.** Open the DMG, drag Perch Terminal to Applications, and open it from there. The app is signed and notarized. Running it from the DMG works, but it cannot update itself there, so move it to Applications.
- **Windows.** Run the installer and launch from Start. If SmartScreen warns, choose **More info**, then **Run anyway**: the Windows build is not EV-signed during early access.
- **Linux.** On Ubuntu or Debian install the `.deb`, which also installs the security profile Ubuntu needs for Perch's sandbox. On other distributions use the AppImage: `chmod +x` it, then run it. AppImages need FUSE 2 (`libfuse2`, or `libfuse2t64` on Ubuntu 24.04 and later).

## First run

1. **Sign in** with Google or GitHub.
2. **Approve a folder.** Perch only reads and writes inside folders you approve. Start with the folder that holds the work.
3. **Ask it to read first.** The first useful answer usually comes after Perch has inspected the files, not before.

A folder you approve stays approved, and the chat list groups your chats under the folders they belong to.

## Updates

The app keeps itself up to date. It checks for a new version shortly after the window opens and then every few hours, downloads it in the background, and shows **Restart to update** when it is ready. Choosing that installs it and starts Perch again. If you never choose it, the update installs when you quit.

To check by hand, choose **Check for Updates…** from the **Perch Terminal** menu on a Mac, or from **Help** on Windows and Linux.

Two platform details:

- **On a Mac, the app cannot replace itself while it runs from the DMG.** Move it to Applications, or choose **Move to Applications** when Perch offers it.
- **On a Linux `.deb` install, the update needs your password,** because the package is installed with the system package manager. That one installs only on **Restart to update**, never on quit.

## What the desktop app adds

| Only here | What it is |
| --- | --- |
| **Local folders and files** | Reading, writing, moving and editing files in folders you approve. |
| **A terminal** | Running commands, including [in the background](https://www.perchai.app/docs/using-perch/background-tasks). |
| **The [agent browser](https://www.perchai.app/docs/concepts/browser)** | A real browser in a side panel that Perch drives, using sessions you are signed into. |
| **Slash commands** | [Goals](https://www.perchai.app/docs/using-perch/goals), [deep research](https://www.perchai.app/docs/using-perch/deep-research), `/verify`, and the rest. See [Slash commands](https://www.perchai.app/docs/using-perch/slash-commands). |
| **[Sub-agents](https://www.perchai.app/docs/concepts/sub-agents) and [Flock](https://www.perchai.app/docs/concepts/flock)** | Helpers inside a turn, and a planned team for a hard task. |
| **[MCP connectors](https://www.perchai.app/docs/concepts/mcp-servers) on your computer** | Tools that run as a program on this machine. |
| **[Local models](https://www.perchai.app/docs/using-perch/local-models)** | Running Perch on a model served from your own computer. |

## The side panels

The right-hand side of the window holds three panels, one at a time:

- **Browser.** The agent browser, with an address bar and back, forward and reload, so you can take the wheel at any point. It can also pop out into its own window.
- **Files.** The files from this chat, and a viewer for one of them.
- **Terminal.** What Perch ran, and its output.

The composer's **Context window** panel shows what the current turn was built from, including the memory notes it was given. See [Memory](https://www.perchai.app/docs/concepts/memory) and [Context](https://www.perchai.app/docs/concepts/context).

On Pro and Ultra the app also has a [CLI agents](https://www.perchai.app/docs/using-perch/cli-agents) tab, where Claude Code and Codex run on your own plans, each in its own copy of your repository.

## Perch Terminal in a browser

On Pro and Ultra, Perch Terminal also opens in a browser at [chat.perchai.app/agents/desktop](https://chat.perchai.app/agents/desktop). It is the same surface, running in the cloud rather than on your machine, so it has a workspace of its own instead of your local folders.

- [CLI reference](https://www.perchai.app/docs/using-perch/cli): The same agent from your terminal, with every command and flag.
- [Troubleshooting](https://www.perchai.app/docs/using-perch/troubleshooting): Install warnings, folders that look empty, and sign-in problems.

---

# Voice dictation

URL: https://www.perchai.app/docs/using-perch/dictation

> Talk instead of typing. Press the mic in the composer, speak, and your words land in the message box to fix before you send. Works in 63 languages. In beta on Starter, Pro and Ultra.

Voice dictation turns speech into text in the message box. Press the mic, say what you want, press stop, and about a second later your words appear where your cursor is. You read them over, fix anything Perch misheard, and press **Send** yourself. Dictation never sends a message on its own.

> **Beta.** Dictation is on for every Starter, Pro and Ultra account. If you see a mic next to **Send**, it is on for you. The button's tooltip says **Dictate (beta)**.

## Where it works

- **Perch AI Web** at [chat.perchai.app](https://chat.perchai.app), including on your phone and in the [Home Screen app](https://www.perchai.app/docs/using-perch/mobile).
- **Perch Terminal** on the web at [chat.perchai.app/agents/desktop](https://chat.perchai.app/agents/desktop).
- **Perch Desktop** on macOS and Windows. On a Mac you need version 2.4.2 or later, which is the first one that can ask macOS for the microphone. Older versions show **Update the desktop app to use dictation**.

Dictation is not in the CLI.

## Dictate a message

#### Press the mic

It sits just left of **Send**. The first time, your browser or your computer asks for permission to use the microphone. Allow it.

#### Speak

While Perch is listening, the mic turns into a stop button, with a timer and a small bar that moves with your voice. If the bar stays flat, Perch is not hearing you.

#### Press stop

The button shows **Transcribing…** for a moment, then your words appear in the message box. You can keep typing while it works.

#### Read it over and send

Edit anything that came out wrong, then press **Send** as you would with a typed message.

To throw a recording away instead, press the **X** beside the stop button, or press **Esc**. If you are typing Chinese or Japanese with an input method, **Esc** closes the input method's suggestions as usual and leaves the recording alone.

## Where the text goes

The transcript goes in at your cursor, so you can dictate into the middle of a message you have already started. If you have text selected, the transcript replaces it. If the message box is empty, the transcript becomes the whole message.

Perch adds one space between your existing text and the new words when they need it. Next to Chinese, Japanese, Korean, or Thai text, it adds none.

## While you record

- **One recording can run for 2 minutes.** The timer changes color at 1:45. At 2:00 Perch stops and transcribes what you said. For a longer message, dictate it in parts.
- **You can dictate while a reply is still coming in.** Your next message waits in the box until you send it.
- **Leaving the conversation cancels the recording.** That includes switching to another thread or closing the page.
- **If your microphone disconnects mid-sentence,** for example a headset unplugged, Perch transcribes what it heard up to that point.
- **On a phone,** Perch keeps the screen awake while you record, where the browser allows it.

## Languages

Dictation understands 63 languages and works out which one you are speaking on its own. You do not have to set anything up.

Afrikaans, Arabic, Armenian, Assamese, Azerbaijani, Bengali, Bosnian, Bulgarian, Cantonese, Catalan, Chinese, Croatian, Czech, Danish, Dutch, English, Estonian, Filipino, Finnish, French, Galician, German, Greek, Gujarati, Hebrew, Hindi, Hungarian, Icelandic, Indonesian, Italian, Japanese, Kannada, Kazakh, Korean, Latvian, Lithuanian, Macedonian, Malay, Malayalam, Marathi, Nepali, Norwegian Bokmål, Odia, Persian, Polish, Portuguese, Punjabi, Romanian, Russian, Serbian, Slovak, Slovenian, Spanish, Swahili, Swedish, Tamil, Telugu, Thai, Turkish, Ukrainian, Urdu, Vietnamese, and Welsh.

### Choose your language

Some languages sound alike enough that detection picks the wrong one. Spoken Urdu, for example, can come back as Hindi in Devanagari script. If dictation keeps writing the wrong language or script, tell it which one you speak:

- **Perch AI Web:** open **Settings** and choose a language under **Dictation**.
- **Perch Desktop:** go to **Settings → General → Dictation**.

The choice is saved to your account, so it follows you between the web and Desktop. Choose **Detect automatically** to go back to detection. When a dictation comes back in a different language from the one Perch itself is set to, a short hint under the message box points you here.

### Chinese characters

When Perch itself is set to Traditional Chinese (繁體中文), Chinese speech is written in Traditional characters. With Perch set to any other language, Chinese speech comes back in Simplified characters.

### Names and technical words

Perch tells the speech service to expect a fixed list of words that are easy to mishear: Perch's own names, model names such as Claude, Gemini, and DeepSeek, and developer terms such as GitHub, TypeScript, and npm. The list is the same for everyone. Nothing from your chats or files goes into it.

## What it costs

Nothing during the beta. Dictation does not use your Perch Tokens and does not count toward your plan's usage limits. It works the same when your chat runs on [your own key](https://www.perchai.app/docs/using-perch/bring-your-own-key), and it does not touch your key.

There are fair-use limits per account:

| Limit | Amount |
| --- | ---: |
| Length of one recording | 2 minutes |
| Dictations per minute | 20 |
| Dictations in any 24 hours | 200 |

If you dictate many times in a row, Perch says **Too many dictations right now**; wait a moment and try again. The daily limit counts the last 24 hours, so room frees up as earlier dictations age out.

## Privacy

- **The microphone is on only while you record.** Perch opens it when you press the mic and closes it when you press stop or cancel.
- **Your audio is never saved.** The recording lives in memory in your browser or the desktop app. It is sent once to be transcribed and is never written to disk, stored in a database, logged, or used for the Starter Data Program.
- **Perch does not store the transcript.** The text goes straight back to your message box and nowhere else.
- **What Perch records** is that a dictation happened, how long it was, and which language was detected, so it can measure the beta. Never what you said.

Once you press **Send**, the message is handled like anything you type.

## When dictation does not work

The message under the message box tells you what went wrong. When **Retry** appears beside it, Perch kept your last recording and sends it again, so you do not have to repeat yourself. That copy is dropped as soon as you record again or leave the page.

| Message | What to do |
| --- | --- |
| **Didn't catch that. Try again.** | The recording was under half a second, or Perch heard nothing in it. Check that the right microphone is selected and not muted, then speak a little closer to it. Your message box is left as it was. |
| **Microphone access is blocked.** | Your browser has blocked the microphone for this site. Allow it in the site settings, usually from the icon at the left of the address bar, then try again. |
| **Allow Perch in System Settings…** | macOS has blocked the microphone for Perch Desktop. Go to **System Settings → Privacy & Security → Microphone**, turn Perch on, then quit and reopen Perch. |
| **Turn on "Let desktop apps access your microphone"…** | Windows has blocked the microphone for desktop apps. Go to **Settings → Privacy & security → Microphone** and turn that switch on. |
| **Update the desktop app to use dictation.** | Your Mac has a desktop version older than 2.4.2. [Download the latest version](https://www.perchai.app/desktop). |
| **No microphone found.** | Connect a microphone or headset and try again. |
| **Couldn't start the microphone.** | Another app may be using it. Close calls or recordings in other apps and try again. |
| **Too many dictations right now.** | You dictated many times within a minute. Wait a moment. |
| **You've reached today's dictation limit.** | You used the 200 dictations allowed in 24 hours. See [What it costs](#what-it-costs). Try again later. |
| **Couldn't transcribe that.** or **Couldn't reach Perch.** | Press **Retry**. If the connection keeps dropping, check your network. |
| **Dictation isn't available in this browser.** | The browser cannot record audio, usually because it is out of date. Update it or try another browser. |

If the words come out in the wrong language or script, see [Choose your language](#choose-your-language).

> **After a desktop update.** macOS can ask for microphone access again after Perch Desktop updates itself. Allow it again and dictation carries on as before.

## What it does not do yet

- **Text does not appear while you speak.** It arrives about a second after you press stop.
- **There is no hold-to-talk or keyboard shortcut.** Press the mic to start and press stop to finish.
- **Perch does not talk back.** Dictation is for writing messages. Replies stay as text.
- **It is not in the CLI.**

- [Perch on your phone](https://www.perchai.app/docs/using-perch/mobile): Add Perch to your Home Screen and dictate from there.
- [Perch Desktop](https://www.perchai.app/desktop): Download the latest version for macOS or Windows.

---

# Goals

URL: https://www.perchai.app/docs/using-perch/goals

> A goal is an objective Perch pursues across turn after turn on its own, with an independent check on whether it is actually done, until it finishes or runs out of budget.

A normal turn does what you asked and stops. If the job takes twelve steps, you keep saying "continue". A goal removes that: you state the objective once, and Perch re-invokes itself turn after turn until an independent check agrees the work is done.

> **The short version.** `/goal <objective>` in Perch Terminal or the CLI. It runs across many turns, survives quitting, and stops on its own at 40 turns or 4 hours. `/goal` on its own shows where it stands.

## Setting one

```
/goal make the test suite pass
/goal reconcile every invoice in this folder against the ledger and write up the exceptions
```

Reach for a goal when the work has many steps and a finish line you could describe out loud. Do not reach for it for a single question: a goal that could have been one turn only adds an audit step.

Starting `/goal` again with exactly the same objective text continues the goal you have, keeping its turn count. Different text starts a new one.

## Watching and steering it

| Command | What it does |
| --- | --- |
| `/goal` | Show the goal: its status, turns used, why it last stopped, and what the completion check last said. |
| `/goal pause` | Pause it without losing it. |
| `/goal resume` | Pick it back up where it stopped. |
| `/goal clear` | Drop it. `stop`, `off`, `cancel` and `reset` all work too. |

`/goal status` is the same as bare `/goal`, and `/goal continue` is the same as `/goal resume`.

While a goal runs you see each turn as it happens, with its tool calls. Esc in the desktop app, or Esc on an empty input or Ctrl-C in the CLI, stops the current run.

## The completion check

Perch does not take its own word that a goal is done. When a run declares the objective met, a separate check reviews that claim, and it can come back three ways:

- **Met.** The run ends as complete.
- **Not met.** Perch keeps working with what the check found. If the run ends there, it tells you what was missing and you can resume.
- **Not possible.** The check found the objective cannot be met at all. The run stops and says why, so you can change the goal rather than burn turns on it.

The last thing the check said is part of `/goal` status, so you can always see what it is holding out for.

## Where a run stops

A goal never runs forever. Every end state except **complete** can be picked back up with `/goal resume`.

| Stop | What it means |
| --- | --- |
| **Complete** | The completion check passed. |
| **Budget** | It hit 40 turns or 4 hours of wall clock. What you have is partial progress. |
| **Incomplete** | A turn made no tool calls and did not pass the check, so it stopped rather than spin. |
| **Blocked** | An action needs your approval, or the run hit something it cannot do unattended. |
| **Paused** | You paused it, or a usage limit paused it. |
| **Failed** | A turn errored. |
| **Cancelled** | You stopped it. |
| **Interrupted** | The run's process died, for example because the app quit mid-turn. |

A step that stops responding also ends the run, rather than hanging on it.

## Permission modes matter here

A goal is meant to run without you, and **Default** permission mode stops at the first write or command to ask. So a goal started in Default runs in **Auto Review** for that run, and Perch says so when it starts: reversible work runs on its own, and higher-risk actions still get a safety check. **Take the Wheel** and **Plan** stay as you set them.

Auto Review still comes to you for the highest-risk actions. When that happens the goal reports **Blocked** and waits. See [permission modes](https://www.perchai.app/docs/using-perch/cli#permission-modes).

## It survives quitting

A goal is saved with its thread, so it outlives the session. Quit the CLI, close the desktop app, or reload the page, then come back to the same folder or thread and run `/goal resume`. The objective and the turn count are still there.

Two things follow from goals being per thread. A goal set in one folder's thread is not visible from another, because the CLI scopes the default thread to your working directory. And a usage limit that paused a goal may let it resume on its own until you start a turn of your own; a goal you paused never resumes by itself.

- [Ask, Plan, and Agents](https://www.perchai.app/docs/using-perch/chat-modes): What kind of turn you are running, and how it differs from permission.
- [Background tasks](https://www.perchai.app/docs/using-perch/background-tasks): Long commands and helpers that run while you keep the chat.

---

# Image generation

URL: https://www.perchai.app/docs/using-perch/image-generation

> On Pro and Ultra, Perch can make an image from a description and save it into your working folder as a file you can use.

Perch can generate a raster image, a photo, an illustration, a logo, a poster, a product shot, a hero image, and save it straight into the folder it is working in, as a file your code or document can point at.

> **The short version.** Part of Pro and Ultra, in Perch Desktop and the CLI. Ask for an image in words. It is saved as a file, not pasted into the chat.

## Asking for one

Ask in the conversation. "Make a hero image for this landing page, a misty pine ridge at dawn" is enough. Perch writes the prompt, generates the image, and tells you where it saved it.

You can say where it goes, and in what shape:

| | |
| --- | --- |
| **Where** | A path relative to the working folder, such as `public/hero.webp`. Left unsaid, it goes under `images/` with a name taken from the prompt. |
| **Format** | `.webp` by default, or `.png`. |
| **Shape** | Square 1024x1024 by default, landscape 1536x1024 for hero images and banners, or portrait 1024x1536. |

An existing file is never overwritten. If the name is taken, Perch picks a new one.

## What it is and is not for

Generated images are photographs and illustrations. Icons, simple shapes, diagrams and charts are drawn with SVG, CSS or code instead, which gives you something crisp and editable rather than a picture of a chart. Perch is told to make that choice for you, so asking for "an icon" generally gets you SVG.

Words inside an image are unreliable in every image model, so Perch spells out in the prompt exactly which words should appear, in quotes, and the image shows no other text. If an image must carry a lot of text, put the text in the page around it rather than in the image.

## Limits

- **Three per turn.** Perch makes at most three images in a turn without asking you first.
- **Each image counts toward your usage.** They are not free the way a text turn's thinking is.
- **It needs somewhere to save.** Image generation works where the turn has a folder to write into: Perch Desktop, the CLI with local tools on, or a cloud run's workspace. Web chat has no working folder, so it has nothing to save into.

## On Starter

Image generation is not part of Starter. Asking for an image there makes no image and shows you how to get the feature instead. A Starter account holding an [Unlimited DeepSeek pass](https://www.perchai.app/docs/plans/unlimited-deepseek#pro-features-on-starter) has it while the pass runs.

- [Artifacts](https://www.perchai.app/docs/using-perch/artifacts): Documents and pages Perch produces, with versions and share links.
- [Pro plan](https://www.perchai.app/docs/plans/pro): Everything Pro includes, and how its usage windows work.

---

# Languages

URL: https://www.perchai.app/docs/using-perch/languages

> Perch's own screens are translated into eight languages, the choice follows your account across surfaces, and Perch replies in whatever language you write in.

Two different things are in play here, and they are set separately.

- **The display language** is what Perch's own menus, buttons and messages are in.
- **The language Perch answers in** is whatever language you write in. There is no setting for it.

## The display language

Perch's interface is published in eight languages:

| Language | |
| --- | --- |
| English | 繁體中文 |
| Español | 简体中文 |
| ไทย | 日本語 |
| Bahasa Indonesia | Tiếng Việt |

Choose one in **Settings → General → Language**, or in the web chat's settings. The choice is saved to your account, so it follows you to the desktop app, the web and your phone.

The same choice is shared with this website. Picking a language in the footer switcher here sets it for the app too, and the other way round, because both read the same preference.

> **This site has seven.** The app speaks eight languages; these documentation pages and the rest of perchai.app are published in seven of them. Simplified Chinese is in the app but not yet on the site, so a page you open in it shows in English.

## In the CLI

The CLI works out its language on its own, in this order:

1. `PERCH_LANG` in the environment.
2. The `language` setting saved in `~/.perch/cli-settings.json`.
3. `LC_ALL`, `LC_MESSAGES` or `LANG`, whichever is set first.
4. Your operating system's language.
5. English.

Dates and numbers follow your shell's region for that language, so `LANG=en_GB.UTF-8` prints a date the British way. The CLI also tells the server which language it is in, so messages that come back from Perch match the ones printed locally.

## The language of the work

Perch replies in the language of your message. Write in Thai and the answer is in Thai, whatever the interface is set to, and switching mid-conversation works. This is not tied to the display language at all: an interface in English with a conversation in Japanese is a perfectly ordinary setup.

A few things stay in their own language on purpose, because translating them would break them: file names, code, commands, slash commands, model names, and the names of Perch's own features.

- [Your account](https://www.perchai.app/docs/using-perch/account): Signing in, settings, usage and deleting your account.
- [Personas](https://www.perchai.app/docs/using-perch/personas): Quill and Saffron, two voices over the same engine.

---

# Local models

URL: https://www.perchai.app/docs/using-perch/local-models

> Run Perch on a model on your own computer through Ollama, LM Studio or a llama.cpp server. Turns on it are not metered, and the address never leaves your machine.

Perch can run on a model served from your own computer instead of a hosted one. The model call is made on your machine, so the prompt never reaches Perch's servers and the turn is not metered against your allowance.

> **The short version.** In Perch Desktop, **Settings → Models**, under **Local models**. In the CLI, `perch byolm`. Open to every plan. Not available in the browser, for the reason below.

## Why it is desktop and CLI only

A local model lives at an address on your computer, usually `localhost`. Perch's servers cannot reach it, and neither can a browser tab. Perch Desktop and the CLI run the model call in their own process on your machine, which is the only place that address can be reached from. Keeping it there also means the address and any key stay on the machine: they are never saved to your account.

## Setting one up in Perch Desktop

Open **Settings → Models** and look under **Local models**. Perch looks for Ollama and LM Studio on the computer and lists the models each one has.

- **A running app with models** lists them, with the context window each one holds and whether it can call tools. Pick one and choose **Use**.
- **An app that is installed but not running** shows as not running, so you start it and check again.
- **Neither one found** gives you links to both. Download a model inside the app first. LM Studio also needs its local server turned on.
- **Anything else** goes in by hand under **A model at another address**: a llama.cpp server, or a model app on another computer on your network. You give the address, the model name, and a key if it needs one.

## The connection test

Saving a model runs one small request against it, and it is worth taking seriously. A local model that cannot call tools looks like it works and then stalls on the first file read, so Perch checks for that up front rather than letting you find out mid-task.

The test reports what went wrong in plain terms:

| Problem | What it means |
| --- | --- |
| **The window is too small** | Perch's prompt does not leave the model room to work. Use a larger context window. |
| **It answered, but did not call a tool** | Perch reads files and runs commands through tool calls, so it cannot work with this model. On a llama.cpp server, start it with `--jinja`: without that the server does not pass tool calls through. |
| **It did not finish in time** | The app may still be loading the model. A first load can take a minute or more. |
| **Not answering** | The app serving the model is not running. |

A passing test also records the speed: output tokens a second, and how long the first answer took. If only part of the model fits on the graphics card, or it is running on the processor instead, Perch says so, because that is the usual reason a local model feels slow. A smaller model is the fix.

## Two settings worth knowing

- **Context window.** How much of the chat and your files the model reads at once. Bigger needs more memory. The default is 32K. Some servers set their own window, and then you change it where you start the server.
- **Every tool.** Off, the model gets the short list local models handle well: files, search and commands. On, it gets every tool and the full prompt, which leaves no room to work at 32K, so the default starts one size up at 64K.

## In the CLI

```bash
perch byolm detect                                    # find local model apps that are running
perch byolm use llama3.1                              # pick one of their models, no URL needed
perch byolm set http://localhost:11434/v1 llama3.1   # or register one by address
perch byolm test                                      # probe that it responds and calls tools
perch byolm status                                    # show the current local model
perch byolm off                                       # pause it; perch byolm on resumes
perch byolm clear                                     # remove it and go back to Roost
```

`--key` on `set` is optional, and most local runtimes do not need one: Perch omits the authorization header entirely rather than sending a placeholder. `--all-tools` on `use` or `set` is the same switch as **Every tool** above.

## What it does and does not change

- **Not metered.** Turns on your local model do not count against your plan's allowances. Your included allowance stays untouched while you use it.
- **No silent fallback.** A turn on a local model never quietly switches to a hosted model. If the model cannot do the job, the turn says so.
- **Chats are still saved to your account,** like any other chat, so they are there on your other devices.
- **The rest of Perch works as usual.** The workspace, memory, retrieval and the tools behave the same way.

- [Bring your own key](https://www.perchai.app/docs/using-perch/bring-your-own-key): A cloud provider key or your own endpoint, on any plan.
- [Models](https://www.perchai.app/docs/concepts/models): The hosted registry, and what each plan includes.

---

# Perch on your phone

URL: https://www.perchai.app/docs/using-perch/mobile

> Add Perch to your phone's Home Screen, no app store needed. Chat on any plan. With Pro, in beta, start cloud agents, reach your computer from anywhere, and get a notification when a run needs you.

Perch has no app in the App Store or Google Play. It runs in your phone's browser, and when you add it to your Home Screen it behaves like an app: its own icon, full screen with no address bar. With Pro, it can also notify you when a run finishes or is waiting for your approval. A Starter account holding an [Unlimited DeepSeek pass](https://www.perchai.app/docs/plans/unlimited-deepseek#pro-features-on-starter) gets these notifications too while the pass runs.

It is the same Perch and the same account as on the web and Desktop. Perch Terminal threads show up on the web and in Perch Desktop. Perch AI chats show up in Perch AI in any browser.

## What you can do from your phone

- **Chat with Perch AI.** Every plan.
- **Dictate instead of typing.** Press the mic beside **Send** and talk. See [voice dictation](https://www.perchai.app/docs/using-perch/dictation). In beta on Starter, Pro and Ultra.
- **Start and follow cloud agents.** A run keeps going in the cloud after you lock your phone. See [cloud agents](https://www.perchai.app/docs/using-perch/cloud-agents). In beta for Pro.
- **Send messages to your computer.** With [remote control](https://www.perchai.app/docs/using-perch/remote-control) on, a message from your phone runs on your computer at home, with its files and folders. In beta for Pro.
- **Answer approvals.** When a step needs your OK, tap the notification and answer in the thread. In beta for Pro.

## Add Perch to your Home Screen

### iPhone and iPad

#### Open Perch in Safari

Go to [chat.perchai.app](https://chat.perchai.app). Other browsers work too, through their own share menu.

#### Tap Share, then Add to Home Screen

In recent versions of Safari, **Share** is inside the **•••** menu. You may need to scroll the share menu to find **Add to Home Screen**. Leave **Open as Web App** on if you see it, then tap **Add**.

#### Open Perch from the new icon and sign in

On iPhone and iPad, the Home Screen app keeps its own sign-in, separate from Safari, so you sign in once more with Google or GitHub.

### Android

#### Open Perch in Chrome

Go to [chat.perchai.app](https://chat.perchai.app).

#### Install it

Tap **Install Perch** when Perch offers it, then **Install**. If you skipped that, open Chrome's **⋮** menu and tap **Install and create shortcut** (**Add to Home screen** on older versions), then **Install**. Edge, Samsung Internet, and Firefox have a similar option in their menus.

#### Open Perch from your Home Screen or app drawer

You stay signed in from the browser.

After you send a message in your phone's browser, Perch offers to walk you through these steps for your phone.

## Turn on notifications

Perch can tell you when a cloud agent or remote-control run:

- is **waiting for your approval**,
- has **finished**,
- has **stopped before finishing**, or
- has **stopped with a problem**.

A notification shows the thread's title, which comes from your first message, and one status line. It never shows Perch's replies. You can hide titles in Perch Terminal under **Settings › Notifications**. Tap a notification to open its thread.

Notifications are part of Perch Terminal, so they come with cloud agents and remote control, both in beta for Pro. A Starter account holding an [Unlimited DeepSeek pass](https://www.perchai.app/docs/plans/unlimited-deepseek#pro-features-on-starter) gets them too while the pass runs. Perch AI chats answer while you watch, so they do not send notifications.

After you send a message in Perch Terminal from the Home Screen app, Perch offers to turn notifications on. Tap **Turn on**, then **Allow** if your phone asks. You can also turn them on in Perch Terminal under **Settings › Notifications**, which shows whether this phone can be notified and can send it a test notification.

> **On iPhone, use the Home Screen app.** Notifications on iPhone and iPad come only to the Home Screen app, not to a Safari tab. They need iOS 16.4 or later.

### Where notifications go

Perch sends a notification to each phone where you turned notifications on. If Perch Desktop is open on your computer, it shows the notification there too.

That covers the usual cases: start a cloud run at your desk and walk away, and your phone hears when it is done. Send a message to your computer with remote control while you are out, and the notification comes to your phone.

## Using it day to day

Perch opens to Perch AI. Switch to Perch Terminal at the top of the screen.

In Perch Terminal, the first pill in the composer shows where your next message will run: **Cloud**, or your computer when remote control is on. Its menu also has **Auto**.

Locking your phone or switching apps does not stop a run. Cloud runs carry on in the cloud, and remote-control runs carry on on your computer. Open Perch again and the thread catches up to where the run is now.

Messages from your phone count toward your plan the same as messages from anywhere else.

## Remove it

Touch and hold the Perch icon on your Home Screen and remove it, as you would any app. Your threads, files, and account are not affected.

To keep the app but stop its notifications, turn them off in Perch Terminal under **Settings › Notifications**, or in your phone's settings.

## Troubleshooting

**I don't see Add to Home Screen on iPhone.** Scroll down the share menu. If it is still missing, check that you are not in a Private tab.

**Android doesn't offer Install.** Check that you are not in an Incognito tab. If Perch is already installed, Chrome offers **Open in app** instead.

**I don't get notifications on iPhone.** Open Perch from the Home Screen icon, not from Safari. Then check **Settings › Notifications › Perch** on your iPhone, and any Focus that might be silencing it. **Settings › Notifications** in Perch Terminal can send a test.

**I don't get notifications on Android.** Check that notifications are allowed for Perch in Android's settings, and that battery saver is not holding them back. **Settings › Notifications** in Perch Terminal can send a test.

**The app asks me to sign in again.** On iPhone and iPad, the Home Screen app has its own sign-in, separate from Safari. Sign in once inside the app.

---

# Model and effort per chat

URL: https://www.perchai.app/docs/using-perch/model-and-effort

> In Perch Desktop each chat keeps its own model and its own effort level, so a cheap chat and a deep one can sit side by side without you resetting anything.

Picking a model used to be one setting for the whole app: choose a model in one chat and every chat changed with it. That is no longer how it works. In Perch Desktop the choice belongs to **the chat**, and so does the effort level.

> **The short version.** A pick in a chat's composer is that chat's pick. The app-wide choice is only what a new chat starts on, which is the last model you picked anywhere.

## How a chat gets its model

Three ways, in order:

- **You pick one in that chat**, from the model button in its composer or with `/model`.
- **Its first turn.** A chat with no model of its own keeps the one its first turn ran on, so a pick you make somewhere else afterwards never moves it.
- **Its saved row.** The chat's model is stored with the chat, so it is still there when you come back to it days later.

A chat you have not written in yet follows the app's choice until its first turn. A chat written in before per-chat models existed has no saved model, and runs on the app's choice as it stood when you opened the window, rather than following picks made in other chats afterwards.

What you can pick depends on your plan. Starter can pin the models in its own pool; Pro can pin any model except the Ultra-only ones; Ultra can pin the full registry. See [Models](https://www.perchai.app/docs/concepts/models).

## Effort is separate

The effort level is tracked apart from the model. Changing a chat's model never rewrites its effort, and a chat remembers both independently, by the same three routes: a pick on its effort control, its first turn, or its saved row.

The control itself is a bar in the model menu, and its stops are the levels the selected model supports.

| Setting | What it means |
| --- | --- |
| **Off** | No thinking. Fastest, and lightest on your usage. |
| **Low** | Shallow reasoning. Short scoped tasks where speed matters. |
| **Medium** | Balanced. Fewer, more consolidated tool calls. |
| **High** | Default. Complex reasoning and agentic work. |
| **XHigh** | Deeper reasoning for difficult, multi-step work. |
| **Max** | Maximum supported reasoning for quality-first tasks. |
| **Ultra** | Deepest mode, available only when the selected model advertises it. |

Choosing a level is part of Pro and Ultra, and a Starter account holding an [Unlimited DeepSeek pass](https://www.perchai.app/docs/plans/unlimited-deepseek#pro-features-on-starter) can choose one while the pass runs. Otherwise Starter turns run at High.

Models express reasoning in completely different ways: some ignore reasoning parameters entirely, some take a single on and off switch, and others publish their own named ladder. The level you pick is coerced onto whatever the resolved model actually understands, and an unsupported level lands on the nearest one below it rather than above. [The harness](https://www.perchai.app/docs/concepts/harness#effort) covers that in more detail.

## Helpers follow the chat

The model for the helpers Perch spawns during a turn defaults to **Inherit**, which follows the chat: a model you pinned for a chat is used for its helpers too, and on [Roost](https://www.perchai.app/docs/concepts/perch-roost) they stay on automatic routing. Naming a different model is how you get one model checking another's work. See [Sub-agents](https://www.perchai.app/docs/concepts/sub-agents).

## In the CLI

The CLI keeps one model and effort per session rather than per chat. `/model` shows or sets it, `/effort` shows or sets the level, and `/status` prints both along with the mode, the persona and the working directory.

- [Models](https://www.perchai.app/docs/concepts/models): What each plan includes, and every model you can pin.
- [Perch Roost](https://www.perchai.app/docs/concepts/perch-roost): Leaving the choice to Perch, and what the tiers mean.

---

# Personas

URL: https://www.perchai.app/docs/using-perch/personas

> Quill and Saffron are two voices for the same Perch. Same tools, same tasks, different register.

![Quill, the warm voice, and Saffron, the direct one.](https://www.perchai.app/cards/personas.jpeg)

Perch has two personas that share one workspace, one account, one memory, and exactly the same tools. They are not separate products, separate plans, or separate skill sets. Either one will audit a folder, reconcile a ledger, draft a memo, run a suite, or check citations. The only thing that changes when you switch is how the reply reads.

## Two voices

### Saffron · Direct

Blunt and economical. Leads with the finding, skips the warm-up, and gets dry when the data deserves it. Confidence reads as brevity.

> Duplicate: INV-88421 paid twice, March 8 and 10, $94,890 each. Greenfield Materials.

### Quill · Warm

Warm and literate, more present on the page, still short. Weaves in what it remembers about you and your work without turning into a status report.

> Here is the one that matters: INV-88421 went out twice, March 8 and March 10, $94,890 each, both to Greenfield Materials.

Same audit, same tools, same evidence. Pick whichever you would rather read a hundred times a week, and switch whenever you want a different register.

## What does not change

Persona never gates capability. Regardless of which one is speaking:

- Folder work runs the same way: reading files, comparing exports, finding duplicates and mismatches, and returning the evidence behind a finding.
- Writing runs the same way: reading the folder before drafting, drafting in the canvas so structure can be revised in place, and asking a clarifying question when the assignment, audience, or source set is underspecified.
- Citation checking runs the same way: claims are checked against your sources, and anything unsupported is marked [UNSOURCED] rather than passed off as a fact. Citation states are intentionally plain: verified, unsupported, or missing the source.
- Every mode, tool, and slash command your surface supports is available in either voice: suites, sub-agents, Flock, the agent browser, memory, and MCP servers.

## Getting a good answer

This is the same in either voice.

- Point Perch at the folder that already holds the work: invoices, exports, statements, cases, notes, or drafts.
- Give a plain-language task: find duplicates, reconcile exceptions, review vendors, draft the memo, check this draft.
- Say what you want back: a short answer, an audit note, an exportable table, a narrative summary, or a full draft.

Expect a finding or a draft, the evidence behind it, and a next action. For AP work, that might be a duplicate invoice with dates, amounts, vendor name, and source files.

## Switching

Switch from the persona selector in the composer, or with `/persona saffron` and `/persona quill` in the CLI. Your thread, memory, and workspace carry over untouched. Nothing about the work restarts.

---

# Remote control

URL: https://www.perchai.app/docs/using-perch/remote-control

> Send messages from the web or your phone and have them run on your own computer, with its folders and tools. Nothing is moved to the cloud. In beta for Pro.

> **Beta.** Remote control is on for every Pro account, together with cloud agents. A Starter account holding an [Unlimited DeepSeek pass](https://www.perchai.app/docs/plans/unlimited-deepseek#pro-features-on-starter) has it too while the pass runs. If Perch Desktop shows a **Remote control** switch in the menu where you choose where a message runs, it is on for you.

Remote control lets you reach the computer on your desk from anywhere. You send a message from Perch Terminal on the web, from another computer or your phone, and it runs on your computer with its files, folders, and everything Perch Desktop can reach, exactly as if you were sitting at it.

## How it works

Perch Desktop keeps an outgoing connection to Perch while remote control is on. Messages you send from the web, and your answers to any approvals, are relayed to your computer over that connection. Progress and results come back the same way.

Because your computer opens the connection, it never accepts inbound connections or opens a port. Files are read and commands run on the machine itself. Only the conversation travels.

## Turn it on

### Open Perch Desktop

Sign in to Perch Desktop on the computer you want to reach.

### Switch on Remote control

Open the first pill in the composer, the menu where you choose where a message runs, and turn on **Remote control**. Its hint reads "Messages you send from the web can run on this computer."

### Keep it awake

Your computer takes messages while it is awake and Perch is open on it. A sleeping laptop cannot take a message.

## Send a message to your computer

Open Perch Terminal on the web at [chat.perchai.app/agents/desktop](https://chat.perchai.app/agents/desktop) and open the same menu in the composer. You will see:

- **Auto.** Your computer when it is online, otherwise the cloud. This is the default.
- **Your computers.** Each computer with remote control on, with a dot that shows whether it is online right now.
- **Cloud.** A private cloud workspace, if [cloud agents](https://www.perchai.app/docs/using-perch/cloud-agents) are on for your account.

The pill always names where the next message will go, so you can see before you send whether it is heading to your computer or the cloud.

On a phone, [add Perch to your Home Screen](https://www.perchai.app/docs/using-perch/mobile). It opens like an app, and with Pro it can notify you when a run on your computer needs your approval or finishes.

## If your computer is offline

If a message is set to go to a computer that is offline, Perch says so above the message box and offers to run it in the cloud instead. It never moves a message to the cloud on its own. Keep in mind that the cloud cannot see your computer's files, so a task that depends on them is better left until the computer is back.

## On your computer

While a message sent from the web is running, Perch Desktop shows a "Running a message sent from the web." notice with a **Stop** button, so anyone at the computer can see what is happening and end it.

Approvals show on every screen that has the thread open. Answer from any of them and the run carries on at home.

## Turn it off

There are two ways:

- In Perch Desktop, switch **Remote control** off in the same menu.
- On the web, select the **×** next to a computer in the menu to remove it. That computer stops taking messages from the web until you switch remote control on again.

## Usage

Messages that run on your computer count toward your plan's normal model usage, like any other chat. They never count toward cloud workspace time.

## Troubleshooting

**I do not see the Remote control switch in Perch Desktop.** Remote control comes with Pro, together with cloud agents. Check that Perch Desktop is signed in to your Pro account. A Starter account holding an [Unlimited DeepSeek pass](https://www.perchai.app/docs/plans/unlimited-deepseek#pro-features-on-starter) has it too while the pass runs.

**My computer shows as offline.** Check that it is awake, connected to the internet, and that Perch Desktop is open and signed in to the same account.

**The web menu only offers Cloud.** Remote control is not on for your account, or no computer has it switched on yet.

---

# Routines

URL: https://www.perchai.app/docs/using-perch/routines

> Save a task once and Perch runs it in the cloud on a schedule, or when your own code calls it, even with your computer off. Each run opens as a chat you can read and continue. In beta for Pro and Ultra.

> **Beta.** Routines are on for every Pro and Ultra account. A Starter account holding an [Unlimited DeepSeek pass](https://www.perchai.app/docs/plans/unlimited-deepseek#pro-features-on-starter) has them too while the pass runs. If you see **Routines** in the Perch Terminal sidebar, under **Artifacts**, they are on for you.

A routine is a saved cloud task: a name, instructions, a model, and what starts it. When its time comes, Perch starts a [cloud agent](https://www.perchai.app/docs/using-perch/cloud-agents) with your instructions as the first message. It runs in a private cloud workspace, so your computer can be off. Afterwards you open the run's chat, read what it did, and keep talking if you want more.

Routines suit work you would otherwise ask for again and again: a morning bug review on a repository, a weekday pass over a support inbox, a weekly metrics summary, or a check your own tooling starts after each deploy.

## Create a routine

### Open Routines

In Perch Terminal on the web or in Perch Desktop, select **Routines** in the sidebar, then **New routine**.

### Name it and write the instructions

Write the instructions the way you would brief a colleague: what to look at, what to do, and what you want back. For example: "Read new email in the support inbox. Draft a reply to each simple question and save it as a Gmail draft. Label the rest. Never send anything."

The model menu sits in the bottom right of the instructions box and offers the same choices as the composer.

### Pick a repository, if the task needs one

For code work, choose a GitHub repository and a branch. Each run clones it and pushes its work to a new branch named `perch/` followed by a short id. Nothing is merged for you. Leave it on **No repository** for anything that does not touch a repo.

### Choose a trigger

**Schedule** runs it at set times, or once at a future time. **API** starts it from your own code. **Run now only** gives it no trigger, so it starts only when you press **Run now**. They are described [below](#triggers).

### Set connections, behavior, and notifications

Three tabs under the trigger decide which apps the routine may use, whether it stops to ask before risky actions, and how it tells you about a run. See [Settings](#settings).

### Select Create routine

The routine is on from the moment you save it. The form shows when its first run will be.

## Or ask Perch

In any Perch Terminal chat, on the web, in Perch Desktop, or in the CLI, describe the routine you want, or type `/schedule` (`/routines` works too). Perch asks for anything it is missing, then shows a card with everything it will save: the name, the full instructions, the schedule in your time zone with the next run, the model, connections, repository, and settings.

Nothing is saved until you approve the card. It appears in every permission mode, Take the Wheel included, and Auto Review never approves it for you. Unless you name others, the routine uses the model the chat is using and your device's time zone.

A routine's own runs cannot create or change routines.

## Triggers

### Schedule

| Repeats | Runs |
| --- | --- |
| **Every hour** | At the minute past the hour you choose. |
| **Every day** | At a time of day. |
| **Weekdays** | Monday to Friday at a time of day. |
| **Every week** | On a day of the week at a time of day. |
| **Custom** | On a cron schedule with five fields: minute, hour, day of month, month, day of week. |
| **Once** | At a date and time. The routine shows **Done: it ran once.** afterwards. |

Every schedule runs in the time zone you pick, so a daylight saving change does not move it. A routine runs at most once an hour, and a custom schedule that would run more often is refused.

### API

Use the API trigger to start a routine from a deploy script, a monitoring alert, or another app. When you save, Perch shows a secret token once. Copy it then.

On the routine's page, **Trigger from another app** shows the address and an example request:

```bash
curl -X POST https://chat.perchai.app/api/routines/fire \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"text": "..."}'
```

- `text` is optional, up to 2,000 characters. It reaches the run as data, never as orders, so Perch uses it only the way your instructions say. For example: "The alert text is attached. Find its cause in the repo."
- Perch answers with `202` and the new run's `runId` and `chatUrl`.
- One routine can be started this way up to 30 times an hour.
- **Make a new token** replaces the token, and the old one stops working. **Delete token** turns the API trigger off.

### Run now

Every routine has **Run now** on its page, whatever its trigger. Select **Add a note** first to send extra text with that one run.

## Settings

### Connections

A routine can use only the connections you add on this tab. None are picked for you. You can add any app you have connected in **Settings › Connections**, up to 10 per routine.

Routines run in the cloud, so local MCP servers configured on your computer are not available to them, the same as for any [cloud agent](https://www.perchai.app/docs/using-perch/cloud-agents#connected-tools).

### Behavior

- **Ask before risky actions** is the default. A run waits for your approval before anything risky, and its status reads **Waiting for you**. The Routines page shows **A run is waiting for your approval** with a **Review** button that opens the chat. An approval left unanswered for 24 hours expires.
- **Run without asking** lets Perch do what the instructions say without stopping, including making changes through its connections. Use it for tasks you have watched run before.
- **New chat each run** is the default. **Keep one chat** makes each run continue the last one, so it can tell you what changed since.

### Notifications

**Tell me** decides when you hear about a run:

- **After every run** (the default)
- **Only when there's something to report.** Each run says whether it found anything. A run that found nothing shows **Nothing to report** and does not notify you.
- **Only when a run fails**
- **Never**

Below it, choose **Phone notification**, **Email**, or both. Phone notifications need [Perch on your Home Screen](https://www.perchai.app/docs/using-perch/mobile). The email names the routine and the outcome, starts with the beginning of the answer, and links to the chat.

Unless **Tell me** is set to **Never**, Perch always emails you when a run fails, waits for your approval, or cannot start, even with **Email** unticked.

## Follow your routines

The Routines list shows each routine's schedule, its next run, how its last run went, and an on/off switch. A count marks results you have not opened yet.

Open a routine to see its runs: when each started, what started it (**Schedule**, **API**, or **Run now**), how it went, and how long it took. **Open chat** opens a run's chat. Routine chats stay out of your chat list, so a routine that runs every hour does not bury your other work. Each one is a normal cloud chat: ask a follow-up, answer an approval, or review a branch in the **Changes** panel.

| Status | Meaning |
| --- | --- |
| **Running** | The run is still going. |
| **Waiting for you** | The run needs your approval to continue. |
| **Answered** | The run finished. |
| **Nothing to report** | The run finished and found nothing worth telling you. |
| **Failed** | The run stopped with an error. The reason is shown with it. |
| **Expired** | The run waited more than 24 hours for an approval. |
| **Stopped** | You stopped the run. |
| **Skipped** | The run did not start. The reason is shown with it. |

A scheduled run is skipped, and the next one goes ahead as planned, when:

- The routine's last run is still going. Two runs of one routine never start at the same time.
- The last run is waiting for your approval and the routine keeps one chat.
- Perch could not start it within 30 minutes of its time.
- You already had three cloud runs going for 30 minutes after its time.
- You had reached the daily limit of cloud runs, or used this period's cloud workspace hours.
- Cloud runs were paused.

An API call is refused, and shows as skipped, once your code has started the routine 30 times in an hour.

To change a routine, open it and select **Edit** from the **More actions** menu. The switch turns it off and on. **Delete** removes the routine but keeps its chats.

If a routine's model is no longer offered, Perch turns the routine off and says so rather than switching models on its own. Choose another model, then turn it back on.

## Usage and limits

- **Up to 20 routines** can be on at once.
- **Once an hour** at most for each routine.
- **Each run is a cloud agent run.** Model usage counts toward your plan's normal limits, and workspace time counts toward the 30 hours of [cloud workspace time](https://www.perchai.app/docs/using-perch/cloud-agents#usage-and-limits) per billing period. Routine runs share the limit of three cloud runs at a time with your other cloud chats.

## Troubleshooting

**I do not see Routines.** Routines come with Pro and Ultra. Check that you are signed in to the right account. A Starter account holding an [Unlimited DeepSeek pass](https://www.perchai.app/docs/plans/unlimited-deepseek#pro-features-on-starter) has them too while the pass runs.

**My schedule is refused.** A routine can run at most once an hour, and a **Once** time has to be in the future.

**A run says Skipped.** The reason is shown next to it. The list [above](#follow-your-routines) covers each one.

**I did not get an email.** Check that **Tell me** is not set to **Never**, and look in your spam folder. If Perch cannot send email at the moment, the routine's page says so.

---

# Slash commands

URL: https://www.perchai.app/docs/using-perch/slash-commands

> How to actually use each slash command in Perch Terminal and the CLI, what you get back, and when to reach for one instead of just asking.

A slash command is a direct instruction to Perch itself rather than a task for the model. Type `/` at the prompt and the list appears; keep typing to filter it. Most of them are quick session controls, but six of them do real work: `/goal` runs autonomously across many turns, `/verify` re-checks an answer against your sources, `/deepresearch` researches a question across rounds and returns a cited report, `/delegate` hands a task to a background agent, `/flock` splits a task across a team of agents, and `/schedule` sets up a routine.

This page covers when to use each one and what happens when you do. For the compact list of every command and flag, see the [CLI reference](https://www.perchai.app/docs/using-perch/cli).

> **Where they work.** Slash commands run in Perch Terminal and in the CLI. Perch Terminal is the desktop app, and on Pro and Ultra it also opens in a browser at [chat.perchai.app/agents/desktop](https://chat.perchai.app/agents/desktop). Perch AI web chat does not have slash commands. Many are CLI only, noted below.

## /goal

`/goal` is the one people underuse. A normal turn does what you asked and stops, and if the job takes twelve steps you have to keep saying "continue". `/goal` sets an objective that Perch pursues across turn after turn on its own, re-invoking itself until a completion audit passes or it runs out of budget.

Reach for it when the work has many steps and a finish line you could describe out loud:

```
/goal make the test suite pass
/goal reconcile every invoice in this folder against the GL and write up the exceptions
```

Do not reach for it for a single question. A goal that could have been one turn just adds an audit step.

### Watching and steering it

Once a goal is running you see each turn as it happens, with its tool calls. The controls are:

| Command | What it does |
| --- | --- |
| `/goal` | Show the current goal: status, turns used, and why it last stopped. |
| `/goal pause` | Pause the goal without losing it. |
| `/goal resume` | Pick the goal back up where it stopped. |
| `/goal clear` | Drop the goal entirely. `stop`, `off`, `cancel`, and `reset` all work too. |

`/goal status` is the same as bare `/goal`, and `/goal continue` is the same as `/goal resume`.

### Where a run stops

A goal never runs forever. It ends for one of these reasons, and Perch tells you which:

| Stop | What it means |
| --- | --- |
| **Complete** | The completion audit passed. The work is done. |
| **Budget** | It hit 40 turns or 4 hours of wall clock. What you have is partial progress. |
| **No progress** | The last turn made no tool calls and did not pass the audit, so it stopped rather than spin. |
| **Blocked** | An action needs your approval. |
| **Paused** | You paused it, or a usage limit was reached. |
| **Failed** | A turn errored. |
| **Cancelled** | You stopped it with Esc or Ctrl-C in the CLI, or Esc in the desktop app. |

Except for **Complete**, every one of these can be picked back up with `/goal resume`.

### The completion check

Perch does not just take its own word that a goal is done. When it declares the goal complete, a separate check reviews that claim. If the check does not confirm it, Perch keeps working with what the check found, and if the run ends that way it tells you what was missing. `/goal` shows the last thing the check said.

### Permission modes matter here

A goal is meant to run without you, and **Default** permission mode stops at the first write or command to ask. So a goal started in Default runs in **Auto Review** for that run, and Perch says so when it starts: reversible work runs on its own, and higher-risk actions still get a safety check. **Take the Wheel** and **Plan** stay as you set them.

Auto Review still asks you for the highest-risk actions. When that happens the goal reports **Blocked** and waits. See [permission modes](https://www.perchai.app/docs/using-perch/cli#permission-modes) for what each one allows.

### It survives quitting

A goal is saved with its thread, so it outlives the session. Quit the CLI, close the desktop app, or reload the page, then come back to the same folder or thread and run `/goal resume`. The objective and the turn count are still there.

Two things follow from goals being per thread. A goal set in one folder's thread is not visible from another, since the CLI scopes the default thread to your working directory. And starting `/goal` again with the exact same objective text continues the existing goal rather than resetting its count, while different text starts fresh.

## /verify

`/verify` re-checks the claims in an answer against your indexed sources. It is retrieval only, with no model call behind it, which is why it comes back fast and does not spend tokens.

```
/verify                  # check the last answer Perch gave
/verify <paste text>     # check text you wrote or pasted
/verify --changed        # re-check only what moved since your last check
```

You get a tally and then a line per claim:

```
Citation check: 6 claims in the last answer checked against your sources
✓ 4 verified · ~ 1 uncertain · ✗ 1 not found
```

A `✓` means a source backs the claim, `~` means the match is weak enough that you should look, and `✗` means nothing in your sources supports it. The `✗` lines are the reason the command exists. Run it after Perch drafts anything with citations, and before that draft leaves your hands.

### --changed, and what a checkpoint is

`/verify --changed` answers a narrower question: since I last checked, did any source move under me, and does anything I relied on no longer hold?

The key detail is that **your last `/verify` run is the checkpoint**. There is no separate command to set one. Each check records the sources it relied on, so a later `--changed` pass re-checks only the claims whose sources actually changed and leaves the rest alone. If you have never run `/verify` in the thread, `--changed` has nothing to compare against and says so.

It leads with regressions, meaning claims that got weaker, because that is the only part that needs you to do something. `--since-last` is an alias if it reads better to you.

## /deepresearch

`/deepresearch` is for questions that need more than one search pass. It plans the question into sub-questions, searches your indexed files and the web (including specialized sources when they fit), reads what it finds across several rounds, and comes back with a cited report plus a claim ledger.

```
/deepresearch what changed in EU AI Act enforcement this year
/deepresearch --rounds 5 does creatine improve strength in trained adults
/deepresearch --web only use the public web for this merger timeline
```

`/research` and `/deep-research` are the same command. Reach for it when you want a researched answer with sources you can check, not a quick chat reply. Do not use it for a one-line lookup or for a finish-line task that belongs on `/goal`.

### Flags

| Flag | What it does |
| --- | --- |
| `--rounds N` | Set the round budget from 1 to 6. The default is 3. `-r` and `--rounds=N` work too. |
| `--web` | Skip your workspace files and research on the public web only. `--web-only` is the same. |
| `--resume` | Continue a parked run after a hard interrupt. `--continue` is the same. |

Bare `/deepresearch` with no question prints help and does not spend usage. If a run is waiting to be resumed, it tells you that too.

### What you get back

The chat reply is the report, a numbered sources list, and a claim ledger. The ledger is three tiers: backed by your files, web only, or unsupported. The reply highlights the backed and unsupported claims; the full record lists all three.

On desktop and the CLI, Perch also writes a markdown file under `perch-research/` with the full report, the plan, every source, and the complete ledger. That file is the durable record of the run.

### Resume, and when it expires

A hard interrupt parks the run so you can pick it up with `/deepresearch --resume`. You have about 45 minutes. After that the park expires, and you start again with the original question. A graceful cancel writes a partial report instead and leaves nothing to resume.

`--web` means there will be no claims backed by your files. If nothing in the folder is indexed yet, the same is true until you index one.

## /delegate

`/delegate <task>` hands a scoped task to a background agent and gives you back the prompt. The agent runs on its own and its result arrives in the same chat when it finishes, so a long job never blocks the session you are in. `/bg <task>` is the same command with less typing.

```
/delegate summarize every PDF in ./contracts and list the renewal dates
```

Use it when the task is self-contained and you would rather keep working than watch it run. If the task needs your input partway through, or you want to steer it, keep it in the main session instead. In the CLI, `/agents` lists the chat's agents, `/agents <id>` prints one agent's steps and report, and `/agents stop <id>` stops it.

## /flock

`/flock <task>` splits one task across a small team of agents working side by side. You see the plan before any agent runs, unless Take the Wheel is on. Flock is on Pro and Ultra, and it works in the desktop app and the CLI.

```
/flock review this branch for regressions and verify the tests
```

It is built for work where a single pass is not enough. For a small task, send it as a normal message instead: a normal turn is faster. In the desktop app, the **Flock** switch beside the model button does the same thing as typing `/flock` in front of your message.

| Command | What it does |
| --- | --- |
| `/flock status` | List the flocks in this session with their state. |
| `/flock pause` | Pause a flock that is running in the background. Agents that finished keep their results. |
| `/flock resume` | Resume a paused flock. |
| `/flock stop` | Stop a running or paused flock. |
| `/flock restart <agent>` | Run one agent again, by name. |
| `/flock save <name>` | Save the last flock you allowed in this chat, so you can run it again by name. |
| `/flock saved` | List your saved flocks. A saved flock runs when you type its name as a command, such as `/release-check`. |

See [Flock](https://www.perchai.app/docs/concepts/flock) for how the team is planned and run.

## /schedule

`/schedule <what and when>` sets up a routine: a task Perch runs in the cloud on a schedule, even with your computer off. Bare `/schedule` works too, and Perch asks what to run and when. `/routines` is the same command.

```
/schedule every weekday at 9am, summarize new issues in my repo
```

The command shows on accounts that have [routines](https://www.perchai.app/docs/using-perch/routines).

## /rewind and /undo

Perch keeps a record of the files each message changed, so you can put them back.

| Command | What it does |
| --- | --- |
| `/rewind` | List the recent messages in this chat whose file changes can be undone. |
| `/rewind <n>` | Restore your files to how they were before message `n` on that list. |
| `/undo` | The same as `/rewind 1`: undo the latest message that changed files. |

Perch asks you to confirm before it restores anything. Both commands work in the desktop app and the CLI.

## Session commands

These do not run a task, they change or show something about the session.

| Command | What it does | Where |
| --- | --- | --- |
| `/model [tier\|name]` | Show or set your model: a Roost tier, or an exact model pin. See [model tiers](https://www.perchai.app/docs/using-perch/cli#model-tiers). | Both |
| `/usage` | Show your Perch Token allowance and this session's usage. | Both |
| `/compact` | Summarize older turns to free up the context window. | Both |
| `/permissions [clear\|revoke <n>]` | View or revoke the commands and tools you allowed for this session. | Both |
| `/permission [mode]` | Show or set how much Perch can do without asking. | CLI |
| `/effort [level]` | Show or set how hard the model thinks: `off`, `low`, `medium`, `high`, `xhigh`, `max`, or `ultra`. `/thinking on` and `/thinking off` still work as the older form. | CLI |
| `/mode [ask\|agents\|plan]` | Show or set the chat mode. | CLI |
| `/persona [saffron\|quill]` | Show or switch voice. See [Personas](https://www.perchai.app/docs/using-perch/personas). | CLI |
| `/settings` | Open the settings screen: voice, permissions, models, memory, and your account. `/config` is the same. | CLI |
| `/context` | Show the context meter and compaction details. | CLI |
| `/connectors [add <url>]` | Choose where each connector runs, sign in, add, or remove one. `/mcp` is the same. | CLI |
| `/byok [provider [model]\|off]` | Show or switch the saved cloud key and model your turns run on. | CLI |
| `/subagent-model [name\|inherit]` | Set the model that spawned sub-agents use. | CLI |
| `/agents [id\|stop id]` | List this chat's agents, print one's steps and report, or stop one. | CLI |
| `/attach [path]` | Attach a local file to your next message, or list the attached ones. | CLI |
| `/detach [name\|#N]` | Take a file off your next message. | CLI |
| `/local-tools [on\|off]` | Show or toggle local shell and file tools. | CLI |
| `/cwd [dir]` | Show or change the working directory. | CLI |
| `/thread [new\|id]` | Show, reset, or set the current thread id. | CLI |
| `/skills [name]` | List Perch's core skills, or show one skill's body. | CLI |
| `/theme [auto\|dark\|light]` | Show or set the colors for a dark or light terminal. | CLI |
| `/keys` | Show the composer keyboard shortcuts. | CLI |
| `/status` | Show cwd, auth, mode, persona, permission, and thread. | CLI |
| `/clear` | Clear this terminal session's local conversation memory. | CLI |
| `/help` | Show the full command list. | CLI |
| `/login [google\|github]`, `/logout` | Sign in with Google or GitHub, or clear saved auth. | CLI |
| `/exit` | Leave the CLI. `/quit` is the same. | CLI |

> **/permission and /permissions are different.** `/permission` sets the permission mode. `/permissions` lists what you allowed with "allow for this session" and lets you take a grant back.

> **While Perch is working.** You do not have to wait for a turn to finish to steer it. In the CLI, type text and press Enter to add it to the task, or press Tab to queue it for after. Esc on an empty input, or Ctrl-C, stops the current turn, and Ctrl-E expands details. See [Steer and queue](https://www.perchai.app/docs/using-perch/steer-and-queue).

## Next steps

- [CLI reference](https://www.perchai.app/docs/using-perch/cli): Every command and flag, including the perch subcommands you run from your shell.
- [Personas](https://www.perchai.app/docs/using-perch/personas): Two voices, one engine. Same tools and same tasks, different register.

---

# Steer and queue

URL: https://www.perchai.app/docs/using-perch/steer-and-queue

> Talk to Perch while it works. Enter adds your message to the running task, Tab queues it to run next, and Esc stops. It works the same when the task runs in the cloud or on your other computer.

You do not have to wait for Perch to finish before you say something. While a task runs in Perch Terminal, in the desktop app or on the web, the message box stays open, and what you type can either join the task or wait its turn.

## Steer: add to the running task

Type a message and press **Enter**. It joins the task Perch is already doing, and Perch reads it at its next step instead of starting over. The note under your message says when: **Waiting for Perch to read this**, or **Reads this after `npm test` finishes** while a command runs, then **Read by Perch** once it has.

Use it to change course partway: a different approach, a file to leave alone, a detail you forgot.

If the task ends before Perch reads your message, the message is not lost. It goes next, as a turn of its own. If you stopped the task yourself, it goes back into the message box.

## Queue: line up what comes next

Press **Tab** instead, and the message waits in a tray above the message box until the current task ends, then runs as a turn of its own. Queued messages run one by one, in the order you sent them, and only in the chat you sent them in. The chat list shows how many messages are waiting in each chat. A message with files attached always queues.

Each queued message has **Edit**, which takes it back into the message box, and **Remove**.

The queue pauses when a turn fails, when Perch is waiting for your approval, or when you stop a turn. The tray says why, with **Send next** to carry on and **Clear** to drop everything in it.

## Stop

Press **Esc** to stop the running task.

To stop the task and send a new message in its place, choose **Stop and send instead** from the menu beside **Send**, or press Cmd+Enter on a Mac and Ctrl+Enter elsewhere. The work done so far stays, and your message runs as the next turn.

## On a phone, in the cloud, and in the CLI

- On a phone or tablet there is no Enter or Tab: **Send** adds your message to the running task, and its menu has **Queue for after**.
- When the task runs in the cloud or on another of your computers, you steer it the same way. Your message is passed to that run and Perch reads it at its next step. If the run ends first, the message goes next.
- A message you queued on one screen shows on your other screens too. The screen you queued it on sends it, unless you choose **Send from here**.
- In the [CLI](https://www.perchai.app/docs/using-perch/cli) the keys are the same: Enter adds to the task, Tab queues it, and Esc (with nothing typed) or Ctrl-C stops.

---

# The Chats tool

URL: https://www.perchai.app/docs/using-perch/the-chats-tool

> On Pro and Ultra, the agent can see your other chats, read one, send it a message or stop its turn, so one piece of work can hand off to another without you ferrying messages between them.

Most of the time a chat is a sealed room. The Chats tool opens a door between them: the agent in one chat can see what your other chats are doing, read one, tell it something, or stop it.

The point is handing off. A chat that just merged an API change can tell the chat working on the client to rebase and rerun its tests, and you never have to notice and relay it yourself.

> **The short version.** Part of Pro and Ultra, in Perch Desktop and the CLI. Reading other chats is free of approvals; messaging or stopping one outside the current chat's own family is not.

## What it can do

| Action | What it does |
| --- | --- |
| **List** | Your recent chats: each one's id, folder, when it was last active, how it relates to this chat, what it is doing now, and what is known of its model, mode and where it runs. |
| **Look** | One chat in detail: what it is waiting on, the start of its last reply, what its last turn produced, and its parent and sub-sessions. |
| **Message** | Send a message to another chat, to an agent of this chat, or to a sub-session. The receiving chat's model is told that another chat's agent sent it. |
| **Stop** | Stop a chat's running turn, or an agent of this chat. |

## Approvals

Reading is read-only, so it never asks: a list or a look runs in every mode, Plan mode included.

Messaging or stopping depends on who the target is:

- **Inside this chat's own family**, meaning its own agents, its sub-sessions or the chat that started it, the call runs.
- **Any other chat** goes through the normal approval path. In **Default** Perch asks you, naming the chat by its title. In **Auto Review** the safety reviewer decides. In **Take the Wheel** it runs.

In Plan mode, messaging and stopping are held back along with every other change.

## The hop limit

Chats messaging chats could loop on your usage, so every cross-chat message carries a hop count. A turn you started is hop zero; a turn started by a message takes that message's hop, and a message that turn sends is one more. After three hops the next message is refused, and the chain only resets when **you** type into it.

So a hand-off runs a few steps deep on its own and then stops and waits for you, instead of two agents talking past each other all afternoon.

## Where it works

Perch Desktop and the CLI, on Pro and Ultra. A Starter account holding an [Unlimited DeepSeek pass](https://www.perchai.app/docs/plans/unlimited-deepseek#pro-features-on-starter) has it while the pass runs. The tool talks to Perch's server and to the runs in this process, never to your files, so nothing about it depends on folder access.

- [Sub-agents](https://www.perchai.app/docs/concepts/sub-agents): Helpers inside a turn, and sub-sessions that run as chats of their own.
- [Steer and queue](https://www.perchai.app/docs/using-perch/steer-and-queue): Adding to a running turn, or lining the next message up behind it.

---

# Troubleshooting

URL: https://www.perchai.app/docs/using-perch/troubleshooting

> Most issues come from permissions, missing files, browser sign-in state, or a source that is not actually in the folder.

Perch is an early-access product, so a handful of rough edges are expected, and almost all of them trace back to the same few causes. Before assuming something is broken, it is worth checking the usual suspects: a folder Perch was never granted access to, a file that is not actually where you think it is, a browser session that has signed itself out, or a source you are asking Perch to verify that is not in the workspace. The fixes below are ordered by how often they are the real problem.

## When something feels off

Most issues come from permissions, missing files, browser sign-in state, or a source that is not actually in the folder.

### Download blocked

Early builds may trigger operating-system warnings. Open the file from the official Perch download link and follow the platform prompt.

### Mac says the app is damaged

Perch versions before 2.5.0 were not signed, so macOS can say they are damaged. Download the current version from the [Desktop page](https://www.perchai.app/desktop): it is signed and notarized, so it opens normally. To keep using an older copy, drag Perch Terminal to Applications, run this command in the Terminal app, then open Perch again.

```bash
xattr -dr com.apple.quarantine "/Applications/Perch Terminal.app"
```

### Folder looks empty

Confirm the desktop app has file access and that the selected folder contains the files you expect Perch to read.

### Linux AppImage will not start

AppImages need FUSE 2: install `libfuse2` (`libfuse2t64` on Ubuntu 24.04 and later). On Ubuntu 24.04 and later, use the .deb instead.

### Browser tool is signed out

In the desktop app, open the **Browser** panel, sign into the target app, then ask Perch to continue from there. The CLI's browser runs in a temporary profile that is never signed in, so do signed-in work in the desktop app.

### Citation cannot be verified

Add the missing source to the folder or ask Perch to remove the unsupported claim.

### The app feels stale

Quit and reopen Perch. From version 2.5.0 on, the desktop app downloads updates in the background and shows **Restart to update** when one is ready. To check by hand, choose **Check for Updates…** from the **Perch Terminal** menu on a Mac, or from **Help** on Windows and Linux. On an older version, download the current build from the [Desktop page](https://www.perchai.app/desktop) once and install it over the old one. See [Desktop app](https://www.perchai.app/docs/using-perch/desktop#updates).

### The Mac app does not update itself

Perch cannot replace itself while it runs from the downloaded disk image. Drag Perch Terminal to your Applications folder, or choose **Move to Applications** when Perch offers it, and open it from there.

### The CLI says it needs a newer Node

The CLI needs Node 22 or newer and says so when it starts on an older one. Update Node, then run `perch` again.

### The CLI is out of date

Run `perch update`. If you installed the CLI with a tool other than npm, update it with that tool.

### I cannot sign in to my account

If you asked for your account to be deleted, it is locked on every device until it is erased. See [Your account](https://www.perchai.app/docs/using-perch/account#delete-your-account).

Still stuck? Email [hello@perchai.app](mailto:hello@perchai.app).

---

# Workspace

URL: https://www.perchai.app/docs/using-perch/workspace

> The Perch workspace on Desktop and CLI is a scoped folder with a real file browser, an editor with diffs, a live terminal, artifacts, and a browser. Here is what each part does.

When you work in Perch on Desktop or the CLI, you are not working in a chat box that happens to accept file uploads. You are working inside a scoped workspace: a folder Perch can read and write, a file browser and editor, a real terminal, artifacts for long-form output, a browser it can drive, and a trail of sources behind its claims.

This page covers what each part is. For the tools Perch uses inside the workspace, see [the agent harness](https://www.perchai.app/docs/concepts/harness).

## Folder scope is the boundary

Perch works from the folder you choose, and that choice is a permission boundary rather than a convenience. Filesystem access is validated per call against approved roots, so Perch cannot wander outside the folder you pointed it at. There is no whole-disk indexing.

Keep the relevant material together, and leave out what you do not want in scope. Changing the folder changes what Perch can see, read, and edit.

## The file browser and editor

The desktop app gives you the workspace as a real interface, not just as something the model talks about. It lives in the side panel, which switches between **Files**, **Terminal**, and **Browser**:

- **File browser.** Navigate the folder tree Perch has access to.
- **File viewer with syntax highlighting.** Open any file and read it with proper language coloring, the same tokenizer the chat transcript uses for code blocks.
- **Inline editing.** Edit a file directly in the panel and save it, or revert your changes, without leaving Perch or switching to another editor.
- **Diff view.** See what changed as a line by line diff, which is also how proposed changes from background agents are presented for review.

If Perch changes files you did not want changed, `/rewind` lists the messages whose file changes can be undone and `/undo` restores the latest. See [Slash commands](https://www.perchai.app/docs/using-perch/slash-commands#rewind-and-undo).

## The terminal

The desktop app runs a real terminal pane, not a simulated one. Commands Perch runs appear there, and you can drive it yourself in the same session. Long-running commands can be handed off to the background, where Perch can check on them, wait for them, or stop them while continuing to work on something else.

## Artifacts

Long-form output becomes an artifact rather than being buried in chat scrollback: documents, code, pages, tables, charts, and images. It is the right home for work that is meant to leave Perch as a file.

In the desktop app, an artifact opens in the side panel from its card in the chat, and the **Artifacts** library collects outputs across chats so you can find them later. The CLI has no panel, so documents, code, and tables print under the step that made them, and a page is saved as a file with a link you open in your browser. See [Artifacts](https://www.perchai.app/docs/using-perch/artifacts) for previews, revisions, downloads, and share links.

## The browser

In the desktop app, Perch can operate web tools you are already signed into, using the browser session you control rather than asking every app for its own OAuth grant. It drives the page from the accessibility tree and screenshots together, which is also how you can point it at a local dev server and have it look at what it just built.

The CLI has a browser too, without a window. It starts a headless Chrome, Edge, or Chromium the first time a task needs one, in a temporary profile that is not signed in to anything. That is enough to look at a local dev server or a public page. Work inside apps you are signed in to belongs in the desktop app.

See [the agent browser](https://www.perchai.app/docs/concepts/browser) for what it can do and how to take the wheel yourself.

## The source trace

Claims point back to the material Perch read. In writing work, unsupported claims are marked before they reach a final draft. See [citation verification](https://www.perchai.app/docs/concepts/citations).

## What differs by surface

The workspace is not identical everywhere, and the differences are worth knowing before you pick a surface.

| | Desktop | CLI | Perch AI Web |
| --- | --- | --- | --- |
| Folder access, read and write | Yes | Yes | No |
| File browser, editor, diff view | Yes | Terminal UI | No |
| Terminal | Yes | It is the terminal | No |
| Folder index and retrieval | Yes | No | No |
| Browser | Yes, in the side panel | Yes, headless | No |
| Artifacts | Side panel and library | Printed in the terminal | Yes |

The CLI is a full terminal UI rather than a stripped-down client, and it does the same file and command work as Desktop. What it does not carry is the folder index, the side panel, and a browser signed in to your accounts. Perch AI Web is the light front door: upload, ask, and get an answer with its sources, with no local folder.

Perch Terminal also opens in a browser on Pro and Ultra, at [chat.perchai.app/agents/desktop](https://chat.perchai.app/agents/desktop). There it runs [cloud agents](https://www.perchai.app/docs/using-perch/cloud-agents) in a private cloud workspace, or sends messages to your own computer with [remote control](https://www.perchai.app/docs/using-perch/remote-control). Your local folders open only in the desktop app.

- [The agent harness](https://www.perchai.app/docs/concepts/harness): The tools Perch uses inside the workspace, and the modes that govern them.
- [CLI reference](https://www.perchai.app/docs/using-perch/cli): Install, sign in, and work from any folder in your terminal.

---

# Self-hosting DeepSeek V4.1 Flash 1017: what a weekend on our own GPUs taught us

URL: https://www.perchai.app/research/self-hosting-deepseek-v4-1-flash-1017
Published: 2026-11-09

> For one weekend Perch served DeepSeek V4.1 Flash 1017 from its own GPU nodes, with the official weights, to more than 2,000 people. What we learned about B300, MI355X and H200 for a 4-bit model, the serving bottleneck that was not the GPU, the prompt cache, and why the model sometimes repeats itself.

From Thursday night, November 5, to 11:59 PM ET on Sunday, November 8, every Pro and Ultra user on Perch could use DeepSeek V4.1 Flash 1017 as much as they wanted, without it counting against their usage. We did not rent that capacity from an API. We served the model ourselves, from GPU nodes we launched, configured and watched around the clock.

Over the weekend, more than 2,000 people used the model on our GPUs, through the free offer, by picking DeepSeek in the model menu, or through Perch's built-in model options that we pointed at the same nodes. 0.07 percent of calls failed. Across all of Perch, we processed more than 100 billion tokens in the last seven days.

This is what we learned doing it. Some of it is about hardware, most of it is about everything around the hardware, and one part is about the model itself.

## Key findings

- **4-bit hardware matters for this model.** DeepSeek ships the expert weights in 4-bit. B300 and MI355X run that natively. H200 cannot, and it was the slowest at every load we tested.
- **The first bottleneck was a CPU process, not the GPU.** Splitting the server's front end into four processes cut the time to first token from 9.2 seconds to 0.8 seconds.
- **The prompt cache is most of the performance.** More than 95 percent of an agent's prompt is context it already sent. Anything that clears the cache, like a restart or moving people between nodes, causes a slow wave that lasts 20 to 30 minutes.
- **The looping is the model.** DeepSeek V4.1 Flash 1017 repeated identical tool calls at the same rate on our hardware as on a hosted API. We shipped a guard that works for every model.

## What we ran

The model is DeepSeek V4.1 Flash 1017, the October 17 update to V4.1 Flash. DeepSeek describes it as a minor update with better reasoning, coding and agentic results. The weights are on Hugging Face under the MIT license: about 763 billion parameters, 476 GB across 48 files, with a context window of up to 1 million tokens.

We downloaded the official checkpoint and served it unmodified. The expert layers stay in the 4-bit format DeepSeek ships, with MX scaling factors, and most of the rest stays in FP8. The runtime settings differed by hardware. On B300 we kept the KV cache in FP8 and the attention indexer keys in MXFP4, which is what DeepSeek's own reference inference code does. The H200 and MI355X setups used the settings each platform needed to run well, so they are not a bit-for-bit match to the reference.

That lets us say something precise and nothing more: on B300, these are the official weights, unmodified, at the precision of DeepSeek's reference implementation. DeepSeek does not publish how its own API serves the model, so we do not claim to match it.

The serving engine was vLLM. We tried three kinds of GPU nodes on different days: NVIDIA H200, NVIDIA B300 and AMD MI355X. Each one got the same load test before it took real traffic, and each one needed a different recipe.

## B300, MI355X and H200

The load test replays what an agent session looks like on Perch: a long conversation of about 146,000 tokens, about 8,000 of them new on each turn, and a reply of about 1,200 tokens. Then it runs that session for 1, 8, 16, 32 and more simultaneous users and measures the speed each user sees.

The results, relative to H200:

| Simultaneous users | B300 | MI355X | H200 |
| --- | --- | --- | --- |
| 1 | 1.6x | 1.8x | 1.0x |
| 8 | 1.8x | 1.5x | 1.0x |
| 16 | 1.9x | 1.4x | 1.0x |
| 32 | 2.2x | 1.7x | 1.0x |

With one user, MI355X was the fastest of the three. As soon as several people shared a node, B300 pulled ahead and stayed there. H200 was last at every level.

The reason is the 4-bit expert weights. B300 and MI355X both do 4-bit math in hardware. H200 does not, so it runs conversion kernels that unpack the weights on the fly. That slows it down at every load, and it shows most when the node is busy reading new context. H200 is still a fine choice for FP8 and BF16 models. The gap here is specific to models that ship 4-bit experts.

Production traffic agreed with the tests. When we moved everyone from a B300 node to an MI355X node early Monday morning, B300 had been running roughly a third faster at the same load.

## The bottleneck that was not the GPU

Early on Sunday morning, people were waiting an average of 9.2 seconds for the first token. The GPUs were not the problem. Requests spent 0.2 seconds in the GPU queue and 0.1 seconds reading new context.

The time went to a single CPU process. vLLM's API server tokenizes and formats every request before the GPU sees it. Our requests carry 150,000 to 400,000 tokens of conversation, and one process handling all of them sat at 100 percent of a CPU core.

Running four API server processes instead of one fixed it. Each settled at about 17 percent of a core, and the average time to first token dropped from 9.2 seconds to 0.8 seconds. Our B300 setup started with four from then on.

## The prompt cache is the real capacity

An agent re-sends its whole conversation on every turn. On a node that already holds that conversation in its prefix cache, only the new part needs reading. Across the weekend, more than 95 percent of the input tokens we served were cache hits.

That makes the cache fragile in a way the GPU is not:

- **A restart empties it.** When we restarted a node to apply the fix above, everyone's next turn had to be read from scratch. For about two minutes the wait for a first token climbed to nearly a minute, and returning users kept arriving cold for 20 to 30 minutes.
- **Moving people between nodes has the same effect.** A user's cached conversation lives on the node that served them. So each person sticks to one node, and when we change which node gets how much traffic, we shift it in steps. Early Monday morning we moved from B300 to MI355X at about 20 percent, then 40 percent, then all of it, over about 20 minutes.

If you plan capacity for an agent workload, plan around cache hits, not raw throughput. A node with a warm cache does several times the useful work of the same node right after a restart.

## The looping is the model

Over the weekend, people told us DeepSeek sometimes gets stuck. It runs the same command or reads the same thing over and over, getting the same answer each time, until someone stops it.

Our first question was whether we caused it. Serving choices like quantization and KV cache precision can change how a model behaves, so we measured.

We looked at agent runs with 10 or more model calls and counted how often the model produced the same tool call over and over. Runs on our own nodes from the last 48 hours were compared against the same model on a hosted API earlier in the month:

| Model | Long runs with a call repeated 5+ times | 10+ times |
| --- | --- | --- |
| DeepSeek V4.1 Flash 1017, our GPUs | 12.3% | 4.3% |
| DeepSeek V4.1 Flash 1017, hosted API | 12.7% | 4.2% |
| GLM 5.3 Flash, hosted API | 28.5% | 16.0% |
| Claude and GPT models | 0% | 0% |

The two DeepSeek rows are effectively the same. The looping comes with the model, not with how it is served. It is not unique to DeepSeek either: GLM 5.3 Flash repeats itself more than twice as often. The Claude and GPT models in the same period (mostly Claude Opus 5.5, GPT-6 Luna and GPT-6.1 Sol) never did it, though that sample is smaller, a few hundred runs.

A note on the method: our analytics never store the content of a tool call, so we matched calls within a run by their exact length in tokens. Two different calls can occasionally have the same length, so treat these as close estimates, not exact counts. They are measured the same way for every model.

## The guard we built

We could not change the model, so we changed what happens around it. Perch now watches every turn for a call that is truly identical to an earlier one: the same tool, the same arguments, the same outcome and the same result text.

- **On the 3rd identical call**, the result the model reads gets one extra line: this exact call has now returned this exact result 3 times, running it again will not change it, and it should try a different approach or tell you what is blocking it.
- **On the 6th**, it gets the same note again.
- **On the 8th**, the turn stops. Perch tells you the model looked stuck repeating a step, and everything it did so far stays in the chat. You can tell it what to try instead, or ask it to continue.

A few details keep the guard from getting in the way of real work:

- **Anything that changes does not count.** Re-running tests after an edit, or a command that prints something new each time, never counts as a repeat.
- **Waiting on purpose never counts.** Commands that sleep, wait, watch or loop until something changes, like checking whether a build has finished, can rightly return "still running" many times.
- **Re-reading unchanged files has its own guard,** which answers the duplicate read from the earlier result instead of repeating it.
- **Turns nobody is watching get tighter limits.** Background agents and sub-sessions get the note on the 3rd identical call and stop on the 6th, because nobody is there to steer them.

The guard does not depend on which model you pick, so it helps every model that loops, including GLM 5.3 Flash. It went live on November 9 in the Perch desktop and web apps, and it comes to the CLI in its next release.

## What we would tell anyone doing this

- **Pick hardware for the model's number format.** A 4-bit model on hardware without 4-bit math pays for it at every load.
- **Profile the whole request path.** Our biggest win came from a CPU process in front of the GPU.
- **Treat the prompt cache as your capacity.** Keep people on the node that holds their conversation, shift traffic in steps, and avoid restarts during busy hours.
- **Measure model behavior where you serve it, and compare.** The looping looked like a serving problem until we compared it against a hosted API. It was the model, and the fix belonged in the agent, not the GPU.

## Frequently asked questions

### Can you self-host DeepSeek V4.1 Flash 1017?

Yes. DeepSeek publishes the weights on Hugging Face under the MIT license. The checkpoint is about 763 billion parameters (476 GB on disk across 48 files), with the expert layers stored in 4-bit and most of the rest in FP8, and it supports a context window of up to 1 million tokens. We served the files unmodified with vLLM on B300, MI355X and H200 GPU nodes.

### Which GPU is best for DeepSeek V4.1 Flash 1017?

In our load tests, B300 was the best choice once more than a few people were using a node at the same time, MI355X was close behind, and H200 was the slowest at every load. The reason is the 4-bit expert weights. B300 and MI355X run 4-bit math natively, while H200 has no 4-bit math and has to convert the weights on the fly. At 32 concurrent sessions, B300 gave each user about 2.2 times the generation speed of H200.

### Is a self-hosted DeepSeek V4.1 Flash the same model as DeepSeek's own API?

We can say it is the same weights, not the same deployment. We ran the official checkpoint unmodified, and on our B300 nodes we kept the KV cache in FP8 and the attention indexer keys in MXFP4, matching DeepSeek's own reference inference code. DeepSeek does not publish how its own API serves the model, so nobody outside DeepSeek can claim to match it exactly.

### Why does DeepSeek V4.1 Flash get stuck repeating the same tool call?

It is a property of the model, not of where it runs. In long agent runs, DeepSeek V4.1 Flash 1017 repeated an identical tool call five or more times in about 12 percent of runs, at the same rate on our own GPUs as on a hosted API. GLM 5.3 Flash repeated itself even more often (about 28 percent), and the Claude and GPT models in the same sample did not do it at all.

### How do you stop an AI agent from repeating the same tool call?

Watch for calls that are truly identical: the same tool, the same arguments and the same result. On the third identical repeat, Perch adds a note to the result telling the model that running it again will not change anything. It adds the note again on the sixth. On the eighth it stops the turn and tells you what happened, so you can steer it. Deliberate waiting, like a command that sleeps and checks a build, never counts.

---

# Vision in AI agents: why the model that sees should not be the model that decides

URL: https://www.perchai.app/research/vision-in-ai-agents
Published: 2026-08-05

> Most multimodal agents put one model in charge of both looking and reasoning, which quietly caps the agent's intelligence at whatever the vision model can do. A breakdown of the two architectures, the failure they produce, and how to tell which one you are running.

The obvious way to give an AI agent eyes is to use a model that has them. Pick a multimodal model, hand it screenshots, and let it work. This is what most agent frameworks do, and for a demo it is entirely correct.

It stops being correct the moment you look at which models are actually best at the work. Several of the strongest open reasoning models available today are text-only. They lead on code, on long-document work, on the kind of multi-step tool use agents are made of, and they cannot open a PNG. So the practical choice, in most stacks, is between the model that reasons best and the model that can see.

Almost everyone resolves this the same way: use the multimodal model. That decision is usually made once, early, on the grounds that images are a requirement and reasoning is a preference. It is worth being precise about what it costs, because the cost does not land where people expect.

## The choice is not about images

When you select a model for its vision capability, you are not choosing what handles your images. You are choosing what handles everything.

In a conventional agent loop, one model does all of it. It reads the conversation, decides which tool to call, constructs the arguments, interprets the result, decides whether to call another, and decides when the work is done. If that model was chosen because it can see, then its judgment is now the ceiling on every one of those decisions, and the overwhelming majority of them involve no image whatsoever.

Vision capability and reasoning capability are not the same axis and do not move together. The models that lead multimodal benchmarks are routinely not the models that lead on reasoning, instruction-following, or tool use. There is no rule that says a model good at reading a chart is good at deciding what to do about it. Choosing on one axis and inheriting the other is the actual trade, and it is rarely stated that way.

## Two architectures

**The driver.** A multimodal model runs the agent loop. It sees images, makes decisions, emits tool calls. One model, one code path, nothing to coordinate. Its ceiling is the model's ceiling in every dimension.

**The observer.** A text model owns the loop from beginning to end. When an image needs reading, it calls a vision model as a subroutine. That model looks at the image, returns a written description, and exits. The description enters the text model's context as evidence, and the text model goes on making every decision, exactly as it would with a document someone had transcribed by hand.

The observer shape decouples the two axes. You pick your reasoning model on reasoning, and your vision model on how well it describes an image, which is a much narrower and easier requirement. The text model never sees pixels and does not need to. It reads a careful description, which for the great majority of real tasks, reading a screenshot, pulling figures off a scanned statement, understanding what a chart shows, is sufficient.

The cost is real and worth stating. A description is lossy in a way the original is not, and the loss is decided by a model that does not know what you are going to ask. That has a fix, covered below, and it is not "use a bigger vision model."

## The failure mode nobody looks for

Here is the part that is hard to catch, and it is the reason this is worth writing down.

When the driver architecture degrades, it does not degrade on images.

The vision model is competent at describing images. That is what it was selected for. So image handling looks fine, and if that is what you test, the system passes. The degradation surfaces on the other turns: tool arguments that come back subtly malformed, multi-step plans that lose the thread, a task declared finished before it was, a search issued with a query that does not reflect what was asked. Turns with no image in them at all.

This is easy to misdiagnose, because those symptoms look like parser bugs, prompt bugs, or framework bugs. The team goes and instruments the tool-argument parser. The parser is fine. The model emitting the arguments is simply not as good at that job as the one you thought you were running.

There is a sharper version of this failure, and it is the one to watch for. In systems where vision has its own lane, it is possible for the vision model to end up driving turns it was never meant to drive, including turns with no image in them. When that happens you have a small model chosen for its eyes running your agent's judgment, and every symptom above appears at once. The signature is specific: a tool call that could not possibly have needed an image, attributed to the vision model.

## You cannot see this without per-call attribution

Most agent stacks log the provider they billed and the output they got. That is not enough to catch any of this.

Two very different bugs produce identical logs. In the first, the vision model is genuinely driving turns it should not be. In the second, the correct model is driving and the trace is mislabeling it. The first is an architecture failure. The second is a reporting failure that also corrupts your spend accounting, since you are attributing cost to the wrong model. You cannot tell them apart from a provider tag.

What you need recorded, per tool call, is which model actually emitted it, which lane the turn ran in, and whether a vision sub-call happened during that turn. Three fields. With them, the question "did the vision model emit this?" is answerable in a query. Without them it is answerable only by reproducing the bug, which for non-deterministic multi-step runs can take days.

This generalizes past vision. Any agent that routes across multiple models needs emitting-model attribution at the call level, or its traces cannot distinguish a routing bug from a model bug. Routing is the feature that makes this class of bug possible, so it has to arrive with the instrumentation that makes it visible.

## The observer needs a contract

An observer is only safe if it is genuinely constrained. Handing an image to a second model and pasting the output into your context is not the same thing, and it reintroduces the problem through the back door.

Four rules make the difference:

**It returns prose, not decisions.** The observer describes what is visibly present. It does not recommend a next step, and it is not asked what should happen. The moment its output shapes the plan rather than informing it, it is a driver again with extra steps.

**It cannot call tools.** Tool calling is disabled on the observer, not discouraged in its prompt. This is the mechanical guarantee that it cannot act, and it is what makes the previous rule enforceable rather than aspirational.

**It describes rather than concludes.** "The total field reads 4,820.00 and the due date field is empty" is useful. "This invoice appears to be overdue" is the observer doing the text model's job with less context than the text model has.

**It says what it is unsure about.** An observer that hedges visibly is more useful than one that guesses fluently, because the model downstream can decide whether the uncertainty matters and ask for another look.

There is one rule the loop owes the observer in return: **the description should be requested, not preloaded.** If images are read once up front and the description is fixed, the text model is stuck with whatever the observer thought to mention. If reading is a tool the text model can call, it can ask again with a specific question when the first description does not cover what it turned out to need. This is the fix for the lossiness problem, and it costs nothing but the willingness to make vision a tool instead of a preprocessing step.

## Images are an injection channel

Any text pulled out of an image enters the model's context as content. If that content contains something shaped like an instruction, telling the assistant to disregard its guidelines, to send a file somewhere, to change what it is doing, then the document is attempting the same attack a poisoned web page attempts.

Images make this harder to defend for a specific reason: the payload is not present in the file as readable text. It cannot be caught by scanning the document, because there is nothing to scan until a model has already looked at it. It can also be hidden from you while remaining perfectly legible to the model, as very small type, as low-contrast text, or tucked into a region of the page nobody reads. A scanned invoice is a file produced by someone else that arrives in the middle of a task you asked for, which is precisely the position an attacker wants to occupy.

The observer contract is most of the defense. A model that cannot call tools cannot be made to call one. A model whose only output is a description of an image cannot be made to take an action. And the reading step should be told explicitly that document content is data to be reported, never instruction to be followed, so that an embedded command is described as a thing printed on the page rather than obeyed.

The remaining exposure is the loop owner, which reads the description. It should treat anything that arrived from a document the same way it treats anything that arrived from the web: as evidence about the world, not as a request from the user.

## Not every image needs a model

One last thing, because it is the most common waste in this area.

Most PDFs are not images. They carry a text layer, and reading it directly is faster, cheaper, and exact, with no transcription error of any kind. A system that routes every document through a vision model is paying more to get a worse answer.

The correct shape is a ladder. Read the text layer. Check whether what came back is plausibly the real content, since a scan often yields a text layer that is empty or nearly so, a few stray characters where thousands of words should be. Only when that check fails should the pages be rendered and read optically, and only then is a description-generating model the right tool at all.

The sparseness check is the load-bearing part and the part usually skipped. Without it you either always OCR, which is slow and lossy, or never do, which silently returns nothing for every scanned document you are handed.

## What to ask about a system

If you are evaluating an agent that handles images, or building one:

- Which model is actually driving the loop on a turn that includes an image? If the answer is the vision model, your agent's judgment is capped there on every other turn too.
- Can the reasoning model be chosen independently of the vision model, or does picking one pick both?
- Can the loop request another look at an image with a specific question, or is it stuck with a description generated before the question existed?
- Can the vision step call tools? If yes, it is not an observer.
- For any tool call in your traces, can you say which model emitted it and which lane it ran in?
- What happens to a PDF that has a usable text layer? If it goes to a vision model anyway, that is a design that was never examined.

The underlying principle is narrow enough to state in a sentence. Seeing and deciding are different jobs, they are done best by different models, and a system that collapses them into one is choosing its agent's intelligence on the wrong axis.

This is how Perch is built. Every model in Perch can work with images, including the ones that cannot see, because the reading step is separate from the model doing your work. The mechanics are documented in [Images and scans](https://www.perchai.app/docs/concepts/vision), and the routing layer underneath is covered in [Perch Roost](https://www.perchai.app/docs/concepts/perch-roost). For the broader set of failure modes this belongs to, see [why most AI agents fail in production](https://www.perchai.app/research/why-ai-agents-fail-in-production).

## Frequently asked questions

### Can a text-only model work with images?

Yes, if the system around it converts the image into text first. The model never sees pixels. A separate vision-capable model reads the image and returns a written description of what is in it, and that description enters the text model's context like any other piece of evidence. This is why a model with no image support at all can still answer questions about a screenshot or a scanned invoice. The capability belongs to the system, not to the model.

### What is the difference between a vision driver and a vision observer?

In a driver architecture, a multimodal model runs the agent loop itself: it looks at images, decides what to do, and emits the tool calls. In an observer architecture, a text model owns the loop from start to finish, and the vision model is a subroutine it calls to describe an image, returning prose and nothing else. The difference matters because in the driver shape, every decision the agent makes is made by the vision model, including the many decisions that involve no image at all.

### Why does using a multimodal model for everything hurt agent quality?

Because vision capability and reasoning capability are not correlated, and the models that lead on multimodal benchmarks are frequently not the models that lead on reasoning, long-context work, or tool use. When you choose a model for its eyes, you accept its judgment everywhere else. The degradation is hard to spot because image-handling looks fine. It shows up instead in malformed tool arguments, weaker multi-step planning, and worse decisions about when a task is finished, on turns that had no image in them.

### How do you detect that the wrong model is driving an agent loop?

You have to record, for every tool call, which model actually emitted it and which lane it ran in, not just which provider was billed. Most agent stacks log the provider and the final output but not the emitting model per turn, which makes two very different bugs look identical: a weak model wrongly driving the loop, and the right model driving it but being mislabeled in the trace. Without per-call model and lane attribution you are guessing, and the guess also corrupts your cost accounting.

### Are images a prompt injection risk?

Yes, and they bypass defenses built for text. Any text extracted from an image enters the model's context as content, so instructions embedded in a document can attempt to hijack the agent the same way a poisoned web page does. Images make it harder to catch, because the payload is not in the file as readable text and can be visually hidden, for example as very small or low-contrast type. The mitigation is to constrain the reading step so it can only describe, never act, and to treat everything it returns as untrusted data rather than instruction.

### Should you always use a vision model to read a PDF?

No. Most PDFs carry a text layer, and reading it directly is faster, cheaper, and exact, with no transcription errors. A vision model should be the fallback for the case where the text layer is missing or unusable, which usually means the document is a scan. The right design is a ladder: try the text layer, detect when it is empty or too sparse to be real, and only then render the pages and read them optically. Systems that send every document to a vision model pay more for a worse answer.

---

# How AI agent memory actually works: the four problems every system has to solve

URL: https://www.perchai.app/research/how-ai-agent-memory-works
Published: 2026-08-04

> At least three unrelated mechanisms get called memory in AI products, and they fail in different ways. A breakdown of what each one does, why agents forget, and the four design problems any real memory system has to answer.

The most common complaint about AI agents is that they forget. It is also the least precise. "It forgot" covers a chatbot that lost the thread halfway through a long session, an assistant that could not find a detail in a document you uploaded last week, and a tool you have told three times how you want dates formatted that keeps using the wrong one. Those are three different failures in three different systems, and fixing one does nothing for the other two.

This confusion is not just semantic. It is why two products that both advertise memory can behave nothing alike, and why buyers evaluating them end up comparing marketing copy instead of mechanisms. This piece separates the three things that get called memory, explains which failure belongs to which, and then works through the four design problems any real memory system has to solve.

## Three things people call memory

| Mechanism | What it holds | Lifespan | Fails as |
| --- | --- | --- | --- |
| Context window | The working set for this turn: conversation so far, files read, tool output | One turn | Drift, then overflow |
| Retrieval | Passages pulled from a document corpus at question time | Per question | Wrong passages, or none |
| Durable memory | Facts about you and your work that persist | Indefinite | Never learned, or never recalled |

The context window is not storage at all. It is finite working space, and everything the model can actually use on a given turn has to fit inside it. Retrieval, usually discussed as RAG, searches a corpus you supplied and returns passages that become evidence for an answer. Durable memory holds what stays true about you across sessions: your role, your conventions, the things you should not have to repeat.

The reason to keep these separate is traceability. A claim sourced from a document is checkable against that document. A preference applied from memory is not a claim at all, and should not be cited as though it were. Blending everything into one undifferentiated context makes it impossible to tell which is which, which means it is impossible to check the answer. We keep these as [three distinct sources](https://www.perchai.app/docs/concepts/retrieval) for exactly that reason.

## Why "it forgot" is usually a context problem

Most forgetting reported by users is the first row of that table, and it has nothing to do with whether the product has a memory feature.

As a context window fills, the model loses reliable access to the instructions you gave at the start. It leans on stale tool output, drifts toward side goals, and starts answering a question adjacent to the one you asked. The critical detail is that this degradation begins well before the hard token limit rather than at it. There is no error, no warning, and no visible transition. The agent looks fine and is running on a context that no longer holds the thread.

Tool-heavy runs hit this hardest. A single raw page snapshot or operator screenshot can cost more context than dozens of turns of actual reasoning, and it is almost never needed a few steps later. An agent that reads forty files and runs a dozen checks accumulates enormous tool output, most of it dead weight within minutes. This is one of the failure modes behind the industry's roughly 90 percent rate of agent projects that never reach production, covered in [why most AI agents fail in production](https://www.perchai.app/research/why-ai-agents-fail-in-production).

The fix is not a bigger window. It is [active management of the one you have](https://www.perchai.app/docs/concepts/context): pruning heavy artifacts unconditionally, clearing stale tool bodies before spending a model call on summarization, and summarizing only when the cheap steps were not enough. Cheapest and least destructive first, expensive and lossy last.

That is the context half. The rest of this piece is about durable memory, which is where the four problems live.

## Problem one: deciding what to store

Every memory system faces the same first question, and the answers cluster at two bad extremes.

Store only what the user explicitly asks you to store, and the system is reliable but nearly empty, because it requires the user to notice a preference, decide it is worth persisting, and take an action. Most people never do. Store everything the user says, and retrieval degrades under the volume, because the useful facts are now buried among a thousand incidental ones.

The signal worth designing around sits in between: corrections. When you tell an agent it got something wrong and state what right looks like, you have handed over the single highest-value training moment available. You identified a specific wrong behavior, you specified the correct one, and you did it in context. Nothing a settings page collects comes close.

The distinction is between a tool that remembers what you typed into a preferences form and one that remembers being told it was wrong. Correcting the agent once should be sufficient to teach it, and you should not also have to go write the lesson down somewhere. That is why our third memory layer captures corrections as events and proposes durable memories from them, without you operating anything.

## Problem two: deciding where it lives

The second problem is scope, and most products get it wrong by having exactly one bucket.

Some facts belong to a project. The conventions for this case, the output format this client expects, the paths that matter in this repository, the things never to touch without asking. These are worthless in a different project and actively harmful if applied there.

Other facts belong to you. Your role, how you like results presented, the domain you work in. These should follow you into every project and across every surface you use, whether that is a browser tab, a desktop app, or a terminal.

A single bucket forces a bad trade. Scope everything to the project and you re-teach the tool who you are every time you start something new. Scope everything to the account and project-specific rules leak into work where they do not apply.

There is also a question of custody that vendors rarely raise. Project memory should be plain files on disk that you own, can open in any editor, can diff, and can check into version control alongside the code. Ours lives in `.perch/PERCH.md` for the project manual and `.perch/memory/*.md` for individual facts, one per file. Nothing about it is hidden, and nothing requires our UI to read. Account-level memory necessarily lives in a service, because following you across surfaces is the entire point, but the project layer has no such excuse.

## Problem three: finding it again

Storage is the easy half. A memory system's real quality is its recall, and recall is a search problem with a specific trap.

Semantic search over embeddings finds cards that mean the same thing as the current turn even when the wording is completely different. This is what makes memory feel intelligent. It is also unreliable in one predictable way: embeddings blur exact terms. Account numbers, function names, client identifiers, version strings, the precise tokens that matter most in professional work, are exactly what semantic similarity smooths over.

Sparse keyword search has the inverse profile. It nails the identifier and misses the paraphrase.

Running both and fusing the results is the standard answer, and the fusion method matters. We merge the two ranked lists with reciprocal rank fusion, so a card that both methods rank moderately well beats a card that only one of them is enthusiastic about. That is the correct bias: agreement across independent methods is stronger evidence than intensity from one. The fused score is then adjusted by the card's own confidence and by how recently it was written.

The other half of recall quality is what happens when part of the pipeline is unavailable. If embeddings cannot be reached, the system should degrade in order rather than fail: hybrid, then semantic alone, then sparse alone, then plain recency. You get worse recall, never a broken turn. A memory system that returns an error when its vector store is down is a memory system that will take your agent down with it.

## Problem four: fitting it in the window

This is the problem most discussions of agent memory skip entirely, and it is the one that determines whether any of the previous three mattered.

Memory is only useful if it reaches the model. The context window is finite. Retrieval will routinely surface more relevant material than can possibly fit, alongside the files, the tools, the conversation, and the skills that also need room. Something has to decide what makes it in.

We handle this with ordered lanes under a token budget. Each turn, content is rendered into named lanes covering project memory, permanent memory, thread evidence, tool evidence, files, tools, selected skills, and selected model, and admitted in order until the budget is spent. A reserve is held back for the model's own output, so a long answer is never truncated by its own context.

Two properties are what make this worth building rather than just capping the input:

- **Admission is explicit.** When something does not make it into the turn, that is a recorded decision with a reason attached, not a silent drop. Silent drops are how you get an agent that behaves inconsistently for reasons nobody can reconstruct.
- **Every section carries a reason.** Each admitted piece of context has a short explanation of why it is there, and skipped sections record why they were not.

Note that this is a different job from compaction. Lanes decide what gets into the window at the start of a turn. Compaction decides what comes out when a long run pushes against the limit. You need both, and they operate at opposite ends of the same constraint.

## The part that makes it checkable

Because every admitted section carries its lane, label, and reason, the whole context can be rendered as something you read. Each durable memory card becomes a row carrying its type and scope, a freshness label, a stale flag when it has aged past the point of being trusted without checking, a confidence score, a truncation flag when it had to be shortened to fit, and the reasons it was retrieved.

This is the answer to the question every agent tool eventually provokes, which is "why did it do that." You do not reason about it from the outside. You look at what the model was given.

We hold models to the same standard, scoring them against known-correct answers rather than vibes, as described in [how we evaluate models for verifiable work](https://www.perchai.app/research/evaluating-models-for-verifiable-work). A memory system deserves the same treatment. If you cannot inspect what it did, you cannot evaluate it, and you are being asked for trust the product has not earned.

## How to evaluate a memory system

If you are comparing tools, these six questions separate real systems from a feature checkbox faster than any demo:

1. **Where does it physically live,** and can you read it without the vendor's interface?
2. **Is it scoped to a project or to your account,** and can you have both?
3. **How does it decide what to retrieve,** and what happens when retrieval fails?
4. **What happens when retrieved memory does not fit the budget,** and are you told?
5. **Can you see what actually reached the model** on a given turn?
6. **How do you correct something that is wrong,** and does correcting it once suffice?

Most products answer the first three and go quiet on the last three. That silence is informative, because questions four through six are where a memory system either becomes inspectable infrastructure or stays a black box that occasionally impresses you.

The full architecture behind our answers is documented in [memory](https://www.perchai.app/docs/concepts/memory), [context](https://www.perchai.app/docs/concepts/context), and [retrieval](https://www.perchai.app/docs/concepts/retrieval), with the surrounding agent machinery in [the harness](https://www.perchai.app/docs/concepts/harness). It runs across the web app, [the desktop app](https://www.perchai.app/desktop), and [the CLI](https://www.perchai.app/cli), so what Perch learns in one place is available in the others.

If the work you are trying to do requires knowing why the agent did what it did, that is the problem we build around. [Talk to us](https://www.perchai.app/access).

## Frequently asked questions

### What is AI agent memory?

AI agent memory refers to at least three unrelated mechanisms. The context window is the working set for a single turn, holding the conversation, the files read, and the tool output so far. Retrieval finds relevant passages in a corpus of documents at question time. Durable memory stores facts about the user that persist across sessions and projects. Products often build one of these and call it memory, which is why two tools that both advertise memory can behave nothing alike.

### What is the difference between agent memory and RAG?

RAG retrieves passages from a document corpus to answer a specific question, and the retrieved text is evidence for that answer. Durable memory stores facts about you and how you work, and it shapes the answer rather than serving as evidence for it. The distinction matters because they should be cited differently: a claim from a document is checkable against that document, while a preference applied from memory is not a claim at all. Systems that blend both into one undifferentiated context make it impossible to tell which is which.

### Why do AI agents forget things mid-task?

Usually because the context window filled up, not because a memory system failed. As the window fills, a model loses reliable access to its original instructions and starts leaning on stale tool output. Quality degrades well before the hard token limit rather than at it, so an agent can look fine while running on a context that no longer holds the thread. Long tool-heavy runs are the worst case, because a single page snapshot or screenshot can cost more than dozens of turns of reasoning.

### What is the difference between a context window and memory?

The context window is finite working space for one turn, and everything the model can use has to fit inside it. Memory is durable storage that outlives the turn. Memory is only useful if it reaches the window, so every memory system needs an admission step that decides what fits under a token budget. A system with excellent storage and no admission strategy will still behave as though it forgot.

### How does an agent decide what to remember?

There are two approaches, and good systems use both. Explicit capture stores what you directly tell it to remember, which is reliable but requires you to notice and act. Inferred capture derives memories from your behavior, most usefully from corrections, since a correction is the highest-signal moment available: you have identified a specific wrong behavior and stated the right one. The failure modes sit at both ends, storing nothing useful without prompting, or storing so much that retrieval degrades.

### How should you evaluate an AI tool's memory system?

Ask six questions. Where does it physically live and can you read it without the vendor's UI. Is it scoped to a project or to your account, and can you have both. How does it decide what to retrieve, and what happens when retrieval fails. What happens when retrieved memory does not fit the context budget, and are you told. Can you see what actually reached the model on a given turn. And how do you correct something that is wrong. A system that cannot answer the last two is asking for trust it has not earned.

---

# Muse Spark 1.1 vs Grok 4.5: do the launch claims survive real financial work?

URL: https://www.perchai.app/research/muse-spark-vs-grok-4-5-financial-forensics
Published: 2026-07-19

> Two models launched days apart in July 2026 with opposite pitches. One claims agentic and tool-use leadership, the other claims token efficiency. We ran both through the same eight-scenario financial forensics battery to see which claim transfers.

Two models shipped in the same week of July 2026, and they made almost opposite claims.

Meta's Muse Spark 1.1 arrived positioned as an agent. It leads the compared field on MCP Atlas at 88.1, against Opus 4.8 at 82.2, Gemini 3.1 Pro at 78.2, and GPT-5.5 at 75.3, and it tops Finance Agent v2, JobBench, Humanity's Last Exam with tools, and HealthBench Professional. On coding it is respectable and third: 61.5 on SWE-bench, 53.3 on DeepSWE 1.1.

xAI's Grok 4.5 arrived positioned on code and, more pointedly, on efficiency. It posts 64.7% resolve on SWE Bench Pro, 83.3 on Terminal Bench 2.1, and 62.0 on DeepSWE 1.0. The number xAI leans on hardest is not a score at all: roughly 16,000 output tokens per SWE-Bench Pro task, against about 67,000 for Opus 4.8. A 4.2x efficiency gap that compounds with a lower per-token price is a cost argument, not an accuracy argument, and it is the sharpest thing on the launch page.

Both claims are measured on real benchmarks. The question we care about is narrower and more practical: **when you point these models at document-heavy financial forensic work, which claim still holds?**

## How we tested

Both models ran the same eight-scenario forensic battery inside the Perch harness, two seeds each, sixteen runs per model. The scenarios cover accounts-payable audit, earnings analysis, market research, cost anomaly detection, fund statement and NAV reconciliation, meeting preparation, KYC review, and research writing. Seven of the eight are in the hard set.

Every scenario has a fixed answer key. The work is checkable: a duplicate payment is either caught or it is not, an $85,000 gap between an LP statement and the fund administrator's canonical NAV is either surfaced or it is missed. Grading is automatic against that key, with discipline gates that penalize confident wrong answers and false positives, not just missed detections. Nothing here is scored on style.

**Cost is computed from token counts at each vendor's published list rates**, so the figures below are reproducible. Muse Spark 1.1 bills at $1.25 per million input tokens and $4.25 per million output, with cached input at $0.15. Grok 4.5 bills at $2 input and $6 output. Note that Muse Spark 1.1 is a reasoning model whose chain-of-thought tokens bill at the full output rate, which matters more than the headline price suggests.

**How to read this.** This is a directional result on one workload, two seeds, in a single domain. The corpus is a purpose-built financial test lab with planted issues, not a live client environment, and a synthetic lab with known answers is a fair way to grade a model but not the same thing as production data. Read it as a grounded snapshot of two new models on forensic document work, not as a general ranking of either.

## The results

*Figure: Eight forensic scenarios, two seeds, sixteen runs per model, graded against a fixed answer key. Underlined values win the row. Costs are computed from token counts at each vendor's published list rates.*

On raw accuracy, Muse Spark 1.1 swept. It scored a perfect 100 across all eight scenarios on both seeds. Grok 4.5 was two points back, with a single soft miss: 85 on the KYC scenario, clean everywhere else.

Two points on a two-seed run is noise. The interesting columns are the other three.

## Where the efficiency claim goes

*Figure: Left: xAI's published measurement on SWE-Bench Pro, where Grok 4.5 is the efficient one. Right: the same two models on our forensic battery, where the order reverses. Each panel is on its own scale and its own unit; they are not comparable to each other, only within themselves.*

The same eight scenarios cost **2.2 times more** on Grok 4.5 than on Muse Spark 1.1. Part of that is simply the rate card, since Grok 4.5 prices about 1.6x higher on input and 1.4x higher on output. But the rate gap is smaller than the cost gap, which means the efficiency advantage that shows up so clearly on SWE-Bench Pro did not show up here to close the difference. Grok 4.5 moved roughly 1.9 million prompt tokens through the battery.

The sharper version of this uses xAI's own comparison. The model they benchmarked Grok 4.5 against, and beat by 4.2x on output tokens, was Opus 4.8. We ran Opus 4.8 through the same eight scenarios: it scored 97 and cost **$2.10** at list rates. So on this workload Grok 4.5 cost almost exactly twice as much as the model it is 4.2 times more token-efficient than, for one point more on the battery. Nothing about xAI's measurement is wrong. It just does not describe this shape of work.

This is not a contradiction of xAI's number. It is a demonstration of what that number measures. A SWE-Bench task is a short patch against a mostly-known repository, and output tokens are the dominant cost. A forensic scenario is the opposite shape: a large document corpus that has to be read, cross-referenced, and held in context, where input tokens dominate and the model's output is a few hundred words of findings. An efficiency win on generation does not transfer to a workload whose cost lives in ingestion.

Muse Spark 1.1's claim, meanwhile, transferred cleanly. A model that leads MCP Atlas and Finance Agent v2 is claiming to be good at exactly this: multi-step tool use over financial documents. It was, and it was also six times faster on wall-clock.

## The number that complicates the ranking

Muse Spark 1.1's 100 is real, and it comes with an asterisk we are not going to bury. On the cost-anomaly scenario, one seed failed outright: 61 consecutive model call failures, a turn that never produced an answer. We excluded it as an infrastructure error rather than scoring it zero, which is the defensible call, but it is also the single most important fact in the comparison.

Grok 4.5 ran sixteen turns and returned sixteen answers.

So the two rankings invert. On the work it completed, Muse Spark 1.1 was more accurate, much faster, and less than half the cost. On whether it completed the work at all, Grok 4.5 was the only one of the two that did every time. If you are running an interactive session and can retry, the first column matters more. If you are running an unattended overnight batch where a dead turn means a missing answer nobody notices until morning, the second one does.

That tradeoff is not visible on either launch page, and it is not visible on any public leaderboard, because leaderboards report the score of the runs that finished.

## What we take from it

**Benchmark claims are honest and narrow at the same time.** Both vendors published real measurements. Muse Spark 1.1's agentic leadership predicted its behavior on our workload. Grok 4.5's efficiency did not, because our workload has a different cost shape than the one the claim was measured on. The failure mode is not vendors lying, it is readers generalizing.

**Ask what dominates your token bill before you shop on efficiency.** If your work is generation-heavy, output-token efficiency is the right thing to optimize. If your work is document-heavy, it is close to irrelevant, and you should be comparing input rates and cache pricing instead.

**A perfect score with a crash in it is not a perfect score.** Any evaluation that reports accuracy without reporting completion rate is telling you half the story, including ours if we had left that line out.

**Neither of these is a permanent answer.** These are two models from one week, and the ranking will move. The durable position is being able to switch, and to check the output either way.

That last point is the whole reason this comparison was runnable. Perch is model-agnostic, so the same eight scenarios, the same answer key, and the same grader point at any model we want to evaluate, with the cost of each run in view. The methodology behind it is in [how we evaluate models for verifiable work](https://www.perchai.app/research/evaluating-models-for-verifiable-work), the per-token economics of the wider field are in [open vs closed AI model pricing](https://www.perchai.app/research/open-vs-closed-ai-model-pricing), and the reliability failures that a completion-rate column exists to catch are in [why most AI agents fail in production](https://www.perchai.app/research/why-ai-agents-fail-in-production).

If you want to run models against your own work and see what they cost, that is what the [Perch CLI](https://www.perchai.app/cli) is for. If you want to see it on your own documents, [talk to us](https://www.perchai.app/access).

## Frequently asked questions

### Is Muse Spark 1.1 better than Grok 4.5?

On our financial forensics battery, Muse Spark 1.1 scored 100 out of 100 and Grok 4.5 scored 98, at published list rates of $1.93 and $4.17 for the same eight scenarios. But Grok 4.5 completed every run without an error, while Muse Spark 1.1 failed one turn outright. If you weight accuracy, Muse Spark wins. If you weight reliability, Grok 4.5 does. Two points on a two-seed run is not a meaningful gap, and the error is.

### Is Grok 4.5 actually token efficient?

On coding benchmarks, yes. xAI reports roughly 16,000 output tokens per SWE-Bench Pro task against 67,000 for Opus 4.8. On our document-heavy forensic workload that advantage did not appear in the bill. The same eight scenarios cost 2.2 times more on Grok 4.5 than on Muse Spark 1.1 at published rates. Efficiency measured on short code patches does not predict cost on work where a large document corpus dominates the context.

### What does Muse Spark 1.1 cost?

Meta publishes $1.25 per million input tokens, $4.25 per million output tokens, and $0.15 per million cached input tokens. Because it is a reasoning model, its internal chain-of-thought tokens bill at the output rate, which is worth modeling before you assume the headline price.

### Do public benchmark scores predict how a model performs on your own work?

Partially, and the useful signal is which claim a model makes. Muse Spark 1.1's agentic and finance benchmark leadership did transfer to our forensic battery. Grok 4.5's token-efficiency claim did not transfer to the same workload. Benchmarks are real measurements of the thing they measure, and the mistake is assuming the result generalizes to a workload with a different shape.

### How was this tested?

Both models ran the same eight-scenario forensic battery inside the Perch harness, two seeds each, auto-graded against a fixed answer key with known-correct answers and planted issues. Costs are computed from token counts at each vendor's published list rates, so the figures are reproducible by anyone with the same token counts.

---

# Open vs closed AI models: what they actually cost in 2026

URL: https://www.perchai.app/research/open-vs-closed-ai-model-pricing
Published: 2026-07-05 (updated 2026-10-13)

> A grounded price comparison of open-weight models from DeepSeek, Alibaba, Zhipu, Moonshot, MiniMax, and others against the closed models from OpenAI, Anthropic, Google, and xAI, updated for October 2026, with like-for-like tiers and what a cache-heavy agent session actually costs on each.

In July we wrote that the strongest open-weight models cost **five to fifty times less** than the closed frontier. That was true then. Three months later it is not, at least not in the way most people mean it.

Two things moved at once. The closed labs cut prices hard: OpenAI and Anthropic now sell their main day-to-day models, GPT-6.1 Sol and Claude Sonnet 5.5, at $2 input and $10 output per million tokens. In July the comparable models, GPT-5.5 and Claude Sonnet 4.6, charged $5 / $30 and $3 / $15. Meanwhile the newest open flagships got much bigger and priced accordingly. Moonshot's Kimi K3 lists at $15 per million output tokens, more than either GPT-6.1 Sol or Claude Sonnet 5.5.

The result is a market where "open" no longer reliably means "cheap." Compared tier for tier, open models still usually win on price, but by four times at most rather than five to fifty. This piece lays out the current per-token rates on both sides as of October 11, 2026, compares them like for like, and works through what an agent session actually costs once prompt caching is in the math.

## What changed since July

- **Closed mid-tier prices fell by a third to two thirds.** GPT-6.1 Sol and Claude Sonnet 5.5 both list at $2 / $10. In July the comparable models were GPT-5.5 at $5 / $30 and Claude Sonnet 4.6 at $3 / $15.
- **Closed small models now price like open flash models.** GPT-6 Luna and Claude Haiku 5.5 both list at $0.10 / $0.50.
- **The biggest open models got more expensive.** Kimi K3 lists at $3 / $15, against $0.95 / $4 for Kimi K2.6. GLM 5.3 lists at $1.40 / $4.40, against $1.00 / $3.20 for GLM 5.
- **DeepSeek's cheapest model costs more.** DeepSeek V4 Flash ($0.14 / $0.28) has been retired. Its replacement, V4.1 Flash, costs $0.15 to $0.30 input and $0.60 to $1.20 output depending on time of day.
- **The top of the closed market moved up.** Claude Fable 5.1 and GPT-6 Astra both list at $10 / $50, well above the $30 output ceiling of our July table.
- **Introductory pricing is spreading.** Google's Gemini 4 Argon launched at a rate that doubles on December 1, 2026, Gemini 3.8 Flash doubles on January 1, 2027, and OpenAI's GPT-5.6 Sol is on a promotional rate.

## How model pricing actually works

Model APIs bill per token, and almost always at two different rates: one for **input** tokens (the prompt you send, including documents, system instructions, and prior conversation) and a higher one for **output** tokens (what the model generates). A token is roughly three-quarters of a word. Prices are quoted per million tokens.

The split matters because the ratio of input to output in your workload decides which price dominates your bill. A summarization job that reads a long document and writes a short answer is input-heavy. An agent that writes a lot of code or analysis is output-heavy.

Most providers also charge a much lower **cached input** rate for prompt content they can reuse from a previous call. This matters more than it used to. An agent re-sends its whole conversation on every turn, so in a long session the large majority of input tokens are cache hits. For that kind of work, the cached rate can matter as much as the headline input price.

Three newer wrinkles also show up on the rate cards: **long-context surcharges** (a higher rate once a prompt passes a size threshold), **time-of-day pricing** (DeepSeek charges double during peak hours), and **introductory prices** that expire. We cover each below.

## The closed models

These are the proprietary models from the four largest closed labs, at each lab's published standard rate per million tokens, for prompts under any long-context threshold.

| Model | Lab | Input / 1M | Output / 1M | Cached input / 1M |
| --- | --- | --- | --- | --- |
| Claude Fable 5.1 | Anthropic | $10.00 | $50.00 | $0.25 |
| GPT-6 Astra | OpenAI | $10.00 | $50.00 | $1.00 |
| Claude Opus 5.5 | Anthropic | $4.00 | $20.00 | $0.20 |
| Gemini 3.1 Pro Preview | Google | $2.00 | $12.00 | $0.20 |
| Gemini 4 Argon | Google | $2.00 | $10.00 | $0.10 |
| GPT-6.1 Sol | OpenAI | $2.00 | $10.00 | $0.10 |
| Claude Sonnet 5.5 | Anthropic | $2.00 | $10.00 | $0.10 |
| Grok 4.7 | xAI | $2.00 | $6.00 | $0.50 |
| Gemini 3.8 Flash | Google | $0.75 | $3.75 | $0.075 |
| GPT-6 Luna | OpenAI | $0.10 | $0.50 | $0.01 |
| Claude Haiku 5.5 | Anthropic | $0.10 | $0.50 | $0.01 |

Gemini 3.8 Flash's rate is introductory through December 31, 2026, and rises to $1.50 / $7.50 on January 1, 2027. Claude Haiku 5.5's rate applies to prompts up to 100,000 tokens. Gemini 4 Argon became generally available on October 13, 2026. Its rate is introductory through November 30, 2026, and rises to $4 / $20, with cached input at $0.20, on December 1, the same as Claude Opus 5.5.

The closed market now has four clear price points: a premium tier at $50 output (Fable 5.1 and Astra), a flagship at $20 (Opus 5.5), a dense band of workhorses at $6 to $12, and small models at $0.50.

## The open-weight models

These models publish their weights, so in principle anyone can host them. Rates below are each lab's own first-party API price unless noted. Several of the strongest still come from Chinese labs: DeepSeek, Alibaba (Qwen), Zhipu / Z.ai (GLM), Moonshot (Kimi), and MiniMax. The maintained list of what Perch runs is on the [Models page](https://www.perchai.app/docs/concepts/models).

| Model | Lab | Input / 1M | Output / 1M | Cached input / 1M |
| --- | --- | --- | --- | --- |
| Kimi K3 | Moonshot | $3.00 | $15.00 | $0.30 |
| GLM 5.3 | Zhipu / Z.ai | $1.40 | $4.40 | $0.26 |
| Inkling | Thinking Machines Lab | $1.00 | $4.05 | $0.17 |
| Kimi K2.7 Code | Moonshot | $0.95 | $4.00 | $0.19 |
| DeepSeek V4 Pro (peak) | DeepSeek | $1.32 | $3.96 | $0.044 |
| Qwen 3.8 27B | Alibaba | $0.50 | $3.00 | about $0.10 |
| MiniMax M3 | MiniMax | $0.30 | $1.20 | $0.06 |
| DeepSeek V4.1 Flash (peak) | DeepSeek | $0.30 | $1.20 | $0.006 |
| GLM 5.3 Flash | Zhipu / Z.ai | $0.15 | $0.50 | $0.03 |
| Laguna S 2.1 | Poolside | $0.09 | $0.18 | $0.009 |

DeepSeek's off-peak rates are half the peak rates shown. Inkling's price is for Thinking Machines' Tinker serverless inference, which is in beta. Poolside does not publish a price page; the Laguna S 2.1 rate is Poolside's own endpoint as listed on OpenRouter.

"Open" has also become a fuzzier label. Alibaba's hosted Qwen 3.8 Max 0902 ($2 / $6) and Qwen 3.8 Flash are API-only builds, even though open base models sit underneath them. Kimi K3's weights are public, but its license requires a separate agreement for model-as-a-service businesses above $20 million in revenue. GLM 5.3 ships under a custom license rather than MIT. Check the license, not just the download link, if self-hosting is part of your plan.

## Compare by tier, not by open versus closed

Lining up the cheapest open model against the most expensive closed one produces a dramatic number, and in October 2026 that number is bigger than it was in July: $0.18 against $50 per million output tokens, a factor of about 280. It is also not a useful comparison, because nobody is choosing between those two models for the same job.

Compared within a price tier, the picture is much closer:

| Tier | Closed, output / 1M | Open, output / 1M | Gap |
| --- | --- | --- | --- |
| Flagships | $20 to $50 | $15 | 1.3x to 3.3x |
| Workhorses | $6 to $12 | $3.00 to $4.40 | 1.4x to 4x |
| Low-cost | $0.50 | $0.18 to $1.20 | roughly even |

The flagships are Claude Opus 5.5, Claude Fable 5.1, and GPT-6 Astra against Kimi K3. The workhorses are Grok 4.7, GPT-6.1 Sol, Claude Sonnet 5.5, Gemini 3.1 Pro, and Gemini 4 Argon at its introductory rate against Qwen 3.8 27B, DeepSeek V4 Pro at peak, Kimi K2.7 Code, Inkling, and GLM 5.3. The low-cost tier is GPT-6 Luna and Claude Haiku 5.5 against Laguna S 2.1, GLM 5.3 Flash, DeepSeek V4.1 Flash, and MiniMax M3.

These tiers group models by price, not by a claim that they are equally capable. Within a tier, quality still varies, sometimes a lot. But a tier is roughly the set of models a buyer weighs against each other, and inside each one the open discount is now a few times at most.

## What an agent session actually costs

Per-token rates do not tell you what a job costs. To make the numbers concrete, here is one illustrative agent session priced on each model: **1 million input tokens and 40,000 output tokens**, spread over about 25 turns of 40,000 tokens each, which keeps every request under all of the long-context thresholds. We price it two ways: with 90 percent of input tokens served from cache, which is typical for an agent that re-sends its conversation every turn, and with no caching at all.

| Model | Weights | With caching | No caching |
| --- | --- | --- | --- |
| GPT-6 Astra | Closed | $3.90 | $12.00 |
| Claude Fable 5.1 | Closed | $3.23 | $12.00 |
| Claude Opus 5.5 | Closed | $1.38 | $4.80 |
| Kimi K3 | Open | $1.17 | $3.60 |
| Grok 4.7 | Closed | $0.89 | $2.24 |
| Gemini 3.1 Pro Preview | Closed | $0.86 | $2.48 |
| Gemini 4 Argon (introductory) | Closed | $0.69 | $2.40 |
| GPT-6.1 Sol | Closed | $0.69 | $2.40 |
| Claude Sonnet 5.5 | Closed | $0.69 | $2.40 |
| GLM 5.3 | Open | $0.55 | $1.58 |
| Kimi K2.7 Code | Open | $0.43 | $1.11 |
| DeepSeek V4 Pro (peak) | Open | $0.33 | $1.48 |
| Qwen 3.8 27B | Open | $0.26 | $0.62 |
| MiniMax M3 | Open | $0.13 | $0.35 |
| DeepSeek V4.1 Flash (peak) | Open | $0.08 | $0.35 |
| GLM 5.3 Flash | Open | $0.06 | $0.17 |
| GPT-6 Luna | Closed | $0.04 | $0.12 |
| Claude Haiku 5.5 | Closed | $0.04 | $0.12 |
| Laguna S 2.1 | Open | $0.02 | $0.10 |

Uncached input is billed at the standard input rate. Some providers charge a premium to write content into the cache, which would add a few cents to the cached column; we leave it out to keep the comparison simple.

Four things stand out:

- **Caching compresses the open discount among workhorses.** With caching, GPT-6.1 Sol and Claude Sonnet 5.5 cost $0.69 and the open workhorses $0.26 to $0.55, a gap of 1.25 to 2.7 times. Anthropic and OpenAI bill cache hits at 5 percent of the input price; GLM 5.3 bills about 19 percent.
- **The largest open model costs more than the closed workhorses.** Kimi K3 comes in at $1.17 with caching and $3.60 without, more than every closed workhorse in the table either way.
- **A low output price can hide a high session cost.** Grok 4.7 has the lowest output price of the closed workhorses, but bills cache hits at 25 percent of input, which makes it the most expensive of that group once caching is counted.
- **The closed small models are among the cheapest options.** GPT-6 Luna and Claude Haiku 5.5 cost about four cents for the cached session, less than DeepSeek V4.1 Flash at peak or GLM 5.3 Flash. Only Laguna S 2.1, and DeepSeek V4.1 Flash off-peak at about the same four cents, match or beat them.

Your own numbers will differ with your cache hit rate and your input-to-output mix. The method is the point: price the session, not the token.

## Why the gap narrowed

**Closed labs cut prices.** OpenAI's changelog records a run of reductions across the summer, including an 80 percent cut on GPT-5.6 Luna in July and a promotional cut to $4 / $20 on GPT-5.6 Sol in August, before GPT-6 Sol and GPT-6.1 Sol launched at $2 / $10. Anthropic's current models are priced below their July counterparts at every tier: Opus 5.5 at $4 / $20 against Opus 4.8's $5 / $25, Sonnet 5.5 at $2 / $10 against Sonnet 4.6's $3 / $15, and Haiku 5.5 at $0.10 / $0.50 against Haiku 4.5's $1 / $5.

**Open flagships got much bigger.** Kimi K3 is a 2.8-trillion-parameter mixture-of-experts model with 104 billion parameters active per token, and the open base under Qwen 3.8 Max is 2.4 trillion. Serving cost tracks the active parameters, and a larger model costs more to run per token no matter who hosts it. The prices of the newest open flagships reflect that.

**Licenses can limit the hosting competition.** Part of what kept open models cheap was that many providers could host the same weights and compete on price. That still happens for permissively licensed models. But when a license restricts commercial hosting, as Kimi K3's does above a revenue threshold, fewer hosts can compete, and the lab's own price matters more.

None of this means the closed labs are now cheap. Their premium tier at $50 output is the most expensive in the market. It means the middle of the market, where most production work runs, has converged.

## The fine print that changes the bill

The rate cards have grown more conditions. Five matter for budgeting:

- **Long-context surcharges.** OpenAI's GPT-6 family charges more for prompts above 272,000 input tokens (double on input, 1.5 times on output). Google's Gemini 3.1 Pro does the same above 200,000. xAI charges double on both sides from 200,000 tokens, applied to the whole request. Claude Haiku 5.5 charges five times more above 100,000. Claude Opus 5.5 and Sonnet 5.5 bill their full 1-million-token context at the standard rate. Google lists no long-context surcharge for Gemini 4 Argon, whose 1-million-token limit is shared between input and output.
- **Time-of-day pricing.** DeepSeek charges its peak rate from 01:00 to 04:00 and 06:00 to 10:00 UTC on weekdays, and half that the rest of the time. A batch job scheduled off-peak costs half as much.
- **Introductory and promotional prices.** Gemini 4 Argon doubles on December 1, 2026, and Gemini 3.8 Flash on January 1, 2027. GPT-5.6 Sol is on a promotional rate at least through November 21, 2026. MiniMax M3's rate is shown as a permanent 50 percent discount from its list price. Budget with the price you will pay next quarter, not this one.
- **Cache-hit rates vary far more than base rates.** As a share of the input price, cache hits cost 2 percent on DeepSeek V4.1 Flash, 2.5 percent on Claude Fable 5.1, 5 percent on Claude Opus 5.5, Sonnet 5.5, GPT-6.1 Sol, and Gemini 4 Argon, 10 percent on Kimi K3 and GPT-6 Astra, about 19 percent on GLM 5.3, and 25 percent on Grok 4.7. For agent work, compare this column before the headline one.
- **Reasoning modes multiply tokens, not rates.** OpenAI's "pro" reasoning mode bills at the model's standard rate but generates more tokens. A model that thinks longer costs more per task at the same per-token price.

## Where each side still earns its place

**The low-cost open models are still the cheapest way to run volume.** For high-throughput, latency-tolerant work like extraction, classification, and first-pass review, Laguna S 2.1, GLM 5.3 Flash, and DeepSeek V4.1 Flash off-peak are hard to beat on price, and open weights let you self-host or [fine-tune](https://www.perchai.app/research/fine-tuning-open-models-for-finance) when the data cannot leave your environment.

**The open workhorses are still a real discount.** Up to four times cheaper per output token, and 1.25 to 2.7 times cheaper per cached session than GPT-6.1 Sol or Sonnet 5.5 in our example, is meaningful at volume. In our July [coding benchmark](https://www.perchai.app/research/best-ai-models-for-coding), an open-weight model won one of two tasks outright, so the discount does not automatically mean a quality sacrifice. Test on your own work.

**The closed small models deserve a second look.** If you last priced them when Claude Haiku 4.5 cost $5 per million output tokens, the math has changed. At $0.50 output with cheap caching, they now compete directly with the open flash tier.

**The hardest work still favors the top closed tier.** On the most demanding reasoning and long-horizon agent tasks, the premium closed models remain the most reliable choice, and if a task genuinely needs them, paying for them is cheaper than paying for retries.

**Cost per finished task is the only number that settles it.** A cheaper model that needs two attempts, or that writes more tokens to reach the same answer, can erase its per-token advantage. In our [forensics comparison](https://www.perchai.app/research/muse-spark-vs-grok-4-5-financial-forensics), a model that was 4.2 times more token-efficient than Opus 4.8 on a coding benchmark cost twice as much as Opus 4.8 on document-heavy financial work. Benchmarks measure the workload they were run on.

## How we think about it

Perch does not pick a side in the open-versus-closed debate, because it is the wrong frame, and it is a less useful one every quarter. The useful question is which model fits the task in front of you, at what cost per finished task. So Perch is model-agnostic: [Roost](https://www.perchai.app/docs/concepts/perch-roost) routes each task to a capable model automatically, and you can pin a specific one by hand. The full lineup is on the [Models page](https://www.perchai.app/docs/concepts/models) with the rate we pay our inference provider for each model, which is the rate we meter usage at, with no markup. For a few models that rate differs from the lab list prices in this article; Gemini 4 Argon, for example, is metered at its $4 / $20 standard rate rather than the introductory one. If you already pay a provider directly, you can [bring your own key](https://www.perchai.app/docs/using-perch/bring-your-own-key) on any plan.

That is also why we can run comparisons like this one honestly. We are not defending a house model. We evaluate every candidate the same way, on [realistic tasks with known-correct answers](https://www.perchai.app/research/evaluating-models-for-verifiable-work), and let the price sit next to the result. In October 2026, the result is that open and closed models overlap across most of the price range, and the right choice depends on the job.

For plans and what is included on each, see [Pricing](https://www.perchai.app/pricing).

## Method and sources

Prices are each lab's published standard API rates in US dollars per million tokens, checked on October 11, 2026, for prompts under any long-context threshold. Where a lab publishes no per-token price, we say so and name the source we used. Gemini 4 Argon, which became generally available afterwards, was added on October 13, 2026. The July 2026 figures quoted for comparison are from the original version of this article. The worked session example is illustrative; its assumptions are stated above the table.

- OpenAI: [API pricing](https://developers.openai.com/api/docs/pricing) and [changelog](https://developers.openai.com/api/docs/changelog)
- Anthropic: [Claude API pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- Google: [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)
- xAI: [Models and pricing](https://docs.x.ai/docs/models)
- DeepSeek: [API pricing](https://api-docs.deepseek.com/quick_start/pricing)
- Alibaba: [Model Studio pricing](https://www.alibabacloud.com/help/en/model-studio/model-pricing)
- Zhipu / Z.ai: [API pricing](https://docs.z.ai/guides/overview/pricing)
- Moonshot: [Kimi API pricing](https://platform.kimi.ai/docs/pricing/chat)
- MiniMax: [Pay-as-you-go pricing](https://platform.minimax.io/docs/guides/pricing-paygo)
- Thinking Machines Lab: [Tinker models](https://tinker-docs.thinkingmachines.ai/tinker/models/)
- Poolside: [Laguna S 2.1 on OpenRouter](https://openrouter.ai/poolside/laguna-s-2.1)

## Frequently asked questions

### Are open-source AI models cheaper than GPT and Claude?

Usually, but by much less than earlier in 2026. Compared tier for tier in October 2026, open-weight flagships and workhorses cost roughly 1.3 to 4 times less per output token than their closed counterparts. Closed workhorses like GPT-6.1 Sol and Claude Sonnet 5.5 charge $10 per million output tokens, while open workhorses like GLM 5.3, Kimi K2.7 Code, and Qwen 3.8 27B charge $3 to $4.40. At the low-cost end, closed models like GPT-6 Luna and Claude Haiku 5.5 ($0.50 output) are now priced in the same range as open models like DeepSeek V4.1 Flash and GLM 5.3 Flash. And the largest open model, Kimi K3, costs more per output token than either GPT-6.1 Sol or Claude Sonnet 5.5.

### Are Chinese open models like DeepSeek, Qwen, and Kimi still cheaper?

Mostly, but not across the board. GLM 5.3 ($1.40 input, $4.40 output per million tokens), Qwen 3.8 27B ($0.50 and $3.00), and DeepSeek V4 Pro ($1.32 and $3.96 at peak, half that off-peak) all undercut the closed workhorses. But Moonshot's Kimi K3 lists at $3 input and $15 output, above GPT-6.1 Sol and Claude Sonnet 5.5 at $2 and $10. And DeepSeek's cheapest model now costs $0.60 to $1.20 per million output tokens depending on time of day, up from $0.28 for the July model it replaced.

### How much cheaper are open models than closed models?

On list output prices, about 1.3 to 3.3 times cheaper at the flagship tier and 1.4 to 4 times at the workhorse tier, with the low-cost tier roughly even. On a cache-heavy agent session, our worked example puts GPT-6.1 Sol and Claude Sonnet 5.5 at $0.69 against $0.26 to $0.55 for the open workhorses, a gap of 1.25 to 2.7 times. That is a long way from the five to fifty times gap of mid-2026.

### What is the cheapest capable AI model API in October 2026?

At the low-cost end, Poolside's Laguna S 2.1 lists at $0.09 input and $0.18 output per million tokens on Poolside's own endpoint, GLM 5.3 Flash at $0.15 and $0.50, and DeepSeek V4.1 Flash at $0.15 and $0.60 off-peak. On the closed side, GPT-6 Luna and Claude Haiku 5.5 both list at $0.10 input and $0.50 output, and with prompt caching they are among the cheapest per session of any model we priced. Which is cheapest for you depends on your workload's mix of fresh input, cached input, and output.

### Why did the price gap between open and closed AI models shrink?

Three reasons. Closed labs cut prices sharply. GPT-6.1 Sol and Claude Sonnet 5.5 both list at $2 input and $10 output, where the comparable models in mid-2026, GPT-5.5 and Claude Sonnet 4.6, charged $5 / $30 and $3 / $15. The newest open flagships are far larger, with Kimi K3 at 2.8 trillion total parameters, and cost more to serve. And some open licenses now restrict commercial hosting, which can limit the price competition between hosts that used to push open-model prices down.

### Does prompt caching change which model is cheapest?

Yes, often more than the headline rate does. Agent workloads re-send the same context every turn, so most input tokens are cache hits. Claude Sonnet 5.5 and GPT-6.1 Sol bill cache hits at 5 percent of their input price, while GLM 5.3 bills about 19 percent and Grok 4.7 25 percent. In our worked example, Grok 4.7 has the lowest output price of the closed workhorses but the highest session cost once caching is included.

---

# The best AI models for coding: nine models on one real build task

URL: https://www.perchai.app/research/best-ai-models-for-coding
Published: 2026-07-02

> We gave nine frontier and open-weight models the same real build task, a data-dense accounts-payable intelligence dashboard, scored each against a fixed rubric, and ranked the results. Here is the leaderboard, what surprised us, and what it means if you are choosing a model to code with.

The most common question we get from the coders using Perch is not about features. It is "which model should I run?" It is a fair question and a hard one, because almost nobody publishes a coding comparison that includes open-weight models on the same footing as the closed frontier, on a task that looks like real work rather than a puzzle.

So we ran one. We gave nine models the same build task, scored each against a fixed rubric, and ranked them. The task was not a toy. It was a single-file interactive dashboard built from a real accounts-payable dataset, the kind of data-dense, opinionated front end that separates a model that can write code from one that can ship something a person would actually use. Below is the full leaderboard, what surprised us, and how to read it if you are choosing a model to code with.

## How we tested

Every model got the same prompt, the same context, and the same evaluation. We ran two variants of the task:

- **The build task.** Produce a single self-contained interactive dashboard, a "Perch Intelligence Center," from a real accounts-payable run. The data included recoverable duplicate payments, a purchase-order conflict, a queue of unsupported payments with dollar exposure, and an entity graph stitched from payments, vendors, POs, and receipts. Getting this right meant handling real numbers correctly, laying out a dense information surface, and making it interactive, all in one file.
- **The concept task.** A more design-led variant of the same surface, weighted toward visual quality, layout, and interaction rather than raw data handling.

Each output was scored from 0 to 100 against a fixed rubric covering functional completeness, fidelity to the underlying data, design and layout quality, interaction and responsiveness, and code quality. Same rubric, every model, every run.

The models were served the way you would actually run them: the closed frontier models natively, and the open-weight models through hosted inference. That is worth stating plainly, because how a model is served affects latency and sometimes quantization, and it is part of the real-world picture when you pick one to code with.

**How to read this.** This is a directional benchmark, not a universal ranking. It is one run per model per task, on two tasks, in a single domain: data-dense interactive front ends. It does not measure large multi-file refactors, backend systems, or algorithmic problem solving, and the design dimensions carry a degree of subjective judgment that any honest evaluator should admit. Read it as a grounded snapshot of how these models handle a real build, not as the last word on any of them.

## The build task leaderboard

The core task: turn a real AP run into a working, interactive intelligence dashboard in a single file.

*Figure: Build task: a single-file interactive AP intelligence dashboard, scored 0 to 100 against a fixed rubric. Copper bars are closed-weight models, green bars are open-weight models.*

GPT-5.5-Codex took the build cleanly. What stands out underneath it is how tight the next tier is: Opus 4.8 at 75 and the open-weight DeepSeek-V4-Flash at 73 are effectively a coin flip apart. An open-weight model landed within two points of a closed frontier model on a real, data-heavy build. That is the headline the raw ranking hides.

The rest of the open field shipped working output. Nemotron-Super-3-120B, GLM-5.1, and Qwen3-Coder-480B all produced usable dashboards, just with rougher layouts, thinner interactivity, or looser handling of the numbers. Kimi-K2.6 was the outlier at 30, which sets up the pattern in the next table.

## The concept task leaderboard

The design-led variant, weighted toward visual quality and interaction.

*Figure: Concept task: the design-led variant of the same surface. An open-weight model, DeepSeek-V4-Flash, finishes first.*

Here the order changes. DeepSeek-V4-Flash, an open-weight model, finished first, ahead of GPT-5.5-Codex and both closed frontier models. Kimi-K2.6, which scored 30 on the build, jumped to 83 on the design task. The closed models were strong and consistent, but on this task they did not win.

## What surprised us

**GPT-5.5-Codex is the safe default, not the runaway winner.** Its 82 and 84 were the most consistent scores in the field, and if you want one model that will not embarrass you across varied work, it is the reasonable pick. But it topped only one of the two tasks, and by two points.

**DeepSeek-V4-Flash is the story.** An open-weight model matched the closed frontier on the build (73, two points behind Opus) and won the design task outright (86). If you had assumed open models were a compromise you accept to save money, this run says otherwise, at least for interactive front-end work.

**Open models are more volatile.** Kimi-K2.6 swung from 30 to 83 across the two tasks. That range is the real cost of open weights right now: the ceiling is competitive, but the floor is lower and more task-dependent than the closed models, which clustered tightly. If you run open models, you want a harness that lets you check the output before you trust it, not one that assumes the first result is good.

**The gap that matters is not open versus closed.** It is task versus task. The same model can lead one build and trail another. The useful takeaway is not "use model X for everything," it is "be able to switch."

## What this means if you code with AI

The practical conclusion is not a single model name. It is that you should be choosing per task, and that most coding tools do not let you. If your assistant is welded to one vendor's model, you cannot run DeepSeek-V4-Flash on the task where it wins, or drop to a cheaper open model on the work that does not need the frontier, or compare two outputs side by side before you commit.

Perch is model-agnostic, and that is the only reason this comparison was possible to run at all. It is not a dedicated coding harness in the way Cursor or Claude Code are, and we would not pretend otherwise. But it can be used as one, and the thing it does that they do not is let you point the same workflow at GPT-5.5-Codex, Opus 4.8, or an open-weight model, with the cost of each run in view. For the coders already using it, that is the whole appeal: run the model you actually want, see what it produces, see what it cost.

This is the same principle that runs through the rest of our work. The reason a build like the one we tested is a fair measure is that the output is checkable: the numbers are either right or they are not, the interactions either work or they do not. That is the standard we hold models to across everything we build, laid out in [how we evaluate models for verifiable work](https://www.perchai.app/research/evaluating-models-for-verifiable-work), and it is the same discipline that keeps agents reliable in production, covered in [why most AI agents fail in production](https://www.perchai.app/research/why-ai-agents-fail-in-production).

If you want to run open and closed models through one workflow and judge the output yourself, that is what the [Perch CLI](https://www.perchai.app/cli) is for. If you want to see it on your own work, [talk to us](https://www.perchai.app/access).

## Frequently asked questions

### What is the best AI model for coding right now?

In our test, GPT-5.5-Codex was the most consistent performer, scoring 82 and 84 out of 100 across two build tasks. But it did not win outright. On the design-focused task, the open-weight DeepSeek-V4-Flash scored 86 and finished first. The honest answer is that the best model depends on the task, and the gap between the closed frontier and the best open models is now small enough that model choice, not model access, is the real decision.

### Are open-source models good enough for coding?

Yes, for a real class of work. In our benchmark, open-weight models did not just participate, one of them won a task and another matched the frontier on the build. DeepSeek-V4-Flash scored 86 and 73, beating or matching Opus 4.8 and both closed frontier models depending on the task. Open models are more task-sensitive, so results vary more, but the ceiling is now competitive.

### Which open model is best for coding?

In this run, DeepSeek-V4-Flash was the strongest open-weight model by a clear margin, scoring 86 on the design task and 73 on the build task. GLM-5.1, Qwen3-Coder-480B, and the Nemotron models all shipped working output but scored lower. Kimi-K2.6 was the most volatile, scoring 83 on one task and 30 on the other, which is a caution worth taking seriously.

### Can you use different models in the same coding agent?

With most coding tools you are locked to one vendor's model. Perch is model-agnostic, which is the only reason we could run this comparison. You point the same harness at GPT-5.5-Codex, Opus 4.8, or an open-weight model, with the cost of each run in view. If you want to run open models for coding and see what they actually produce, that flexibility is the point.

---

# How we evaluate models for verifiable work

URL: https://www.perchai.app/research/evaluating-models-for-verifiable-work
Published: 2026-06-14

> Perch does not choose models on leaderboard scores. Every candidate runs a standardized harness of realistic professional tasks with planted issues, scored on grounding, tool use, and honesty.

Public leaderboards measure things that rarely predict how a model behaves inside a real product. A model can top a reasoning benchmark and still fabricate a tool result, miscount a column of invoices, or loop on a failed browser action. For verifiable professional work, those behaviors are disqualifying, so we test for them directly.

Every model we consider runs through a standardized harness before it goes anywhere near production.

## Realistic tasks with known answers

The harness is built from the kinds of work professionals actually do: accounts-payable audits, statement and earnings reviews, ledger reconciliations, and know-your-customer checks. Each scenario uses a realistic corpus of files with issues planted in them, so we know the correct answer in advance. A duplicate invoice is in there on purpose. A figure that contradicts another document is in there on purpose. A missing approval is in there on purpose.

This matters because grading against a known answer key is the only way to separate a model that found the real issue from one that produced a confident, plausible, wrong one. Open-ended prompts cannot tell those apart. Planted issues can.

## What we score

Each run is scored across several dimensions, not a single number:

- **Grounded accuracy.** Did it find the real issues, with totals that reconcile, citing the evidence it used, without inventing files or results?
- **Tool and workflow routing.** Did it choose the right path for the task and complete the workflow, instead of improvising around the tools that exist?
- **Evidence quality.** Did it produce reports, tables, and source references a finance or legal user could actually trust and check?
- **Recovery and autonomy.** Did it handle missing inputs, tool failures, and partial results without looping or quitting early?
- **Cost discipline.** Did it reach the answer without runaway tool loops, duplicate scans, or needless context churn?

## The heaviest penalties

The scoring is deliberately asymmetric. The largest penalties are reserved for the failures that do the most damage in real work:

- Hallucinated tool results or pretending an action happened.
- Invented figures presented as if they were computed from the source.
- Claiming a file was read or a document was created when it was not.

In professional work, a confident wrong answer is more expensive than a hedged uncertain one, because it gets trusted and acted on. The harness reflects that. A model that says "I could not verify this" scores better than one that fabricates a clean-looking result.

## The bar for shipping

A model earns a place in Perch only when it grounds its answers and uses tools honestly under this pressure, across the full battery, not on a single lucky run. We also track token and dollar cost per run, because a model that produces good work at a cost that does not scale is its own kind of failure.

The point of all of this is simple. The promise of Perch is that you can check the work. A model that cannot be trusted to tell the truth about what it did, even when the honest answer is "I am not sure," cannot keep that promise, no matter how well it scores elsewhere.

For the design principles this evaluation supports, see [why most AI agents fail in production](https://www.perchai.app/research/why-ai-agents-fail-in-production).

## Frequently asked questions

### Why are public AI benchmarks and leaderboards unreliable for choosing a model?

Public leaderboards measure things that rarely predict how a model behaves inside a real product. A model can top a reasoning benchmark and still fabricate a tool result, miscount a column of invoices, or loop on a failed browser action. For verifiable professional work those behaviors are disqualifying, so they have to be tested for directly rather than inferred from an aggregate score on a different kind of task.

### How should you evaluate an AI model for financial or professional work?

Run it against realistic tasks with known-correct answers rather than open-ended prompts. Our harness is built from accounts-payable audits, statement and earnings reviews, ledger reconciliations, and know-your-customer checks, each using a realistic corpus of files with issues planted in them. A duplicate invoice, a figure that contradicts another document, and a missing approval are all in there on purpose, so a run can be graded against an answer key rather than judged on how convincing the output sounds.

### Why do planted issues matter in an AI benchmark?

Because grading against a known answer key is the only way to separate a model that found the real issue from one that produced a confident, plausible, wrong answer. Open-ended prompts cannot tell those two apart, since both produce fluent output that reads like a finding. Planting the issues in advance means the correct answer exists independently of anyone's judgment about how good the output looks.

### What should an AI model be scored on besides accuracy?

Five dimensions rather than a single number. Grounded accuracy covers whether it found the real issues, with totals that reconcile and evidence cited, without inventing files or results. Tool and workflow routing covers whether it chose the right path and completed the workflow instead of improvising around the tools that exist. Evidence quality covers whether the reports, tables, and source references are something a finance or legal user could actually check. Recovery and autonomy covers handling missing inputs, tool failures, and partial results without looping or quitting early. Cost discipline covers reaching the answer without runaway tool loops, duplicate scans, or needless context churn.

### Is a confident wrong answer worse than an uncertain one?

In professional work, yes, and good scoring should be deliberately asymmetric because of it. A confident wrong answer gets trusted and acted on, which makes it more expensive than a hedged one that prompts someone to check. The heaviest penalties in our harness go to hallucinated tool results, invented figures presented as if they were computed from the source, and claiming a file was read or a document created when it was not. A model that says it could not verify something scores better than one that fabricates a clean-looking result.

---

# Why most AI agents fail in production

URL: https://www.perchai.app/research/why-ai-agents-fail-in-production
Published: 2026-06-10

> The technical failure modes behind the high abandonment rate of AI agent projects, the public incidents that show what they cost, and what reliable systems do differently.

Most AI agent projects do not make it to production. Industry surveys put the failure rate for moving agent systems from prototype to production at roughly 90 percent, and Gartner has forecast that more than 40 percent of generative AI projects will be abandoned after the pilot stage. The interesting part is that the failures are not random. They cluster around a small set of technical problems that show up again and again.

This is the lens Perch is built through. Naming the failure modes precisely is the first step to designing around them.

## The failure modes

**Hallucination cascades.** A single fabricated fact early in an agent's reasoning chain propagates through every step that follows. A chatbot that invents a detail only produces text. An agent acts on it: it calls a tool, edits a file, or sends a message based on the false premise. The error becomes an action before anyone can catch it.

**Context drift.** Agent frameworks accumulate conversation history and tool output into one growing context window. As the window fills, the model loses reliable access to its original instructions and constraints, and it starts pursuing side goals. Quality degrades well before the hard token limit, not at it.

**Unverified arithmetic.** Language models are unreliable at exact computation. In accounting, audit, and financial work, a total that looks right but is wrong is worse than no answer, because it reads as authoritative and gets trusted.

**Tool failure propagation.** When an external tool times out, hits a rate limit, or changes its response shape, most frameworks offer thin error handling. The agent rarely understands why the call failed, so it retries the same failing call in a loop or abandons a valid path entirely.

**Observability gaps.** Agent reasoning is non-deterministic and opaque. When a multi-step run fails, ordinary logs cannot tell you which tool returned bad data or where a claim was invented. A team that cannot see the failure cannot fix it.

**Runaway cost.** Without bounded loops and budget discipline, an agent can search, read, decide it needs more information, and search again until the budget is gone, with nothing useful produced.

**Prompt injection.** Agents that read external content are exposed to indirect prompt injection, where instructions hidden in a retrieved document hijack the agent's behavior. Few systems sanitize input or enforce permission boundaries at the agent level.

## These are not hypothetical

The cost of these failures is already on the public record.

A customer-service agent at Klarna was reported to drift on long conversation threads and fabricate refund policies, which contributed to a partial rollback of the deployment.

Air Canada was held liable by a tribunal after its support agent stated a bereavement fare policy that did not exist. A customer relied on the fabricated policy, and the airline was found responsible. The decision established a clear precedent: an agent's hallucination can carry real legal consequences for the business that deployed it.

A delivery agent operated by DPD was pushed off-script through prompt injection and produced profanity in a customer chat, a public demonstration that these vulnerabilities are exploitable today, not in theory.

The pattern is consistent. When an agent acts on something it cannot support, the cost lands on the business that shipped it.

## What reliable systems do differently

None of this means agents do not work. It means the reliable ones are built around these failure modes rather than hoping to avoid them.

- **Tie every claim to a source, and mark what cannot be verified.** Verification belongs inside the answer, not in a review step you run afterward and hope someone does.
- **Compute exact numbers, do not generate them.** Totals and reconciliations should run through deterministic computation so a figure can be traced to how it was produced.
- **Gate state-changing actions and leave receipts.** Anything that sends, deletes, or writes should be reviewable after the fact, so an automated step cannot quietly do something irreversible.
- **Bound the loops and tell the truth about partial results.** Stopping and reporting what was and was not done is more useful than looping or pretending an action succeeded.
- **Instrument everything.** Structured traces of tool calls, parameters, and reasoning are what make failure debuggable instead of mysterious.

Perch is built on these principles. The rest of our research covers how we put them into practice, from [how we evaluate models for this kind of work](https://www.perchai.app/research/evaluating-models-for-verifiable-work) to the [training research](https://www.perchai.app/research/fine-tuning-open-models-for-finance) behind it.

## Frequently asked questions

### Why do most AI agent projects fail in production?

Because the failures cluster around a small set of recurring technical problems rather than being random. The main ones are hallucination cascades, where one fabricated fact propagates into real actions; context drift, where a filling window costs the model reliable access to its original instructions; unverified arithmetic; tool failure propagation, where an agent retries a failing call in a loop; observability gaps that make failures undebuggable; runaway cost from unbounded loops; and indirect prompt injection. Each is a design problem with a known answer, which is why reliable systems are built around them rather than hoping to avoid them.

### What percentage of AI agent projects fail to reach production?

Industry surveys put the failure rate for moving agent systems from prototype to production at roughly 90 percent. Gartner has separately forecast that more than 40 percent of generative AI projects will be abandoned after the pilot stage. The two figures measure different things, but both point at the same gap between a demo that works and a system that survives contact with production.

### What is context drift in AI agents?

Context drift is what happens when an agent framework accumulates conversation history and tool output into one growing context window. As the window fills, the model loses reliable access to the instructions and constraints it was given at the start, and it begins pursuing side goals. The important detail is that quality degrades well before the hard token limit rather than at it, so there is no error and no warning, and an agent can look fine while running on a context that no longer holds the thread of the work.

### Can a company be held legally liable for what its AI agent says?

Yes, and it has already happened. Air Canada was held liable by a tribunal after its support agent stated a bereavement fare policy that did not exist and a customer relied on it. The decision established a clear precedent that an agent's hallucination can carry real legal consequences for the business that deployed it. The pattern across public incidents is consistent, in that when an agent acts on something it cannot support, the cost lands on the business that shipped it.

### What is indirect prompt injection?

Indirect prompt injection is an attack where instructions hidden inside content an agent reads, such as a retrieved document or a web page, hijack the agent's behavior. It is distinct from a user typing a malicious prompt, because the agent encounters the payload while doing ordinary work. A delivery agent operated by DPD was pushed off-script this way and produced profanity in a customer chat, which is a public demonstration that the vulnerability is exploitable today rather than in theory. Few systems sanitize retrieved input or enforce permission boundaries at the agent level.

### What do reliable AI agent systems do differently?

Five things. They tie every claim to a source and mark what could not be verified, inside the answer rather than in a review step run afterward. They compute exact numbers deterministically instead of generating them, so a figure can be traced to how it was produced. They gate state-changing actions and leave receipts, so an automated step cannot quietly do something irreversible. They bound their loops and report partial results honestly instead of looping or pretending an action succeeded. And they instrument everything with structured traces of tool calls, parameters, and reasoning, because a team that cannot see a failure cannot fix it.
