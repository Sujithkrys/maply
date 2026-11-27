# 06: Gaps in Indian property selling that could become new maply products

**Date:** 27 Nov 2026 · **Track:** new-product gaps for brokers · **Inputs:** [`../../product/broker-studio-v1.md`](../../product/broker-studio-v1.md), [`../2026-11-27-research-report.md`](../2026-11-27-research-report.md), 25 web searches (listed at the end).

**Caveats.** Evidence is mostly search-result snippets; page fetches were blocked (sell.do would not resolve). Vendor claims are labelled as such. Anything unsourced or from memory is **UNVERIFIED**. Scores rank ideas; they are not forecasts.

---

## 1. Summary

1. **The best new products are the ones that sit between the broker's WhatsApp and the client's decision, not new networks or marketplaces.** The two highest-scoring ideas build directly on the v1 one-pager:
   - **Tracked share links with follow-up nudges** (a "Unit Room")
   - **Deal sheets**: unit A vs B vs C, plus an all-in cost with stamp duty, registration, GST, PLC and EMI

   Both are cheap, used daily, and give brokers a reason to come back.
2. **The serviceable market of RERA-registered brokers is small, so maply has to grow sideways.**
   - About **5,196 agents are registered in Telangana** (June 2026, secondary source, UNVERIFIED).
   - MahaRERA had about **50,673 registered agents**, but it later cancelled **18,693** of them ([Construction World](https://www.constructionworld.in/latest-construction-news/real-estate-news/maharera-hits-50-000-agent-registrations-in-eight-years/73899), [FPJ](https://www.freepressjournal.in/amp/mumbai/mumbai-news-maharera-cancels-registration-of-18693-real-estate-agents-over-non-compliance-with-certification-norms)).
   - At ₹300/month, 1,000 paying Hyderabad brokers come to only about ₹3.6 L/month. The **resale and rental listing kit** reaches the larger pool of brokers on second-hand stock (their RERA status is UNVERIFIED and needs a lawyer).
3. **Claude's strength is multilingual answers grounded in unit data.** A **WhatsApp answer copilot** fits that, but only in the "draft the reply, the broker sends it" form at first. A full bot on the WhatsApp Business API runs into the broker's personal number, Meta's per-message fees and consent rules. Build the bot later.
4. **Video is the clearest willingness-to-pay anchor.** MapBhoomi charges **₹2,000 + GST per video** (verified in the main report). A ₹149–299 reel built from our own layout and 3D outputs is an easy upsell once the 3D scene ships.
5. **Killed** (details in §5): a stand-alone co-broking network, marketplace and lead fees, stand-alone construction and interior estimators, a CRM, and AI voice calling.

---

## 2. Opportunity table (scored)

Score = **Impact (1–5) × Confidence (1–5) ÷ Effort (1–5)**. Impact means revenue or retention for brokers. Confidence means evidence of pain and willingness to pay. Effort assumes v1 (layout, facing, map, one-pager, library, wallet) already exists. Credits are at roughly 1 credit = ₹1.

| # | Idea | Pain evidence | Who pays / price anchor | Competitors | Fit with our stack | Reg. / liability risk | I | C | E | **Score** |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | **Unit Room share link + view analytics + nudges** | WhatsApp is India's preferred business channel (45%, [MEF](https://mobileecosystemforum.com/mef_data_post/whatsapp-in-india)). Brokers send PDFs blind. CRMs sell follow-up as a core feature | Broker. CRMs charge ₹400–3,000/user/month ([Sell.do blog](https://www.sell.do/blog/real-estate-crm-pricing-india-2026), [Techjockey](https://techjockey.com/category/real-estate-crm-software/small-business)) | Privyr, Sell.do and LeadRat track leads, not *unit content* made for the client (Privyr's content tracking UNVERIFIED) | Very high: the output pages already exist | DPDP: view tracking is personal data, so the link page needs a notice | 4 | 4 | 2 | **8.0** |
| 2 | **Deal sheet: compare up to 4 units + all-in cost / EMI** | Big brands publish conflicting TG stamp duty figures (4% vs 5.5%) ([AP7AM](https://www.ap7am.com/calculators/registration-charges-calculator), [Godrej](https://www.godrejproperties.com/blog/stamp-duty-and-registration-charges-in-hyderabad-2026), [Sobha](https://www.sobha.com/blog/flats-in-hyderabad-total-ownership-costs/)), so buyers get confused | Broker, 5–15 credits/sheet | Free bank and portal calculators, but none are unit-specific, branded or comparative | High: deterministic code plus Claude for the explanation only | Wrong numbers. Mitigate with a sourced, dated rate table and "indicative" labels | 4 | 4 | 2 | **8.0** |
| 3 | **Resale/rental listing kit with voice-note input** | Hindi users show 70% affinity for voice messaging ([ThePrint](https://theprint.in/feature/indian-social-media-users-voice-messaging-frnd-survey/3011813/)). Portal listings need good copy and photos | Broker or owner. Anchors: NoBroker owner/seller plans ₹3,999–6,999 + GST ([NoBroker forum](https://www.nobroker.in/forum/are-nobroker-owner-plans-worth-the-money/)); portal agent plans ₹15–35k/quarter (UNVERIFIED, [codingclave](https://codingclave.com/guides/how-to-start-real-estate-agency-india-2026)) | Portals' own forms, NoBroker, generic AI writers | Medium-high. Needs a speech-to-text vendor, because Claude's API takes text, images and PDFs, not audio (check current docs) | Low, with no claims of "verified" | 4 | 3 | 2 | **6.0** |
| 4 | **WhatsApp answer copilot (Telugu/Hindi/English)** | A vendor claims 70%+ of property enquiries arrive on WhatsApp (UNVERIFIED, [edesy](https://edesy.in/whatsapp-voice-ai/use-cases/real-estate)). Developers buy AI agents (Haptik with Lodha, Gupshup) ([Haptik](https://www.haptik.ai/blog/real-estate-ai-agents-property-discovery-sales-support), [StartupTalky](https://startuptalky.com/news/gupshup-launches-agentic-ai-solution/)) | Broker, 1–2 credits per drafted answer. The bot tier later costs about ₹499/month plus Meta fees | Developer-side bots (Haptik, Gupshup, edesy, VerbaFlo). There is no broker-side answer drafter grounded in the broker's own 20–30 units | High: Claude plus the unit database | Hallucinated facts are the risk. Answer only from stored fields, otherwise say "I'll check" | 4 | 3.5 | 2.5 | **5.6** |
| 5 | **Vertical reel generator (layout fly-in, 3D orbit, captions, voice-over)** | Reels are a main broker marketing channel (UNVERIFIED). MapBhoomi sells ₹2,000/video. Global tools (HeyGen, Reeltors, ImovPro) are US-centric ([Capterra](https://www.capterra.in/software/1100335/Reeltors-ai)) | Broker, 149–299 credits | MapBhoomi AI Video (developer-paid), HeyGen, InVideo | Medium: three.js render plus ffmpeg templating; Telugu TTS needs a vendor | Label AI visuals, burn in the RERA number and QR, license the music | 4 | 4 | 3 | **5.3** |
| 6 | **Plot pre-check card (due-diligence pointers, no scraping)** | 25 L LRS applications in TG with only 9 L verified ([Telangana Today](https://telanganatoday.com/congress-opens-floodgates-for-large-scale-land-fraud-pushes-for-lrs-without-full-field-verification)); most banks decline loans on unapproved layouts ([propnewz](https://www.propnewz.com/blog/unapproved-plots-hyderabad-2026-07-04)); HYDRAA warnings ([Siasat](https://www.siasat.com/hyderabad-hydraa-chief-warns-against-farm-plots-in-unauthorized-layouts-3181978)) | Broker (as a trust signal), 10 credits. Paid document pulls go to a partner in rupees | Landeed (paid documents), 1acre.in, lawyers | Medium: links, checklists and broker-supplied evidence | **High** if worded as "verified" or "clear title". It must be a checklist only | 4 | 3 | 2.5 | **4.8** |
| 7 | **Deal file: document checklist + status + CP commission invoice** | Brokerage of 1–3% is often released only after a down-payment slab ([Asian Age](https://www.asianage.com/mumbai/developers-offer-flats-lieu-brokerage-691), [Aurum](https://www.aurumproptech.in/pulse/faqs/what-is-the-brokerage-rate-paid-to-channel-partners-by-builders)). GST at 18% and TDS under s.194H confuse CPs ([ClearTax](https://cleartax.in/s/section-194h-tds-on-commission-brokerage)). Sell.do writes about "dispute-proofing" payouts ([Sell.do](https://www.sell.do/blog/channel-partner-brokerage-payouts-india-2026)) | Broker, inside a Pass or 10 credits/invoice | Vyapar, Khatabook, CRMs | High: forms and a PDF | Tax error. Show rates as configurable and advise "consult your CA" | 3 | 3 | 2 | **4.5** |
| 8 | **NRI remote-buying pack** | NRIs account for 10–15% of sales in the top 7 cities ([Gulf News / Anarock](https://gulfnews.com/business/property/a-weaker-rupee-is-stretching-gulf-nri-property-budgets-these-indian-markets-are-winning-1.500610911)), and DLF reports 32% ([FPJ](https://www.freepressjournal.in/business/dlf-sells-5250-crore-worth-of-properties-to-nris-surging-to-325-of-total-bookings)). PoA fraud is the top fear ([LawRato](https://lawrato.com/indian-kanoon/nri-law/preventing-property-fraud-for-nris-3037), [Square Yards](https://www.squareyards.com/blog/nri-property-registration-process)) | Broker, 99 credits/pack | Developer NRI desks, law firms | High: a bundle of the Unit Room, reel, deal sheet and checklist | PoA content must link to official consulate sources, with no legal advice | 4 | 3 | 3 | **4.0** |
| 9 | Verified project library with **live availability** | Developers already run CP portals with live availability ([Sell.do broker app](https://www.sell.do/products/broker-app), [Fairpockets Partner](https://apps.apple.com/mx/app/fairpockets-partner/id1387468680), Propacity) | Developer (in future) | Sell.do, Propacity, MapBhoomi CP portal | Library exists, but "live" needs developer feeds | Stale availability misleads buyers | 5 | 2.5 | 4 | **3.1** |
| 10 | Site-visit planner (multi-unit route, pickup, check-in proof) | Client-tagging disputes between CPs and developers are real, but developer apps already geo-tag visits ([MB Partner](https://apps.apple.com/mm/app/mb-partner/id6471401120), [ClosingFox](https://index.dodopayments.com/closingfox)) | Broker, small | CRMs, MB Partner, Google Maps | Medium: routing needs a non-Google engine (OSRM or a commercial one) | Location-data consent | 3 | 3 | 3 | **3.0** |
| 11 | Co-broking / inventory-sharing network | A real pain: duplicate and stale listings (30–40% of subsale listings in Malaysia, [The Star](https://www.thestar.com.my/business/business-news/2026/05/24/one-property-10-listings)) | Broker subscription | BroEx, PlaBro, BroBazaar, PropKaro, TeamUP, BrokerSetu, ZeProp, PropAI ([YourStory](https://yourstory.com/2015/06/broex), [Entrepreneur](https://entrepreneur.com/en-in/finance/flipkart-founders-backed-broker-networking-app-plabro-aims/250802), [ThePrint](https://theprint.in/ani-press-releases/inframantra-and-zeprop-join-hands-to-transform-indias-broker-ecosystem/3017275/)) | Low: a network, not a tool | Facilitation and agent-status questions | 5 | 1.5 | 5 | **1.5** |
| 12 | Construction cost estimator (stand-alone) | Solved for free | n/a | Brick & Bolt, NoBroker | Easy | Cost liability | 2 | 2 | 2 | **2.0 (kill; keep as a line in the 3D scene)** |
| 13 | Interior / BOQ estimator | Solved for free | n/a | Livspace, HomeLane, NoBroker, Asian Paints | Easy | Quotes differ ~2× | 2 | 1.5 | 2 | **1.5 (kill)** |
| 14 | Marketplace leads / per-lead fees | Brokers want leads | Lead fees | Portals | Medium | **High**: RERA s.2(zm)/s.62 | 4 | 2 | 4 | **2.0 (kill)** |

---

## 3. Top 5 deep-dives

### 3.1 Unit Room: tracked share link with follow-up nudges (score 8.0)

**Problem.** A broker sends 5–10 PDFs and JPEGs per client on WhatsApp and then calls blind. They don't know whether the client opened the layout, looked at the 3D view, or forwarded it to a spouse or parent. Follow-up timing is guesswork, and that is where deals are lost.

**User story.** *"As a broker, I send one maply link per client. I see that Ramesh opened it twice last night, spent 3 minutes on plot 42's 3D view, and forwarded it to someone in the US. maply suggests: 'Send the corner-plot comparison and offer a Sunday visit.' I tap it and WhatsApp opens with a Telugu message pre-filled."*

**MVP scope.**
- **One link per client.** It holds 1–5 units' outputs (one-pager, layout, map, 3D, deal sheet) with broker branding, the RERA numbers and an AI label.
- **WhatsApp-friendly loading.** OG preview image, a page under 300 KB on first load, and lazy 3D.
- **Events.** Opened, unit viewed, section dwell, forwarded (a new device on the same link), "I'm interested" and "book visit" buttons.
- **Broker daily digest** (in-app and an optional email or utility message), and a *suggested next message* drafted by Claude from the events and unit data.
- **The broker sends nudges from their own WhatsApp** through a `wa.me` deep link with pre-filled text. maply sends nothing to clients itself, which avoids marketing-message rules and fees.
- **A broker storefront page** (all units, RERA agent number, contact) comes nearly free once the share links exist.

**Pricing.** Untracked links stay free with every paid output (the viral loop). Tracked links cost **5 credits per client link per 30 days**, or come in a **Broker Pass at ₹299/30 days** (unlimited tracked links, 100 nudge drafts, storefront), well below CRM seats at ₹400–3,000/user/month.

**Risks.** DPDP: view data is personal data, so show a notice on the page ("your broker is notified when you view this"), keep raw events 90 days, and never pool client data across brokers or use it for maply marketing. Say "opened on a new device", not "forwarded". Avoid CRM creep.

**Metrics.** links per active broker per week (≥5); share of links opened (≥60%); nudge drafts used; Pass conversion among brokers with ≥10 links (≥15%); 30-day retention.

### 3.2 Deal sheet: compare units + all-in cost and EMI (score 8.0)

**Problem.** Clients shortlist 2–4 units and ask "what will I actually pay?": base price, PLC (corner, park, east), floor rise, parking, club and corpus deposits, GST (5% without ITC under construction, 1% affordable: UNVERIFIED, from memory), and stamp, transfer and registration duty on the higher of agreement and market value.

Even big brands disagree on the TG rate. Several 2026 guides say 4% stamp duty, others say 5.5% + 1.5% transfer + 0.5% registration, about 7.5% in urban areas ([AP7AM](https://www.ap7am.com/calculators/registration-charges-calculator), [Sobha](https://www.sobha.com/blog/flats-in-hyderabad-total-ownership-costs/), [Godrej](https://www.godrejproperties.com/blog/stamp-duty-and-registration-charges-in-hyderabad-2026), [Housing.com](https://housing.com/news/telangana-stamp-duty-and-registration-charges/)). A broker who gets this right, in a clean branded sheet, looks professional.

**User story.** *"Client wants plot 42 (east, 200 sq yd) vs plot 57 (corner, 240 sq yd) vs a 2BHK in a nearby gated community. I pick the three, maply pulls the facts from the library and the developer cost sheet I uploaded, and I get one page in Telugu and English: side-by-side facts, facing and Vastu notes, all-in cost, an EMI at three interest rates, and 'what you get for the extra ₹8 L'."*

**MVP scope.**
- **Cost-sheet digitiser.** Claude extracts the developer price list or cost sheet (PDF/Excel/photo) into structured fields. The broker confirms them, and they are saved per project in the library.
- **A deterministic cost engine** with a **versioned state rate table**. Each rate carries its source URL and effective date, and the founder checks it with a sub-registrar or CA before launch. Start with TG and AP.
- **EMI** at three rates and tenures, labelled indicative.
- **Comparison layout** for up to 4 units, plus a short "Claude explains the trade-offs" paragraph that uses only computed values.
- Output as a PDF/PNG, a section of the Unit Room, and a WhatsApp image.

**Pricing.** **10 credits** per comparison (up to 4 units), **5 credits** for a single-unit all-in cost sheet, and cost-sheet digitising free on first upload (it feeds the library).

**Risks.** A wrong amount: label every number "indicative, confirm with the developer cost sheet and sub-registrar", and the broker reviews before sending. A stale rate table: quarterly review, alert past 120 days. Market vs agreement value: ask for the government value, else show a range.

**Metrics.** sheets per active broker per month; share of sheets later attached to a Unit Room; error reports per 100 sheets (target <1); share of sheets in Telugu/Hindi.

### 3.3 Listing kit for resale and rentals, voice-note in (score 6.0)

**Problem.** Resale and rental brokers, and owners selling directly, write poor listings: blurry photos, no floor plan, "2bhk east facing good locality call". Portal and NoBroker plans cost ₹3,999–6,999 for owners ([NoBroker forum](https://www.nobroker.in/forum/are-nobroker-owner-plans-worth-the-money/)), and portal agent plans are reportedly ₹15–35k a quarter (UNVERIFIED). Better listings convert those paid slots better. Brokers would rather *speak* than type: the FRND survey found 70% of Hindi users have an affinity for voice messaging ([ThePrint](https://theprint.in/feature/indian-social-media-users-voice-messaging-frnd-survey/3011813/)).

**This product also widens the market** beyond the roughly 5k RERA-registered agents in TG to the larger pool of resale and rental brokers. Their RERA status is UNVERIFIED and needs a legal check.

**User story.** *"Standing in the flat, I record a 60-second Telugu voice note ('3rd floor, east facing, 1,250 sq ft, two bathrooms, covered parking, ₹68 lakh negotiable') and snap 8 photos. maply returns a portal-ready description in English, Telugu and Hindi, a cleaned photo set with my logo, a rough floor sketch I confirm, a WhatsApp poster and a Unit Room link."*

**MVP scope.**
- Voice-note upload, then a **speech-to-text vendor** (Telugu and Hindi accuracy must be tested; vendor UNVERIFIED), then Claude extracts the structured listing fields.
- The broker confirms the fields. Missing fields get a prompt ("Facing? Floor? Age of building?").
- **Outputs:** portal-length descriptions, a key-facts card, a WhatsApp poster, and an optional floor sketch labelled "not to scale".
- **Photo pass:** straighten, brightness, logo. No AI "enhancement" that changes the property.
- **Rental variant:** rent, deposit, maintenance, availability date. Religion or diet filters are excluded as our own policy (legal position UNVERIFIED).

**Pricing.** Resale kit **30 credits**, rental kit **15 credits**, voice input **+5**, and a refresh or re-post **5 credits**.

**Risks.** Owners misdescribe property, so never say "verified". Photo corrections only, never generation. Whether resale in a RERA project triggers agent duties is UNVERIFIED and needs counsel.

**Metrics.** kits per week; voice-note to finished kit in under 3 minutes; share of brokers who list both new and resale stock (the market-widening test); repeat kits per broker per month.

### 3.4 WhatsApp answer copilot, grounded in the broker's units (score 5.6)

**Problem.** Every evening brings questions ("Road width?", "LRS done?", "Distance to ORR?"), often in Telugu or Hindi, from several family members. Developer AI bots exist, but they serve the developer's number and only that developer's project ([Haptik with Lodha](https://www.haptik.ai/blog/real-estate-ai-agents-property-discovery-sales-support), [Gupshup](https://startuptalky.com/news/gupshup-launches-agentic-ai-solution/), [edesy](https://edesy.in/ai-voice-agent/solutions/real-estate-telangana)). A broker selling 20–30 units across 5 developers has nothing.

**User story.** *"I forward the client's question to my maply assistant (or paste it in the app). It replies in under 5 seconds with a Telugu answer from my unit data: 'Plot 42 faces a 40 ft road on the east. LRS: the developer says it is approved, see the attached document.' Where data is missing it says 'not in your file, ask the developer'. I copy it to the client."*

**MVP scope.**
- **Phase A (in-app plus share-sheet, about 4 weeks).**
  - A paste or forward box that answers only from the stored fields of the broker's units: library, cost sheet, map POI distances, documents uploaded.
  - It quotes the field source and refuses anything outside the data (legal opinion, "guaranteed appreciation", loan approval).
  - Output in English, Telugu or Hindi.
- **Phase B (month 9+).** An opt-in bot on the broker's **WhatsApp Business API** number. Meta bills per delivered message (~₹0.86 marketing, ~₹0.115 utility in 2026 per vendor blogs: [MyOperator](https://myoperator.com/blog/whatsapp-business-api-pricing-india-2026), [Meta](https://developers.facebook.com/docs/whatsapp/pricing)); free service replies and app/API "coexistence" are UNVERIFIED. Approve-before-send by default, and AI disclosure as Anthropic's terms require (main report §7.2).

**Pricing.** Phase A costs **1 credit per answer**, with 100 answers included in the Broker Pass. Phase B is roughly **₹499/30 days per number** plus Meta fees passed through. This is a rupee subscription, not credits spent on a third party.

**Risks.** Hallucination on a ₹50 L decision (field-only retrieval, refusal templates, source under every answer); prompt injection from brochures (main report §7.3); answers forwarded as fact (footer "from the developer's documents, please confirm"); Meta policy changes.

**Metrics.** answers per broker per week; share of answers copied unedited; "wrong answer" flags per 100 (target <2); share in Telugu/Hindi; Pass upgrades driven by the copilot.

### 3.5 Vertical reel generator (score 5.3)

**Problem.** Brokers post reels and WhatsApp Status videos to stay visible (UNVERIFIED as a measured behaviour, but widely observed). Making one takes a phone video, an editing app and an hour. MapBhoomi charges ₹2,000 per video, aimed at developers. HeyGen, Reeltors and ImovPro target US listings ([HeyGen](https://www.heygen.com/en-in/real-estate/ai-property-listing-video-maker), [Capterra Reeltors](https://www.capterra.in/software/1100335/Reeltors-ai)).

**User story.** *"From plot 42's outputs I tap 'Make reel'. maply builds a 25-second 9:16 video: satellite zoom from ORR to the layout, plot 42 highlighted, a 3D orbit of the concept house, three on-screen facts in Telugu, an optional Telugu voice-over, and my logo, phone and RERA number at the end. Ready for Status and Instagram in 2 minutes."*

**MVP scope.**
- 3 templates (plot, flat, resale) built from existing outputs (map tiles, layout geometry, three.js orbit, photos), rendered server-side with headless three.js and ffmpeg.
- Claude writes captions from data; a TTS vendor does the voice-over (Telugu quality UNVERIFIED); royalty-free music.
- Burned-in end card with RERA project and agent numbers, a QR code, an "Artist's impression" label on 3D frames, and C2PA-style metadata. MP4 under 16 MB.

**Pricing.** **149 credits** silent with captions, **199** with voice-over, **299** for a 3-reel series (a teaser plus two unit reels). That is 85–93% below the MapBhoomi anchor, which is fine because there is no human editing and inputs are reused.

**Risks.** Render cost and queueing (measure GPU/CPU seconds per reel); music copyright; misleading visuals (labels are mandatory); the IT Rules synthetic-media labelling noted in the main report.

**Metrics.** reels per paying broker per month; render cost per reel (target under 25% of price); share of reels posted (via a share-sheet event); attributed Unit Room opens from the reel QR or link.

---

## 4. The other survivors, briefly

- **Plot pre-check card (4.8).** One card per plot listing what the broker checked, each item with an official link and the date checked: RERA number, HMDA/DTCP approval and LP number, LRS status, the Bhu Bharati "nature of land" field ([propnewz](https://www.propnewz.com/blog/unapproved-plots-hyderabad-2026-07-04)), and evidence the broker uploaded. **No scraping, no owner names, never "verified" or "clear title".** Paid encumbrance certificates or title opinions are handed off to Landeed or a lawyer and billed in rupees, never credits.
- **Deal file and commission invoice (4.5).** A per-deal checklist (booking, allotment, agreement, loan, registration) plus a CP invoice with 18% GST and a configurable s.194H TDS line (2% in most 2026 sources, 5% in older ones), and a reminder when the developer's release slab is reached. Sticky inside the Pass.
- **NRI pack (4.0).** A bundle of the Unit Room (time-zone booking), a video-tour shot list, a deal sheet with a USD/AED view, and a PoA checklist (Special PoA, attested at the consulate) that links to official pages ([Square Yards](https://www.squareyards.com/blog/nri-property-registration-process)). Mostly packaging once 3.1, 3.2 and 3.5 exist.

---

## 5. Ideas killed (and why)

| Idea | Why it is killed |
|---|---|
| **Co-broking / inventory-sharing network (stand-alone)** | A decade of attempts and no default: BroEx (~45k brokers claimed, 2015), PlaBro ($350k from Flipkart founders), BroBazaar, PropKaro, TeamUP, BrokerSetu, ZeProp (2026), and PropAI, which *parses WhatsApp groups* because brokers won't re-enter inventory ([YourStory](https://yourstory.com/2015/06/broex), [Entrepreneur](https://entrepreneur.com/en-in/finance/flipkart-founders-backed-broker-networking-app-plabro-aims/250802), [CXOToday](https://cxotoday.com/press-release/brobazaar-launches-first-tech-enabled-digital-marketplace-for-real-estate-brokers-and-builders/), [Peerlist](https://peerlist.io/vishalojha_me/project/propai-live)). Cold start, guarded stock, split disputes. **Revisit only as a by-product** once 500+ brokers use Unit Rooms: "share this unit with a co-broker, with a split note" (month 10+). |
| **Marketplace leads / per-lead or success fees** | RERA s.2(zm) and s.62 agent exposure, and TG RERA is actively fining unregistered intermediaries ([Siasat](https://www.siasat.com/telangana-rera-imposes-rs-3-69-lakh-fine-on-four-realtors-3227737/), [Deccan Chronicle](https://www.deccanchronicle.com/southern-states/telangana/rera-fines-real-estate-agents-for-unregistered-services-1882743)). It also competes with our own customers, DPDP consent is heavy, and portals own the traffic. |
| **Stand-alone construction cost estimator** | Brick & Bolt gives a free per-locality calculator (₹1,550–2,500/sq ft tiers); NoBroker publishes rates too. Keep a sourced cost band inside the 3D plot scene. |
| **Interior / BOQ estimator** | Livspace, HomeLane, NoBroker and Asian Paints give calculators away for leads, and disagree ~2× (2BHK ₹3.5 L to ₹19 L). |
| **A broker CRM** | Sell.do, LeadRat, Privyr, Zoho Bigin (₹400/user), Realatic (₹399). Sell.do notes Indian teams adopt a tool only if it *removes* WhatsApp or Excel. Build nudges only. |
| **AI voice calling agent** | Crowded (edesy, Haptik, Fonada, ~₹6/min), developer-paid, telemarketing rules; Claude is not the voice layer. |
| **"Live availability" as a broker product** | Only developers can keep it true, and they already run CP portals. Show "availability as reported by X on date" instead; developer feeds are a later B2B line. |
| **Site-visit planner (for now)** | Real pain (CP tagging disputes), but developer apps already geo-tag visits (MB Partner), routing needs a non-Google engine, and WTP is weak. Add a "visit plan" section to the Unit Room only if pilots ask. |

---

## 6. Suggested sequencing (Dec 2026 – Nov 2027)

These steps assume v1 (layout, facing sheet, one-pager, library, wallet) ships in roughly months 0–3, per the brief.

| When | Ship | Why then | Gate to continue |
|---|---|---|---|
| **Months 0–3 (alongside v1)** | **Unit Room v0**: share link with open and view events, storefront. **Deal sheet** for TG/AP, with the cost-sheet digitiser feeding the library | Uses the same output pages, and makes v1 sticky from day one | ≥60% of links opened; brokers create ≥5 links/week; 10 pilot brokers pre-buy the Pass |
| **Months 3–5** | **Broker Pass ₹299/30 days** (tracked links, nudges, 100 copilot answers). **Answer copilot, phase A** (in-app, Telugu/Hindi/English) | Recurring revenue, and it shows off Claude's multilingual grounding | Copilot error flags below 2%; Pass conversion ≥15% of active brokers |
| **Months 5–7** | **Listing kit** (resale + rental) with voice input. **Plot pre-check card** | Widens the market beyond RERA new-project agents; trust content for plots | ≥30% of active brokers make a resale or rental kit; legal sign-off on resale scope and pre-check wording |
| **Months 7–9** | **Reel generator** (after the 3D plot scene is stable). **Deal file + commission invoice** inside the Pass | Reels need the 3D and map renders; the deal file raises retention | Render cost under 25% of price; reels per paying broker ≥2/month |
| **Months 9–12** | **NRI pack** (a bundle). **Copilot phase B** on the WhatsApp Business API (opt-in). **Co-broker share** as a by-product. **Second city/state** rate table and setbacks | Needs a broker base and proven grounding before automating replies to clients | ≥500 monthly active brokers; WhatsApp unit economics positive after Meta fees |

**Pricing shape this implies.** Keep per-output credits (₹199/₹499/₹1,499 packs) for the heavy outputs: layout, 3D, reels, listing kits. Add **one** simple recurring Pass for the daily-use tools: links, nudges, copilot, deal file. That follows the main report's advice that a pass suits bursty usage better than a monthly subscription, and avoids the dark-pattern risks of complicated tiers.

**What to validate first (cheap tests).**
1. Show 10 Hyderabad brokers a mock Unit Room digest ("Ramesh viewed 3D twice") and a deal sheet, and ask them to pre-pay a ₹299 Pass.
2. Collect 20 real Telugu voice notes and score speech-to-text accuracy before committing to the listing kit.
3. Ask 5 brokers what they paid for their last reel or video edit.
4. Have a CA confirm the TG/AP stamp duty table and TDS rate, and a RERA lawyer confirm the resale/rental scope and the pre-check wording.

---

## 7. Sources (searched 27 Nov 2026; snippets unless noted)

- Broker networks: [YourStory BroEx](https://yourstory.com/2015/06/broex) · [Entrepreneur PlaBro](https://entrepreneur.com/en-in/finance/flipkart-founders-backed-broker-networking-app-plabro-aims/250802) · [CXOToday BroBazaar](https://cxotoday.com/press-release/brobazaar-launches-first-tech-enabled-digital-marketplace-for-real-estate-brokers-and-builders/) · [YourStory PropKaro](https://yourstory.com/2016/07/propkaro) · [ThePrint ZeProp](https://theprint.in/ani-press-releases/inframantra-and-zeprop-join-hands-to-transform-indias-broker-ecosystem/3017275/) · [Product Hunt BrokerSetu](https://www.producthunt.com/p/brokersetu) · [Peerlist PropAI](https://peerlist.io/vishalojha_me/project/propai-live) · [The Star, duplicate listings](https://www.thestar.com.my/business/business-news/2026/05/24/one-property-10-listings)
- CRM and CP tools: [Sell.do CRM pricing 2026](https://www.sell.do/blog/real-estate-crm-pricing-india-2026) · [Capterra LeadRat](https://www.capterra.in/software/1043556/leadrat) · [Techjockey](https://techjockey.com/category/real-estate-crm-software/small-business) · [Sell.do broker app](https://www.sell.do/products/broker-app) · [Fairpockets Partner](https://apps.apple.com/mx/app/fairpockets-partner/id1387468680) · [PropertyPistol Radiate](https://propertypistol.com/radiate) · [MB Partner](https://apps.apple.com/mm/app/mb-partner/id6471401120) · [Privyr pricing](https://www.privyr.com/pricing)
- WhatsApp and AI: [Meta pricing](https://developers.facebook.com/docs/whatsapp/pricing) · [MyOperator India 2026](https://myoperator.com/blog/whatsapp-business-api-pricing-india-2026) · [MEF](https://mobileecosystemforum.com/mef_data_post/whatsapp-in-india) · [ThePrint voice survey](https://theprint.in/feature/indian-social-media-users-voice-messaging-frnd-survey/3011813/) · [edesy](https://edesy.in/ai-voice-agent/solutions/real-estate-telangana) · [Haptik](https://www.haptik.ai/blog/real-estate-ai-agents-property-discovery-sales-support) · [Gupshup](https://startuptalky.com/news/gupshup-launches-agentic-ai-solution/) · [HeyGen](https://www.heygen.com/en-in/real-estate/ai-property-listing-video-maker) · [Reeltors](https://www.capterra.in/software/1100335/Reeltors-ai)
- Costs and taxes: [AP7AM calculator](https://www.ap7am.com/calculators/registration-charges-calculator) · [Godrej](https://www.godrejproperties.com/blog/stamp-duty-and-registration-charges-in-hyderabad-2026) · [Sobha](https://www.sobha.com/blog/flats-in-hyderabad-total-ownership-costs/) · [Housing.com](https://housing.com/news/telangana-stamp-duty-and-registration-charges/) · [ClearTax GST on brokerage](https://cleartax.in/s/gst-on-commission-brokerage) · [ClearTax 194H](https://cleartax.in/s/section-194h-tds-on-commission-brokerage) · [Asian Age brokerage](https://www.asianage.com/mumbai/developers-offer-flats-lieu-brokerage-691) · [Aurum brokerage rates](https://www.aurumproptech.in/pulse/faqs/what-is-the-brokerage-rate-paid-to-channel-partners-by-builders)
- Plots, LRS and RERA: [Telangana Today LRS](https://telanganatoday.com/congress-opens-floodgates-for-large-scale-land-fraud-pushes-for-lrs-without-full-field-verification) · [Deccan Chronicle LRS deadline](https://www.deccanchronicle.com/amp/southern-states/telangana/telangana-extends-25-lrs-rebate-deadline-to-november-30-1975667) · [propnewz unapproved plots](https://www.propnewz.com/blog/unapproved-plots-hyderabad-2026-07-04) · [propnewz TGRERA check](https://www.propnewz.com/blog/verify-tgrera-registration-hyderabad-2026-06-26) · [Siasat HYDRAA](https://www.siasat.com/hyderabad-hydraa-chief-warns-against-farm-plots-in-unauthorized-layouts-3181978) · [Siasat TG RERA fines](https://www.siasat.com/telangana-rera-imposes-rs-3-69-lakh-fine-on-four-realtors-3227737/) · [Telangana Today ₹6.17 L fine](https://telanganatoday.com/tg-rera-fines-hyderabad-realty-agent-rs-6-17-lakh-for-non-registration) · [MahaRERA 50k agents](https://www.constructionworld.in/latest-construction-news/real-estate-news/maharera-hits-50-000-agent-registrations-in-eight-years/73899) · [MahaRERA cancellations](https://www.freepressjournal.in/amp/mumbai/mumbai-news-maharera-cancels-registration-of-18693-real-estate-agents-over-non-compliance-with-certification-norms) · [Housiey/RERA agent norms](https://www.freepressjournal.in/business/a-look-at-rera-norms-applicable-for-realtors-and-how-these-benefit-home-seekers-or-sellers)
- Estimators: [Brick & Bolt calculator](https://www.bricknbolt.com/home-construction-cost-calculator-in-hyderabad) · [NoBroker construction cost](https://www.nobroker.in/blog/construction-cost-in-hyderabad) · [Livspace 3BHK](https://www.livspace.com/in/magazine/calculate-the-average-cost-of-a-3-bhk-apartment-interior-design) · [HomeLane](https://homelane.com/design-ideas/calculating-your-interior-design-cost) · [Asian Paints calculator](https://www.asianpaints.com/resources/tools/interior-design-services-calculator.html)
- NRI and owners: [Gulf News / Anarock NRI share](https://gulfnews.com/business/property/a-weaker-rupee-is-stretching-gulf-nri-property-budgets-these-indian-markets-are-winning-1.500610911) · [FPJ DLF NRI 32%](https://www.freepressjournal.in/business/dlf-sells-5250-crore-worth-of-properties-to-nris-surging-to-325-of-total-bookings) · [Square Yards NRI registration](https://www.squareyards.com/blog/nri-property-registration-process) · [LawRato NRI fraud](https://lawrato.com/indian-kanoon/nri-law/preventing-property-fraud-for-nris-3037) · [NoBroker owner plans forum](https://www.nobroker.in/forum/are-nobroker-owner-plans-worth-the-money/) · [codingclave agency guide](https://codingclave.com/guides/how-to-start-real-estate-agency-india-2026)
