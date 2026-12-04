# OpenDesign Go: DeepSeek V4.1 Flash 1017 plans, verified on official pages (2026-11-23)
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
## 3. OpenDesign Go (go.open-design.ai and open-design.ai, same plans)

Sources:
- https://go.open-design.ai/ (/pricing/ serves the same page)
- https://go.open-design.ai/models/deepseek-v4-1-flash/
- https://open-design.ai/pricing/
- https://open-design.ai/pricing.md (machine-readable, linked from open-design.ai/llms.txt)
- https://open-design.ai/help/billing/
- https://open-design.ai/model-credits/
---
| Free | $0 | — | One-time $0.50 trial credit for new accounts, valid 3 days, DeepSeek V4.1 Flash only | none | none | — | — | billing help: "A newly registered account's default workspace receives a one-time $0.50 credit, valid for 3 days and shared by its members." Pricing FAQ: "Trial credits can only be used for DeepSeek V4.1 Flash and do not reset on a 5-hour or 7-day cycle." |
---
| Go | $10 | $8 first month (20% off). Yearly $7/mo = $84/yr (30% off). During Black Friday: "$84 1st yr, then renews at $120/yr" | $120 regular model (0.5×). $220 on the separate "DeepSeek V4.1 Flash Eco" (0.27×, slower). Shared, not additive. No Top Model Credits | $10 regular / $18 Eco | $30 regular / $55 Eco (7 days from subscription start) | Yes, tight: $30 × 30/7 = $129 ≥ $120 (4 full weeks = exactly $120). Eco: $236 ≥ $220 | 12x (22x Eco) | go.open-design.ai table: "DeepSeek V4.1 Flash 145,600 194,200 436,800 728,000 $120 $160 $360 $600 DeepSeek V4.1 Flash Eco 266,933 359,270 $220 $290" |
---
| Go Plus | $20 | $16 first month. Yearly $14/mo = $168/yr. Black Friday: "$168 1st yr, then renews at $240/yr" | $160 regular / $290 Eco. Plus up to $20 Top Model Credits after the Coding Plan is used up, so max $180 regular / $310 Eco | none ("No limit window") | $40 regular / $74 Eco | Yes: $40 × 30/7 = $171 ≥ $160. The $20 TMC has no windows | 8x (9x with TMC; 14.5x Eco, 15.5x Eco+TMC) | billing help: "With the original DeepSeek V4.1 Flash, Go allows up to $30 per 7 days and $10 per 5 hours; Plus allows up to $40 per 7 days." |
---
| Go Pro | $100 | $80 first month. Yearly $70/mo = $840/yr. Black Friday (Nov 21 – Dec 5): yearly $60/mo = "$720 1st yr, then renews at $1,200/yr" | $360 (Eco not offered). Plus up to $120 Top Model Credits ("Limited-time 20% bonus"), so max $480 | none | $90 | Yes: $90 × 30/7 = $386 ≥ $360. TMC has no window | 3.6x (4.8x with TMC) | billing help: "Pro and Max retain their $90 and $150 7-day maximums, with no 5-hour window." |
---
| Go Max | $200 | $160 first month. Yearly $140/mo = $1,680/yr. Black Friday: yearly $100/mo = "$1,200 1st yr, then renews at $2,400/yr" | $600 (Eco not offered). Plus up to $300 Top Model Credits ("Limited-time 50% bonus"), so max $900 | none | $150 | Yes: $150 × 30/7 = $643 ≥ $600 | 3.0x (4.5x with TMC) | same quotes as Go Pro |
---
| Black Friday add-on (yearly Go Pro / Go Max bought Nov 21 18:00 – Dec 5 00:00, UTC+8) | (yearly prices above) | — | Unlimited DeepSeek V4.1 Flash + Eco for 7×24 h (one week) from purchase, under fair use | — | — | — | — | pricing FAQ (en): "Yearly Go Pro and Go Max subscriptions also unlock 7×24h unlimited access to DeepSeek V4.1 Flash Eco and DeepSeek V4.1 Flash from purchase. Benefits are shared across the workspace under fair-use and concurrency limits." |
---
| Design-app "Plus / Pro / Max" | same as Go Plus / Go Pro / Go Max | same | same | same | same | same | same | billing help: "Choose Go, Plus, Pro, or Max for the current workspace … There is no separate Individual or Team plan selection, and invitations do not require paid seats." |
---
| Team plans (e.g. "Team Basic $5/seat") | no longer sold. Price not published on any current page | — | not published | not published | not published | — | — | pricing.md: "Existing Team subscribers keep their current plan and price until a change is complete. Available plan changes are handled by support" |
---
| Enterprise | Custom | — | not published | — | — | — | — | "Private deployment, SSO, dedicated customer success and compliance support, with tailored plans and credits." |
---
Verbatim evidence:
- Plan allowances (go.open-design.ai and model-credits): "Go $10 $220 $0 $220 $55 $18 Go-Plus $20 $310 $20 $290 Bonus $74 No limit window Go-Pro $100 $780 $120 Limited-time 20% bonus $660 Bonus $90 No limit window Go-Max $200 $1,410 $300 Limited-time 50% bonus $1,110 Bonus $150 No limit window".
  - Columns: Regular monthly price, Monthly maximum, Top Model Credits, Coding Plan monthly maximum, 7-day, 5-hour.
  - The headline "Coding Plan up to $660 / $1,110" on Pro/Max is not tied to any per-model row. The DeepSeek V4.1 Flash row says $360 / $600.
  - Our calculation: $660 and $1,110 equal the plan's 1× credits ($180 / $300) at the Eco 0.27× rate, but Eco is not offered on Pro/Max.
