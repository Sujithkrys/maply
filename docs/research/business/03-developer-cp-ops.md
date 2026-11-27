# 03: The developer side and the developer–channel partner relationship (India, 2025–2026)

**Track:** business research, part 3 · **Date:** 27 Nov 2026 · **Status:** desk research, not validated with developers or brokers

**Method and limits.** I ran about 25 web searches. Page fetches failed: `sell.do` and `cp.godrejproperties.com` did not resolve from this session's network, so most facts below come from search-result snippets of the primary pages, not from reading them in full. Many sources are vendor blogs (Sell.Do especially) that sell CP software and benefit from describing CP pain loudly. Labels used:
- **(source)**: a cited page says it.
- **UNVERIFIED**: practitioner knowledge or inference that I could not confirm online. Test it in broker and developer interviews.

---

## 1. Summary

1. **Channel partners (CPs) sell most new homes in big metros, and developers know it.** CREDAI-MCHI says CPs drive "nearly 60%" of MMR residential sales, and in May 2026 it held its first expo just for CPs: 5,000+ CPs, 48 associations, 50+ developers ([geosquare](https://www.geosquare.in/channel-partners-drive-60-of-mmr-home-sales-credai-mchi-highlights-41376-news.html), [propnewstime](https://propnewstime.com/getdetailsStories/MzAxNTM=/channel-partners-drive-nearly-60-of-mmr-home-sales-says-credai-mchi-at-first-exclusive-property-expo)). Anarock's data puts CPs at about 28% of buyer sources in 2022 and about 32% in 2024 nationally (search snippet on Anarock; [anarock.com](https://anarock.com/company/about-us)). Those are different measures, but they point the same way: CPs matter more each year.
2. **The relationship is contractual and lopsided.** The developer sets the brokerage (usually about 1–3%, sometimes up to 4–5%), the lead-validity window (15 to 90 days), when payout happens (after the buyer's margin money or agreement registration), and what marketing the CP may do. CPs carry the risks: cancellations, "it was already our lead" disputes and late payouts. One developer, SJR Primecorp, put ₹2 crore in escrow to guarantee CP payouts, and that was newsworthy ([nbmcw](https://www.nbmcw.com/news/real-estate/sjr-primecorp-places-rs-2-cr-in-escrow-to-secure-realtor-commission-payouts.html)).
3. **Large developers already run CP apps,** among them Godrej Partner Connect, Prestige Partner Circle, Sobha CP App and Birla Estates Partner Connect. CP SaaS (Sell.Do, Leadrat, MapBhoomi's CP module, Meon) covers the developer's needs: empanelment, lead tagging, inventory holds and payouts. **None of the tools I found helps the CP make better client-facing material.** In those tools, marketing for CPs means a download folder of developer creatives.
4. **The biggest constraint on maply is not technical. It is the developer's brand rules plus RERA advertising law.** Godrej's CP guidelines ban CPs from using its logo and require approval for launch creatives. Casagrand requires prior approval of CP promotional material. MahaRERA (from April 2025) and TG-RERA treat almost any public project information as an "advertisement" that must carry the registration number and QR. **A tool that makes "polished, broker-branded" remakes of developer material can easily make CPs non-compliant with their CP agreement, even when RERA itself is satisfied.**
5. **The opening:** a broker tool that developers would *endorse*. It would work from an official, developer-verified project library, follow each developer's co-branding rules, read a live availability feed, and stamp compliance details automatically. Developers might pay for this per project or per CP (B2B2C), which would subsidise CP credits. That is a stronger business than ₹199 broker packs alone. But it moves maply into the crowded developer-sales market, and it needs developer buy-in that I could not test from desk research.

---

## 2. How developers launch and sell

### 2.1 Launch sequence (apartments and villas, larger developers)
| Stage | What happens | Material produced |
|---|---|---|
| Pre-launch | Building brand and locality, collecting EOIs, priority-list registration. Under RERA s.3 the promoter cannot advertise, book or sell before registration, so "pre-launch" is legally only interest-gathering ([Sell.Do launch playbook](https://www.sell.do/blog/real-estate-project-launch-playbook-2026), [Piramal EOI explainer](https://www.piramalrealty.com/blogs/what-is-eoi-in-real-estate)) | Teasers, "coming soon" creatives, EOI forms, CP "preview" meets |
| RERA registration | Project gets its registration number and QR | Registration number and QR must then appear on every ad (Maharashtra), see §5 |
| Launch | Launch event or CP meet, launch-day price, EOI holders choose units in priority order, spot offers | Brochure PDF, master layout, floor plans, price list, cost sheet, payment plan, walkthrough video |
| Sustenance | Sample flat and site office, site-visit drives, CP incentive schemes, festival offers | Updated price sheets, inventory sheets, offer creatives, construction-update videos |

EOIs are contested. Developers say they are refundable tokens for priority. Regulators see them as unregistered selling:
- TG-RERA's chairman has said pre-launch, pre-sale and "EOI" offers are illegal without registration ([Hans India](https://www.thehansindia.com/business/pre-launch-realty-offers-illegal-sans-rera-registration-tg-rera-chief-1056454)).
- TG-RERA has issued show-cause notices over pre-launch ads ([Deccan Chronicle](https://www.deccanchronicle.com/southern-states/telangana/tg-rera-issues-show-cause-notices-over-pre-launch-ads-without-mandatory-registration-1938951)).
- It fined Bharathi Builders ₹4.74 crore over an illegal pre-launch offer ([Siasat](https://www.siasat.com/tg-rera-fines-bharathi-builders-rs-4-74-crore-for-illegal-pre-launch-offer-3434951/)).
- TNRERA called collecting deposits without a sale agreement a violation ([Construction World](https://www.constructionworld.in/latest-construction-news/real-estate-news/collecting-deposit-without-entering-sale-deed--a-violation--tnrera-/29415)).

**Implication:** maply must not help market pre-RERA projects. The brief's "warn or block when no RERA number" should be a **block**, at least in Telangana and Maharashtra.

### 2.2 Plotted layouts (the core of the maply brief)
Plotted ventures, especially in Telangana and AP, run differently from metro apartment launches (**mostly UNVERIFIED practitioner knowledge**; my searches found approval rules but no write-up of the sales process):
- **Approvals:** the layout is approved by HMDA, DTCP or a local body. The approval number and the layout plan are the key trust documents ([Square Yards on Hyderabad approval authorities](https://www.squareyards.com/blog/plot-approval-authorities-in-hyderabad-govtart), [PropertyPistol on gram panchayat vs HMDA](https://www.propertypistol.com/blog/gram-panchayat-vs-hmda-which-one-is-better-for-buying-plots-in-hyderabad/)). Since RERA, plotted layouts above the size threshold also need RERA registration.
- **Inventory:** a printed layout board at the site office, plus a colour-coded layout JPEG or PDF or an Excel sheet. The sales team sends it to CP WhatsApp groups and updates it irregularly. Prices depend on facing (east and north faces carry a premium), corner position, road width and the size in sq yd (UNVERIFIED).
- **Holds and blocking:** a plot is "blocked" for a CP's client for a short window (often 1–3 days, or until a token is paid). These blocks are tracked by phone and in the site manager's sheet. This is where double booking happens (UNVERIFIED; Sell.Do describes the same pattern for apartments, see §5).
- **Sales mandates:** smaller plotted developers often appoint one marketing company with an exclusive mandate, which then runs its own network of sub-brokers. The broker maply targets may be two steps away from the developer (UNVERIFIED, but important for who controls the material).

### 2.3 Cost sheets and price sheets
A unit's cost sheet typically stacks:
- base rate × area
- PLC (preferential location charges: corner, park-facing, east-facing, floor rise)
- car park
- amenities and clubhouse
- legal and documentation
- maintenance deposit
- GST
- stamp duty and registration (often shown separately)

Developers issue these as PDF or Excel. CPs re-type them for clients (UNVERIFIED, but universal in my experience of the sector). **A cost sheet is a regulated claim.** If a broker's one-pager shows a stale or wrong price, the broker and possibly the tool are exposed. maply should show prices only from a dated developer source, or not at all.

---

## 3. The CP lifecycle

| Step | What developers do (evidence) | Friction for the CP |
|---|---|---|
| **Empanelment** | Online forms and apps. Prestige claims "under 3 minutes" ([Prestige Partner Circle](https://apps.apple.com/us/app/-/id6479184295)). Godrej: any individual or company in real estate with documents, valid 5 years from signing the CP agreement ([Godrej FAQ snippet](https://cp.godrejproperties.com/data/faq/faq.json)). Sobha asks for office address, PAN and tax details and may reject without reason ([sobha.com](https://www.sobha.com/contact-us/)). Lodha's HoABL: online form, no fee ([hoabl.com](https://www.hoabl.com/partner-with-us)). Anarock enrols only RERA-registered CPs ([Business Standard](https://www.business-standard.com/article/pti-stories/anarock-to-partner-with-local-global-housing-brokerage-firms-118040400425_1.html)) | One portal per developer. A CP selling 20–30 units across 5–10 developers juggles that many logins (inference) |
| **Lead registration / tagging** | Casagrand: leads only via a zone-specific email; the CP may bring the client to site only after the builder confirms the lead; **valid 15 days after the visit**, extendable on conditions ([Casagrand](https://www.casagrand.co.in/channel-partners-registration)). Hiranandani: customer registered to a CP for **90 days** ([Hiranandani T&C](https://hiranandani.com/channel-partners-terms-and-conditions.aspx)). Typical windows are 30/60/90 days (snippet of an industry guide) | Short windows, and the developer's CRM is the judge |
| **Site visit** | Accompanied visit is logged as proof. The developer's sales team takes over at the site office | Fear of the client being "converted" to direct |
| **Booking** | CP may not collect money: Casagrand bans CPs taking cash or cheque ([Casagrand](https://www.casagrand.co.in/channel-partners-registration)). Booking forms ask for CP name, stamp, **RERA number and its validity** (Godrej form, [Haryana RERA document](https://haryanarera.gov.in/project/view_uploaded_Document_open/MjcxOQ==)) | — |
| **Payout** | Godrej: payable after the customer pays margin money (FAQ snippet). Hiranandani: within 45 days of documentation and receipt of due payment ([Hiranandani T&C](https://hiranandani.com/channel-partners-terms-and-conditions.aspx)). One court record shows 4% paid on sale-deed registration ([Indian Kanoon](https://future.indiankanoon.org/doc/18575019/)). **Cancellation means no commission** (Casagrand). Self-bookings get a discount, not commission (Casagrand) | Payment months after the work. Clawback on cancellation |
| **Rates** | About 1–3% common ([Aurum PropTech FAQ](https://www.aurumproptech.in/pulse/faqs/what-is-the-brokerage-rate-paid-to-channel-partners-by-builders)); 2–5% of base price per another source (snippet). Volume slabs and trip or per-booking incentives on targets ([Sell.Do payouts guide](https://www.sell.do/blog/channel-partner-brokerage-payouts-india-2026), snippet). No statute fixes brokerage | Opaque, varies by developer and project phase |
| **Tax** | TDS u/s 194H at 2% with PAN (cut from 5% w.e.f. 1 Oct 2024), 20% without PAN; threshold ₹20,000 from 1 Apr 2025 ([Bajaj Finserv](https://www.bajajfinserv.in/about-tds-on-commission), [ClearTax](https://cleartax.in/s/section-194h-tds-on-commission-brokerage)). The section is renumbered under the new Income-tax Act from FY 2026-27 (UNVERIFIED, one secondary source). GST invoice if registered (UNVERIFIED detail). Developers increasingly refuse invoices without a live RERA agent number (Sell.Do snippet) | Paperwork. RERA renewal lapses block payouts |

**Attribution disputes** follow predictable patterns. These come from vendor blogs, so treat them as plausible rather than measured:
- **"Source conflict":** the buyer's number was already in the developer CRM from a portal enquiry months earlier, so the developer calls it a direct lead ([Sell.Do payouts guide](https://www.sell.do/blog/channel-partner-brokerage-payouts-india-2026)).
- **Walk-in conflict:** a walk-in is logged by a direct sales representative while a CP also claims the buyer ([Sell.Do conflict management](https://www.sell.do/real-estate-crm/channel-partners/conflict-management)).

Sell.Do's answer is software: an attribution window, a "first verified tag" tie-break and a named override authority. A consumer complaint against Godrej alleges the reverse problem, direct buyers being routed through a CP ([consumercomplaints.in](https://www.consumercomplaints.in/godrej-properties-compliant-c3542190); a single allegation).

**Lesson for maply:** lead ownership is the most contested thing in this relationship. **maply should never record, timestamp or claim lead ownership.** That is the developer CRM's job. It is also a fee trigger that could make maply look like an agent (see research report §8).

---

## 4. Material flow: what developers give and what brokers need

| Developer provides (typical) | Format | What the broker actually needs for *one client and one unit* | Gap maply could fill |
|---|---|---|---|
| Master brochure | 20–60 page PDF, often 10–50 MB | 1–2 relevant pages, light enough for WhatsApp | Extract and condense to a unit one-pager |
| Master layout / site plan | High-resolution PDF, or a compressed JPEG forwarded many times | *This* plot highlighted, with facing, dimensions, road widths and neighbours | Layout presentation (#1), facing sheet (#2) |
| Floor plans | PDF/JPEG per unit type | This unit's plan, furnished | Interior concepts (#5) |
| Price list / cost sheet | PDF/Excel, changes often | One unit's all-in cost, dated | Only from a dated official source |
| Inventory / availability | Colour-coded JPEG or Excel in WhatsApp groups, or a CP-app view | Is it *still* available today? | Live feed (developer-supplied) |
| Creatives (posts, reels, walkthroughs) | Developer-branded, sometimes with a blank strip for CP details | Something with the broker's own name and number | Co-branded templates within developer rules |
| Location map | Stylised "connectivity" graphic with optimistic drive times | Honest distances to *this client's* office and school | Location map (#3) from real data |
| RERA number / QR | On the brochure | Stamped correctly on every broker output | Automatic compliance stamp |

Evidence that CPs feel the gap:
- Sell.Do lists "dependence on developer marketing support" and "limited digital marketing support" as core CP problems ([Sell.Do](https://www.sell.do/blog/real-estate-marketing-made-easy-for-channel-partners)).
- Brokers run their business on personal WhatsApp, Status and broadcast lists ([Chakra HQ](https://chakrahq.com/article/whatsapp-for-real-estate-brokers), [Callyzer](https://callyzer.co/blog/low-cost-property-enquiries-india/)).
- Canva pitches brokerages on brand kits and locked templates ([Canva IN](https://www.canva.com/hi_in/solutions/real-estate/)).

I found **no independent survey** of how many Indian brokers remake developer material, or how. The claim that "brokers remake brochures in Canva or by hand" is plausible but **UNVERIFIED**. Interview 10 brokers before building on it.

**The rule that bites: branded vs unbranded.** Godrej's CP marketing guidelines:
- The GPL logo is a registered trademark and **cannot be used by CPs** in promotion.
- CPs must get **formal approval** before going live with exhibition artwork, web banners or microsites for new launches.
- CPs must use only approved images and content, and must not pose as Godrej nominees ([Godrej CP Marketing Guidelines PDF](https://cp.godrejproperties.com/images/Policy/old/5472bf9b-e138-454a-8709-406c6c06ede8_GPL_Channel-Partner-Marketing-Guidelines.pdf); an older version, seen via snippet).

Casagrand also requires prior approval of CP promotional material ([Casagrand](https://www.casagrand.co.in/channel-partners-registration)). Many developers also stop CPs bidding on brand keywords or running Meta and Google ads in the project name (UNVERIFIED; common clause). So a "broker-branded remake with the project's name, render and layout" may break the broker's CP agreement for top-tier developers, even when it meets RERA. **Smaller plotted-layout developers are probably looser** (UNVERIFIED). That is one more reason the plotted segment is the right place to start.

---

## 5. Tools landscape

| Tool | Type | Who pays / who uses it | What it does for CPs | Gap vs maply |
|---|---|---|---|---|
| **Godrej Partner Connect** | Developer CP app | Godrej / its CPs | Self-empanelment, ongoing and upcoming offers, brochures and floor plans ([App Store](https://apps.apple.com/us/app/id1453269041)) | Godrej material only, developer-branded |
| **Prestige Partner Circle** | Developer CP app | Prestige / CPs | Empanelment in minutes, project access, "instant marketing assets", commission tracking ([App Store](https://apps.apple.com/us/app/-/id6479184295)) | Same |
| **Sobha CP App** | Developer CP app | Sobha / CPs | Add and track leads, project details with sharing ([App Store](https://apps.apple.com/us/app/cp-app/id1546748551)) | Same |
| **Birla Estates Partner Connect** | Developer CP app | Birla / CPs | Partner app ([App Store](https://itunes.apple.com/app/id6476260745)); features not checked | Same |
| **Lodha / HoABL** | Web form | Developer | Online partner registration, no fee ([HoABL](https://www.hoabl.com/partner-with-us)); I found no Lodha CP app | — |
| **My Home, Aparna, Rajapushpa** (Hyderabad) | — | — | **Nothing found online.** They probably use email, WhatsApp or private portals (UNVERIFIED) | A local gap, or a sign the process is offline |
| **Casagrand** | Email process | Developer | Zone-specific lead emails ([Casagrand](https://www.casagrand.co.in/channel-partners-registration)) | Shows how manual even large developers can be |
| **Anarock** | Aggregator / mandate firm | Developers pay mandates; CP network since 2018, RERA-registered CPs only | Its own tech stack ([Anarock tech](https://anarock.com/services/technology-solutions)); FY26 revenue reported at ₹946 cr, IPO filed ([Indian Startup Times](https://www.indianstartuptimes.com/?p=28287), secondary) | Competes for the same CPs. Could be a channel partner or a rival |
| **Square Yards** | Aggregator + agent network | Developers, buyers | "80,000+ agents" (Inc42 snippet, context truncated, UNVERIFIED) | Same |
| **PropTiger** (Aurum PropTech since 2025) | Aggregator | Developers | Acquired by Aurum (reported ₹86 cr). Aurum publishes CP-platform content ([Aurum](https://aurumproptech.in/pulse/faqs/what-is-a-channel-partner-management-platform)) | Same |
| **BeyondWalls** | Sales-partnership proptech | Developers | CP network plus real-time inventory and CRM ([BeyondWalls](https://www.beyondwalls.com/?p=213)) | Developer-side |
| **Sell.Do** (+ IRIS inventory) | Developer CRM with CP module | Developers | Self-serve CP KYC, scoped live inventory, expiring holds, attribution rules, slab payouts with TDS ([CP module](https://www.sell.do/real-estate-crm/channel-partners), [inventory access](https://www.sell.do/real-estate-crm/channel-partners/inventory-booking-access), [IRIS](https://www.sell.do/blog/iris-can-help-improve-business-with-channel-partners)) | No client-presentation tooling. A possible **data partner** (availability feed) |
| **Leadrat** | Broker/developer CRM | Brokers and developers, about $17–25 per user per month (aggregator figures, [SaaSworthy](https://www.saasworthy.com/product/leadrat-real-estate-crm/pricing)) | WhatsApp-centred CRM, trackable property microsites | The closest broker-side tool. Its focus is CRM, not visual material |
| **Kylas** | Generic sales CRM | SMBs | Rated 4.8 (573 reviews) on GetApp. No CP-specific features found | — |
| **Meon** | CP software | Developers | Partner sales, commissions, payouts, site visits ([Meon](https://meon.co.in/real-estate-channel-partner-software)) | Developer-side |
| **WinnRE (Reloy)** | Referral / loyalty | Developers | Brokerage payout management (snippet, [App Store](https://apps.apple.com/us/app/winnre/id1628780202)) | — |
| **MapBhoomi** | Plotted-layout ERP | Developer pays ₹30k+ per layout | CP module (commissions, TDS 194H) and branded share links for CPs (see [research report §1](../2026-11-27-research-report.md)) | **The most direct threat** in plotted layouts: free for CPs when the developer pays |
| **Plotex, Naavik Plotter** | Interactive layout | Developers | Clickable plot status, WhatsApp/QR sharing (research report §2) | Developer-side, the plot map is a commodity |
| **Bricksly, Propstack** | ? | ? | **Not found as CP SaaS.** "Bricksly" returned nothing relevant. Propstack is, to my knowledge, a commercial real-estate data firm (UNVERIFIED) | Drop them from the competitor list unless someone has a URL |

**Pattern:** every funded tool sits on the **developer's** side of the relationship: empanelment, leads, holds, payouts. CP-facing features stop at "download the developer's assets". The space for maply is on the CP side (personalised material for each client) and in being the neutral layer *across* developers that no single developer's app can be.

---

## 6. Pains on both sides

**Developer pains**
1. **Double booking and stale inventory.** CPs and in-house reps sell the same unit. Spreadsheets lag ([Sell.Do IRIS](https://www.sell.do/blog/iris-can-help-improve-business-with-channel-partners)). In plotted ventures the WhatsApp layout JPEG may be weeks old (UNVERIFIED).
2. **Brand dilution and compliance risk from CP ads.** Unapproved creatives, wrong prices, missing RERA numbers. Under RERA s.2(b) as TG-RERA reads it, *any* public project information counts as an advertisement ([The Realty Today on Sanali Housing](https://therealtytoday.com/news/regulatory/telangana-rera-fines-sanali-housing-42-lakh-for-promoting-unregistered-project-in-hyderabads-shaikpet/)). Developers fear being blamed for CP posts.
3. **Lead-ownership fights** that sour CP relationships and need manual arbitration.
4. **CP onboarding at scale.** Thousands of CPs, with KYC, RERA validity checks and agreements.

**CP pains**
1. **Late or lost commissions:** cancellations, margin-money triggers, invoice rejections over lapsed RERA numbers. Industry figures for revenue lost this way are unsourced.
2. **Losing the lead to "direct"** under short tagging windows.
3. **Material that is generic, heavy and developer-branded,** when they need it personal, light and in their own name. Brand rules then limit what they can do with it.
4. **Many portals, no single view** across the 5–10 developers they work with (inference).
5. **Personal legal exposure.** TG-RERA fined an unregistered agent ₹6.17 lakh ([Telangana Today](https://telanganatoday.com/tg-rera-fines-hyderabad-realty-agent-rs-6-17-lakh-for-non-registration)). It fined a buyer ₹94,980 for acting as an agent ([Deccan Chronicle](https://www.deccanchronicle.com/amp/southern-states/telangana/telangana-rera-acts-tough-against-sln-infra-fortune-infra-1967122)). It held that registration is a prerequisite for *any* promotion ([LiveLaw](https://www.livelawbiz.com/rera/telangana-rera-fines-indo-qatar-projects-3863-lakh-for-marketing-unregistered-projects-539125)).
6. **MahaRERA ad rules.** From the April 2025 circular, the project registration number, the QR and the authority's website must appear prominently in the top-right of every ad, for agents too ([Free Press Journal](https://www.freepressjournal.in/mumbai/maharera-mandates-prominent-display-of-regulatory-details-in-real-estate-ads), [The Realty Today](https://therealtytoday.com/news/regulatory/maharera-makes-qr-code-registration-number-mandatory-in-ads-50000-penalty-for-violations/)). Agents must also show their own registration number (Maharashtra Rules r.14(2), per a study guide, UNVERIFIED). Reported penalties conflict: ₹50,000 per violation, or up to ₹10,000 per day under s.62. MahaRERA works with ASCI and uses AI to find non-compliant ads ([FPJ](https://www.freepressjournal.in/amp/mumbai/maharashtra-maharera-partners-with-asci-to-spot-non-compliant-real-estate-developers)).

---

## 7. Opportunities for maply

### 7.1 Broker-first features that developers would *like*
1. **Compliance stamping by state.** Every output gets the project RERA number, the QR in the right position (top-right for Maharashtra), the authority website, the agent RERA number and its expiry check, and the "artist's impression" label. This removes a pain for both sides, and it is the easiest thing to explain to a developer's CP head.
2. **"Approved by developer" badge on project-library entries.** The developer claims its project, uploads (or approves) the sanctioned layout, plans and price sheet, and sets its brand rules:
   - logo allowed?
   - CP name and number placement
   - banned claims
   - render watermark
   Broker outputs then follow those rules automatically. This turns the brief's shared project library (service #7) from a grey-zone crowd database into an official channel.
3. **Live availability as an input, never an invention.** Show "available as of <date> per <source>". The source can be a developer-uploaded CSV or Google Sheet, or later a feed from Sell.Do, MapBhoomi or similar. Without a fresh source, the output says "confirm availability with the developer". Never mark plots as available from an old JPEG.
4. **Cross-developer view for the broker.** One place for a CP's 20–30 units across developers. This is something no single developer app can offer.

### 7.2 B2B2C with developers
- **Developer-sponsored credits:** a developer buys a credit pool and allocates it to its empanelled CPs for its projects. The CPs get free, on-brand, compliant outputs. The developer gets consistent material and, possibly, aggregate data on which units CPs are pushing (unit-level only, never client data).
- **Pricing anchor:** MapBhoomi charges ₹30k+ per layout one-time. A maply "verified project + 2,000 CP credits" package at ₹15–40k per project would be in range (my estimate, UNTESTED).
- **Who signs:** in plotted ventures, the developer *or* its mandate company (UNVERIFIED). The mandate company may be the better buyer, because its sub-broker network is the user base.

### 7.3 Risks and objections (be honest about these)
1. **The brand-rule conflict.** For Godrej-tier developers, the core promise ("branded with my name") may break CP agreements. Mitigation: start with plotted and mid-size developers, and make co-branding rules a setting each developer can configure. Expect top-tier developers to say no for years.
2. **Copyright and data rights in the library.** Brochures, renders and layouts belong to the developer or architect. Building a shared library from broker-forwarded JPEGs without permission invites takedowns. Treat developer "claim and correct or remove" as a v1 feature, not a later one.
3. **Moving toward the agent definition.** Lead tagging, buyer enquiry forms, or any fee tied to bookings risks maply being treated as an agent under RERA s.2(zm) and s.9 (research report §8). Stay a tool: credits for outputs, no lead routing.
4. **Developers prefer their own walled gardens.** Prestige, Godrej and Sobha apps already ship "instant marketing assets". If CPs use those for free, maply competes with "free and official". The answer is cross-developer coverage, quality and personalisation. That has to be shown, not assumed.
5. **Turning into an ERP.** Taking developer money pulls the roadmap toward inventory, holds and CRM, where MapBhoomi, Sell.Do and a dozen layout vendors already fight. Keep the developer offer narrow: a verified library, brand rules, an availability feed and sponsored credits.
6. **Liability for stale or wrong numbers.** A one-pager with a sold plot or an old price counts as an advertisement in law. Every price and availability field needs a source and a date. Default to leaving it out.
7. **Weak evidence.** Most CP-pain evidence here is vendor marketing. The 60% CP-share figure is the association's own claim. Plotted-venture practice is UNVERIFIED.

### 7.4 What to validate next (cheap)
- Interview 5 plotted-layout developers or mandate companies in Hyderabad:
  - How do you share inventory today?
  - Would you approve a CP co-branding template?
  - Would you pay to sponsor CP credits?
- Collect 3–5 real CP agreements (plotted and apartment) and pull out their marketing clauses: logo use, approval, ads, keywords, WhatsApp.
- Read the MahaRERA April 2025 circular and Orders 46/2023 onward in full, plus TG-RERA's advertisement orders. Turn them into a rule table for the compliance stamp.
- Ask Sell.Do and MapBhoomi whether they offer an inventory API or export that a developer could connect to maply.

**Fetch blockers:** `sell.do` and `cp.godrejproperties.com` were not reachable from this session. Citations to them rest on search snippets.
