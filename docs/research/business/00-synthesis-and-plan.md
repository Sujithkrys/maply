# How Indian plots and flats are sold, and what maply should do about it

**Date:** 27 Nov 2026. **Sources:** six research tracks in this folder:
- 01 broker workflow
- 02 buyer journey
- 03 developers and channel partners
- 04 benchmark of our six services
- 05 UX for Indian brokers
- 06 gaps and new products

Every report cites its sources and marks weak claims UNVERIFIED. Most web pages were blocked in the research environment, so a lot of the evidence comes from search snippets. **Treat the numbers here as hypotheses to check in 10 broker interviews and 10 buyer interviews, not as facts.**

---

## 1. How the business actually works (the short version)

**Brokers**
- The business runs on WhatsApp. Leads arrive as WhatsApp numbers.
- Brokers "present" a unit by forwarding the developer's 20–60 page brochure, a blurry layout JPEG with out-of-date "sold" marks, a price sheet, a Google pin and a **voice note**.
- The voice note is where the real explanation lives, and it gets lost when the client forwards the images to family (01).
- Their biggest pains:
  - junk leads
  - clients going around them to the developer
  - "already in our database" fights over who owns a lead
  - commission paid 30–90+ days late

  Presentation is a real pain, but **secondary**. Our strongest pitch is "fewer wasted site visits": a plot visit takes half a day, and a client who already understands the unit is pre-qualified (01).

**Buyers**
- Plot buyers ask: "Is it real, approved, clean, and safe from demolition?" (HMDA/DTCP/LRS confusion, Bhu Bharati, HYDRAA lake buffers, double sales.)
- Flat buyers ask: "What am I really paying, and when do I get it?" Hyderabad carpet area is about 62% of the area paid for, and PLC, floor rise, GST and registration add 7–40% on top (02).
- Vastu is a **veto, not a reason to buy**. About 77% of Hyderabad buyers weigh it, and parents often hold the veto (02).

**Developers**
- Developers set the rules for channel partners (CPs): commission of 1–3%, lead validity of 15–90 days, payout after a slab, TDS of 2%.
- Top developers ban CPs from using their logo, or require approval of CP creatives. **A broker-branded remake can breach a CP agreement.**
- Developer apps hand out the developer's own assets. Nobody makes "one unit, for one client, in my name, WhatsApp-sized" (03).

**Regulation is tightening around exactly what we output**
- MahaRERA requires the project RERA number, the Authority's website and its QR on **every** ad, including WhatsApp.
- TG-RERA fines unregistered agents, works with ASCI against misleading ads, and treats pre-launch EOIs as illegal (01, 03, 04).

**Market size is the uncomfortable fact**
- Telangana has roughly 5,000 RERA-registered agents (UNVERIFIED). 1,000 Hyderabad brokers paying ₹300 a month is about ₹3.6 lakh a month.
- maply needs **resale and rental brokers and a second state** to become a real business, and probably developer-sponsored credits later (03, 06).

## 2. Where I push back on our current direction

1. **"Nicer visuals" is not enough.** The service that earns money is the one that makes the **client understand and trust the unit without a visit**, and lets the broker **see that the client looked**. That points to share links with view tracking, approval and compliance info, and the all-in cost. The 3D work stays valuable as the "wow", but it isn't the core.
2. **Our Vastu score is harmful as built.** It hard-codes E 88 / N 86 / W 72 / S 66, which **undercuts brokers on about half their stock**. It needs to become a checklist with a positive headline for every facing (04).
3. **The A4 one-pager is the wrong default.** Clients see WhatsApp first, so we need a 1080×1350 WhatsApp card, a 1080×1920 story, and A4 only for print (04).
4. **Straight-line distances overstate convenience.** We need road distance and drive time, with straight-line in small print (04).
5. **Polished outputs must not make bad stock look good.** Gram-panchayat or farm-plot ventures and projects with no RERA number must show a red "approval not stated" banner, or be blocked (02, 03).
6. **Brand rules:** for top developers, default to unbranded-by-developer (no developer logo), carry the broker's own branding, and stamp compliance. A "developer-approved" co-branding mode comes later, through the project library (03).
7. **Don't become a CRM or a lead marketplace.** CRMs are a crowded category, and lead fees raise RERA agent issues. We stay a **forwardable-output tool** (01, 06).

## 3. Improvements to the existing services: building now

