# Completeness critic and gap-filler: maply founder report

**Scope and limits.** I listed the questions this founder still can't answer from the seven tracks, then researched the ones the network allowed. The shared web-search budget was used up before I started; my first search returned "this turn's web search budget is used up". The only hosts I could fetch were anthropic.com, platform.claude.com, cloud.google.com and registry.npmjs.org. mapbhoomi.com, okara.ai, rbi.org.in, IP India, India Code, MCA and the Indian press all failed DNS. So:
- Every Anthropic and Google fact below was read directly from the live pages today (2026-11-27).
- Indian payments, tax and trademark points come from background knowledge and are marked **UNVERIFIED**.
- MapBhoomi's pricing remains unknown.

---

## 1. Gaps and contradictions that matter for the decision

| # | Gap or contradiction across tracks | Why it decides things | Status after this pass |
|---|---|---|---|
| G1 | Can the founder legally sell "credits" that are spent on Claude, and what happens to the Claude credits he already holds? | Core of the business model | **Answered (verified)**, §2 |
| G2 | Do the credit unit economics work? Tracks gave 75–92% vs 74–86% margins, with GST confusion | Pricing | **Answered (verified prices, my own model)**, §3 |
| G3 | Map provider conflict. One track says Google imagery works "only via Google's SDK". The checker says the Map Tiles API works with third-party renderers. No track checked whether Google's terms allow a plot marketplace at all | Architecture lock-in, legal | **Answered (verified ToS)**, §4 |
| G4 | Can Claude read plot layouts? Tracks agree "not coordinates" but give no mechanism or cost | Onboarding cost | **Answered (verified docs)**, §5 |
| G5 | Which AI features are "high-risk" under Anthropic's policy? One track treats all legal/title work as off-limits; the checker says that overstates it | Feature scope | **Answered (verified AUP)**, §6 |
| G6 | Who pays: developers (B2B) or buyers (B2C credits)? | Decides almost everything | **Reasoned answer, no new data**, §7 |
| G7 | MapBhoomi's actual price, and whether it has real 3D | Competitive position | **Unresolved**: site blocked. How to settle it is in §8 |
| G8 | Which Okara the founder means (chat-era UI or AI-CMO v2) | Design brief | **Unresolved**: founder must answer |
| G9 | Indian RBI PPI, GST and trademark for "maply" | Launch compliance | **UNVERIFIED** (knowledge only), §2.4 |
| G10 | Library versions to pin | Build start | **Verified on npm**, §5.3 |

---

## 2. G1: Is the Claude-credits model allowed, and what are the founder's existing credits worth?

