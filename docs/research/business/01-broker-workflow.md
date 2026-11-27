# How Indian real-estate brokers actually work (2025-2026)

**Track:** business research 01 · **Date:** 27 Nov 2026 · **Scope:** India-wide, with a Hyderabad/Telangana/AP focus · **Companion docs:** [`../../product/broker-studio-v1.md`](../../product/broker-studio-v1.md), [`../2026-11-27-research-report.md`](../2026-11-27-research-report.md) (MapBhoomi, the tech stack and credits are covered there and not repeated here).

**How to read this.** Claims with a link are sourced. Most of those sources are trade press or **vendor blogs** (Sell.Do, Privyr and WhatsApp-API vendors) that profit from describing broker pain, so I treat them as directional.
- **UNVERIFIED** marks practitioner knowledge or common industry lore that I could not source this session. Check these points in the 10 broker interviews the brief already calls for.
- The sandbox blocked direct fetches of sell.do, chakrahq.com and telanganatoday.com, so those points rest on search snippets. No Reddit thread came up in search, so first-person broker quotes are thin. That is a gap to fill with interviews, not with guesses.

---

## 1. Summary

1. **A broker's real job is keeping hold of the client so the commission isn't lost.** The pains that hurt most are:
   - junk leads
   - clients going around the broker
   - lead-tagging fights with developers
   - late payouts

   Presentation is a real but secondary pain. maply fixes that directly and helps the big pains only indirectly: fewer wasted site visits, and the broker visibly owning the material.
2. **Presentation today is copy-and-forward on WhatsApp.** Brokers send:
   - the developer's brochure PDF
   - a layout JPEG with stale availability
   - a price sheet and a drone video
   - a map pin and a voice note

   Nothing in it is unit-specific. That is the gap.
3. **Plots and flats are different businesses.**
   - **Plots** (Hyderabad periphery, AP, Tier-2/3) run through broker networks. They pay higher commissions and are dominated by facing and Vastu questions. Trust is lowest here.
   - **Flats** are developer-controlled. CPs earn about 1-3%.
4. **Regulation is tightening around exactly what maply makes:**
   - Telangana fined unregistered agents in 2025.
   - MahaRERA requires the registration number and QR code in all ads, including social media.
   - TG RERA tied up with ASCI in Oct 2025 to track misleading ads.

   Auto-stamped compliance is a selling point.
5. **Money is lumpy and slow.** Brokers earn ₹50k-5L+ per deal and are paid 30-90+ days later. Credits are a prospecting cost spread over many units. The shared library is what keeps that cost tolerable.

---

## 2. Who the brokers are