| # | Improvement | Service | Why (report) |
|---|---|---|---|
| 1 | **Client link page** (`/s/<token>`): one mobile page per unit and client, in the client's language, with the image, facts, map snapshot, big Call/WhatsApp buttons and no login; **view tracking**, so the broker sees "Viewed 2× · 3 min" | All | 04 X1, 06 #1, 05 #2 |
| 2 | **Compliance and approval strip** on every output: project RERA number and Authority website, agent RERA number, approval (authority + LP/BP number, shown as "declared"), facing definition, "Artist's impression" labels; **red banner or blocked export when there's no RERA number** | All | 03, 04, 02 |
| 3 | **Confirm before spending:** a bottom sheet showing "◆50 ≈ ₹50 · balance after ◆362"; credits shown with a ₹ equivalent | All | 05 #7 |
| 4 | **WhatsApp file share:** a green primary button that sends the actual PNG/PDF via the Web Share API, falling back to a wa.me link | All | 05 #1 |
| 5 | **One-pager in 3 formats:** WhatsApp card 1080×1350, story 1080×1920, A4. **Output language is chosen per output** (it no longer changes the app's language). Separate sections for parents, finance and legal | One-pager | 04 #4, 05 #12, 02 |
| 6 | **Vastu becomes a checklist:** 8–10 deterministic checks marked favourable, neutral or needs attention, each with a remedy, and a positive headline for every facing. Adds a 16-zone overlay on the plot or flat, 8-way facing from the true north angle, and the facing definition printed | Facing sheet | 04 #3, #6, #7 |
| 7 | **Drive time:** estimated road km plus off-peak and peak minutes, with straight-line distance in small print. An **upcoming-infrastructure layer** with status chips (operational / under construction / proposed) and a source and date | Map | 04 #5, #13 |
| 8 | **Deal sheet:** compare up to 4 units, plus **all-in cost and EMI** from a dated, sourced, editable rate table marked "indicative" | New tool on existing data | 06 #2, 02 |
| 9 | **Branding kit:** set once (initials/logo, colour, photo, phone, agent RERA number and expiry, default output language) and applied to every output | All | 04 X4 |
| 10 | **3D:** sun and time-of-day slider, **setback envelope** for one authority, an auto camera-path **video** export (WebM in the browser), "Lite" mode for low-end phones, a **voice mic** (Telugu/Hindi) and suggestion chips for the AI box, and an eye-level walk-through for flats | 3D | 04 #8–#10, #14, 05 #8, #15 |
| 11 | **Simpler entry:** phone-first sign-in/up with a single OTP field (autofill-friendly), a language-first screen, a free sample project, 44–48 px tap targets, no uppercase mono on Indic text, a help button (WhatsApp support) and a PWA manifest | Shell | 05 #3–#6, #9, #10, #14 |
| 12 | **Honest dashboard:** remove the made-up "143 client opens"; numbers come from real link views | Dashboard | 05 |

**Not built now:**
- **Real drive-time routing.** The mock uses a road-factor estimate, labelled "estimated". In production we'd call a routing API.
- **The state's actual Authority QR.** We'd need the real project QR from the RERA portal; the mock keeps "QR (mock)".
- **MP4.** Browsers record WebM; converting to MP4 needs a server step later.

## 4. New products: plan for discussion

Ranked by impact × confidence ÷ effort (report 06):

| Rank | Product | What it is | Who pays / price idea | Main risk |
|---|---|---|---|---|
| 1 | **Unit Room** (being built as #1 above) | Tracked share link, a daily "who viewed what" digest, and a Claude-drafted follow-up in Telugu/Hindi that the broker sends from their own WhatsApp | Broker: 5 credits per link per month, or inside a **Broker Pass at ₹299 per 30 days** | DPDP notice for view tracking |
| 2 | **Deal sheet** (#8 above) | Compare up to 4 units, all-in cost, EMI | 5–10 credits | Wrong tax numbers. Needs a CA-checked, dated rate table |
| 3 | **Resale and rental listing kit** | A voice note becomes portal-ready copy in 3 languages, plus a poster and a link | 15–30 credits | Needs a speech-to-text vendor (Claude's API doesn't take audio). Opens the much larger resale broker market |
| 4 | **WhatsApp answer copilot** | Drafts replies only from the broker's stored unit data, with the source shown; in-app first, a WhatsApp bot later | 1 credit per answer | Hallucination. It must refuse to answer when a fact isn't stored |
| 5 | **Unit reel** | 20–25 s vertical video built from the layout, map and 3D, with a RERA end card | 149–299 credits (MapBhoomi charges ₹2,000) | Telugu voice-over needs a TTS vendor; music licensing |
| 6 | **Plot pre-check card** | A checklist with official links (RERA, HMDA/DTCP, LRS, Bhu Bharati) and the date checked; **never "verified"** | 10 credits | Liability if worded wrongly |
| 7 | **Deal file and CP commission invoice** | Per-deal document and status tracker, a GST invoice with a configurable TDS line, and a reminder at the payout slab | Inside the Pass | Tax errors. "Consult your CA" |
| 8 | **NRI pack** | Unit Room, reel, deal sheet in USD/AED, and a power-of-attorney checklist with official links | 99 credits | No legal advice |

**Killed, and why:**
- **Co-broking network:** 8+ attempts in a decade, none won.
- **Lead marketplace or lead fees:** RERA agent issues.
- **Stand-alone construction and interior estimators:** free elsewhere.
- **CRM:** crowded.
- **AI voice calling:** crowded, and paid for by developers.
- **"Live availability" as a broker product:** only developers can keep it accurate.
- **Site-visit planner:** parked until brokers ask.

**Pricing shape (proposal):** keep **credit packs** for heavy outputs (3D, reels, kits), and add one **Broker Pass (₹299 per 30 days)** for daily tools: links and nudges, the copilot, the deal file. Add a **₹49 sachet pack** for first-time trial.

**Developer-paid track (later):**
- Developers or their marketing agencies **sponsor credits for their CPs** and claim their project in the library (verified layout, co-branding rules). The estimate is ₹15–40k per project against MapBhoomi's ₹30k+ per layout; this is untested.
- This also answers the brand-rules problem.

## 5. What to validate before spending money (2–3 weeks)

1. **10 Hyderabad broker interviews** (5 plot, 5 flat, at least 2 who serve NRIs). Show the live pilot, then ask each broker to **pre-pay a ₹299 Pass**.
2. **10 recent buyers** (5 plot, 5 flat). What would they have wanted from the broker?
3. **A CA** confirms the TG/AP stamp duty, registration and TDS figures for the deal sheet.
4. **A RERA lawyer** confirms the compliance strip wording, whether resale and rental brokers fall under agent rules, and the pre-check wording.
5. **Collect 30 real broker-forwarded layout JPEGs** to test AI layout reading.
6. **Pull the Telangana RERA agent count** from the TG RERA portal to size the market.
