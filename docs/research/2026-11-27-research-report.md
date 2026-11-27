# maply: research report

> **Update, 27 Nov 2026 (founder decisions):** the first customer is **brokers**, served by several small credit-priced services. See [`../product/broker-studio-v1.md`](../product/broker-studio-v1.md). That replaces the "plot owner" wedge in §0.4 and §3. The **Okara design system is adopted**, with maply's own accent, art and copy; see [`../../design/`](../../design/). "maply" is a pilot name. Everything else below still stands.

**Date:** 27 Nov 2026. **Scope:** MapBhoomi and related platforms, the Okara design reference, the tech stack for maps and 3D, the Claude-powered credits model, and Indian market, legal and regulatory constraints.

**Method.** Seven research agents worked in parallel, and an adversarial fact-checker reviewed each one. A completeness critic then looked for gaps. After that, I captured mapbhoomi.com and okara.ai directly (Playwright screenshots, computed styles, page text, pricing pages), because the agents could not reach either site. The raw track reports and fact-check verdicts are in [`raw/`](raw/). Labels:
- **Verified**: read on the primary source today.
- **Reported**: secondary source, not re-checked.
- **UNVERIFIED**: background knowledge or estimate.

---

## 0. The short version

1. **Cloning MapBhoomi is the wrong plan.** It is no longer a small plot-map tool. It is now a full **plot-management and real-estate ERP** with:
   - an interactive 2D and 3D master plan on satellite imagery
   - CAD/PDF import
   - a buyer configurator ("Space Studio")
   - a buyer-facing map marketplace ("Explore")
   - an AI video engine
   - an **MCP server so Claude can read a developer's sales data**

   It sells from **₹30,000 one-time per layout** up to ₹6 lakh a year *(verified, §1)*. A clone would arrive late, with fewer features, into a category with 10+ Indian vendors.
2. **Don't copy Okara's UI.** Okara's current site is the marketing page for an "AI CMO" product. Its look is a warm-neutral, editorial SaaS style: Sora, DM Sans, JetBrains Mono, oatmeal greys, engraved illustrations *(verified, §4)*. Borrow the **principles**: calm chrome, one primary action, mono eyebrow labels, real product UI used as imagery. Copying the tokens or assets creates clone perception and IP risk. Its whitespace-heavy marketing style also doesn't suit a dense map or 3D tool.
3. **Selling Claude credits to plot *shoppers* won't pay the bills.** They buy once or twice in a lifetime. The credit model makes sense only when it is **tied to a concrete deliverable for someone about to spend lakhs**. That person is most plausibly the **plot owner who is about to build a house**, or the developer. It also only works when it is **framed as maply features, not "Claude access"**, because reselling or proxying Claude is prohibited.
4. **The idea with the most potential: "design and cost your house on your plot."** A plot owner draws or picks their plot on the map and gets:
   - a bylaw-compliant buildable envelope (setbacks, FAR)
   - an AI-proposed, editable 3D house
   - a Vastu score
   - a cost/BOQ estimate and a plan PDF
   - a hand-off to architects and builders

   Claude turns the brief into parameters and explains the results. Deterministic code owns the geometry, the rules and every number. This is a **hypothesis to validate**, not a proven market. MapBhoomi's "buyer configurator" may overlap, so look at a demo before committing (§3).
5. **Google Maps is effectively out** for a listings product. Its terms ban listings and directory use, mixing with non-Google maps, and tracing from imagery *(verified ToS, §5)*. Use MapLibre with Esri or commercial imagery and your own drone orthophotos.
6. **AI cost is not the risk; demand is.** Typical Claude calls cost $0.001–$0.25 *(verified prices, §6)*. The real risks are willingness to pay, free-tier abuse, Anthropic spend caps ($500 or $1,000/month on the lower tiers) and liability for wrong facts.

**Decide before writing code:** who pays (§7), which wedge (§3), and whether "maply" is a safe brand name. Note that maply.com is reported to be an existing mapping SaaS *(reported, §9)*.

---

## 1. MapBhoomi, as it actually is today (first-hand, 27 Nov 2026)

The research agents could not reach mapbhoomi.com and worked from old search snippets that described a simple "draw plots on a site plan" tool. **That picture is out of date.** I loaded the live site, its `llms.txt` ([raw copy](raw/mapbhoomi-llms.txt)), the pricing pages and the route table.

