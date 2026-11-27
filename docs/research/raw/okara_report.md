# Track: Okara.ai UI/UX teardown, for the Maply real-estate platform

## 0. What I could and could not do

**I could not do the visual teardown.** This session's network policy blocks `okara.ai`. curl got `connect_rejected, HTTP 403` from the egress proxy, and WebFetch failed with `ENOTFOUND okara.ai`. Several third-party review sites (aihola.com, hypertools.so) were blocked the same way. The proxy rules say not to route around a policy block, so I did not use cached or mirror copies. As a result:

- **I took no screenshots.** `okara-desktop.png` and `okara-mobile.png` do not exist.
- **I measured no computed styles.** I have no first-hand font families, type scale, hex palette, radii, shadows, motion or tech-stack detection. Every visual statement below is either second-hand from search snippets (labelled) or my own proposal (labelled). I did not invent any Okara hex values.
- **A capture script is ready.** It is tested against a local page and works: `/tmp/claude-0/-home-user/018ab52b-2a5c-509f-afb5-89ea0b32986b/scratchpad/research/tools/okara-teardown.js`. Once `okara.ai` is added to the session's allowed hosts, run `node /tmp/claude-0/-home-user/018ab52b-2a5c-509f-afb5-89ea0b32986b/scratchpad/research/tools/okara-teardown.js`. It writes these to `/tmp/claude-0/-home-user/018ab52b-2a5c-509f-afb5-89ea0b32986b/scratchpad/research/`:
  - `okara-desktop.png` and `okara-mobile.png` (full page)
  - up to 6 viewport shots per device (`okara-desktop-vp0.png` and so on)
  - `okara-desktop.json` and `okara-mobile.json`, holding the computed styles of body, h1–h3, p, nav links, buttons, inputs, header and sections; colour, radius, shadow, font and type-scale frequency tables; transitions; max-widths; `:root`/`.dark` CSS custom properties; `@keyframes` names; loaded font, script and stylesheet URLs; and Next.js, Tailwind, Framer, Lenis and GSAP signals
  - a JSON file of the primary button's colours before and after hover.

  The token proposal in section 5 should be re-checked against that output before anyone commits to it.