| Segment | What they look like | Inventory | Typical deal | Relevance to maply |
|---|---|---|---|---|
| **Solo / family broker (Tier-1 resale + rentals)** | 1 person, maybe a helper. Office is a phone, a bike or car, and sometimes a small shop | Resale owners, rentals, other brokers' listings | Resale flat or house; 1-2% from each side (UNVERIFIED for Hyderabad) | Medium: needs one-pagers and location maps, less 3D |
| **Plot / "venture" broker (Hyderabad periphery, AP, Tier-2/3)** | Solo or in loose teams. Often part of a developer's "marketing" network with tiered incentives | Developer ventures (HMDA/DTCP, or unapproved GP layouts), farm plots | Plots of 150-500 sq yd; developer pays a high % (UNVERIFIED: 5-10%+ on slow outskirt ventures is widely reported anecdotally) | **Highest**: layout, facing, 3D concept house and location map are exactly what they need |
| **Channel partner (CP) firm for developers (Tier-1 new launches)** | 3-50 people, empanelled with many developers, often RERA-registered as a firm. Some are large (Anarock, Square Yards, PropTiger-type aggregators) | Primary inventory from 10-50+ projects | New flats; developer pays ~1-3%, with 2% the common metro anchor ([Aurum PropTech](https://www.aurumproptech.in/pulse/faqs/what-is-the-brokerage-rate-paid-to-channel-partners-by-builders); [Sell.Do 2026 guide](https://www.sell.do/blog/channel-partner-brokerage-payouts-india-2026)), with volume slabs | High for interiors and one-pagers; layout less so (developers supply floor plans) |
| **NRI / investor-focused advisors** | Small, more polished, serve Gulf/US Telugu diaspora | Mix of new launches and plots | Larger tickets; remote decisions | **Very high**: the client cannot visit, so remote explanation *is* the sale |

**How many?** There is no reliable national count.
- A 2015 estimate said about 5 lakh brokers ([YourStory](https://yourstory.com/2015/06/broex)). It is old and unsourced.
- The hardest number is Maharashtra in May 2025: 50,673 agents ever registered with MahaRERA, 31,980 active, and 18,693 cancelled over certification or renewal ([FPJ](https://www.freepressjournal.in/mumbai/mumbai-news-maharera-cancels-registration-of-18693-real-estate-agents-over-non-compliance-with-certification-norms)).
- I found no TG RERA count. Pull it from the agent search on rera.telangana.gov.in before sizing the market. Registered agents are probably a small minority of people brokering property in Telangana (UNVERIFIED).

**RERA-registered vs not.**
- **Fees.** Telangana charges ₹10,000 for an individual and ₹50,000 for a firm, valid 5 years ([NoBroker](https://www.nobroker.in/blog/rera-telangana)).
- **Enforcement** is real but occasional. TG RERA fined unregistered agents ₹3.69 lakh in June 2025 ([LiveLaw](https://www.livelaw.in/consumer-cases/acting-as-real-estate-agent-without-registration-telangana-rera-imposes-rs-369-lakh-penalty-294492)) and ₹6.17 lakh in July 2025 ([Telangana Today](https://telanganatoday.com/tg-rera-fines-hyderabad-realty-agent-rs-6-17-lakh-for-non-registration)). The ceiling is ₹10,000/day, up to 5% of the property's cost.
- **Developer gatekeeping.** Developers increasingly demand a CP's RERA number before they pay. The Mumbai Chandak Group commission dispute turned on a missing competency certificate ([FPJ](https://www.freepressjournal.in/business/jwalamukhi-fatchuka-hai-real-estate-agent-ravi-kewalramani-accuses-chandak-group-of-withholding-commission)).

**Implication.** The best early users are **RERA-registered plot brokers and NRI-facing advisors**, for three reasons:
- they have a number to stamp
- they care about looking legitimate
- they sell units where explanation matters most

Unregistered brokers are more numerous, but building for them conflicts with our compliance stamping.

---

## 3. How they get inventory

1. **Developer CP empanelment (primary).**
   - The broker registers on the developer's CP portal or app, or signs a paper form, and submits PAN, GST (if registered) and RERA number.
   - They are added to the developer's **CP WhatsApp group or broadcast**. That is where they get the brochure, price sheet, layout with sold units marked, offers and "CP meet" invitations.
   - Large developers use CP apps built on CRMs like Sell.Do or Leadrat. Small Hyderabad and AP developers just run a WhatsApp group (UNVERIFIED but universal in practice).
   - Inventory freshness is a known failure: "Without real-time updates, channel partners risk sharing outdated listings" ([Sell.Do](https://www.sell.do/blog/common-technology-issues-for-channel-partners-in-real-estate), vendor).
2. **Resale owners.** These come from the broker's local network: watchmen, society secretaries, "To-Let/For Sale" boards, past clients. Owners also list on portals and on NoBroker, whose whole pitch is cutting the broker out.
3. **Co-broking via WhatsApp groups.** Brokers sit in dozens of groups where people post "Requirement: 3BHK east-facing Kokapet ≤1.5 Cr" or "Available: 200 sq yd, HMDA, 40 ft road".
   - Splits are agreed by phone, often 50:50 (UNVERIFIED).
   - Brokers "struggle due to information overload in multiple groups" ([YourStory](https://yourstory.com/2015/06/broex)).
   - Co-broking apps (BroEx, Brokerdost, Realzent) keep trying to replace these groups. None has clearly won.
4. **Portals.** Brokers list resale and rental stock to *generate enquiries*, not to source inventory.

**For maply.** The *same* layout JPEG reaches hundreds of brokers through one developer group, which confirms the project-library thesis. But availability goes stale the moment a plot sells. maply therefore needs:
- a broker-controlled "mark sold/blocked" step
- an "availability as of <date>" label on every output

---

## 4. How they get leads, and what leads cost

| Source | How it works | Cost (indicative) | Quality complaints |
|---|---|---|---|
| **Portals** (99acres, MagicBricks, Housing.com) | Listing packages, featured slots, lead packs | 99acres BOSS from ~₹3,149/month, sachet packs ~₹1,591 ([Privyr](https://www.privyr.com/blog/are-99acres-lead-generation-packages-worth-the-investment/), 2024). Project packages are custom-priced | "Paid ₹14,499 for Assist Plus", then no follow-up ([consumercomplaints.in](https://www.consumercomplaints.in/info-edge-complaint-against-99acres-com-regarding-refund-for-misleading-assurances-and-deficient-service-c3537079)); "zero follow-up, clueless reps, ghosted leads" ([Trustpilot](https://au.trustpilot.com/review/magicbricks.com)). A petition alleges the same leads are sold to owners and to several brokers ([change.org](https://www.change.org/p/estate-agents-stop-fraud-by-magic-bricks-and-other-property-portals)) |
| **Meta lead ads** | Project creatives, often the developer's own | ₹150-2,000 per lead ([Sell.Do](https://www.sell.do/blog/paid-lead-generation-real-estate-india-2026)); ₹300-1,500 ([upGrowth](https://upgrowth.in/facebook-advertising-pricing/)) | Fake numbers and tyre-kickers. Meta added lead verification partly for this ([IndieHackers](https://www.indiehackers.com/post/google-ads-vs-meta-ads-which-drives-more-real-estate-leads-0d3a8fe602)) |
| **Referrals / past clients** | The backbone for small brokers | Free | Best conversion, limited volume (UNVERIFIED) |
| **WhatsApp status / broadcasts** | Daily "hot plot" status posts | Free | Only reaches people who saved your number |
| **YouTube / Reels** | Plot and flat tours with a phone number (UNVERIFIED) | Time, drone | Suits brokers who perform on camera |

**The key point.** Leads are expensive and mostly bad, so the broker's scarcest resource is **site-visit time spent on unqualified clients**. maply's strongest economic argument is answering remotely:
- "is this the plot?"
- "which way does it face?"
- "what can I build?"
- "how far is it really?"

That qualifies the client before the visit. It is a stronger argument than "looks nicer".

---

## 5. How brokers present and explain units today

This is the core of the track. Most detail here is practitioner observation (UNVERIFIED in sources unless linked). Vendor sources confirm the general pattern: buyers "expect brochure PDFs and floor plans in chat, not email attachments" ([WhatsApp-API vendor via search](https://ominiflow.com/blog/whatsapp-api-for-real-estate-india)).

### 5.1 Plot (example: a 200 sq yd plot in an HMDA venture off the Srisailam highway)

What the broker sends, usually within minutes of the first call, in this order:

1. **Layout JPEG**, forwarded from the developer's CP group.
   - Often a phone photo of a printed layout, or a compressed export.
   - Sold plots are coloured red or hatched, *as of whenever the developer last updated it*.
   - The broker may circle "Plot 47" by hand with WhatsApp's draw tool. The north arrow is tiny or missing, and plot dimensions are unreadable.
2. **Price sheet image**: ₹/sq yd base, plus a premium for east-facing, corner and 40 ft road plots (a few hundred to ₹1,000+/sq yd, UNVERIFIED), plus development charges, registration and clubhouse.
3. **Drone video** (30-90 s) of the venture: entrance arch, CC roads, avenue trees, a model "duplex". It is the developer's own video, with the developer's phone number on it.
4. **Google Maps pin** of the venture gate, *not* the plot.
5. **Voice note in Telugu, Hindi or English.**
   - Example: "Sir, Plot 47, 200 gajalu, east facing, 30 feet road, ORR exit 14 se 15 minutes, pharma city near, rate 28 thousand, two plots only left in east facing."
   - The voice note is where the broker's real explanation lives. It is lost the moment the client forwards the images to their spouse or father.
6. **Approval proof** if asked: an HMDA/DTCP LP number photo, or the RERA certificate PDF.
   - Buyers are told to check the sanctioned layout and boundaries themselves ([NoBroker](https://www.nobroker.in/blog/gated-community-plots-in-hyderabad/)).
   - Many unapproved GP layouts are sold on exactly this kind of material.

**Questions the client asks next, and how badly current material answers them:**

| Client question | Answered today by | Quality |
|---|---|---|
| "Which one is my plot?" | Hand-drawn circle on a blurry JPEG | Poor |
| "Is it really east-facing? Road on which side? Corner?" | Broker's word | Poor, and contested. "East-facing" is ambiguous: road-facing vs entrance-facing ([NoBroker](https://www.nobroker.in/blog/east-facing-plot-vastu)). Claimed premiums range from 3-5% to 25-40%, all unsupported ([Propnewz](https://www.propnewz.com/blog/villa-buying-hyderabad-western-corridor-kokapet-tellapur-narsingi-2026)) |
| "What's around it: park, open land, nala, transformer?" | Nothing. Only a site visit answers it | Missing |
| "What house can I build? G+1? How many bedrooms?" | Developer's generic model villa | Missing |
| "How far is it *really* from ORR, metro, schools?" | "15 minutes" in the voice note | Misleading, and a trust killer |
| "Can you send something I can show my family?" | Re-forward the same 5 files | Poor |

### 5.2 Flat (example: a 3BHK in a gated community in Kollur or Tellapur, under construction)

1. **Brochure PDF**, 20-60 pages and 15-50 MB (UNVERIFIED), generic to the project. The broker cannot point at *this* unit inside it.
2. **Floor plan image** of the unit type: "Type C, 1,850 sft, East facing".
3. **Cost sheet**, an Excel or image file: base rate ₹/sft × super built-up area, floor-rise charges, car park, club, GST, registration and stamp duty.
   - Brokers often rebuild this by hand for each client, and errors are common.
4. **Model-flat or walkthrough video**: the developer's 3D render or a YouTube link.
5. **Location creative**: the developer's "connectivity" graphic, e.g. "5 min to Financial District", which is often optimistic.
6. **Vastu message**: "100% Vastu, east-facing main door, kitchen in SE". This is the broker's claim, sometimes wrong for mirror-image units.

**The gaps:**
- There is no picture of *this* unit furnished.
- There is no "which tower and floor, which view".
- There is no single clean page the client's family can compare against the other three projects they're considering.

### 5.3 How brokers brand material today

- **Poster apps.** Brokers paste their name and phone onto developer creatives with Canva, PixelLab or poster-maker apps (UNVERIFIED, but common on WhatsApp statuses).
- **Fear of bypass.** Some brokers crop out the developer's phone number so the client can't go direct. maply should *add* the broker's details next to the project's RERA number and QR. It should not remove the developer's details, because of IP and misrepresentation risk.
- **Time cost.** About 10-20 minutes to assemble and forward per client, then hours of Q&A. Meanwhile the broker keeps a mental index of which JPEG is the latest across 20-30 units (UNVERIFIED).

---

## 6. From site visit to registration

1. **Lead tagging (primary sales).**
   - Before the visit, the CP registers the client in the developer's CRM or CP app, or messages the sourcing manager.
   - The lead is "tagged" to that CP for a window, often 30-90 days (UNVERIFIED).
   - If the client already enquired another way, the developer says "already in our database" and the CP loses the deal. Sell.Do calls source verification "where most of the [payout] delay hides" ([Sell.Do](https://www.sell.do/blog/channel-partner-brokerage-payouts-india-2026), vendor).
2. **Site visit.**
   - Mostly on weekends.
   - Flats: the developer often provides a cab, there is a model-flat tour, and the developer's sales manager pitches while the CP accompanies.
   - Plots: the broker drives the family 40-80 km, walks them to the boundary stones and stands on the road to "prove" the facing.
   - A visit takes half a day. No-shows are common: buyers "confirm site visits over WhatsApp and ghost" ([Realzent](https://decipherconsultancy.in/product-realzent.html), vendor).
3. **Negotiation.**
   - The developer offers discounts or waivers, or the CP gives up part of the commission as "cashback" (UNVERIFIED but common).
   - Pressure tactics are rife: "80% sold, prices up next week", fake sold-outs, CPs block-booking units ([Business Today](https://www.businesstoday.in/latest/trends/story/fake-sold-outs-fomo-scams-industry-insider-spills-secrets-of-bengaluru-real-estate-in-viral-post-470851-2025-04-05); [Business Today](https://www.businesstoday.in/latest/trends/story/reality-check-bengaluru-homebuyers-viral-post-sparks-debate-on-prices-scarcity-tactics-fomo-505594-2025-12-08)).
4. **Token and booking.**
   - Flats: a booking cheque or UPI payment plus an application.
   - Plots and resale: an "advance" against a receipt.
   - Taking more than 10% requires a registered agreement for sale (RERA s.13).
5. **Documents.**
   - KYC, title, encumbrance certificate, LP/approval and RERA certificate.
   - Buyers are advised to insist on survey number, village and sanctioned layout before paying a token ([guide](https://ilovenavimumbai.com/?p=88765)).
6. **Loan.**
   - The broker routes the client to tie-up banks or a DSA and chases the sanction.
   - Unapproved plots don't get loans, which quietly filters the market.
7. **Registration (Telangana).**
   - Slot booking runs through IGRS (registration.telangana.gov.in).
   - Charges are about 6% urban and about 7.5% in gram panchayats. Sources conflict ([ClearTax](https://cleartax.in/s/stamp-duty-and-registration-charges-in-telangana)).
   - Guideline values were revised on 1 Aug 2025.
   - The broker often goes to the Sub-Registrar Office with the client. For plots and resale, registration is what triggers the payout.

---

## 7. Money

- **New flats (CP):**
  - **Rate:** 1-3% of agreement value, with 2% the anchor. Volume slabs are common: one Thane festive scheme paid 3% for one booking, rising to 3.75% for 7-9 ([Constrofacilitator](https://constrofacilitator.com/vb-group-announces-exclusive-festive-incentive-schemes-for-channel-partners-offering-enhanced-brokerage-and-rewards/)). Extra "kickers" include trips and gold.
  - **Trigger:** the registered agreement and/or a share of the price collected (UNVERIFIED: 10-20%).
  - **Timing:** 30-60 days per Sell.Do, unsourced and often longer in practice.
  - **Deductions:** TDS of 2% (s.194H, which is s.393 of the new Income Tax Act from FY 2026-27; [ClearTax](https://cleartax.in/s/section-194h-tds-on-commission-brokerage)), plus 18% GST if the broker is registered.
  - **Escrow:** payouts are unreliable enough that **SJR Primecorp put ₹2 crore in escrow** for realtor commissions in April 2026 ([NBM&CW](https://www.nbmcw.com/news/real-estate/sjr-primecorp-places-rs-2-cr-in-escrow-to-secure-realtor-commission-payouts)).
- **Plots (developer ventures):** These pay a higher % than flats, sometimes in tranches as the buyer pays. Dealer lucky draws appear in weak markets:
  - a ₹2-crore draw with Fortuners as prizes in a Tier-3 town ([Business Today, Nov 2025](https://www.businesstoday.in/latest/trends/story/fortuners-lucky-draws-fomo-viral-post-exposes-dark-side-of-property-sales-in-indias-small-towns-502343-2025-11-15))
  - Telangana sellers running draws ([Deccan Chronicle](https://www.deccanchronicle.com/southern-states/telangana/realtors-hit-jackpot-selling-lottery-tickets-for-homes-1915686))

  Hyderabad venture rates are UNVERIFIED; I found no published schedule.
- **Resale:** 1-2% per side in Tier-1, and 1-5% across cities ([Housing.com](https://housing.com/news/common-problems-home-buyers-face-with-real-estate-agents/)). It is paid at registration, often partly in cash (UNVERIFIED).
- **Illustrative earnings per deal:**
  - a ₹40L plot at 3-5% is ₹1.2-2L
  - a ₹1.2 Cr flat at 2% is ₹2.4L gross

  Closing 1-3 deals a month gives a lumpy ₹1-5L, against ₹10-50k a month of costs (UNVERIFIED).

**For maply's pricing:** credits are a cost of *prospecting*, spent before the outcome is known. Brokers will judge them against "cost per site visit avoided" or "cost per serious client", not against commission.

Rough maths: a full kit (layout 20 + facing 5 + map 10 + 3D 50 + one-pager 10 ≈ 95 credits ≈ ₹95) × 30 units = ~₹2,850. That is acceptable only if:
- reuse via the library brings the cost down, and
- the kit is clearly per-unit rather than per-client.

---

## 8. Tools

| Tool | Who uses it | Notes |
|---|---|---|
| **WhatsApp + WhatsApp Business app** | Everyone | Groups, broadcast lists, status, catalog, labels, quick replies. The real CRM for most small brokers (UNVERIFIED but uncontested) |
| **Phone gallery + Google Drive folders** | Everyone | "Latest layout" hunting is a daily time sink |
| **Excel / Google Sheets / notebook** | Solo and small agencies | Lead lists, cost sheets |
| **Poster apps** (Canva, PixelLab) | Solo brokers | Branding forwarded material |
| **Light CRMs** (Privyr, TeleCRM, Realatic, Kylas free tier) | Small agencies | ~₹399-1,099/user/month ([telecrm](https://telecrm.in/blog/real-estate-marketing-tools/); [Capterra](https://www.capterra.in/software/1326206/Realatic-CRM)). Kylas, Propstack and Bricksly prices not found |
| **Enterprise CRMs** (Sell.Do, LeadSquared) | Developers, big CPs | ~₹700-3,000+/user/month plus WhatsApp and calling ([Sell.Do](https://www.sell.do/blog/real-estate-crm-pricing-india-2026), vendor). Brokers mostly meet these as the developer's CP portal |
| **Portal dashboards**, Google Maps, YouTube/Instagram | Resale brokers; everyone; a growing minority | Lead inboxes; pins and distance screenshots; self-made tours |
| **Developer-paid tools** (MapBhoomi CP portal) | Brokers of paying developers | Free to the broker (research report §1) |

**The pattern:** small brokers do **not** adopt multi-feature SaaS. They adopt things that live inside WhatsApp or produce a WhatsApp-forwardable file. maply must fit the second category, and must not pretend to be a CRM.

---

## 9. Daily routine and time sinks (UNVERIFIED composite; validate in interviews)

- **Morning:** Scan 20-60 WhatsApp groups. Forward offers and availability. Post status.
- **Late morning:** Call back portal and Meta leads, mostly junk. Answer "which side is north?" on units already sent. Chase the developer for an updated layout or cost sheet.
- **Afternoon:** Site visits. For plots, 1-2 visits take the whole afternoon.
- **Evening:** Follow-ups after office hours. Re-send material to the spouse or father. Negotiate. Chase payouts.
- **Weekends:** Peak site visits.

**Time sinks:** wasted visits, repeated explanations, hunting for the latest material, payout chasing.

---

## 10. Pains, ranked (severity × frequency)

Scores: S = severity 1-5, F = frequency 1-5. "maply fit" says whether our 6 services touch the pain.

| # | Pain | S | F | Evidence | maply fit |
|---|---|---|---|---|---|
| 1 | **Junk and expensive leads**: shared portal leads, fake Meta numbers | 4 | 5 | Portal complaints, CPL ranges (§4) | Indirect only. Better creatives *might* lift ad conversion |
| 2 | **Client bypass / lead-tag disputes** ("already in our database") | 5 | 4 | "People get to know about the property and then finish the deal themselves" ([Open Magazine](https://openthemagazine.com/others/confessions/confessions-of-a-property-broker), old); Sell.Do | Partial: branded unit material shows who sourced the client |
| 3 | **Commission delays and disputes** | 5 | 3 | Chandak dispute, SJR escrow, Sell.Do | None |
| 4 | **Wasted site visits / no-shows**: half a day each, fuel, no conversion | 4 | 4 | Realzent (vendor), practitioner | **Strong.** Remote pre-qualification through layout, facing, 3D, map and one-pager |
| 5 | **Buyer distrust**: brokers seen as hype-merchants; scams and pre-launch frauds poison everyone | 4 | 5 | Pre-launch/UDS warnings, TG RERA ₹4.74 cr fine on Bharathi Builders ([Siasat](https://www.siasat.com/tg-rera-fines-bharathi-builders-rs-4-74-crore-for-illegal-pre-launch-offer-3434951/)); fake sold-outs | **Moderate.** RERA stamping, honest distances, "artist's impression" labels. Must never look like hype |
| 6 | **Explaining a unit remotely**: which plot, facing, surroundings, what to build, interiors | 3 | 5 | §5 tables | **Core fit** for all 6 services |
| 7 | **Stale or poor collateral**: blurry layouts, outdated availability, generic brochures | 3 | 5 | Sell.Do on outdated inventory | **Core fit** (layout + library + availability stamp) |
| 8 | **Compliance exposure**: RERA registration, ad rules (QR and registration number), misleading-ad complaints | 3 | 2, rising | MahaRERA Apr 2025 circular ([The Realty Today](https://therealtytoday.com/news/regulatory/maharera-makes-qr-code-registration-number-mandatory-in-ads-50000-penalty-for-violations/)); TG RERA-ASCI Oct 2025 ([Hans India](https://www.thehansindia.com/business/pre-launch-realty-offers-illegal-sans-rera-registration-tg-rera-chief-1056454)); TG fines | **Strong** (auto-stamp) |
| 9 | **Paperwork, loan and registration hand-holding** | 3 | 3 | §6 | None (out of scope) |
| 10 | **Information overload in WhatsApp groups** | 2 | 5 | YourStory | Weak (the library helps find the "latest layout") |

**Honest read.** maply directly fixes pains #6, #7 and #8, helps with #4 and #5, and barely touches the top three. So the pitch must **not** be "solve your business". It should be: **"close faster with fewer wasted site visits, and look like the most credible broker the client has spoken to."**

---

## 11. Implications for maply

### 11.1 Where the 6 services fit in the broker's day

| Moment in the day | Today | maply service | Why it wins |
|---|---|---|---|
| A new lead asks "send details" (morning/evening) | Forward 5 generic files + voice note | **Unit one-pager (#6)**, built from #1-#3 | One forwardable artefact per *unit*, carrying the broker's name, project RERA number + QR and agent RERA number. It survives being forwarded to the family. This replaces the voice note |
| Client: "which plot, which side is road, is it east?" | Hand-circle + broker's word | **Layout presentation (#1) + facing/Vastu sheet (#2)** | Ends the facing ambiguity: state road side *and* the Vastu definition used. This is the most frequent question for plots in Telugu markets |
| Client: "how far is it really?" | "15 minutes" | **Location map (#3)** | Real distances from tool data build trust. Never round in the developer's favour |
| Client: "what can I build on 200 gajalu?" | Developer's model villa photo | **3D plot scene (#4)** | Unique, and unanswerable today without a visit. Strongest for NRI and second-home buyers |
| Flat client: "how will it look?" | Developer render of a different unit | **Interior concepts (#5)** | Nice-to-have. Ship later, as the brief says |
| Before committing a Saturday to a site visit | Hope | #1 + #2 + #3 + #4 bundle as a "pre-visit pack" | Qualifies the client and cuts wasted visits (pain #4), which is the economic justification |

### 11.2 Specific gaps worth filling, in priority order

1. **"Availability as of <date>" plus a 10-second mark-sold step**, as a private per-broker overlay on the shared library layout.
2. **The facing definition printed on the output**, e.g. "Road: East · Entrance: East · Vastu: East-facing (road-based)". This protects the broker from "you told me it was east-facing".
3. **Telugu/Hindi one-pager with an optional short voiceover or caption.** This replaces the voice note, which is lost when the client forwards the images (brief Q6.3: yes, for Telangana/AP).
4. **WhatsApp-native delivery**: images ≤1-2 MB and a link preview with the broker's name.
   - A share link that records "viewed" would help with bypass (#2: proves who sourced the client) and with wasted visits (#4: shows interest first).
   - It is the closest we can get to the top pains without becoming a CRM. Check it against DPDP.
5. **A compliance stamp as a feature.**
   - Project RERA number + QR + agent RERA number, placed per state rules. MahaRERA requires the top-right position at a font size at least equal to the contact details. **Verify TG RERA's agent-advertising rule.**
   - Block projects with no RERA or LP number.
6. **Show the library saving**: "Already in the library: 5 credits instead of 20".
7. **Do not:**
   - build a CRM or lead marketplace
   - offer "remove developer branding"
   - state any distance or approval claim that can't be traced to data

### 11.3 Interviews and risks

**Who to interview:**
- 4 RERA-registered plot brokers on Hyderabad's periphery (Shadnagar, Kothur, Sadashivpet, Bhongir)
- 2 NRI-facing advisors
- 2 small CP firms selling West Hyderabad flats
- 1 AP Tier-2 broker
- 1 developer CP manager, on what co-branding they allow

**What to ask:**
- show me the last 5 things you sent a client
- how many site visits last month, and how many converted
- what did you spend on leads
- will you pre-buy ₹199 of credits

**Risks:**
- **Developers give similar material away free.** We win on unit-specificity, 3D and coverage of any project.
- **Developers are moving to in-house sales and "zero brokerage"** ([NewsMinute](https://www.thenewsminute.com/partner/no-brokerage-model-how-direct-buyerdeveloper-deals-are-changing-indian-real-estate)). Plots in Tier-2/3 stay broker-heavy, which is another reason to start there.
- **Trust contamination.** A glossy 3D house on an unapproved layout makes maply part of the hype machine. The "approved layouts only" guardrail is commercial as well as legal.

---

## Sources (consulted this session)

Regulation:
- [TG RERA fine ₹6.17L](https://telanganatoday.com/tg-rera-fines-hyderabad-realty-agent-rs-6-17-lakh-for-non-registration)
- [TG RERA fine ₹3.69L (LiveLaw)](https://www.livelaw.in/consumer-cases/acting-as-real-estate-agent-without-registration-telangana-rera-imposes-rs-369-lakh-penalty-294492)
- [TS RERA fees (NoBroker)](https://www.nobroker.in/blog/rera-telangana)
- [Godrej Capital TSRERA guide](https://www.godrejcapital.com/media-blog/knowledge-centre/tsrera-rera-telangana)
- [MahaRERA QR/registration-number ads](https://therealtytoday.com/news/regulatory/maharera-makes-qr-code-registration-number-mandatory-in-ads-50000-penalty-for-violations/)
- [MahaRERA ad rules (FPJ)](https://www.freepressjournal.in/mumbai/maharera-mandates-prominent-display-of-regulatory-details-in-real-estate-ads)
- [MahaRERA 18,693 agents cancelled](https://www.freepressjournal.in/mumbai/mumbai-news-maharera-cancels-registration-of-18693-real-estate-agents-over-non-compliance-with-certification-norms)
- [MahaRERA 50k agents](https://www.ghar.tv/blog/article_maharera-hits-50000-agent-registrations-but-37-no-longer-active_2813.html)
- [TG RERA chief on pre-launch + ASCI](https://www.thehansindia.com/business/pre-launch-realty-offers-illegal-sans-rera-registration-tg-rera-chief-1056454)
- [Bharathi Builders ₹4.74 cr fine](https://www.siasat.com/tg-rera-fines-bharathi-builders-rs-4-74-crore-for-illegal-pre-launch-offer-3434951/)
- [UDS/pre-sale warnings](https://www.thehansindia.com/business/real-estate-bodies-create-awareness-on-risks-of-buying-uds-pre-sales-717103)
- [194H TDS (ClearTax)](https://cleartax.in/s/section-194h-tds-on-commission-brokerage)
- [Telangana stamp duty (ClearTax)](https://cleartax.in/s/stamp-duty-and-registration-charges-in-telangana)
- [Housing.com Telangana charges](https://housing.com/news/telangana-stamp-duty-and-registration-charges/)

Money:
- [Sell.Do CP payouts 2026](https://www.sell.do/blog/channel-partner-brokerage-payouts-india-2026) (vendor)
- [Aurum CP brokerage rate](https://www.aurumproptech.in/pulse/faqs/what-is-the-brokerage-rate-paid-to-channel-partners-by-builders)
- [VB Group CP slabs](https://constrofacilitator.com/vb-group-announces-exclusive-festive-incentive-schemes-for-channel-partners-offering-enhanced-brokerage-and-rewards/)
- [SJR escrow](https://www.nbmcw.com/news/real-estate/sjr-primecorp-places-rs-2-cr-in-escrow-to-secure-realtor-commission-payouts)
- [Chandak commission dispute](https://www.freepressjournal.in/business/jwalamukhi-fatchuka-hai-real-estate-agent-ravi-kewalramani-accuses-chandak-group-of-withholding-commission)
- [Business Standard on builder payment delays (dated)](https://www.business-standard.com/article/companies/super-brokerage-firms-pushing-brokers-out-of-business-112060300017_1.html)

Leads and tools:
- [Privyr 99acres packages](https://www.privyr.com/blog/are-99acres-lead-generation-packages-worth-the-investment/)
- [99acres complaint](https://www.consumercomplaints.in/info-edge-complaint-against-99acres-com-regarding-refund-for-misleading-assurances-and-deficient-service-c3537079)
- [MagicBricks Trustpilot](https://au.trustpilot.com/review/magicbricks.com)
- [change.org portal petition](https://www.change.org/p/estate-agents-stop-fraud-by-magic-bricks-and-other-property-portals)
- [Sell.Do paid leads](https://www.sell.do/blog/paid-lead-generation-real-estate-india-2026)
- [upGrowth Meta pricing](https://upgrowth.in/facebook-advertising-pricing/)
- [IndieHackers Meta vs Google](https://www.indiehackers.com/post/google-ads-vs-meta-ads-which-drives-more-real-estate-leads-0d3a8fe602)
- [Sell.Do CRM pricing](https://www.sell.do/blog/real-estate-crm-pricing-india-2026)
- [telecrm tools roundup](https://telecrm.in/blog/real-estate-marketing-tools/)
- [Capterra Realatic](https://www.capterra.in/software/1326206/Realatic-CRM)
- [Sell.Do CP tech issues](https://www.sell.do/blog/common-technology-issues-for-channel-partners-in-real-estate)
- [WhatsApp API for real estate (vendor)](https://ominiflow.com/blog/whatsapp-api-for-real-estate-india)

Market behaviour and trust:
- [YourStory BroEx](https://yourstory.com/2015/06/broex)
- [Realzent](https://decipherconsultancy.in/product-realzent.html) (vendor)
- [Open Magazine broker confessions](https://openthemagazine.com/others/confessions/confessions-of-a-property-broker)
- [Housing.com buyer problems with agents](https://housing.com/news/common-problems-home-buyers-face-with-real-estate-agents/)
- [Business Today fake sold-outs](https://www.businesstoday.in/latest/trends/story/fake-sold-outs-fomo-scams-industry-insider-spills-secrets-of-bengaluru-real-estate-in-viral-post-470851-2025-04-05)
- [Business Today scarcity debate](https://www.businesstoday.in/latest/trends/story/reality-check-bengaluru-homebuyers-viral-post-sparks-debate-on-prices-scarcity-tactics-fomo-505594-2025-12-08)
- [Business Today small-town lucky draws](https://www.businesstoday.in/latest/trends/story/fortuners-lucky-draws-fomo-viral-post-exposes-dark-side-of-property-sales-in-indias-small-towns-502343-2025-11-15)
- [Deccan Chronicle Telangana lucky draws](https://www.deccanchronicle.com/southern-states/telangana/realtors-hit-jackpot-selling-lottery-tickets-for-homes-1915686)
- [NoBroker gated plots Hyderabad](https://www.nobroker.in/blog/gated-community-plots-in-hyderabad/)
- [NoBroker east-facing Vastu](https://www.nobroker.in/blog/east-facing-plot-vastu)
- [Propnewz facing premium claim](https://www.propnewz.com/blog/villa-buying-hyderabad-western-corridor-kokapet-tellapur-narsingi-2026)
- [NAINA token checks](https://ilovenavimumbai.com/?p=88765)
- [NewsMinute no-brokerage model](https://www.thenewsminute.com/partner/no-brokerage-model-how-direct-buyerdeveloper-deals-are-changing-indian-real-estate)

**Not found this session:**
- TG RERA registered-agent count
- Hyderabad plot and venture commission schedules
- Kylas, Propstack and Bricksly pricing
- first-person Reddit or YouTube broker quotes
- TG RERA's agent-advertising rule text

All of these should be filled through interviews or the official portals.