### 1.1 What it is
- **Company:** Blindersoe Private Limited, Kurnool, Andhra Pradesh (from schema.org data on the homepage). Tracxn lists it as unfunded and incorporated in Jan 2023 *(reported)*.
- **Tagline:** "The AI layer for physical spaces. Build your project in 3D. Sell from it."
- **Pipeline as sold:** upload the layout (PDF/JPG/CAD) → **Map Studio** (trace plots with snapping, or import DXF/PDF with layer guessing) → inventory table → **Master Plan Studio** (auto-dressed 3D master plan with roads, villas, 60+ amenities, day/golden-hour/night lighting, 4K stills and 360° video) → **Satellite 3D** (align by four corners on the satellite map) → share a link, QR code or embed, then capture leads and site visits.
- **Modules** (each one can be switched on separately):
  - pricing and cost sheets
  - pre-sales CRM
  - Meta lead ads
  - sales and collections (holds, EOIs, launch-day allotment)
  - online payments (Razorpay, Cashfree, PayU, PhonePe, Stripe and others)
  - buyer portal
  - channel partners (commissions, TDS 194H)
  - WhatsApp, accounting, RERA escrow
  - construction (materials, labour, RA bills), HR and payroll
  - rentals and leasing
  - managed farms
  - builder websites
  - **Explore listings**: a buyer-facing map marketplace, "Plots for sale in Hyderabad"
  - **Space Studio**: "3D apartments and villas: home plans traced from drawings with AI, towers with live availability, furnished interiors, walk-throughs and a **buyer configurator**"
  - **AI assistant (MCP)**: a read-only MCP server so Claude or Cursor can query live sales data, plus AI setup from a brochure or Excel with human approval
  - **AI Video Engine**: walkthroughs and reels in 9 Indian languages, **₹2,000 + GST per video**
- **Horizontal ambitions:** the site has SEO pages for hospitals, hotels, parking, data centres, exhibitions, solar farms and more, and its route table lists about 1,683 named routes (app and marketing combined). They are going after "inventory on a map" well beyond real estate.
- **Stack** (from the network requests and HTML):
  - Laravel + Inertia + React, built with Vite (Ziggy routes, `/build/assets/*.js`)
  - shadcn-style UI on the Geist font with oklch colours, a dark-first marketing site
  - Cloudflare
  - REST API, OAuth and MCP endpoints
- **3D on "the Google satellite map"** is how they describe it. If that means Google Maps Platform imagery with their own plot overlays, it sits close to Google's "listings or directory" and "no tracing" restrictions (§5). That is their risk. Don't copy it.

### 1.2 Pricing (verified on the pricing pages, GST extra)

| Offer | Price | What you get |
|---|---|---|
| Interactive layout, made by their team | **One-time ₹30,000 (≤100 plots), ₹55k (≤250), ₹80k (≤500), ₹1.05L (≤750), ₹1.3L (≤1,000)**. Apartments ₹50k–₹2.5L | Clickable layout, live availability, share link and embed, staff view, **lifetime access, no yearly fee** |
| Set up by their team (yearly) | Essential **₹30k/yr**, Growth ₹60k/yr, Premier ₹1.2L/yr, Enterprise ₹2L/yr, plus one-time mapping from ₹30k per project | 6 to all modules, 4–50 staff logins |
| Studio (DIY, every module) | **₹3,00,000/yr** (10k units, 100 GB) and Studio Unlimited **₹6,00,000/yr** (20k units, white-label, WhatsApp from your number) | Unlimited projects and logins |
| AI Video | ₹2,000 + GST per video, 3 revisions | |

![MapBhoomi 3D master plan page](img/mapbhoomi-3d-master-plan.png)

### 1.3 Where MapBhoomi is weak (your openings)
- **It is built for the developer's back office.** It is a big ERP, with sales-led setup and a dark marketing site full of feature lists. A developer who only wants a beautiful, fast, mobile-first buyer experience gets an ERP.
- **The buyer is a viewer, not a customer.** Buyers browse, enquire and pay instalments. Nothing here helps a **plot owner design, check and cost a house**. Space Studio's "buyer configurator" seems aimed at developer villa and apartment types. Confirm this in a demo.
- **Trust signals are weak:**
  - self-reported "200+ companies" versus ZoomInfo's "100+"
  - a 4.9★ rating from its own schema markup, with 0 Facebook reviews
  - testimonials reused across pages *(reported, from the agents)*
- **Their satellite 3D may rely on Google imagery**, which is a ToS exposure.
- **The surface is broad but shallow.** Building 20+ modules with a small team usually means some are thin. Test the 3D, Space Studio and the AI parts hands-on before assuming they're good.

**Action:** book their free demo as a prospective developer. Look closely at Space Studio, the buyer configurator, the 3D quality on a ₹15k Android phone, and how they handle bylaws, if at all.

---

## 2. The landscape (India first, then global)