Everything below comes from web-search results (snippets of Okara's own docs, blog and X posts, plus third-party reviews), with the source for each point.

---

## 1. What Okara is, and why the founder should check which Okara they mean

Okara is **not a stable product.** It has gone through at least three identities in about 12 months:

1. **About Dec 2025: "Private AI chat."** A privacy-first chat app with 20 to 30+ open-source text and image models (Llama, DeepSeek, Qwen, Mistral, GPT-OSS, Stability). Keys are generated on the client and chats are decrypted with a 6-digit passcode. It launched on Product Hunt on 16 Dec 2025 ([PH launches](https://www.producthunt.com/products/okara/launches), [Okara blog](https://okara.ai/blog/chat-with-open-source-ai-models-on-okara), [ProPakistani](https://propakistani.pk/2025/12/10/okara-launches-beta-private-ai-platform-with-20-open-source-models/)). Reported pricing varied across listings: free 5 credits (about 50 messages), Pro about 500 credits a month at $12–20, Max 2,000 credits at about $99 ([whythis.ai](https://www.whythis.ai/products/okara), [aipure](https://aipure.ai/products/okara)). These figures are UNVERIFIED against a first-party page.
2. **16 Mar 2026: "The world's first AI CMO."** You enter a website URL and it "deploys a team of agents to help you get traffic and users" (SEO, GEO, writer, Reddit, Hacker News, X). It was priced at $99/month ([Okara on X](https://x.com/askOkara/status/2033562024651968657), [Incrypted review](https://incrypted.com/en/review-okara-and-its-ai-chief-marketing-officer/)).
3. **17 Aug 2026: AI CMO v2** ([Okara on X](https://x.com/askOkara/status/2089366669613531602), [EIN Presswire](https://www.einpresswire.com/article/934348746/okara-launches-the-world-s-first-ai-cmo-a-marketing-agent-that-automates-growth)). An **Influencer agent** followed in Oct 2026 ([launchvideo](https://www.launchvideo.com/directory/okara-influencer-agent), [docs](https://okara.ai/docs/channels/influencer)). The homepage title in search indexes is now "Okara: The Only AI CMO That Puts Marketing on Autopilot", with a hero line "Meet Okara, the AI CMO" and proof copy "Trusted by 150,000+ businesses · Free to start, no card needed" ([okara.ai](https://okara.ai/)). The about page claims 150K websites as of Aug 2026 ([about](https://okara.ai/about)). That number is company-reported and UNVERIFIED.

**Company facts:**
- Singapore-based, founded 2025 by Fatima Rizwan ([Dealroom](https://dealroom.co/companies/okara-1/), [Crunchbase](https://www.crunchbase.com/organization/okara-f4ba)).
- Part of the Peak XV Surge programme, with co-investors Global Ventures, Polygon Ventures and Luno ([Peak XV Surge](https://surge.peakxv.com/companies/metaschool-2b56f)). The round size is UNVERIFIED.

**Implication:** "Okara's design" in Nov 2026 is the design of a *marketing-agent SaaS landing page plus a terminal-style dashboard*, not a chat app. If the founder liked Okara months ago, they may be remembering the chat-era UI. Confirm by having the founder point at specific screens.

## 2. Okara's monetisation (the most useful part for Maply's credits model)

Okara runs a **hybrid: subscription with a monthly credit allowance, plus separately bought top-ups.** Its own docs and blog are the primary sources:

| Element | Okara's rule | Source |
|---|---|---|
| Free | 5 credits, one-time; covers website analysis, strategy docs and SEO audit. The marketing pages and docs have disagreed (5 vs 20). | [docs/credits](https://okara.ai/docs/credits), [docs/faq](https://okara.ai/docs/faq), [inmotionmktg](https://inmotionmktg.com/compare/okara/) |
| Lite | $129/mo ($108/mo billed annually), 2,000 credits/mo | [Okara pricing blog](https://okara.ai/blog/okara-ai-cmo-pricing-analysis), [docs/credits](https://okara.ai/docs/credits) |
| Pro | $249/mo ($208/mo billed annually), same 2,000 credits/mo plus more agents (Reddit, LinkedIn, Writer, UGC video) | same |
| Rollover | Monthly credits reset on the billing anniversary and **do not roll over** | [docs/credits](https://okara.ai/docs/credits) |
| Top-ups | 860 credits for $45, 2,000 for $90, 4,600 for $180. **Top-ups never expire.** | [docs/credits](https://okara.ai/docs/credits) |
| Metering | A **fixed credit cost per action**. Reported examples: article 18, SEO/GEO analysis 10, UGC video 60 (third-party, UNVERIFIED). Chat ("Talk to AI CMO") is **variable, by message length**. | [docs/credits](https://okara.ai/docs/credits), [101aitools](https://101aitools.com/tool/okara) |
| At zero balance | Scheduled agent runs **pause** and chat drops to "lightweight responses" | [docs/credits](https://okara.ai/docs/credits) |

**Effective price per credit:** top-ups cost $0.052, $0.045 and $0.039 per credit. Subscription credits cost $0.0645 (Lite) and $0.1245 (Pro) each. Pro buyers are really paying for agent access, not credits.

**Criticism that applies directly to Maply's design:**
- Reviewers call the experience a "high-gloss demo" with a paywall and opaque credits. One reported the free trial erroring out while still showing 5 credits ([Tribe Chat](https://tribechat.com/blog/okara-ai-cmo-review-2026-hype-or-paywall-real-test)).
- A Reddit-sourced note says the newer UI is laggier and more upsell-heavy than the older, quieter one ([via search summary of stork.ai / reviews](https://www.stork.ai/en/okara); UNVERIFIED).
- A Product Hunt reviewer reported hallucinated content gaps ([PH reviews](https://www.producthunt.com/@davidgstr/reviews)).
- Prices quoted in the press ($99, $66, $82.50, $129) conflict, which is a trust cost in its own right.

**What Maply should copy:**
- fixed, published per-action prices (for example "Generate 3D house from plan: 40 credits")
- top-ups that never expire
- a graceful degrade at zero instead of a hard wall.

**What Maply should not copy:**
- inconsistent free-tier numbers
- surprise upsell modals
- variable-cost chat with no up-front estimate. With Claude API costs, show an estimated cost range before running the action, and refund automatically on failure.

## 3. What is known about Okara's UI (second-hand, not measured)

- **Dashboard model.** A URL-first onboarding builds a product profile, then the dashboard adds blocks ([Incrypted](https://incrypted.com/en/review-okara-and-its-ai-chief-marketing-officer/), [okara.ai/agency](https://okara.ai/agency)):
  - a product description in a **left panel**
  - an **"AI CMO Terminal"**, a real-time, timestamped activity log ("found a relevant Reddit thread…", "drafting an article…") ([docs/dashboard/terminal](https://okara.ai/docs/dashboard/terminal))
  - an Analytics Overview with SEO-audit tabs
  - an **Agents Feed** of work waiting for approval.
- **Design character:** one reviewer calls it a "slick terminal UI" ([Tribe Chat](https://tribechat.com/blog/okara-ai-cmo-review-2026-hype-or-paywall-real-test)). The pattern is agent-as-colleague: a log you watch plus a queue you approve.
- **Palette hint (indirect).** An open-source *clone*, Kumar2421/okara-alternative, describes its PR #214 as a "warm Okara-style palette" ([PR #214](https://github.com/Kumar2421/okara-alternative/pull/214), [PR #209](https://github.com/Kumar2421/okara-alternative/pull/209), [PR #220](https://github.com/Kumar2421/okara-alternative/pull/220)):
  - Light: a Tailwind *stone* ramp (page `#fafaf9`, borders `#e7e5e4`, text `#1c1917`) with warm-black solid fills `#110f0e`
  - Dark: page `#110f0e`, cards `#1c1917`, raised `#292524`, text `#f3f0ec`, white pill buttons
  - Light/Dark/System modes, segmented tabs, score rings, tinted notices.

  These values belong to the clone, not to Okara. They suggest, but do not prove, that Okara uses warm near-black and stone neutrals with pill buttons. UNVERIFIED until the script is run.
- **Not established:** fonts and their source, type scale, accent colour, imagery and gradients, scroll or motion libraries, and the stack (Next.js and Tailwind are plausible for a 2025 AI SaaS, but UNVERIFIED; I did not attribute a Cloudflare Radar scan because none was clearly for okara.ai).

## 4. Which Okara patterns fit a map-heavy, 3D-heavy app

These judgements rest on the patterns documented in section 3 and on standard GIS/3D UX practice. They are not pixel-level findings.

**Translate well:**
1. **Paste-one-thing onboarding.** Okara's "enter your URL" becomes "enter a survey number, village or project name, or drop a layout PDF/DWG". The first screen shows progress as the parcel is found and the layout is digitised, then lands on a populated map. This is the strongest pattern to borrow.
2. **Activity log as trust device.** A slim, timestamped "what the AI is doing" log (parsing layout → detecting 142 plots → matching to cadastral boundary → generating 3D massing) makes long Claude-plus-3D jobs feel alive and justifies the credit spend. Keep it as a collapsible drawer, not a hero element.
3. **Approve queue (feed of proposed work).** This maps well to AI-suggested plot attributes, generated house variants or listing copy that a builder or agent accepts or rejects before publishing.
4. **Warm neutral, low-chroma chrome.** If confirmed, this is good for maps: the chrome recedes, so basemap colour and plot-status colour carry the meaning.
5. **Transparent credit pricing per action**, shown in the button itself ("Render 3D · 40 cr").
6. **Light/Dark/System modes.** Dark suits the 3D viewer and night-styled basemaps; light suits printouts and brochures.

**Do not translate:**
1. **Marketing-page whitespace and big display type inside the app.** Map tools need density: 12–14px UI text, 32px controls, tight panels, and a map that fills the canvas edge to edge. Generous spacing belongs only on the marketing site.
2. **Terminal/monospace aesthetic as the main look.** It reads as "dev tool" to Indian plot buyers and brokers, who are the mapbhoomi-style audience. Use monospace only for coordinates, survey numbers and areas.
3. **Chat-first layout.** A dense map tool should be **map-first with AI as a command bar or side panel** ("show east-facing plots under ₹30L near the main road"), not a chat transcript with a map attached.
4. **Scroll-driven animation and heavy motion.** These compete with WebGL for the GPU and frame budget on mid-range Android phones. Animate only panel transitions (≤200ms) and camera flights.
5. **Glass and backdrop blur over a live WebGL canvas.** It costs real GPU time and hurts the legibility of labels underneath. Use solid surfaces at high opacity.
6. **Pill buttons everywhere.** Fine for primary CTAs, but map toolbars need square or rounded-square icon buttons for dense grouping.
7. **Aggressive upsell modals.** These are a documented Okara complaint. Never block the map with a paywall; show locked layers inline.

## 5. Design-token proposal for Maply

**This is a proposal, not extracted from Okara.** It borrows the *language* (warm neutrals, calm chrome, a single confident accent, rounded but not bubbly) and adds real-estate and map semantics. Validate the contrast pairs with axe before shipping.

```css
:root {
  /* Neutrals: warm "paper/laterite" grey, deliberately NOT Tailwind stone 1:1 */
  --mp-bg:          #f7f5f1;  /* app/page background */
  --mp-surface:     #ffffff;  /* panels, cards */
  --mp-surface-2:   #f0ede7;  /* inset, hover rows */
  --mp-border:      #e2ddd4;
  --mp-border-strong:#c9c2b6;
  --mp-text:        #1f1b16;
  --mp-text-2:      #5c554b;  /* secondary */
  --mp-text-3:      #8a8276;  /* hints, disabled (large text only) */

  /* Brand accent: own identity, e.g. deep "survey teal" */
  --mp-accent:      #0f6e66;
  --mp-accent-hover:#0b5953;
  --mp-accent-soft: #e3f1ef;
  --mp-on-accent:   #ffffff;
  --mp-focus:       #2b8cff;  /* focus ring, high-visibility */

  /* Plot / listing status: carries meaning on the map; colour-blind-checked AND paired with pattern/icon */
  --mp-plot-available: #2f9e5b;
  --mp-plot-booked:    #e0a21a;
  --mp-plot-sold:      #c2453a;
  --mp-plot-hold:      #7a6fd6;
  --mp-plot-selected:  #0f6e66;  /* = accent; 2px outline + 20% fill */
  --mp-boundary:       #1f1b16;  /* layout boundary line */
  --mp-road:           #b9b2a6;
  --mp-amenity:        #3d8bd9;
  --mp-fill-opacity:   0.28;

  /* Credits */
  --mp-credit:      #b7791f;  /* coin/credit chip */
  --mp-credit-soft: #fbf1df;

  /* Type */
  --mp-font-sans: "Inter", "Noto Sans", system-ui, sans-serif;   /* Noto for Devanagari/Telugu/Kannada etc. */
  --mp-font-display: "Fraunces", Georgia, serif;   /* marketing site only; pick your own, verify Okara's first */
  --mp-font-mono: "JetBrains Mono", ui-monospace, monospace;  /* coords, survey nos., areas */
  --mp-text-xs: 12px/16px; --mp-text-sm: 13px/18px; --mp-text-md: 14px/20px;
  --mp-text-lg: 16px/24px; --mp-text-xl: 20px/28px; --mp-text-2xl: 28px/34px;
  --mp-display: clamp(40px, 6vw, 72px);  /* marketing hero only */
  --mp-tracking-tight: -0.02em;  /* display only */

  /* Space (4px base), radii, elevation */
  --mp-space-1: 4px; --mp-space-2: 8px; --mp-space-3: 12px; --mp-space-4: 16px;
  --mp-space-6: 24px; --mp-space-8: 32px; --mp-space-12: 48px; --mp-space-20: 80px;
  --mp-radius-sm: 6px; --mp-radius-md: 10px; --mp-radius-lg: 16px; --mp-radius-pill: 999px;
  --mp-shadow-panel: 0 1px 2px rgb(31 27 22 / .06), 0 4px 16px rgb(31 27 22 / .08);
  --mp-shadow-float: 0 8px 32px rgb(31 27 22 / .16);  /* floating map controls */

  /* Layout */
  --mp-control-h: 32px; --mp-control-h-touch: 44px;
  --mp-sidebar-w: 360px; --mp-inspector-w: 320px; --mp-topbar-h: 52px;
  --mp-content-max: 1200px;  /* marketing pages */

  /* Motion */
  --mp-ease: cubic-bezier(.2,.8,.2,1);
  --mp-dur-fast: 120ms; --mp-dur: 200ms; --mp-dur-camera: 800ms;
}
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { /* mirror below */ } }
:root[data-theme="dark"] {
  --mp-bg:#14120f; --mp-surface:#1d1a16; --mp-surface-2:#27231e; --mp-border:#34302a; --mp-border-strong:#4a443b;
  --mp-text:#f2eee8; --mp-text-2:#b8b0a4; --mp-text-3:#857d71;
  --mp-accent:#3fb3a8; --mp-accent-hover:#5cc4ba; --mp-accent-soft:#16322f; --mp-on-accent:#0c1a18;
  --mp-boundary:#f2eee8; --mp-road:#4a443b; --mp-fill-opacity:0.35;
}
@media (prefers-reduced-motion: reduce) { :root { --mp-dur:0ms; --mp-dur-camera:0ms; } }
```

**Usage notes:**
- Plot status must never be colour-only. Add hatching for sold plots and an icon in the plot label.
- Keep the 3D viewer's surroundings dark-neutral so material colours chosen during customisation look true.
- Indian-language support (Noto families) is a hard requirement for a mapbhoomi-style audience. Okara, being English-first, gives no guidance here.

## 6. Trade-dress, IP and brand-confusion risk

- **India has no standalone trade-dress statute.** Protection comes through **passing off**, which requires goodwill, misrepresentation and damage. Courts judge the *overall impression* on a consumer with "imperfect recollection" ([Mondaq: trade dress and websites](https://www.mondaq.com/india/trademark/498342/trade-dress-laws-relating-to-the-protection-of-websites), [LKS: smart copying and trade-dress passing off](https://www.lkslaw.com/insights/articles/a-grain-of-confusion-smart-copying-and-trade-dress-passing-off)).
- **Copyright** protects site text, illustrations, icons and code, though usually not the general layout.
- **In the US**, website look and feel has been held *capable* of trade-dress protection (the case discussed in the Mondaq piece).
- **Practical risk is low on paper** because Okara (marketing SaaS) and Maply (real estate) are in different markets, so confusion is unlikely. It rises sharply if Maply:
  - reuses Okara's **wordmark-like naming, logo shapes, illustrations, icons, hero copy or section copy** (copyright, and the most likely place to get a takedown)
  - lifts Okara's **exact token values and component CSS** wholesale (code and CSS copyright, and it looks like a clone to investors)
  - adopts an "AI CMO"-style **agent naming or terminal framing so close that press or users call it "Okara for real estate"**. That is reputational rather than legal, but it ties Maply's brand to a company that has pivoted twice and drawn "paywall trap" reviews.
- **Safe line:** borrow *principles* (warm neutrals, restrained chrome, URL-first onboarding, log plus approval queue, per-action credit pricing). Pick Maply's own accent, display typeface, logo, illustration style and copy. Never copy assets, CSS files or text. This is not legal advice; have counsel review the brand before launch.

## 7. Summary for the founder

- Okara is a useful reference for **how to sell AI work in credits**: fixed per-action costs, non-expiring top-ups, pause at zero. It is also a warning about **credit opacity and upsell friction**.
- As a visual reference, its current form is a marketing site plus a terminal dashboard. Its calm, warm-neutral chrome (unconfirmed) and agent-log patterns carry over. Its marketing whitespace, chat-first framing, terminal aesthetic and motion do not fit a dense map/3D tool.
- The pixel-level teardown is still owed. Allow `okara.ai` in network settings and run the prepared script, then reconcile section 5 against the extracted values.