- Eco only on Go and Go Plus:
  - pricing.md: "It is available only on Go and Go Plus, both at a 0.27 consumption multiplier. Go displays up to $220/month, $55/7 days and $18/5 hours; Go Plus Coding Plan displays up to $290/month and $74/7 days, with no 5-hour window. These are conservative display allowances (raw monthly equivalents: $222.22/$296.30). It shares the Coding Plan allowance; limits are not additive."
  - The model-credits page script hides the Eco row unless the tier is `go` or `plus`.
- Multipliers (billing help): "Coding Plan model Credit multiplier DeepSeek V4.1 Flash Eco 0.27× DeepSeek V4.1 Flash 0.5× MiniMax M3.1 Flash / Hy4 Preview / DeepSeek V4 Flash / … 1× MiMo V2.6 Flash / MiMo V2.6 Pro 4×".
- Eco windows (billing help): "With DeepSeek V4.1 Flash Eco, Go allows up to $55 per 7 days and $18 per 5 hours; Plus allows up to $74 per 7 days, with no 5-hour window."
- Pro/Max $90 / $150 are in DeepSeek V4.1 Flash usage terms. This is confirmed by the off-peak campaign tooltip, which doubles each plan's weekly figure: "During the campaign week, Go-Pro Coding Plan credits at off-peak rates provide up to $180 in DeepSeek V4.1 Flash usage equivalent." (Go $60, Plus $80, Max $300 per week.)
- Window anchor: "For a new subscription, the 7-day window begins when the subscription starts. If you subscribe on Wednesday at 10:00, it resets the following Wednesday at 10:00—not on Monday or the first of the month."
- Top Model Credits spillover (billing help): "On Plus, Pro, and Max, Coding Plan model usage first spends the shared Coding Plan credits, then automatically draws from remaining Top Model Credits." and "Separate Top Model Credits have neither window: they are granted and reset by billing cycle." Multipliers "appl[y] to Coding Plan credits, not a universal discount on Top Model Credits", so TMC are spent at 1×.
- Off-peak promo shown on go.open-design.ai ("DeepSeek V4.1 Flash Off-peak promo … $60 / week …") has ended. model-credits: "The limited-time off-peak offer lasts one week: October 20 at 18:00 to October 27 at 18:00 (UTC+8). The multiplier drops from 0.5× to 0.25×, then returns to 0.5×." Page data: `valley id deepseek_valley_20261020`, end `2026-10-27T18:00:00+08:00`.
- Black Friday (open-design.ai/pricing/, active now; script `blackFridayStart = "2026-11-21T18:00:00+08:00"`, `blackFridayEnd = "2026-12-05T00:00:00+08:00"`):
  - "Go and Go Plus yearly plans are 30% off for the first year, Go Pro yearly is 40% off, and Go Max yearly is 50% off; all renew at standard annual rates the next year. All four monthly plans are 20% off the first month and renew at standard monthly rates thereafter."
  - "Black Friday pricing replaces regular first-month and annual discounts."
  - model-credits: "After you receive the Black Friday unlimited-usage benefit, calls to DeepSeek V4.1 Flash or DeepSeek V4.1 Flash Eco do not consume Model Credits during the benefit period."
  - Chinese original of the unlimited benefit: "自购买起 7×24 小时内无限用" ("unlimited within 7×24 hours from purchase") and perk label "7天无限用" → "7d unlimited". So it lasts one week, not the whole year.
  - In-app only: "套餐内的免费和限时优惠仅限通过 OpenDesign 使用，不适用于 MCP、CLI、API 及其他场景" (free and limited-time offers in plans apply only inside OpenDesign, not via MCP, CLI or API). The billing help says the same in English: "Included free-use and limited-time offers are available inside OpenDesign and do not automatically apply through MCP, CLI, APIs, or other channels."
- Annual renewal conflict:
  - The regular cards say "$7/mo $10 Save $36 Billed $84/year" with no renewal price.
  - The Black Friday copy says "$84 1st yr, then renews at $120/yr" (Plus "$168 1st yr, then renews at $240/yr").
  - Help: "Yearly plans charge the full year upfront and renew annually … First-month offers do not stack with yearly pricing."
- Plans are per workspace, with unlimited members (pricing.md): "OpenDesign Go is billed per workspace, with no additional seat fees. Every paid workspace plan includes unlimited members, free invitations and shared credits."
---
---