The agents found **at least 10–12 Indian "interactive plot layout" vendors**:
- MapBhoomi/Blindersoe, Plotex, Naavik Plotter, Naksha, Layouts360, BrickBytes
- The Layout Studio, PlotPro, Interactive3D, Plots99, Mappingg, SiteBoard, PlotLive/Renderaura, Givni, Khurana Web Services

Pricing is mostly quote-based. Plotex says its "3D" conversion is done manually. Freelancers quote ₹1,500–12,500 for a one-off clickable plot map *(reported)*. **A 2D interactive plot map is a commodity.**

| Segment | Players | Who pays | Notes |
|---|---|---|---|
| Plot-inventory SaaS | MapBhoomi (most complete, verified), Plotex, Naavik, Layouts360, SiteBoard… | Developers | Crowded, relationship sales, ₹30k-per-layout anchor |
| Immersive 3D studios | PropVR (Square Yards, acquired 2021), PropViz (MagicBricks majority stake, Dec 2024), Flik, SQUAREI | Developers, per project | Unreal/pixel-streaming, ₹ lakhs per project, services moat |
| Portals | 99acres (FY26 revenue ₹488 Cr, loss ₹59 Cr), MagicBricks, Housing, Square Yards (~₹2,086 Cr FY26) | Developer ad budgets | Own buyer traffic; buying 3D rather than building it *(reported)* |
| Land records / title | Landeed (YC; ~$13M+ raised; LandGPT, "Terra"), 1acre.in (Telangana, 19 map layers) | Buyers, lenders | Landeed is the funded AI-on-land-records player, so a partner rather than a competitor |
| Govt data | Bhu Bharati (TG, replaced Dharani in Apr 2025), Meebhoomi plus AP Resurvey 2.0 (drone-based), Bhoomi/Dishaank (KA), Bhunaksha (NIC), Bhuvan, NAKSHA/ULPIN | Free | Not legal-grade, scraping risky; AP resurvey is producing modern parcel geometry |
| Global "configure a home on a lot" | **Higharc** (US, $95M Series C, Jun 2026), Zonda Envision, Anewgo | US builders | Shows "lot + configurable 3D house + cost" is a fundable business, builder-paid |
| Global parcel mapping | Land id ($7–67/mo, ~45k users), Regrid, LandGlide, Acres | Agents, landowners | Even the leader is a modest business |
| AI home design on credits | Maket.ai (30 free; $20 for 300, $100 for 3,000; floor plan = 20 credits) | Homeowners | Consumer credit model exists, at small scale |
| Browser BIM | Snaptrude (Indian-origin, ~$22M raised) | Architects | Pro tool, not consumer |

Details and sources: [`raw/competitors_report.md`](raw/competitors_report.md). The fact-checker's notes are in [`raw/competitors_verify.md`](raw/competitors_verify.md). Many figures there could not be re-checked live and are marked as such.

---

## 3. Where the gap is now (revised after seeing MapBhoomi)