### 2.1 What Anthropic's terms allow (verified)
- **Allowed:** using Claude in your own product. The Commercial Terms (effective Jun 17, 2025) let customers use the Services "to power products and services Customer makes available to its own customers and end users" (§A.1) ([Commercial Terms](https://www.anthropic.com/legal/commercial-terms)).
- **Not allowed without approval:** reselling. Customers must not "resell the Services except as expressly approved by Anthropic" or "build a competing product or service" (§D.4(a)) ([Commercial Terms](https://www.anthropic.com/legal/commercial-terms)).
- **Not allowed: proxying.** The Usage Policy (effective Nov 12, 2026) bans attempts to "Resell, proxy, or otherwise provide access to Claude through unauthorized means" ([AUP](https://www.anthropic.com/legal/aup)).
- **Required: two notices.**
  - Users must be told that "factual assertions in Outputs should not be relied upon" (§D.3) ([Commercial Terms](https://www.anthropic.com/legal/commercial-terms)). In real estate, every number (area, setback, distance, price) therefore has to come from your database, not from the model.
  - Consumer chatbots "must disclose to users that they are interacting with AI rather than a human" ([AUP](https://www.anthropic.com/legal/aup)).
- **Price changes:** Anthropic can change published rates effective "30 days after the updates are posted" (§H.1). Your credit-to-token conversion must be a config value, not a hard-coded constant.
- **India is supported:** India is on the supported-countries list. Use is restricted for users "physically located in an unsupported region" (China and Russia, for example), which matters if NRIs abroad are a target ([Supported Regions](https://www.anthropic.com/supported-countries)).

**Verdict:** "Buy maply credits, spend them on maply features (house design, bylaw report, layout digitisation)" is permitted. "Buy credits to chat with Claude", or an Okara-style "pick any model" chat, drifts toward resale or proxying. Keep every AI surface tied to real estate, and do not brand the currency "Claude credits".

### 2.2 The founder's existing Claude credits are a subsidy with an expiry date (verified)
From Anthropic's [Supplemental Credits Terms](https://www.anthropic.com/legal/credit-terms):
- Purchased "Usage Credits expire one calendar year from the date Anthropic sends the Confirmation Notice".
- Promotional credits "expire at the time indicated when issued".
- All credits "are non-refundable".
- "Customer may not transfer or sell Credits".
- Credits "may only be used by the holder of the Anthropic account".

Spending them through your own product is fine, since you are the account holder. But they cannot be handed to users, and they cannot back a long-lived consumer balance. **Treat them as 6–12 months of free cost of goods for development and the pilot, not as part of the model.** UNVERIFIED: credits bundled with a Max or Team subscription are monthly and capped. Check the Console Billing page for the real amount and expiry.

### 2.3 Spend caps will hard-stop the product (verified)
[Rate-limits doc](https://platform.claude.com/docs/en/api/rate-limits):
- Monthly spend caps are **Start $500, Build $1,000, Scale $200,000**.
- New orgs "may start in the Evaluation tier, with limits below the standard limits".
- At the cap, the API returns HTTP 429 with error code `enforced_spend_limit_reached` and **no `retry-after` header**. Usage stays paused until 00:00 UTC on the 1st.
- Ramp limits also throttle sudden spikes (`ramp_limit_exceeded`).

What to do:
- Request a tier increase before launch.
- Handle the spend-cap error by degrading gracefully: queue jobs, show "design queued". Do not retry, because retries fail until access resumes.

### 2.4 Indian payments and tax for the credit wallet (UNVERIFIED, needs a CA or lawyer)
- A wallet redeemable only for the issuer's own services is a closed-system PPI under RBI's PPI Master Direction (2021). As I recall, closed-system PPIs need no RBI authorisation.
- That exemption holds only if credits **cannot be cashed out, transferred between users, or used to pay third parties** (brokers, lawyers, builders). If credits ever pay a construction partner, you leave the safe harbour.
- GST: charge 18% when credits are sold. Treating the payment as an advance for services is the conservative reading.
- Disclose expiry and refund terms clearly. CCPA's 2023 dark-pattern guidelines name "subscription trap" and "drip pricing".
- An iOS app selling digital credits generally has to use Apple in-app purchase. Sell on the web.

---

## 3. G2: Unit economics with verified prices

Prices come from the live [pricing page](https://platform.claude.com/docs/en/about-claude/pricing), in USD per million tokens:

| Model | Input | Output | Cache read | Notes |
|---|---|---|---|---|
| Haiku 5.5 | $0.10 | $0.50 | $0.01 | Prompts over 100K tokens pay **$0.50 / $2.50 for the whole request**, and cache reads count toward that 100K |
| Sonnet 5.5 | $2 | $10 | $0.10 | |
| Opus 5.5 | $4 | $20 | $0.20 | |

- Batch processing is 50% off.
- Claude 4.7+ tokenizer "produces approximately 30% more tokens".
- Image cost is `⌈w/28⌉×⌈h/28⌉` visual tokens, capped at 4,784 per image (2,576 px long edge) on 4.7+ models ([vision docs](https://platform.claude.com/docs/en/build-with-claude/vision)).

My per-action estimates. These are list prices and **assumptions**; measure with `count_tokens` and the usage fields before pricing.

| Action | Model | Assumed tokens | Cost (USD) |
|---|---|---|---|
| Digitise a layout: label 12 image tiles (plot numbers, dimension tables, consistency check) | Sonnet 5.5, batch | 12×4,784 + 4K ≈ 61K in, 8K out | ≈ $0.20 live / **$0.10 batch** |
| One house-design turn: brief → parametric JSON | Sonnet 5.5 | 6K cached system + 4K new in, 5K out (incl. thinking) | ≈ **$0.06** |
| Full 10-turn design session | Sonnet 5.5 | growing history, cached | ≈ $0.40–0.80 |
| Plot Q&A chat message | Haiku 5.5 | 4K in, 1K out | ≈ **$0.001** |
| Summarise a 15-page scanned EC or sale deed | Sonnet 5.5 | 15×~4.8K ≈ 72K in, 6K out | ≈ **$0.21** |

**What this means: AI cost of goods is not the problem.**
- At ₹90/$ (UNVERIFIED FX), a full design session costs about ₹35–70.
- At ₹1 per credit including GST, net revenue is ₹0.847 per credit after GST. After ~2.36% gateway fees, a 200-credit design session priced at ₹200 nets about ₹165, so AI gross margin is roughly 60–80%.
- The credits track's 92% figure only appears if GST is counted as revenue, which the fact-checker correctly flagged.
- The real economic risks:
  1. **Willingness to pay.** Plot buyers transact once or twice in a lifetime.
  2. **Free-tier farming** with cheap SIMs.
  3. **Spend-cap outages** (§2.3).
  4. **The Haiku 100K cliff.** Bundling several deeds into one Haiku call silently costs 5× more.

The 3D configurator itself runs client-side in three.js, so it costs engineering time rather than per-use spend.

---

## 4. G3: Map provider. The tracks conflicted, and the terms settle it (verified)

Google Maps Platform ToS ([terms](https://cloud.google.com/maps-platform/terms), last modified Aug 26, 2026), §3.2.3:
- **(d) No re-creating Google products.** Example (iii): customers will not "use the Google Maps Core Services in a listings or directory service or to create or augment an advertising product".
- **(e) No use with non-Google maps.** Customers "will not use the Google Maps Core Services with or near a non-Google Map in a Customer Application", including "link a Google Map to non-Google Maps Content or a non-Google Map".
- **(c)(vii) No AI training.** No using "Google Maps Content to improve machine learning and artificial intelligence models, including to train, test, validate or fine-tune".

The [Core Services list](https://cloud.google.com/maps-platform/terms/maps-services) (modified Oct 28, 2026) explicitly includes **Map Tiles API**, Maps JavaScript API, Places and Google Earth. So the checker was right that 3D Tiles can feed CesiumJS or deck.gl, but **the listings, non-Google-map and AI-training restrictions still apply to every Google route**.

A plot marketplace showing developer listings over Google imagery is squarely in the "listings or directory service" example. Some portals may use Google under negotiated enterprise terms (UNVERIFIED); a startup should not assume it can.

**Decision:**
- Use MapLibre GL JS (BSD-3) with a non-Google basemap and Esri or commercial satellite imagery. Use your own drone orthophotos for hero projects. This was tech3d's pick, and it stands.
- Never mix Google content into the same screen.
- Separately, show India's boundaries as the Survey of India depicts them (OSM default styles do not), and keep sub-metre georeferenced data in India-region storage (2021 Geospatial Guidelines; UNVERIFIED thresholds).

---

## 5. G4: Can Claude digitise layouts? Partly. Here is the mechanism (verified)

### 5.1 What the docs say
- Images larger than the model's limit are downscaled to **2,576 px long edge / 4,784 visual tokens** on 4.7+ models.
- Max image is 8000×8000 px. Requests with more than 20 images face a stricter ~3,000 px per-image limit.
- The docs warn that "coordinate and localization outputs are approximate" and that Claude "might hallucinate or make mistakes when interpreting low-quality, rotated, or very small images" ([vision](https://platform.claude.com/docs/en/build-with-claude/vision)).

A typical A0/A1 DTCP or HMDA layout with 200–400 plots, sent as one image, is shrunk so far that plot numbers become a few pixels tall. **Sending the whole sheet will fail.**

### 5.2 The pipeline that works
1. **Geometry deterministically.**
   - DXF: parse closed polylines with ezdxf.
   - Scans: OpenCV contour detection or potrace.
2. **Tile the sheet** into overlapping crops of about 2,500 px or less. Send the crops to Claude with each candidate polygon's ID drawn on it. Claude returns labels (plot number, dimensions, facing, road width), not coordinates.
3. **Cross-check in code.** Compare area from the polygon against area from the dimensions. Flag missing or duplicate numbers and ask for human review in an editor.
4. **Georeference manually** with 3–4 control points or survey coordinates, and label the result "indicative".

The cost is about $0.10 per project in batch mode, so price this as a developer onboarding fee, not consumer credits. Benchmark it on 20 real layouts before promising self-serve.

### 5.3 Versions to pin (npm registry, today)
- `maplibre-gl` latest is **6.20.0, published today**. Pin **6.18.0**, the newest release at least two weeks old.
- `three` 0.187.0 (Oct 30), `@react-three/fiber` 9.8.2, `@react-three/drei` 10.7.9 and `@sparkjsdev/spark` 2.4.0 are all MIT and fine to pin.
- `pmtiles` 4.5.0 is BSD-3.
- `@anthropic-ai/sdk` latest is 1.14.0 (Nov 24). The newest release at least two weeks old is 1.8.0.

---

## 6. G5: Which AI features are "high-risk"? (verified AUP)

A qualified person must review any **High-risk AI Recommendation**, and the recipient must be told AI was used ([AUP](https://www.anthropic.com/legal/aup)). Relevant areas:
- **Legal:** "advising an individual on their legal rights, obligations, or liability … or on what to do in a specific legal matter … preparing legal documents for them to sign or file".
- **Housing:** "approving, denying, or ranking a rental or purchase application".
- **Finance:** personalised buy/sell/hold of investment products such as securities, funds, digital assets or annuities.

**Exclusions** (not high-risk):
- "General information or educational content", meaning explaining a law without applying it to the individual's circumstances.
- "Internal drafting, research, summarization, or analysis".
- "Business operations that do not advise or decide about a specific individual".

**So the ai_features and credits tracks were too restrictive.** These are fine with an AI disclosure:
- "Explain what this EC says"
- "Summarise this layout approval"
- "Show what G.O.168 setbacks mean for a 30×40 plot"

These need a lawyer in the loop, sold as a paid hand-off:
- "This title is clear, buy it"
- Drafting the sale agreement for the buyer to sign

Do not build buyer-ranking or loan-eligibility scoring.

---

## 7. G6: Who pays? A reasoned answer

No track found Indian market data on whether buyers will pay for AI tools; that gap stands. What the evidence does show:
- At least seven to twelve Indian vendors sell interactive plot maps, all quote-based. Freelancers quote ₹1,500–12,500 per map (competitors track, unverified).
- Blindersoe/MapBhoomi markets to developers.
- Developers already pay for leads (CPL ₹300–2,500, one agency's figures, unverified).

Every signal says **money flows from developers and from downstream services (construction, interiors, loans), not from plot buyers paying for software.**

The founder's credit idea still works, but as the **second** revenue line:
- **Developer pays** a per-project SaaS fee. That fee includes digitising the layout and an embedded "build your house on plot 42" configurator. The configurator is the lead magnet that separates maply from the commodity map vendors.
- **Buyer gets** free low-detail designs, and spends credits on concrete deliverables:
  - a dimensioned floor-plan PDF
  - a bylaw compliance sheet
  - a rough BOQ cost estimate
  - a rendered walkthrough
  - a document summary
- **Referral revenue** comes from construction and interior partners. A buyer who has designed a house on a specific plot is a very warm lead. Watch the closed-PPI rule: credits must not pay partners.

---

## 8. What is still unresolved, and how to settle it fast
1. **MapBhoomi's price and 3D capability (G7).** Allow mapbhoomi.com and blindersoe.com in network settings and run the Playwright capture, or do a 30-minute demo call as a prospective developer. Until then, "MapBhoomi has no 3D" is **not established**; it is only unobserved.
2. **Okara version (G8).** Ask the founder for three screenshots he likes. Okara has pivoted twice; copy its *principles* (restraint, one primary action, a conversational entry point), not its pixels or tokens.
3. **Trademark.** maply.com is reportedly an existing mapping SaaS (UNVERIFIED). Search IP India TMR classes 9, 42 and 36 before spending on brand.
4. **Survey data access.** Land-record portals (Bhu Bharati, Meebhoomi, Bhoomi) prohibit automated access, per the market_legal track (UNVERIFIED). Use document upload by users or a licensed data partner, not scraping.
5. **Google 3D Tiles coverage of target towns.** Probably absent in peri-urban AP/Telangana (UNVERIFIED). Under §4 it doesn't matter, because Google should not be used for listings anyway.

---

## 9. Blunt overall assessment

**What is strong**
- **The 3D-house-on-your-plot idea is the one real differentiator.** It answers the buyer's actual question: what can I build here, will it pass bylaws, and what will it cost. Current tools show this weakly; Plotex, for example, says its 3D conversion is done manually (competitors track).
- **Claude fits the narrow jobs well**, all verified as cheap: turning a fuzzy brief into typed parameters, labelling plots on tiled layouts, summarising documents, and explaining bylaws. Cost per action is cents (§3).
- **The open-source web stack** (MapLibre, three.js/R3F, PostGIS) is mature, permissively licensed and has no per-load fees.
- **A conversational, low-chrome UI** (the Okara influence) suits a guided "describe your dream house" flow.

**What is flawed**
1. **"Copy MapBhoomi" is the wrong anchor.** A 2D inventory map is a commodity with a dozen Indian vendors and no moat. If maply launches as another plot-map tool, it competes on price with freelancers.
2. **B2C credits as the main revenue line will likely fail.** Buyers transact rarely. AI cost is not the issue (§3); demand is. Credits belong on deliverables, with the developer as the anchor payer.
3. **"3D houses with customisation" is the hardest engineering in the plan, and Claude can't do it.** It needs a deterministic parametric generator with bylaw constraints. Scope it to 4–6 standard plot sizes (for example 30×40, 30×50, 40×60) and 3–4 house templates for one state's rules at first. A general "design anything" tool is a year-long trap.
4. **Google Maps is effectively off the table** for a listings product (§4). Any plan or mockup assuming Google satellite plus 3D buildings must change.
5. **Legal surface:** RERA advertising (registration number, s.3(2) small-project exemption), unapproved layouts, AI disclosure, the "don't rely on outputs" notice, and DPDP consent for leads. None of this blocks the plan, but it all has to be designed in.
6. **The brand** "maply" likely conflicts with an existing mapping brand (UNVERIFIED). An Okara look copied too closely invites a "clone" perception.

**What I would change**
- **Reposition:** "maply turns a plotted layout into a place buyers can design their future house on."
- **MVP (about 12 weeks, one city: Hyderabad or an AP Tier-2 town):**
  - Developer portal: upload a layout, get Claude-assisted digitisation with a correction editor, then a shareable MapLibre map with live availability.
  - Embedded buyer configurator: pick a plot, then a parametric house that meets TS setbacks, then a downloadable plan.
  - A credit wallet for premium outputs.
- **Pricing:** per-project developer fee (test ₹5–15k/project/month, UNVERIFIED guess; validate with 10 developer interviews) plus buyer credit packs (₹99–499) plus partner referrals.
- **Do not build at first:** generic AI chat, title verdicts, land-record scraping, Google imagery, AI mesh generation, native apps.
- **Before writing code:**
  1. Check the Claude credit balance and expiry, and request a tier increase.
  2. Run a trademark search.
  3. Get 3–5 developers to commit to a paid pilot.
  4. Benchmark Claude labelling on 20 real layouts.

---

**Sources read live this pass:** [Anthropic Commercial Terms](https://www.anthropic.com/legal/commercial-terms), [Credit Terms](https://www.anthropic.com/legal/credit-terms), [Usage Policy](https://www.anthropic.com/legal/aup), [Supported Regions](https://www.anthropic.com/supported-countries), [Pricing](https://platform.claude.com/docs/en/about-claude/pricing), [Rate limits](https://platform.claude.com/docs/en/api/rate-limits), [Vision](https://platform.claude.com/docs/en/build-with-claude/vision), [Google Maps Platform ToS](https://cloud.google.com/maps-platform/terms), [Google Maps Core Services list](https://cloud.google.com/maps-platform/terms/maps-services), and the npm registry. Raw Google terms text is saved at /tmp/claude-0/-home-user/018ab52b-2a5c-509f-afb5-89ea0b32986b/scratchpad/research/gmp/tos.html.txt. Memory: no stored notes bore on this task; nothing from memory was used.
RISKS
- Positioning risk: copying MapBhoomi's 2D inventory map enters a commoditised field of roughly 7-12 Indian vendors plus freelancers at Rs 1.5k-12.5k per map; without the plot-to-house configurator there is no moat.
- Revenue risk: B2C credits as the primary line likely fail because plot buyers transact once or twice in a lifetime. Developers and downstream partners (construction, interiors, loans) are where money flows.
- Google Maps is effectively unusable for a plot-listing marketplace (ToS 3.2.3(d)(iii) listings/directory ban, (e) no mixing with non-Google maps, (c)(vii) no AI training), including 3D Tiles via the Map Tiles API. Any design or mockup built on Google satellite and 3D must be redone.
- Operational risk: Anthropic spend caps ($500/$1,000 per month on Start/Build, lower in Evaluation) hard-stop all AI features mid-month with a 429 that has no retry-after. Request a tier increase before launch and degrade gracefully.
- The founder's existing Claude credits expire (purchased: 1 year; promotional: as issued), are non-refundable and non-transferable. Pricing on subsidised COGS will mislead early unit economics.
- Policy risk: a generic 'chat with Claude' or Okara-style multi-model chat sold for credits could be treated as resale or proxying under Commercial Terms D.4 and the AUP. Keep AI features scoped to real estate.
- Liability risk: title verdicts, 'approved layout' claims or AI-drafted agreements fall under the AUP Legal high-risk area (qualified human review plus disclosure) and expose the platform to buyer claims. Every number shown must come from the database, not the model (Commercial Terms D.3).
- Engineering scope trap: Claude cannot produce 3D geometry. The configurator needs a deterministic parametric engine with bylaw constraints; trying to support arbitrary plots and houses at launch will stall the product.
- Layout digitisation accuracy: whole-sheet scans are downscaled to a 2,576 px long edge, so plot numbers become illegible. Without tiling, deterministic vectorisation and a human correction editor, mislabelled plots create disputes.
- Haiku 5.5 cost cliff: any prompt over 100K tokens (including cache reads) pays 5x for the whole request. Multi-document jobs must be chunked or routed to Sonnet.
- Payments and regulatory (UNVERIFIED): credits must stay a closed-system PPI (no cash-out, transfers or third-party payments) to avoid RBI authorisation; 18% GST; CCPA dark-pattern rules on expiry and subscriptions; Apple IAP if sold in an iOS app.
- Brand risk (UNVERIFIED): 'maply' reportedly conflicts with an existing mapping SaaS at maply.com; a too-close Okara look invites a clone perception and trade-dress claims.
- Evidence risk: MapBhoomi pricing and 3D capability, Okara's actual design, and all Indian legal and market facts remain unverified because those hosts were blocked and the search budget was exhausted.
OPEN
- What exactly are the founder's Claude credits (purchased Console credits, a promo, a startup grant, or a Max/Team monthly allowance), how much is the balance, and when does it expire? This is shown on the Console Billing page.
- What is the Anthropic org's current usage tier (Evaluation/Start/Build), and can a tier increase be secured before launch?
- What does MapBhoomi actually charge, and does it render real 3D? This needs mapbhoomi.com and blindersoe.com allowed in network settings plus a Playwright capture, or a demo call.
- Which Okara does the founder mean as design inspiration (the Dec 2025 chat UI or the 2026 AI-CMO v2)? Ask for 3 specific screens he likes.
- Will 3-5 plotted-layout developers in the launch city commit to a paid pilot, and at what per-project price?
- What share of target developers can supply DXF/DWG instead of scanned PDFs? This sets the digitisation cost and human QA load.
- How accurately does tiled Claude labelling plus deterministic vectorisation work on 20 real DTCP/HMDA layouts?
- Which standard plot sizes and which state's setback/FAR rules (e.g., Telangana G.O.Ms.168) should the first parametric house templates cover?
- Is 'maply' available as a trademark in India (classes 9, 42, 36), and what is the fallback name?
- Is the closed-system PPI treatment and 18% GST-at-sale approach confirmed by a CA or lawyer for a non-expiring, non-transferable credit wallet?
- Which satellite imagery source (Esri session pricing, commercial vendor, or own drone orthophotos) has recent enough coverage of the launch city's peri-urban layouts, and do its terms allow tracing plot boundaries?
- Will credits ever be used toward partner services (construction, legal review)? If so, how will that be structured to stay outside RBI PPI licensing?