# Mistral and DeepSeek V4.1 Flash 1017: what Mistral officially says (read 2026-11-23)
---
## The model
- "DeepSeek V4.1 Flash 1017 is a third-party open weight model from DeepSeek, hosted by Mistral, with support for text and image inputs. Ideal for long-context coding and agentic workflows. The model is served without Mistral modifications."
  - API name `deepseek-v4-1-flash-1017`, Public Preview, dated October 28, 2026, MIT, context 1M, max output 128k.
  - Source: https://docs.mistral.ai/models/deepseek-v4-flash-1017
- API price: "DeepSeek V4.1 Flash 1017 ↗ $0.3 $0.007 $1.2" (input / cached input / output per 1M), with no peak or off-peak band. Source: https://docs.mistral.ai/inference/pricing
- Batch: "Batch processing, for high-volume work, reduces the price by 50%". The model page lists "batching" among its features. Sources: https://mistral.ai/pricing and the model page.
---
## Plans (Vibe, formerly Le Chat)
- Free $0. Pro $14.99/mo, "Subject to fair usage limits". Team $24.99/user/mo, "Subject to fair usage limits", $50/mo minimum. Enterprise: custom. Source: https://mistral.ai/pricing
- Education: Pro for $5.99/mo. Source: https://mistral.ai/pricing (FAQ)
- Annual billing: "Annual billing includes a 20% discount compared with monthly billing." Source: https://help.mistral.ai/en/articles/455205-how-can-i-upgrade-or-cancel-my-subscription
- Plans do include monthly usage that the API can spend:
  - "Each Mistral plan includes monthly usage that is shared across Studio, the API, and Vibe Code. Usage consumes this monthly allowance first." Source: https://docs.mistral.ai/admin/billing-usage/subscriptions
  - "Mistral plans include monthly usage that is shared across Studio, the API, and Vibe Code. Vibe Code uses this included monthly usage before any pay-as-you-go charges apply." Source: https://docs.mistral.ai/vibe/code/cli/api-keys-profiles
  - "Free mode includes a monthly usage budget for trying Vibe and Studio. It doesn't include API access." Source: https://docs.mistral.ai/admin/billing-usage/usage-limits
  - The help center calls it "your Vibe plan's monthly budget", tied to a "plan key from Code › Vibe Code CLI". Source: https://help.mistral.ai/en/articles/698531-why-am-i-hitting-api-rate-limits-and-how-do-i-increase-them
- Extra usage: "Extend usage with PAYG credits. Keep going past your plan limit by paying only for what you use beyond it at API rate." Source: https://mistral.ai/pricing
---
## Pro's included usage: €250 a month (from the Perch team, Nov 24, 2026)
- Figure: Pro includes €250 of usage a month. Source: Mistral's account panel (Admin › Subscription › "included monthly usage"), given by the Perch team. It is not on Mistral's public pricing page.
- Pro's price is €14.99 (or $14.99) a month. The pricing page data has "priceEur":14.99,"priceUsd":14.99. So €250 / €14.99 = 16.7x.
- What it covers: "Each Mistral plan includes monthly usage that is shared across Studio, the API, and Vibe Code. Usage consumes this monthly allowance first." DeepSeek V4.1 Flash 1017 is an API model ($0.30 / $0.007 / $1.20 per 1M), so API calls can spend it. Vibe Code's own model list doesn't show DeepSeek.
- Not published: 5-hour or weekly windows (only "Subject to fair usage limits") and Team's figure. Max output on DeepSeek stays at 128K.
---
## What is not published
- How much the included monthly usage is worth on Team (Pro: €250, see above, from the account panel, not public). The pricing page only says "fair usage limits", and the docs send you back to the pricing page: "For the latest plan details, usage budgets, and model pricing, see Mistral pricing."
- Whether the plan budget can be spent on DeepSeek V4.1 Flash. The Vibe Code CLI configuration page lists the API models for Vibe as Mistral Large 4, Z.ai GLM 5.3, Z.ai GLM 5.3 Flash and Mistral Medium 3.5, without DeepSeek. Source: https://docs.mistral.ai/vibe/code/cli/configuration
- Vibe Code Web sessions use Mistral Medium 3.5. Source: https://docs.mistral.ai/vibe/code/web/limits-and-lifecycle
- Speed (tok/s) and serving precision beyond "served without Mistral modifications".
---
## Consequence for the chart
- API, pay as you go: 1x ($1 buys $1). The Batch API buys $2 of usage per $1 (2x), but only for batch jobs, not for interactive agent use.
- Pro (€14.99): €250 of included usage = 16.7x, spendable on DeepSeek V4.1 Flash through the API (source: account panel, not public).
- Team ($24.99/user): still not published (n/p).