| Candidate wedge | Who pays | Competition | Verdict |
|---|---|---|---|
| **A. "Build on your plot"**: a plot owner or near-buyer places the plot on the map → bylaw envelope → AI-proposed parametric 3D house → Vastu score → cost/BOQ estimate → plan PDF → architect/builder hand-off | Plot owner (credits for deliverables), plus referral fees from builders, architects and material partners, plus developers embedding it as a lead magnet | Nobody found in India doing this for individual plot owners (MapBhoomi's Space Studio needs checking); Higharc/Zonda prove it in the US for builders | **Recommended, as a hypothesis to validate** |
| B. Another developer plot-map/ERP | Developers | MapBhoomi plus 10+ others, a ₹30k anchor, ERP depth you can't match quickly | **Don't** |
| C. Trust layer: overlay the developer layout on the survey number, RERA and FTL/lake buffers | Buyers, banks | Landeed, 1acre partly | Valuable, but data is poor and liability is high. Later, and with partners |
| D. Pure B2C AI "property chat" on credits | Plot shoppers | Portals plus free govt portals | Low frequency; Claude reseller/proxy risk |

**Why A has the best odds.** The person paying is about to spend tens of lakhs on construction. A ₹499–₹4,999 deliverable that answers "what can I legally build here, how will it look, does it pass Vastu, and what will it cost?" is cheap next to that spend. It needs no developer sales cycle. It complements MapBhoomi rather than competing with it, and developers can embed it on their layouts as "see your future home on plot 42", which makes it B2B2C.

**What makes A hard:**
1. **Bylaws differ by state and authority**: TG G.O.Ms.168, BBMP, DTCP and so on. Start with **one authority, 4–6 standard plot sizes and 3–4 house templates**.
2. **The house generator is real engineering.** A rectangle-packing room solver plus extrusion with roofs and stairs is roughly 3–6 weeks for a solid v1, plus months of polish.
3. **Cost estimates need local rates and disclaimers.**
4. **People will treat outputs as buildable.** Watermark them "concept, not for sanction".

**How to validate before building:** interview 15–20 people who own a plot and plan to build within 12 months (Hyderabad/AP). Show a clickable mockup and ask them to pre-pay ₹499 for a "plan + cost estimate". Separately, ask 5 developers whether they'd embed it on their layouts.

---

## 4. Okara design teardown (measured on okara.ai, 27 Nov 2026)

**Context first.** Okara has changed identity at least twice:
- Dec 2025: a private multi-model chat app
- Mar 2026: "AI CMO"
- Aug 2026: AI CMO v2 *(reported)*

The live site is a marketing page for an AI-marketing-agent SaaS, with a Black Friday banner, a cookie modal and a sales popup. **Tell me which Okara screens you mean**: the current site, the logged-in dashboard, or the old chat app.

![Okara hero](img/okara-hero.png)
![Okara product mock](img/okara-app-mock.png)
![Okara section](img/okara-section.png)

### 4.1 What the page actually uses (computed styles)
- **Stack:** Next.js (`/_next/` assets), Tailwind, and shadcn-style CSS variables in HSL. No Framer Motion, GSAP or Lenis was detected. About 30 CSS keyframe animations (fade-in-up, shimmer, stair-rise, marquee scroll).
- **Typefaces** (Google Fonts):
  - **Sora** for display. h1 is 60px/63px, weight 600, tracking −2.4px (−0.04em); h2 is 40px/46px, weight 500, tracking −1.2px.
  - **DM Sans** for body, 16/24; lead paragraphs 18–19px in grey.
  - **JetBrains Mono** for eyebrow labels, 11px uppercase with +0.66px tracking: "STEP 1 — RESEARCH", "SOCIAL", "CUSTOMER STORY".
- **Palette:** a custom "oatmeal" warm-neutral ramp plus black primary.

  | Role | Value |
  |---|---|
  | page background | `hsl(60 9% 98%)` ≈ #FAFAF9 |
  | cards | white |
  | text | near-black `#16171A` |
  | secondary text | `#6B7079` |
  | tertiary text | `#9A9EA6` |
  | hairline borders | oatmeal-400 `#E4DDCD` |
  | primary button | black `#000` / `#16171A` with white text |
  | accents (sparing) | "auric red" `hsl(0 100% 70%)` and "aqua green" `hsl(171 100% 35%)` |
  | status green | `#34BC48` |

- **Shape:** base radius 8px (`--radius: .5rem`); 99px pills for chips and tags. Shadows are soft, long and low, e.g. `0 24px 60px -24px rgba(22,23,26,.22)`, plus 1px ring borders.
- **Layout signature:** a thin-ruled page frame with "+" crosshair marks at the corners, full-width hairline grid rows (the logo wall), and narrow centred hero copy.
- **Imagery:** **real product UI** shown as the hero, on top of **engraved/linocut-style illustrations** (blue ink on paper texture, ruler tick marks). Very few stock photos.
- **Motion:** 0.2s ease on colour and border hovers; content reveals at 0.8s with `cubic-bezier(.2,.7,.2,1)`; accordions animate `grid-template-rows` at 0.45s.
- **Patterns:**
  - URL-input-as-hero-CTA ("yourcompany.com → Start Free")
  - "Free to start · No credit card required" under the CTA
  - numbered agent list with an active item and a detail panel
  - step-by-step sections
  - an "agent terminal" activity log in the app
  - per-action credit pricing in the product *(reported from their docs)*

Full extracted data: [`raw/okara-computed-styles.json`](raw/okara-computed-styles.json).

### 4.2 What to borrow and what not to
**Borrow:**
- Warm neutrals with a black primary (calm chrome lets map colours carry the meaning).
- A serif-free display face with tight negative tracking for headlines.
- Mono uppercase eyebrows for metadata: survey numbers, plot IDs, coordinates and areas suit mono well.
- Product-as-hero imagery.
- "Paste one thing" onboarding. In maply this becomes "drop your plot location, or pick it on the map".
- A visible AI activity log for long jobs ("reading layout → 142 plots → computing setbacks…").
- Per-action credit prices shown on the button.

**Don't borrow:**
- Marketing whitespace inside the app. Map tools need density: 12–14px UI text, 32px controls, an edge-to-edge map.
- Scroll-reveal motion and blur over WebGL, which costs frame time on mid-range Android.
- Upsell popups, countdown banners and the sales-chat bubble.
- Okara's exact tokens, fonts as a set, illustrations, copy or the "agent terminal" framing. Those are what make someone say "Okara clone".

### 4.3 Proposed maply tokens (own identity, same design language)
Mood: warm "survey paper" neutrals, one confident accent, mono for data. The display face is swapped on purpose: **Manrope or Instrument Sans** for display, **Inter or Noto Sans** for UI because it covers **Telugu, Kannada, Tamil and Hindi**, which Okara's fonts do not, and **JetBrains Mono or IBM Plex Mono** for data.

```css
:root {
  --bg:#F8F6F1; --surface:#FFFFFF; --surface-2:#F1EDE4; --border:#E3DCCD; --border-strong:#CBC2B0;
  --text:#191714; --text-2:#5E584D; --text-3:#8C8577;
  --primary:#121110; --on-primary:#FFFFFF;          /* black CTA, like the reference */
  --accent:#0F6E66; --accent-soft:#E2F0EE;          /* "survey teal": maply's own */
  --plot-available:#2F9E5B; --plot-hold:#E0A21A; --plot-sold:#C2453A; --plot-selected:#0F6E66;
  --credit:#B7791F;
  --radius-sm:6px; --radius:10px; --radius-lg:16px; --radius-pill:999px;
  --shadow-float:0 24px 60px -28px rgb(25 23 20 / .28);
  --font-display:"Manrope",system-ui,sans-serif; --font-ui:"Inter","Noto Sans",system-ui,sans-serif;
  --font-mono:"JetBrains Mono",ui-monospace,monospace;
  --dur:200ms; --ease:cubic-bezier(.2,.7,.2,1); --dur-camera:800ms;
}
:root[data-theme="dark"] { --bg:#13110F; --surface:#1C1A17; --surface-2:#262320; --border:#34302A;
  --text:#F2EEE8; --text-2:#B8B0A4; --primary:#F2EEE8; --on-primary:#13110F; --accent:#3FB3A8; }
```

Rules:
- Plot status is never shown by colour alone; add a pattern or icon.
- The 3D viewer sits on dark-neutral surroundings so material colours read true.
- Respect `prefers-reduced-motion`.

---

## 5. Recommended stack and architecture

| Layer | Pick | Why |
|---|---|---|
| Frontend | **Next.js 16 + Tailwind + shadcn/ui** (the same family as both references) | Fast to build, SSR for SEO pages ("plots in Shadnagar") |
| Map | **MapLibre GL JS v6** (BSD-3, WebGL2, ESM-only) | No per-load fees; works with any tiles. Pin a version at least two weeks old (6.18.0 at time of writing) |
| Basemap | **Protomaps PMTiles India extract** on Cloudflare R2, with **Survey of India-compliant boundaries** patched in | Near-zero cost; the legal boundary requirement (§8) |
| Satellite | **Esri World Imagery, session pricing** (1k sessions free, then $4/1k) plus **your own drone orthophotos** for featured areas | Licensed. Check Esri's terms on tracing *(UNVERIFIED)* |
| Plot data | PostGIS (Supabase, Mumbai region); GeoJSON per project; PMTiles/Martin for city-wide views; status via `setFeatureState` + Realtime | Geometry is static, status is live |
| Layout import | ezdxf (DXF), pdfplumber (vector PDF), OpenCV (scans) → **Claude labels the polygons from tiled crops** → code cross-checks areas → human fix in a terra-draw editor → georeference with 3–6 control points, storing RMSE | Claude must not output coordinates; Anthropic's vision docs say localisation is approximate |
| 3D on map | MapLibre `fill-extrusion` for context; a hand-written three.js custom layer for hero GLBs | Threebox is abandoned and breaks on v6 |
| House configurator | **three r187 + React Three Fiber 9 + drei 10**, separate full-screen canvas; versioned `FloorplanV1` JSON → walls as shapes with holes → `ExtrudeGeometry`; roofs: flat and gable first | Deterministic and editable; CSG only for edge cases |
| Assets | Blender → glTF → `gltf-transform` (Meshopt/Draco + KTX2), LODs, baked lighting; R2 + CDN | Budget: ≤150k tris, ≤100 draw calls, ≤8 MB initial, DPR ≤1.5 on ₹12–20k phones |
| Real sites | Gaussian splats (Spark 2.x or three.js native) from drone video | Cheap photoreal; the approach behind Zillow's SkyTour |
| AI | Claude Messages API with tool use, structured outputs and prompt caching; Batch API for back-office jobs | The Agent SDK only for internal pipelines |
| Payments | Razorpay or Cashfree (Stripe India is invite-only) | §7 |

**Google Maps Platform:** I read the ToS (§3.2.3, last modified 26 Aug 2026). It bans:
- (d)(iii) using Core Services "in a listings or directory service"
- (e) use "with or near a non-Google Map"
- (c) tracing or digitising from Google imagery, and deriving overlays from 3D Tiles
- (c)(vii) training AI on Google content

Map Tiles and Photorealistic 3D Tiles are Core Services. **Don't build maply on Google.**

**Rough monthly infrastructure** (excluding Claude, drones and staff): about **$70–90 at 1k MAU, $250–300 at 10k, and $1.4–2.2k at 100k**. Satellite imagery is the main cost driver *(estimates, see [`raw/tech3d_report.md`](raw/tech3d_report.md))*.

**Hardest risks:**
1. Georeferencing error puts plot 42 on the neighbour's land. Publish RMSE, label it "indicative", and use only sanctioned layouts.
2. Layout ingestion needs human QA per project.
3. The house generator is a scope trap.
4. Mobile GPU limits.
5. Library churn: MapLibre v6 and three.js ship monthly.
6. License traps: ODbL share-alike, PyMuPDF AGPL, Hunyuan3D's territory clause.

---

## 6. Where Claude fits (and where it must not)

**Rule: Claude interprets and explains. Your data and code decide every fact and number.** Anthropic's own docs say localisation from images is approximate. Structured outputs don't enforce numeric min/max. Citations and structured outputs can't be combined in one call.

**Verified prices** (USD per MTok, input/output, from platform.claude.com, 27 Nov 2026):

| Model | Input | Output | Notes |
|---|---|---|---|
| Haiku 5.5 | $0.10 | $0.50 | **5× price if the prompt exceeds 100K tokens**, including cache reads |
| Sonnet 5.5 | $2 | $10 | |
| Opus 5.5 | $4 | $20 | |

- Batch processing is −50%. Cache reads are about 0.05×.
- The new tokenizer produces about 30% more tokens; measure with `count_tokens`.
- Images cost at most about 4,784 tokens each (2,576 px long edge).
- Thinking tokens are billed as output.

| Feature (ranked) | Model | Est. cost per use | Credits (1 credit ≈ ₹1) |
|---|---|---|---|
| 1. Natural-language map search ("east-facing 200 sq yd under 40L near ORR") → typed filter → PostGIS | Haiku | ~$0.0002 | Free |
| 2. Brief → house program JSON → solver → 3D (3–4 validate/repair loops) | Sonnet | $0.08–0.20 | 99 |
| 3. Design edit turn ("bigger kitchen, pooja room NE") | Sonnet | ~$0.045 | 20 |
| 4. Vastu score (deterministic engine) plus explanation in English, Telugu or Hindi | Haiku/Sonnet | $0.001–0.02 | 5 |
| 5. Grounded plot report (zoning, infrastructure, distances) from **curated** GIS layers, every claim with source and status | Sonnet (batch-pregenerated) | $0.02–0.07 | 49 |
| Layout PDF digitisation (developer side), tiled crops | Sonnet, batch | $0.10–0.25 per sheet | B2B fee |
| Document summary + red-flag checklist + lawyer hand-off (phase 2) | Sonnet | $0.10–0.30 | 149 + lawyer fee |

**Avoid:**
- "AI title verification" or any legal opinion. That is Advocates Act exposure, and Anthropic's Usage Policy puts it in the "High-risk" category, requiring a qualified human reviewer plus disclosure.
- LLM-generated prices or valuations.
- AI "future growth" predictions, which amplify hype and raise RERA advertising issues.
- Text-to-3D meshes for houses (not dimensionally correct).
- GPL or non-commercial floorplan models (HouseDiffusion, Tell2Design, CubiCasa5k).
- Exposing BlenderMCP or code execution to users.
- Buyer or tenant ranking, and loan-eligibility decisions (Usage Policy high-risk).

Details: [`raw/ai_features_report.md`](raw/ai_features_report.md).

---

## 7. Business model and credits

### 7.1 Who pays
- **Plot shoppers** buy once or twice in a lifetime and have free government portals. They are not a viable primary payer.
- **Developers** have budgets: ₹300–2,500 per lead and ₹0.5–6 lakh per project on 3D renders *(reported)*. They are also MapBhoomi's home turf, already served at ₹30k per layout.
- **Plot owners about to build** (wedge A) face a large imminent spend, so a deliverable at ₹499–4,999 is plausible. **This needs validation.**
- **Partners** (builders, architects, interiors, home loans) pay for warm leads. A user who designed a house on their plot is about as warm as leads get.

**Suggested mix to test:**
- buyer credits for deliverables
- partner referral fees
- a developer embed ("build your home on plot 42") at a modest per-project fee
- **no** per-lead or success fees to developers unless you register as a RERA agent in that state (§8)

### 7.2 Is selling credits for Claude-powered features allowed? Yes, within limits (verified)
- **Allowed:** Anthropic's Commercial Terms A.1 permit using Claude "to power products and services Customer makes available to its own customers and end users".
- **Not allowed:**
  - D.4(a) bans reselling the Services or building a competing product.
  - The Usage Policy (effective 12 Nov 2026) bans "resell, proxy, or otherwise provide access to Claude through unauthorized means".

  So sell **maply credits for maply features**, never "Claude credits", a free-form model-picker chat, or an Okara-chat-era "pick any model" box.
- **Required:**
  - Tell users that factual assertions in outputs shouldn't be relied on (D.3). In practice every number comes from your database.
  - Consumer chatbots must disclose that they are AI.
  - Anthropic can change prices on 30 days' notice, so make the credit-to-token conversion a config value.
- **Your existing Claude credits:** purchased credits expire 1 year after issue, and promotional credits expire as stated. All are non-refundable and **non-transferable**. They are a dev and pilot subsidy. **Price every feature at list COGS from day one.**
- **Spend caps:** Start tier $500/month, Build tier $1,000/month, and new orgs may begin in a lower Evaluation tier. At the cap you get HTTP 429 `enforced_spend_limit_reached` until the 1st of next month. Request a tier increase before launch, queue jobs, and show "your credits are safe".

### 7.3 Credit design (summary; full design in [`raw/credits_report.md`](raw/credits_report.md))
- **Packs** (web checkout only; Play Store and App Store billing take 11–30%):
  - ₹199 → 200
  - ₹499 → 550
  - ₹1,499 → 1,800
  - a "Build Pass" ₹999/60 days, which fits bursty, project-based usage better than monthly subscriptions
- **Pricing behaviour:** fixed, published credit price per action, shown on the button. Estimate before running, and **refund automatically on failure**. Credits valid 12 months, promo credits 30–90 days, with expiry shown in the wallet.
- **Ledger:** double-entry `ledger_entries` summing to zero per transaction, `credit_lots` (expiry and breakage), **holds** for streaming calls, captured on the actual `usage`, an `idempotency_key UNIQUE`, wallets credited only from signature-verified gateway webhooks, and daily reconciliation against Anthropic's usage API.
- **Abuse controls:** phone OTP plus device fingerprint before any free credits, velocity limits, no negative balances. Treat uploaded PDFs and listing text as untrusted (prompt injection); model output never triggers ledger actions.

### 7.4 India payments, tax and wallet law
- **Gateways:** Razorpay or Cashfree, about 2% plus GST. Stripe India is invite-only.
- **Recurring mandates:** no additional factor of authentication up to ₹15,000 per debit, and a 24h pre-debit notice is required.
- **RBI PPI:** credits redeemable only for your own services, with no cash-out, P2P transfer, or use to pay third parties (brokers, lawyers, builders), are a **closed-system PPI**, which needs no RBI authorisation. **Never let credits pay partners**; invoice those services separately in rupees.
- **GST:** 18%, and showing B2C prices GST-inclusive is the conservative approach. There is a voucher time-of-supply nuance after Finance Act 2025, so **get a CA opinion**.
- **CCPA Dark Patterns Guidelines 2023:** no drip pricing, subscription traps or false urgency.

**Unit economics, illustrative:** 20k verified MAU, 2% paying ₹450/month → about ₹1.48L net per month. Claude cost is about ₹75k (around $840, already above the Start cap), dominated by **free-tier usage**, leaving about 41–49% gross margin before other costs. **Consumer AI credits alone make a small business; the referral and B2B lines must carry it.**

---

## 8. Legal and regulatory checklist (India)

| Area | Rule | What maply must do |
|---|---|---|
| RERA s.3, s.11(2) | No advertising or marketing of unregistered projects; ads must show the registration number and the Authority website (MahaRERA also requires a QR code) | Required RERA field validated before publishing; auto-render number, website and QR on every public map, card and brochure; **block unregistered and unauthorised (LRS-pending) layouts** |
| RERA s.12 | Buyer compensation for false statements in ads and models | Lock the published layout to the sanctioned plan; label all 3D/AI visuals "artist's impression / AI-generated, not part of the sanctioned plan" |
| RERA s.2(zm), s.62 | Introducing buyers and sellers for a fee can make you an "agent" | Charge flat tool fees, or register as an agent per state before taking lead or success fees |
| Survey of India boundaries | Non-conforming India maps are an offence (Criminal Law Amendment Act) | Patch the basemap's J&K and Arunachal boundaries; never show a zoomed-out India view with de-facto lines |
| Geospatial Guidelines 2021 | Data finer than 1 m horizontal / 3 m vertical may be created, owned and stored only by Indian entities, in India | Incorporate in India, stay Indian-controlled, keep drone orthophotos and fine geodata in Mumbai/Hyderabad regions |
| Google Maps ToS | Listings ban, no mixing, no tracing | Don't use Google (§5) |
| Land records (Bhu Bharati, Meebhoomi, Bhoomi) | Not legal-grade; scraping risks IT Act s.43/66; owner names are personal data under DPDP | Don't scrape and don't ingest owner names; link out, take user uploads, or partner (Landeed-type) |
| DPDP Act 2023 + Rules (Nov 2025; most obligations by about May 2027) | Consent, purpose limitation, erasure; penalties up to ₹250 Cr | Itemised consent per developer or partner a lead is shared with; consent log; never resell leads |
| IT Rules amendment on synthetic media (Feb 2026, reported) | Label realistic AI visuals; add metadata | Visible AI label plus C2PA-style metadata on renders |
| Drone Rules 2021 | Green/yellow/red zones; commercial flights need a certified pilot and a UIN-registered drone | Use certified partners; accept developer orthophotos with a lawful-capture warranty |
| Advocates Act / Anthropic high-risk use | No legal opinions without a qualified human | Summaries and checklists only; paid lawyer hand-off |
| Anthropic Commercial Terms / AUP | No resale or proxying; reliance and AI disclosures | Feature-scoped AI; disclosures in the UI |

This is not legal advice. Have an Indian real-estate and tech lawyer review it before launch. Source detail: [`raw/market_legal_report.md`](raw/market_legal_report.md).

---

## 9. Plan

### Before writing product code (2–3 weeks)
1. **Decide the wedge.** I recommend A, "build on your plot". Run the 15–20 plot-owner interviews and a pre-pay test.
2. **Look hands-on at MapBhoomi** (demo): Space Studio, the buyer configurator, 3D quality on a cheap Android phone.
3. **Name check:** maply.com is reported to be an existing mapping SaaS (Singapore, on G2). Search IP India classes 9, 42 and 36 before investing in the brand.
4. **Anthropic account:** check the credit balance and expiry on the Console Billing page, request a tier increase, and set workspace spend limits.
5. **Pick one authority** (e.g. HMDA/DTCP Telangana under G.O.Ms.168) and encode its setback and FAR table for 4–6 standard plot sizes.
6. Tell me which Okara screens you like, or share 3 screenshots.

### MVP (about 10–12 weeks, one city)
- Map: MapLibre, Protomaps, Esri satellite. Search plus "drop or draw your plot". Optionally import a developer's public layout link.
- Plot panel: dimensions, facing, road width → **buildable envelope** (deterministic).
- House studio (R3F): Claude brief → program JSON → solver → 3D. Edits in natural language and by direct manipulation. Live Vastu score. Cost/BOQ range with disclaimers. Concept-plan PDF with watermark.
- Credits wallet (Razorpay), ledger with holds, free starter credits after phone OTP.
- Partner hand-off: "get quotes from 3 verified builders or architects" (referral revenue).
- Developer embed (phase 1.5): "build your home on plot 42" widget for any layout.

### Later
- WhatsApp assistant.
- Grounded plot reports from curated GIS layers.
- Document summary with lawyer hand-off.
- Gaussian-splat site captures.
- More authorities and states.
- IFC export for architects.

### Repo layout I'd propose (not created yet)
```
maply/
  apps/web          Next.js app (map, house studio, wallet)
  packages/geo      PostGIS schema, plot import, georeferencing
  packages/house    FloorplanV1 schema, solver, bylaw rules, three.js builders
  packages/credits  ledger, holds, pricing config
  packages/ai       Claude prompts, tools, schemas, evals
  docs/research     this report
```

---

## 10. What is and isn't verified

**Verified first-hand today:**
- MapBhoomi's product, modules, pricing and stack
- Okara's fonts, palette, spacing, motion and stack
- Anthropic pricing, Commercial Terms, Usage Policy, credit terms and rate limits
- Google Maps Platform ToS
- npm package versions

**Reported, not re-checked:**
- competitor funding and revenues (99acres, Square Yards, Landeed, Higharc)
- Okara's pricing and credit rules
- Indian legal specifics: RBI PPI wording, GST voucher treatment, DPDP timelines, IT Rules 2026, RERA state rules
- cost-per-lead and 3D studio prices
- maply.com trademark conflict

**Estimates:** infrastructure costs, credit prices, unit economics, MVP timeline.

**Network note:** this session's environment had blocked okara.ai and mapbhoomi.com. Those two hosts, plus blindersoe.com, were added to the environment's allowed hosts so the first-hand capture could run.
