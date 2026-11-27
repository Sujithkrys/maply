# Track: AI credit monetization with the Claude API (for "maply")

**Method note.** Anthropic's own docs and legal pages were fetched directly. This session's network blocked direct fetches of okara.ai, lovable.dev, v0.app, razorpay.com and rbi.org.in. Competitor and Indian payments/legal facts therefore come from web-search extracts, often of third-party pages, and are marked as such. FX assumption: **₹90 = $1 (UNVERIFIED, adjust)**.

---

## 1. Anthropic: models, prices, terms, limits (as of 2026-11-27)

### 1.1 Models and prices that matter for maply
Source: [platform.claude.com pricing](https://platform.claude.com/docs/en/about-claude/pricing). Prices in USD per million tokens (MTok).

| Model | Input | Output | Cache read | 5-min cache write | Batch (−50%) in/out |
|---|---|---|---|---|---|
| Claude Haiku 5.5 (prompts ≤100K tokens) | $0.10 | $0.50 | $0.01 | $0.125 | $0.05 / $0.25 |
| Claude Haiku 5.5 (prompts >100K tokens) | $0.50 | $2.50 | $0.05 | $0.625 | $0.25 / $1.25 |
| Claude Sonnet 5.5 | $2 | $10 | $0.10 (0.05x) | $2.50 | $1 / $5 |
| Claude Opus 5.5 | $4 | $20 | $0.20 (0.05x) | $5 | $2 / $10 |
| Claude Fable 5.2 (top tier) | $8 | $40 | $0.20 | $10 | $4 / $20 |

Other pricing that matters:
- **Web search:** $10 per 1,000 searches, plus tokens. Search results count as input tokens.
- **Web fetch:** free apart from tokens.
- **Code execution:** free when used with web search or web fetch.
- **Tool use:** adds about 286 system-prompt tokens per request on the 5.5 models.
- **Data residency:** `inference_geo: "us"` costs 1.1x. The direct API offers only "us" and "global" ([data residency](https://platform.claude.com/docs/en/manage-claude/data-residency)), so there is **no India-resident inference on the direct API**.
- **Tokenizer:** Claude 4.7 and later use a tokenizer that produces about 30% more tokens for the same text. Estimate costs with `count_tokens`, not with older rules of thumb.
- **Vision:** an image costs about ⌈w/28⌉×⌈h/28⌉ tokens; a 1000×1000 image is about 1,296 tokens ([vision docs](https://platform.claude.com/docs/en/build-with-claude/vision)).
- **Hidden output cost: thinking.** You cannot turn thinking off on Opus 5.5. On Sonnet 5.5 and Haiku 5.5 it is on by default. Thinking tokens are billed as output, which is why the cost estimates below assume 1–6K output tokens even for short answers.

**What Claude does not do:** it does not make images or 3D meshes. For "generate a house design", Claude writes a structured design (room program, dimensions, materials as JSON or code). A parametric 3D engine (three.js or Babylon) then builds the model from it. Photoreal renders need a separate image model with its own per-image cost, not priced here.

### 1.2 Can you sell credits that are spent on Claude-powered features? Yes, within limits.
- **Allowed:** [Commercial Terms](https://www.anthropic.com/legal/commercial-terms) A.1 let you use the Services "to power products and services Customer makes available to its own customers and end users".
- **Forbidden:** D.4(a) bans using the Services to build a competing product, to train competing models, or to "resell the Services except as expressly approved".
- **Your obligations:** D.3 says you must tell users that factual claims in Outputs should be checked independently. K.2 makes you indemnify Anthropic for your users' misuse.
- **No proxying:** the [Usage Policy](https://www.anthropic.com/legal/aup) (effective Nov 12, 2026) bans "Resell, proxy, or otherwise provide access to Claude through unauthorized means", explicitly including services that route requests through consumer subscriptions.
- **Practical line:** selling credits for *maply features* (summaries, PDF analysis, design generation) is fine. A generic "chat with Claude/any model" box with a model picker and unlimited free-form prompts starts to look like resale or proxying. This matters because Okara-style multi-model chat UX is the design inspiration: copy the look, not the "pick-your-model chat" product shape.
- **Distillation:** do not use Claude outputs to train your own model without Anthropic's prior authorization, which the AUP requires.

### 1.3 Usage Policy high-risk areas that touch real estate
The AUP's "High-risk AI Recommendation" rules require two things:
1. "A qualified person must meaningfully review" the AI recommendation before it reaches the individual or is used. That person must be licensed where the law requires it.
2. The individual "must be clearly told that AI was used to produce it."

The high-risk areas that matter for maply:
- **Housing:** "approving, denying, or ranking a rental or purchase application", and terminating tenancies, evictions or foreclosures.
  - *Avoid:* AI tenant screening or buyer ranking for sellers and landlords.
- **Credit:** approving, denying or setting the amount, rate or limit of a loan or mortgage.
  - *Avoid:* AI home-loan eligibility decisions. A loan EMI calculator is fine.
- **Finance:** "a personalized recommendation to buy, sell, hold, or allocate among specific investment products". The examples are illustrative, so "should I buy this plot as an investment?" could arguably be covered (UNVERIFIED interpretation).
- **Legal:** "advising an individual on their legal rights, obligations, or liability" and preparing legal documents to sign or file.
  - **This is the biggest trap for a MapBhoomi-style product.** Questions like "is this plot's title clear?", "is this land agricultural or NA-converted?", or "draft my sale agreement" are legal advice. They need lawyer review plus an AI disclosure.

**Not covered:** property valuation is not listed in any high-risk area, so "estimated price range" features are outside these rules. They still carry misrepresentation and consumer risk.

**Applies to every chatbot:** consumer-facing chatbots must tell users they are talking to AI at the start of each session or in the interface.

**Design rule:** keep AI outputs informational ("summary of what the documents say, verify with a lawyer"). Sell human-reviewed legal or title reports as a separate, priced service, where the lawyer is the qualified reviewer.

### 1.4 The "Claude API credits" the founder already holds
Which terms apply depends on where the credits came from:
- **Purchased Usage Credits:** [Supplemental Credit Terms](https://www.anthropic.com/legal/credit-terms) (Mar 4, 2024) make them non-refundable with no cash value. They expire one year after issue, and expire immediately if the account is closed. They cannot be transferred or sold.
- **Promotional Credits:** these expire on the stated date, or after one year if no date is stated.
- **Max/Ultra/Team monthly API credits** ($100 / $200 / $20–100 per seat, Team capped at $500 pooled): "Unused credits expire at the end of each billing cycle", and the credits are shared by everyone with a key in the linked org ([support article](https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans)). The article describes them as "for building Claude into your own apps", but it does not say whether consumer or commercial terms govern production use for third parties (UNVERIFIED).
- **Startup-program credits:** governed by the [Startup Program terms](https://anthropic.com/startup-program-official-terms). Reports that the Oct-2026 $1,000 offer was paused are UNVERIFIED.

I found **no clause forbidding** the use of promotional or startup credits for traffic from paying customers. Commercial use is the expected purpose of API credits.

**Critical caveat:** these credits are a temporary subsidy. Price features on full list-price COGS from day one, or margins collapse when the credits expire.

### 1.5 Rate limits, spend caps and tiers ([rate limits](https://platform.claude.com/docs/en/api/rate-limits))
- **Monthly spend caps:** Start tier $500/month, Build tier $1,000/month, Scale tier $200,000/month. Once you hit a cap, the API returns 429 `enforced_spend_limit_reached` until the 1st of next month, unless you get a tier increase.
- **New organizations** may begin in a lower "Evaluation" tier.
- **Throughput:** Start tier gives Opus 5.5, Sonnet 5.5 and Haiku 5.5 4,000 RPM, 2M input tokens/minute and 400K output tokens/minute each. **Cache reads do not count toward input-token limits.**
- **Ramp limits:** a sudden traffic spike (for example after a viral launch) can return 429 `ramp_limit_exceeded` even while under the rate limits.
- **Implication:** the realistic scenario in §4 burns about $840/month, which is already over the Start cap. Request a tier increase *before* launch, and build in a graceful "AI temporarily unavailable, your credits are safe" state.
- **India is supported** ([supported regions](https://platform.claude.com/docs/en/api/supported-regions)).
- **Paying Anthropic from India:** Anthropic bills in USD. Commercial Terms H.2 require you to gross up any withholding tax. Indian reverse-charge GST on imported services and possible TDS under section 195 need a CA's view (UNVERIFIED).

---

## 2. Credit system design

### 2.1 How comparable products price credits (mostly third-party sources, medium/low confidence)
| Product | Model | Key numbers |
|---|---|---|
| Okara (design inspiration) | Subscription with monthly credits, plus top-ups | Per its [credits docs](https://okara.ai/docs/credits) (via search): free plan has 5 one-time credits; Lite and Pro have 2,000 credits/month, reset monthly, **no carry-forward**. Top-ups: 860 for $45, 2,000 for $90, 4,600 for $180, and **top-ups never expire**. Plan prices conflict across reviews ($99–$249/month). Okara now presents itself as an "AI CMO" agent product. |
| Lovable | Subscription plus daily free credits | Pro $25/month for 100 monthly + 5 daily credits. Monthly credits expire 2 months after issue; top-ups last 12 months ([softr summary](https://www.softr.io/blog/lovable-pricing)). |
| v0 (Vercel) | Dollar-denominated credits, token-metered since May 2025 | Free $5; $20 plan has $20 of credits; purchased credits last 1 year ([Vercel blog](https://vercel.com/blog/updated-v0-pricing)). Rollover rules conflict across sources. |
| Bolt | Token allowance | Pro $25/month for 10M tokens; paid tokens roll over about one extra month ([dupple](https://dupple.com/learn/bolt-new-pricing)). |
| Leonardo | Tokens, capped rollover bank | Apprentice $12 for 8,500 tokens; rollover bank capped at 3x monthly; top-ups never expire ([help centre](https://intercom.help/leonardo-ai/en/articles/9560707-token-rollover)). |
| Krea | Compute units | Free 100/day; Basic $9 for 5,000; Pro $35 for 20,000; no rollover on consumer plans; top-ups expire after 90 days ([wavespeed](https://wavespeed.ai/blog/cost-and-billing/krea-ai-pricing-2026/)). |
| Spacely AI (interior design) | Credits per render | Starter $15 for 200, Studio $45 for 640, Business $120 for 1,800; about 2–8 credits per render; moved from unlimited plans to credits in Sept 2025 ([alternatives.co](https://alternatives.co/software/spacely-ai/pricing), [morphed](https://morphed.app/blog/spacely-ai-interior-design)). |
| Higgsfield | Credits per model | About $15 for 200 up to $129 for 3,000; prices vary by country ([higgsfield blog](https://higgsfield.ai/blog/higgsfield-pricing-explained)). |

**Patterns:**
- (a) A subscription with monthly credits that expire fast, plus top-ups that last 12 months or never expire. This is the dominant pattern.
- (b) Most products are moving from "messages" to usage-metered credits (v0, Spacely).
- (c) Expiry and breakage are a real margin lever. They are also the main source of user anger and legal exposure.
- (d) **Margins are thin for agent-heavy products:** reported AI-app gross margins run from about −30% (Cursor, reported) to about 35% (Lovable), versus 75%+ for classic SaaS ([TechCrunch](https://techcrunch.com/2025/08/07/the-high-costs-and-thin-margins-threatening-ai-coding-startups/), [Sacra](https://sacra.com/research/replit-at-253m-arr-growing-2352-yoy/); UNVERIFIED figures).

maply's AI calls are short and bounded, so it can do much better than coding agents, but only if it routes to Haiku 5.5 by default.

### 2.2 Feature price table
Assumptions:
- 1 credit = ₹1 list price including GST.
- Net revenue per credit ≈ ₹0.824 (÷1.18 for GST, minus about 2.36% gateway fee).
- Target AI gross margin ≥75% before a 10–15% retry and failure buffer.
- Token counts are estimates in the new tokenizer; check them with `count_tokens`.

| Feature | Model | Est. tokens (uncached in / cached in / out incl. thinking) | API cost | Credits | AI GM |
|---|---|---|---|---|---|
| AI plot/listing summary | Haiku 5.5 (pre-generate nightly via Batch at −50%) | 3K / 2K / 0.7K | $0.0007 (₹0.06) | **Free** (acquisition hook) | n/a |
| Chat with listing, fast | Haiku 5.5 | 2K / 6K / 1K | $0.0008 (₹0.07) | 1 | ~92% |
| Chat with listing, deep | Sonnet 5.5 | 2K / 6K / 1K | $0.0146 (₹1.31) | 8 | ~80% |
| Analyze layout or brochure PDF (10 pages) | Sonnet 5.5 | 35K / 2K / 5K | $0.120 (₹10.8) | 60 | ~78% |
| Neighborhood report (5 web searches) | Sonnet 5.5 | 42K / 3K / 6K + $0.05 search | $0.194 (₹17.5) | 99 | ~79%, excluding Google Maps/Places API costs |
| Generate house design (JSON for the 3D engine) | Opus 5.5 | 1K / 6K / 10K | $0.205 (₹18.5) | 99 | ~77% |
| Design edit turn ("bigger kitchen, add balcony") | Sonnet 5.5 | 2K / 10K / 4K | $0.045 (₹4.05) | 20 | ~75% |

Costs were computed from the official price table with the script at /tmp/claude-0/-home-user/018ab52b-2a5c-509f-afb5-89ea0b32986b/scratchpad/econ.py.

**Packs:**
- ₹199 → 200 credits
- ₹499 → 550 credits
- ₹1,499 → 1,800 credits
- Subscription: ₹399/month → 500 credits that carry over for one month; annual plan at a discount.

**Keep the Opus call out of the cheap tiers.** Hard-cap `max_tokens` per feature, cache the system prompt and design schema (Opus and Sonnet cache reads cost 0.05x), and show the credit cost before every run.

### 2.3 Ledger design (Postgres/Supabase-style)
- **`credit_accounts`** (id, owner_type [user | org | system], owner_id). System accounts:
  - `sys:issued_purchase`, `sys:issued_promo`
  - `sys:consumed` (revenue recognized)
  - `sys:expired` (breakage)
  - `sys:refunded`
- **`ledger_transactions`** (id, type [purchase | grant | hold | capture | release | refund | expire | adjust], **idempotency_key UNIQUE**, request_id, created_at, metadata jsonb).
- **`ledger_entries`** (txn_id, account_id, lot_id, amount_millicredits BIGINT signed). The entries of every transaction must sum to 0; enforce this with a deferred constraint trigger. Balances are always `SUM(entries)`, with an optional materialized balance column updated in the same transaction.
- **`credit_lots`** (lot_id, account_id, source [purchase | subscription | promo], amount, remaining, unit_price_inr, expires_at). Spend promo lots first, then those nearest to expiry. Lots make expiry, partial refunds and Ind AS 115 deferred-revenue/breakage accounting exact.
- **`holds`** (hold_id, account_id, amount, status [open | captured | released | expired], expires_at, feature, request_id).
- **`usage_events`**: request_id, anthropic `msg_id`, model, input_tokens, cache_read, cache_write, output_tokens, web_search_requests, cost_usd_micros, credits_charged, price_version.
- **`payments`**: gateway, order_id, payment_id **UNIQUE**, webhook_event_id **UNIQUE**, amount, GST split, status.

**Flow for a streaming call:**
1. Compute a worst-case cost from `count_tokens` + `max_tokens` × output price.
2. Place a **hold** for that many credits; refuse the call if the balance is short.
3. Stream the response.
4. When the final `message_delta`/final message usage arrives, **capture** the price for the actual tokens and **release** the rest.
5. On client disconnect, still capture the tokens actually generated (Anthropic bills them).
6. Charge a feature's fixed credit price, but cap the capture at the hold.
7. A sweeper expires stale holds after about 15 minutes.
8. Reconcile daily against Anthropic's Usage & Cost API; alert if drift exceeds 2%.

**Payments:**
- Credit a wallet **only** from a signature-verified gateway webhook (for example `payment.captured`), keyed on payment_id. Never credit from the client-side success callback.
- Every feature request carries a client-generated idempotency key, so retries cannot double-charge.

**Abuse controls:**
- Free grants only after phone OTP plus device fingerprinting, because cheap Indian SIMs make multi-account farming easy.
- Per-user and per-IP velocity limits, plus daily caps per feature.
- No negative balances; refuse any capture greater than the hold.
- Treat listing text and uploaded PDFs as untrusted data (prompt injection). Never let model output trigger ledger actions.
- Chargebacks and disputes reverse the unspent lot first, then freeze the account.
- Org-level workspace spend limits in the Claude Console as a backstop.

---

## 3. India: payments, tax and law

### 3.1 Payment gateways
- **Stripe India is invite-only** since May 2024, and its support pages still say so ([Stripe](https://support.stripe.com/questions/stripe-accounts-are-invite-only-in-india)). Plan for Razorpay or Cashfree in India; Stripe is only for an export entity, if invited.
- **Razorpay:** the standard rate is 2% plus GST on domestic cards, UPI, netbanking and wallets, with no setup fee. Amex, corporate cards and EMI cost about 3%. One Razorpay page lists subscriptions at 2% + 0.99%, which I could not confirm elsewhere ([Razorpay blog](https://razorpay.com/blog/razorpay-payment-gateway-pricing-explained/)). One source mentions a UPI MDR change from 15-Oct-2026 (UNVERIFIED).
- **Cashfree:** UPI AutoPay costs ₹7.5 per mandate plus ₹5 or ₹15 per debit. AutoPay activation is not self-serve ([Cashfree](https://www.cashfree.com/blog/recurring-payments-provider-india/)).

### 3.2 Recurring-payment rules (RBI)
- Recurring e-mandates need extra authentication at registration. After that, debits go through without it **up to ₹15,000 per transaction** (raised from ₹5,000 in June 2022).
- The ₹1 lakh limit applies only to mutual funds, insurance and credit-card bill payments (Dec 2023). See [RBI notification](https://rbi.org.in/Scripts/NotificationUser.aspx?Id=12570&Mode=0).
- Banks must send a pre-debit notice at least 24 hours before each debit.
- An "E-mandate Framework, 2026" consolidation reportedly keeps the same limits ([RBI directions](https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=13374); details UNVERIFIED).
- maply subscriptions of ₹399–₹2,999 sit well under the cap. Expect involuntary churn, because users can revoke UPI mandates in one tap. Build dunning and a "buy a pack instead" fallback.

### 3.3 RBI PPI rules: credits can stay outside RBI licensing if designed as a closed system
- The RBI PPI Master Direction (para 2.1) defines closed-system PPIs as "issued by an entity for facilitating the purchase of goods and services from that entity only and do not permit cash withdrawal". It also says they "cannot be used for payment or settlement for third party services".
- Their issue "is not classified as a payment system requiring approval / authorisation by RBI" ([RBI MD](https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12156), [RBI FAQ](https://www.rbi.org.in/commonman/english/scripts/FAQs.aspx?Id=2812)).
- **Design to stay closed:** credits redeemable only for maply's *own* services; no cash-out; no P2P transfers; no spending on third-party services such as paying a broker, surveyor, lawyer or builder through credits.
- If you later want credits to pay a lawyer's title report, invoice the lawyer's fee in rupees instead (you as merchant or marketplace). Otherwise you drift into a semi-closed PPI, which needs RBI authorization.
- Check whether RBI's late-2025 consolidation re-numbered the Master Direction (UNVERIFIED).

### 3.4 GST
- **Domestic sales:** SaaS and online services are taxed at 18%, and B2C prices must be shown GST-inclusive.
- **Timing:** for services, GST is due when the invoice is raised or payment is received, whichever is earlier. The conservative choice is to charge GST at pack purchase.
- **The "voucher" question:** the Finance Act 2025 omitted the voucher time-of-supply rules (sections 12(4)/13(4)) from 1-Oct-2025, and Circular 243/37/2024 treats vouchers as neither goods nor services. That raises an arguable "tax at redemption" position for credits ([TaxGuru](https://taxguru.in/goods-and-service-tax/union-budget-2025-exhaustive-analysis-changes-gst-law.html)). **Get a CA opinion; do not self-assess.**
- **Selling abroad:** an Indian supplier selling to foreign customers is making an *export* (zero-rated under IGST s.16), provided all five conditions in s.2(6) are met and an LUT is filed. OIDAR's 18% is the rule for *foreign* suppliers selling into India, not for Indian exporters ([Tally](https://tallysolutions.com/gst/gst-software-saas-exports-international-clients/)).
- For EU, US and UK consumers, you may also owe their VAT or sales tax (not researched here).

### 3.5 Consumer protection on expiring credits
- **Dark-pattern rules:** the CCPA's Dark Patterns Guidelines 2023 list 13 banned patterns, including subscription trap, drip pricing and "SaaS billing" ([TaxGuru text](https://taxguru.in/corporate-law/guidelines-prevention-regulation-dark-patterns-2023.html), [PIB](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2191948&reg=3&lang=2)).
- **No India rule found that specifically regulates credit expiry** (gap). Short, hidden expiry is still exposed as an unfair trade practice.
- **Recommendations:**
  - Purchased credits valid 12 months, which matches Anthropic's own terms.
  - Promo credits valid 30–90 days, labelled as such.
  - Show the expiry date in the wallet and send email reminders.
  - Refund unused purchased packs within 7 days.
  - One-click subscription cancel.
  - Show the full GST-inclusive price before payment.
- **Mobile apps:** selling digital credits inside an Android app means dealing with Google Play billing. User-choice billing in India still carries roughly 11–26% fees, per critics, and litigation is ongoing. Web-first checkout is the cheaper path.
- **Privacy:** DPDP Rules 2025 were notified on 14-Nov-2025; full obligations arrive by about May 2027 ([PIB PDF](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf)). Uploaded sale deeds and IDs are personal data, and Claude processing is offshore (US/global).

---

## 4. Unit economics: worked example (monthly, illustrative)
Assumptions (all UNVERIFIED):
- 20,000 verified monthly active users, each granted 30 free credits, with 50% of the grant used.
- 2% of users pay, at an average of ₹450 gross per month, using 80% of their credits.
- Average AI cost per credit used is about ₹0.17, which follows from the ~80%-margin pricing above.

| Line | ₹ / month |
|---|---|
| Gross bookings (400 payers × ₹450) | 1,80,000 |
| Net after GST and gateway | ~1,48,300 |
| AI cost from free users | 51,000 |
| AI cost from payers | 24,500 |
| **Total Claude cost** | **75,500 (~$840)** |
| Gross profit after AI cost | ~72,800 (49%) |
| With a 15% retry/failure buffer | ~41.5% margin |

Before maps tiles, Places API, 3D asset hosting, storage, support and marketing.

**What this shows:**
1. **The free tier, not payers, drives AI cost.** Each free credit is pure customer-acquisition spend, so free AI must be cheap Haiku features only.
2. About $840/month already exceeds Anthropic's Start-tier cap of $500.
3. Even with healthy per-feature margins, a consumer AI-credits business at this scale makes about **₹0.7 lakh gross profit per month**.
4. For comparison, 20 builder or developer subscriptions at ₹15,000/month (3D project showcase, AI listing copy, lead chat) give about ₹2.47 lakh net with lower AI cost.

---

## 5. Blunt assessment
- **Buyers transact rarely.** A home or plot purchase happens once every several years. Usage is bursty: about 2–8 weeks of intense research, then nothing. That fits **one-time packs plus a "Search Pass" (for example ₹999 for 60 days)**, not monthly subscriptions. Subscription retention will be poor.
- **AI is a feature, not the business.** The money in Indian real-estate platforms is in leads, featured listings, developer and broker subscriptions, home loans, legal or title services, and interiors. Use Claude credits to make those products better and to gate premium analyses. Do not expect credits to be the main revenue line.
- **The highest-value questions are the riskiest.** Title, land-conversion and RERA questions need verified government data and a lawyer under the Usage Policy's legal high-risk rules. An LLM hallucinating a survey number or encumbrance status is a liability event.
- **Promotional credits mask true COGS.** Model everything at list price.
- **The "3D house customization" magic comes mostly from the 3D engine and asset library, not Claude.** Claude's part (turning prompts into parameters) is cheap. Rendering, GLB assets and photoreal images are separate cost centres not covered here.