# Track: India market, customers, business model and legal/regulatory risk (for "maply")

**Research limits, stated first.** This session's network blocked direct fetches of most Indian government and press sites (rera.ap.gov.in, onlinemaps.surveyofindia.gov.in, entrackr.com, livelaw.in, businesstoday.in, mapbhoomi.com and blindersoe.com all failed DNS). The shared web-search budget then ran out partway through, before searches on channel-partner commission rates and developer marketing budgets. So the evidence below comes from search-result extracts of primary and secondary pages, plus my background knowledge of statute text where I say so. Have an Indian real-estate/tech lawyer review every legal point before launch. Anything I could not confirm is marked **UNVERIFIED**.

---

## 0. What mapbhoomi.com actually is (context for positioning)

Search results suggest MapBhoomi is a product of **Blindersoe**, an Indian plot and apartment inventory software company. It is described as "self-serve space mapping with unlimited projects & revisions" where developers "upload site plans, draw units, color-code availability stages, and share live interactive maps… no GIS required". It accepts PNG/JPG/WebP up to 15 MB, scanned PDFs and DXF ([mapbhoomi.com/features/interactive-maps](https://mapbhoomi.com/features/interactive-maps), [blindersoe.com](https://blindersoe.com/)). Blindersoe says it is "trusted by 200+ developers across India" ([Blindersoe plots software](https://www.blindersoe.com/real-time-real-estate-plots-management-software/index.html)). I could not open the site to confirm pricing; that is **UNVERIFIED**.

**Implication:** the thing being copied is a **B2B developer tool**, not a consumer app. Its buyer is the developer, and the end user (the plot buyer) is a viewer. That shapes the business model recommendation below.

The category is crowded. Search turned up at least seven Indian vendors selling interactive plot layouts with live inventory and CRM:
- **Plotex**: 3D site plan from a layout PDF, per-plot lead capture ([plotex.in](https://plotex.in/))
- **Layouts360**: inventory, CRM and booking ([layouts360.com](https://layouts360.com/real-estate-inventory-management-software))
- **SiteBoard**: "India's #1 Visual Plot Management" ([siteboard.in](https://www.siteboard.in/))
- **PlotLive / Renderaura**: CAD/DXF to interactive masterplan, GPS navigation, 1-tap WhatsApp leads ([plotlive.renderaura.com](https://plotlive.renderaura.com/))
- **Givni**: plot locking, EMI collection, agent commissions ([givni.in](https://givni.in/real-estate-plot-booking-software))
- **Naavik.ai Plotter** ([naavik.ai](https://naavik.ai/en))
- **Landeed**, B2C, sells state plot and village maps ([web.landeed.com](https://web.landeed.com/maharashtra/village-map))

None publish clear pricing in the extracts I saw. **A 2D interactive plot map is table stakes, not a moat.**

---

## 1. Market

### 1.1 Indian real estate, headline numbers
- **Top-7-city housing (ANAROCK, CY2025):** 3,95,625 units sold, down 14% year on year. Sales value rose about 6% to over ₹6 lakh crore, and average prices rose about 8%. Chennai was the only city with volume growth (+15%) ([Free Press Journal summarising ANAROCK](https://www.freepressjournal.in/business/housing-sales-value-in-top-7-indian-cities-rises-6-to-6-lakh-crore-in-2025-despite-14-volume-drop), [Business Today](https://www.businesstoday.in/real-estate/story/housing-sales-fall-14-in-2025-amid-sky-high-prices-it-layoffs-anarock-research-508242-2025-12-26)). Read: fewer, pricier transactions. Developers have more inventory to move, which is a tailwind for marketing tools, but buyers are price-sensitive.
- **Land deals (ANAROCK):** in H1 2025, 2,898 acres changed hands in 76 deals worth ₹30,885 crore. Plotted developments and townships were named among the dominant acquisition strategies ([NBM&CW](https://www.nbmcw.com/news/indias-land-deals-hit-record-high-in-h1-2025-with-rs30-885-cr-transactions-anarock.html), [Torbit Realty](https://torbitrealty.com/mmr-tops-india-with-32-land-deals-in-2025-over-500-acres-transacted-anarock/)).
- I could not verify IBEF's "real estate market size" trillion-dollar projections. They are top-down and not useful for sizing this product anyway.

### 1.2 Plotted developments ("open plots", "venture plots") – the South India concentration
- **PropEquity:** about **4.7 lakh residential plots worth about ₹2.44 lakh crore** were launched across 10 tier-I and tier-II cities between Jan 2022 and May 2025. Hyderabad, Bengaluru and Chennai together account for **2.25 lakh plots (~48%)**. Hyderabad, Indore and Bengaluru led launches, and more than 45,000 plots launched in Jan–May 2025 alone ([PropNewsTime](https://propnewstime.com/latestnewsstories/MTk3NTU=/indian-developers-launch-4-7-lakh-residential-plots-worth-inr-2-44-lakh-crore-propequity), [Business Today](https://www.businesstoday.in/amp/personal-finance/real-estate/story/residential-plots-demand-tier-ii-cities-price-growth-investor-interest-484894-2025-07-16), [Hans India](https://www.thehansindia.com/news/cities/hyderabad/hyderabad-leads-plot-investment-boom-as-land-demand-surges-post-2022-989120)).
- A less authoritative 2026 report claims Hyderabad plot launches fell 54% year on year in 2024 ([ghar.tv](https://www.ghar.tv/intelligence/india-plotted-development-gated-community-market-report-2026/artgi165)). **UNVERIFIED.**
- **Unit economics:** ₹2.44 lakh crore over 4.7 lakh plots averages about **₹52 lakh per plot**. That is my arithmetic, and the mean is skewed by premium projects. Venture plots on the Hyderabad periphery often sell at a fraction of that.
- **Hyderabad specifically is soft and trust-damaged.** Telangana Today reports a slowdown lasting about two years and cites JLL at about 8,300 homes sold in Q4 2025. It lists HYDRAA lake-encroachment demolitions as a factor ([Telangana Today](https://telanganatoday.com/real-estate-slowdown-deepens-as-congress-flip-flops-unsettle-hyderabad-market), [Telangana Today on HYDRAA](https://telanganatoday.com/hydraa-demolitions-hit-real-estate-sector-in-hyderabad-property-buyers-apprehensive)). HMDA has notified 2,569 lakes but had issued FTL/buffer-zone notifications for only about **150** by Sept 2024 ([NewsMeter](https://newsmeter.in/top-stories/hydraa-anti-encroachment-drive-twin-cities-home-buyers-panic-as-sword-of-buffer-zone-hangs-735718)).
- That is both a risk and a product opportunity: buyers fear their plot falls in an FTL or buffer zone, and the official data to check this is patchy.
- **Unauthorised layouts are huge.** Telangana resumed its Layout Regularisation Scheme for about **25 lakh pending applications** ([Deccan Chronicle](https://deccanchronicle.com/southern-states/telangana/telangana-govt-resumes-layout-regularisation-scheme-for-25-lakh-pending-applications-1812434)). In Feb 2025 it allowed registration of plots in unauthorised layouts on payment of regularisation charges ([Construction World](https://www.constructionworld.in/policy-updates-and-economic-news/telangana-greenlights-regularization-of-unauthorised-plots-through-lrs/51541)). AP ran a parallel 2025 LRS ([Deccan Chronicle](https://www.deccanchronicle.com/southern-states/andhra-pradesh/ap-extends-lrs-deadline-to-april-23-15-day-clearance-promised-zero-tolerance-for-graft-1932318)).
- This means a large share of "venture plot" supply in the Telugu states is **not** RERA-registered, HMDA/DTCP-approved inventory. Under RERA you must not market those projects (section 3).

### 1.3 RERA registration counts
- **National:** more than **1.51 lakh projects and 1.06 lakh agents** registered, with 35 States/UTs having authorities ([MoHUA Central Advisory Council minutes](https://mohua.gov.in/upload/whatsnew/690051fd238fbMinutes-of-5th-CAC-Meeting-English.pdf)). Knight Frank–NAREDCO (Aug 2025) gives about 1.5 lakh projects and about 1 lakh agents ([Knight Frank PDF](https://content.knightfrank.com/research/3037/documents/en/reras-reign-charting-real-estate-growth-post-2016-2025-12387.pdf), [Business Standard](https://www.business-standard.com/amp/industry/news/rera-reshapes-india-housing-market-boosts-investor-confidence-125082901142_1.html)). The Economic Survey 2024-25 figure was about 1.38 lakh projects and 95,987 agents as of 6 Jan 2025 (per search summary).
- **By state (PropEquity, Jan 2017–Jan 2025):** Tamil Nadu about 19,987, Telangana about 9,245, Karnataka about 4,860 projects ([Business Standard](https://www.business-standard.com/finance/personal-finance/top-10-states-with-highest-rera-project-registrations-maharashtra-tn-lead-125030300610_1.html), [ConstructionXperts](https://constructionxperts.co.in/1-19-lakh-projects-comprising-97-lakh-units-registered-with-top-10-state-reras-in-8-years-propequity/)).
- MoHUA's Oct 2022 data showed Telangana with 5,148 projects and 2,448 agents, and Karnataka with 6,313 projects. The sources conflict on Karnataka ([RP Realty Plus](https://www.rprealtyplus.com/news-views/tamil-nadu-sees-828-3-year-jump-in-rera-projects-registrations-108151.html)).
- Tamil Nadu registers layouts as a separate category (e.g. "TN/1/Layout/2393/2025" — [verified.realestate](https://verified.realestate/rera/registered-layouts/TN-1-Layout-2393-2025/msmahidhara-projects-pvt-ltd-house-sites-with-17-plots-comprised-in-newsfnos-28946)). I found no official count of plotted or layout projects for any state, so that is **UNVERIFIED**. Scraping state RERA portals by project type would size it precisely.
- **Serviceable market, rough estimate:** perhaps a few thousand active registered plotted projects across the four southern states. Telangana alone probably has a few hundred to low thousands live at any time (**UNVERIFIED estimate**). That is a niche B2B market of thousands of customers, not millions.

### 1.4 How plots are marketed today (and what developers pay)
The typical stack, from vendor descriptions and industry practice (partly **UNVERIFIED**, since the commission-rate search could not run):
- a printed or PDF brochure and layout PDF
- WhatsApp broadcast to a buyer and broker list
- Meta/Google lead ads
- free site-visit pickups
- channel partners (brokers) on commission
- an Excel or WhatsApp-group inventory, or a tool like those listed above

PlotLive's pitch of "1-tap WhatsApp lead generation" confirms WhatsApp is the primary channel ([PlotLive](https://plotlive.renderaura.com/)).

**Cost per lead (agency claims, not audited):**
- Bengaluru/Hyderabad Meta leads cost about **₹300–1,000**; Google Search leads about **₹800–2,500**. One source puts the Hyderabad average at ₹700–1,200 and "exclusive" leads at ₹1,000–2,200 ([Lenore Tech](https://www.lenoretech.in/guides/real-estate-lead-generation-cost-in-india.html), [OptimizedGrowth](https://optimizedgrowth.com/real-estate-marketing/blog/real-estate-lead-generation-cost-india-2026/), [Vijay Bhabhor](https://www.vijaybhabhor.com/blog/google-ads-for-real-estate)).
- At typical 1–2% lead-to-sale conversion (**UNVERIFIED industry rule of thumb**), customer acquisition is roughly ₹50k–2.5 lakh per sale. Any tool that measurably lifts conversion or lowers CPL has an obvious ROI story.

**3D visualization prices (vendor pages):**
- Premium studios charge about **₹5,000–5,500 per second**, about ₹3–3.3 lakh for a 1-minute walkthrough ([JS Engineering](https://www.jsengineering.org/3d-walkthrough-animation-services-for-architects-developers/)).
- Mid-tier is ₹80k–4 lakh+ per finished minute. Project packages of 10–15 renders cost ₹1.5–6 lakh, and one case study cites ₹85k for 3 minutes ([Chasing Illusions](https://www.chasingillusions.com/blog/3d-rendering-pricing-india)).
- Budget work starts at ₹5k–15k per minute, and township walkthroughs at ₹50k–2 lakh+ ([OrangeIT](https://www.orangeitsoftwares.com/3d-walkthrough-price-india-homes-offices-projects/)).
- Stills cost ₹6k–40k per exterior view and ₹3.5k–12k per floor-plan render.

These figures anchor willingness to pay: **developers already spend ₹0.5–6 lakh per project on static 3D**, and that budget can be redirected to an interactive, configurable 3D product.

### 1.5 Proptech funding
- Indian proptech raised about **$550M across 32 deals in 2025** per Entrackr. Infra.Market alone took about $175M (~30%) ([Entrackr](https://entrackr.com/report/after-2024-revival-indian-proptech-raises-550-mn-in-2025-amid-full-stack-shift-and-ipo-wave-11069442)).
- SHK Global Ventures gives $552M for 2025, $503.5M for 2024 and $126.7M for 2023 ([SHK](https://shkglobalventures.com/proptech-report-2025/)).
- All India tech raised $10.5B in 2025, down 17%, and proptech is not among the top sectors ([Tracxn](https://w.tracxn.com/report-releases/india-tech-annual-funding-report-2025)).
- Strip out Infra.Market (construction materials) and **software proptech funding is thin, a few hundred million dollars**. Venture capital is not chasing plot-map SaaS, so plan to be revenue-funded or raise a small seed round.

---

## 2. Who pays? B2B vs B2C vs B2B2C

| Model | Payer | Evidence of budget | Problems |
|---|---|---|---|
| **B2B – developer SaaS** (interactive georeferenced masterplan, live inventory, booking/plot-hold, CRM, WhatsApp share links, 3D house-on-plot configurator as a lead magnet) | Plotted developers, promoters | They already pay ₹300–2,500 per lead, ₹0.5–6 lakh per project for 3D, and broker commissions | Crowded (7+ vendors), price-sensitive, relationship-driven sales, long tail of small promoters |
| **B2B – channel partners / brokers** | RERA-registered agents (about 1.06 lakh nationally) | Earn commission per sale; need presentation tools | Low ARPU and high churn, but cheap to acquire via WhatsApp |
| **B2C – buyers buy credits** for AI reports / 3D customization | Plot buyers | Weak: a buyer transacts once or twice in a lifetime, and government portals are free | Low frequency, high trust barrier, regulatory exposure (land-record data, DPDP, "advice" liability), CAC would exceed LTV |
| **B2B2C** – developer pays; buyer uses free; optional buyer upsells | Developer primarily | Developer gets leads and analytics; buyer gets a free configurator | Need developer supply before buyers come |

**Recommendation: B2B2C with the developer as the paying customer, and credits sold to developers and channel partners rather than buyers.**

**Reasoning:**
- The only party with a recurring, measurable marketing budget is the developer: CPL, 3D studio fees and broker commissions are all existing spend.
- A buyer-facing "design your house on this plot in 3D" experience is valuable as a **lead-qualification tool**. A buyer who spends 10 minutes configuring a G+1 house on plot #47 is a hotter lead than a Meta form fill. Sell that lead and its intent data to the developer.
- Claude API credits fit naturally as **metered AI features for B2B users**: auto-converting a layout PDF to vector plots, generating a WhatsApp-ready brochure or plot sheet, a Telugu/Kannada/Tamil/English sales chatbot, and AI-generated 3D house concepts per plot.
- A credit pack priced against what it replaces is an easy sell: one brochure redesign, one 3D render (₹6–40k) or a few leads (₹500–2,000 each).
- Keep a light B2C credit tier only for low-risk features, such as "generate 3 house designs for this plot" or a cost estimate. Do not sell "title/legal reports" built from scraped land records (see section 3).

**Indicative pricing to test (UNVERIFIED; I could not confirm competitor prices):**
- per-project subscription around ₹5k–25k per month, or ₹25k–1 lakh per project per year
- AI credit packs on top
- a 3D house-configurator add-on priced below one studio walkthrough (under ₹50k per project)

**Payments:** credits redeemable only for your own services, with no cash-out or transfer, are a **closed-system PPI**. RBI says these are not a payment system needing authorisation and are not RBI-regulated ([RBI Master Direction on PPIs](https://www.rbi.org.in/scripts/bs_viewmasdirections.aspx?id=12156)). Keep credits non-transferable and non-withdrawable. GST at 18% on digital services applies (background knowledge, **UNVERIFIED** for your specific supply).

---

## 3. Legal and regulatory

### 3.1 RERA (Real Estate (Regulation and Development) Act, 2016) – the biggest constraint on what you may display

**Advertising rules**
- **Section 3(1):** no promoter may "advertise, market, book, sell or offer for sale, or invite persons to purchase" any plot in a real estate project without RERA registration ([AP RERA advertisement guidelines](https://rera.ap.gov.in/RERA/Views/AdvertisementGuidelines.aspx)). Gujarat RERA has penalised promoters under section 3 read with section 59 ([Taxmann](https://www.taxmann.com/post/blog/penalty-for-booking-sale-of-units-under-real-estate-regulation-development-act-2016-in-gujarat/)).
- **Exemption, section 3(2)(a):** land of 500 sq m or less, or 8 or fewer apartments. States disagree on whether this is "either" or "both". Telangana's appellate tribunal reads it as either ([NewsMeter](https://newsmeter.in/hyderabad/no-registration-required-for-projects-on-plots-under-500-sq-yd-telangana-rera-tribunal-762971), [Mondaq/Argus](https://www.mondaq.com/india/real-estate/1326236/rera-regime-the-exemption-conundrum)). Most venture layouts (acres, dozens of plots) clearly need registration.
- **Section 11(2):** every advertisement or prospectus must "mention prominently the website address of the Authority" and the registration number ([courtbook](https://courtbook.in/real-estate-regulation-and-development-act-2016/section-11), [Bihar RERA alert](https://rera.bihar.gov.in/RERAAwarenessAlert.aspx)).
- States add format rules. West Bengal requires the registration number and website at the top right, at no less than 20% size in print ([LiveLaw on WBRERA](https://www.livelaw.in/consumer-cases/west-bengal-rera-registration-website-addresses-advertisements-252995)). MahaRERA requires a scannable QR code across media including social media and messaging, and fined an Akola developer ₹10,000 for an illegible QR code and registration number ([LiveLaw](https://www.livelaw.in/amp/consumer-cases/maharera-fines-promoter-for-publishing-newspaper-ad-without-clear-rera-registration-and-qr-code-518299)). The exact MahaRERA order number (46C/2025) is **UNVERIFIED**.
- **Section 12 – misrepresentation liability:** a buyer who pays on the basis of an "incorrect or false statement" in an advertisement, prospectus, or **model apartment or plot** is entitled to compensation, or withdrawal with refund and interest. MahaRERA has let buyers exit over brochure misstatements ([RedLaw](https://redlaw.in/section-12-rera/), [Centrik](https://www.centrik.in/blogs/retroactively-application-of-rera-act-in-lieu-of-false-advertisements)).
- **This applies directly to your 3D views and map overlays.** A 3D render showing a park, road width or plot dimension that differs from the sanctioned layout is evidence in a section 12 claim. The legal liability sits on the promoter. The commercial risk (indemnity claims, churn, reputation) sits on you.

**Penalties**
- **Section 59:** for promoters who do not register, up to 10% of estimated project cost (background knowledge of statute text, consistent with secondary sources).
- **Section 62:** for unregistered agents, or agents breaching sections 9/10, ₹10,000 per day up to **5% of the cost of the plot/apartment** ([lawx.in s.62](https://lawx.in/acts/section/135/1202/10374), [courtbook s.62](https://courtbook.in/real-estate-regulation-and-development-act-2016/section-62)).

**Is maply itself a "real estate agent"?**
- Section 2(zm) covers anyone who, for a fee or commission, "introduces, through any medium, prospective buyers and sellers to each other". One commentary says several state RERAs require portals that enable direct buyer–seller contact or charge lead or success fees to register as agents ([Altacit](https://www.altacit.com/proptech-in-india-legal-and-regulatory-considerations-2026/)). I could not identify the specific orders; this is **UNVERIFIED**.
- **Design choice:** charge flat SaaS and tool fees, not per-lead or success fees, unless you register as an agent in each state. If you take a success fee, register with that state's RERA, which costs about ₹10k per state for an individual per secondary sources.
- Section 10(a) also bars agents from facilitating sale of unregistered projects (background knowledge of statute text).

**Product requirements this implies**
1. Mandatory RERA-number field per project, validated against the state portal before publishing.
2. Auto-render the registration number, the Authority's website and a QR code on every public map page and every generated brochure or WhatsApp card.
3. Hard-block publishing of unregistered projects, including plots in unauthorised layouts awaiting LRS.
4. Lock the published layout to the RERA-sanctioned plan and version it, to create an audit trail.
5. Watermark all 3D/AI visuals as "artist's impression / AI-generated, not part of the sanctioned plan".

### 3.2 Geospatial Guidelines 2021 and National Geospatial Policy 2022
- **DST Guidelines (15 Feb 2021)** liberalised mapping. Indian entities may "publish, distribute, update and create maps/geospatial data of any spatial accuracy". There is no negative list of prohibited **areas**, only a list of sensitive **attributes** ([DST PDF on Survey of India](https://surveyofindia.gov.in/documents/uploads/document-49301-New%20Guidelines%20on%20Geospatial%20Data.pdf), [Khaitan](https://khaitanco.com/sites/default/files/2021-02/Ergo_19022021.pdf), [Ikigai Law](https://www.ikigailaw.com/article/161/mapping-the-contours-of-the-new-geospatial-guidelines-on-india)).
- **Threshold:** 1 m horizontal and 3 m vertical. Data finer than the threshold "can only be created and/or owned by Indian Entities and must be stored and processed in India". Foreign or foreign-controlled companies may only license such data via APIs that don't pass it through their servers ([MediaNama](https://www.medianama.com/2021/02/223-foreign-mapping-india/)).
- **Terrestrial mobile mapping and street-view surveys are Indian-entities-only regardless of accuracy.** For political maps, Survey of India boundaries are the standard ([SCC Online](https://www.scconline.com/blog/post/2021/03/04/india-geospatial-data-guidelines-2021/)).
- **Implications for maply:**
  - (a) Incorporate as an Indian entity, and stay "not foreign-controlled" if you want to own sub-metre data such as drone orthophotos of sites.
  - (b) Host sub-metre geodata on Indian cloud regions (AWS Mumbai/Hyderabad, GCP Mumbai/Delhi).
  - (c) Developer-uploaded site layouts are fine, and a site-level plot plan is not a sensitive attribute.
  - (d) Don't build your own street-level capture unless you remain Indian-owned.
- **National Geospatial Policy 2022** (gazette S.O. 6095(E), 28 Dec 2022) is strategic, with targets such as 5–10 cm urban/rural mapping and a National Geospatial Data Registry by 2030 ([PIB doc](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/feb/doc2025227509401.pdf), [Drishti](https://drishtiias.com/daily-updates/daily-news-analysis/national-geospatial-policy-2022)). It is a tailwind for future open base data, not a compliance burden today.

### 3.3 Official boundaries
- Publishing a map of India not conforming to Survey of India boundaries is an offence under the Criminal Law Amendment Act 1961, s.2(2) as amended in 1990: up to 6 months' imprisonment and/or a fine, prosecuted on government complaint ([LatestLaws bare act](https://www.latestlaws.com/bare-acts/central-acts-rules/criminal-laws/the-code-of-criminal-procedure-1973/the-criminal-law-amendment-act-1990/)).
- Survey of India has used IT Act s.79(3)(b) to demand Google remove an app with an inaccurate India map ([MediaNama 2023](https://www.medianama.com/2023/07/223-survey-of-india-google-playstore-app-inaccurate-map-india/)).
- **Mitigation:** default basemaps (Mapbox, OSM, MapTiler, Google) may show "disputed" lines unless you request the India worldview. Use an India-specific worldview or Indian basemap (e.g. Mappls/MapmyIndia), and never render a zoomed-out India view with non-SoI borders.

### 3.4 State land-record data (Dharani → Bhu Bharati, Meebhoomi, Bhoomi, Bhunaksha)
- Telangana replaced Dharani with **Bhu Bharati** (live 14 Apr 2025, under the 2025 Act). Dharani data was uploaded in 2016 "without field-level verification", and corrections are restricted to pilot villages ([Deccan Herald](https://www.deccanherald.com/india/telangana/telangana-cm-revanth-reddy-launches-bhu-bharati-portal-to-replace-brs-eras-dharani-3493603), [Deccan Chronicle](https://www.deccanchronicle.com/southern-states/telangana/massive-discrepancies-identified-between-sethwar-and-dharani-land-records-1861663), [Telangana Today](https://telanganatoday.com/telangana-landowners-face-fresh-hurdles-on-bhu-bharati-portal)).
- AP's **Meebhoomi** is run by CCLA and hosted by NIC ([Wikipedia](https://en.wikipedia.org/wiki/Mee-Bhoomi)). Cadastral maps (Bhunaksha) are NIC GeoTools-based ([Bhunaksha guide](https://bhunaksha.nic.in/bhunaksha/Bhunaksha3.0UserGuide/Bhunaksha3.0UserGuide.html)).
- **Data quality is poor:** government records are not field-verified, so overlays will be wrong in many places.
- **Scraping risk:** I could not find these portals' terms of use (**UNVERIFIED**). Automated extraction from government systems risks IT Act s.43 and s.66 claims (unauthorised access or downloading) and CAPTCHA circumvention issues (background knowledge). Expect blocking and changing interfaces.
- **DPDP:**
  - Pattadar/owner names, survey numbers tied to names, and Aadhaar-linked "Bhu Aadhaar" identifiers are personal data.
  - The Act excludes data "made publicly available… by any other person who is under an obligation under any law" (s.3(c)(ii)).
  - Commentators warn this covers data only "in the form it was made public". Aggregating or profiling it (e.g. "all plots owned by X"), or combining it with other data, may fall back within the Act ([India Briefing](https://www.india-briefing.com/news/india-dpdp-act-publicly-available-personal-data-46899.html), [NASSCOM](https://community.nasscom.in/communities/public-policy/publicly-accessible-personal-data-under-dpdp-act-ai-training-and-other), [Obhan & Mason](https://obhanmason.com/blog/the-public-data-paradox-web-scraping-and-the-dpdp-act/)).
  - Whether each state land-records statute imposes a legal *obligation to publish* online is **UNVERIFIED**.
- **Recommendation:** do not ingest owner names. Use only parcel geometry and survey numbers where licensed. Prefer developer-supplied documents and user-initiated lookups with links out, or partner with licensed aggregators (Landeed-type) rather than scraping.

### 3.5 DPDP Act 2023 and DPDP Rules 2025
- The Rules were notified **13 Nov 2025** (G.S.R. 846(E)), with phased commencement. The Data Protection Board is operating now, Consent Manager registration opens about Nov 2026, and most obligations apply at **18 months (~13 May 2027)** ([Wikipedia summary](https://en.wikipedia.org/wiki/Digital_Personal_Data_Protection_Rules,_2025), [protectcomply](https://protectcomply.com/blog/dpdp-rules-2025-timeline/)). Sources conflict on when penalties start (Nov 2026 vs May 2027); check the gazette.
- **Penalties** run up to **₹250 crore** per instance for failing to take reasonable security safeguards ([TaxGuru](https://taxguru.in/corporate-law/dpdp-act-2023-dpdp-rules-2025-practical-compliance-guide-businesses.html)).
- **Lead data is the core asset and the core liability.** When a buyer submits a phone number on a developer's map:
  - define who the data fiduciary is: the developer, you as processor, or joint fiduciaries
  - get specific, itemised consent for sharing the lead with that developer, and separately for any channel partners
  - honour withdrawal and erasure requests
  - log consent

  Never resell leads across developers without fresh consent. Build this in from day one, because retrofitting is expensive.

### 3.6 Drone Rules 2021 (site imagery)
- Green zones (up to 400 ft, not red or yellow) need no permission. Yellow zones (e.g. 8–12 km from airports above 200 ft) need ATC permission. Red zones need central government permission. Zones are on the **DigitalSky** airspace map ([PIB](https://pib.gov.in/PressReleasePage.aspx?PRID=1749154), [YourStory](https://yourstory.com:443/2021/09/aviation-ministry-releases-airspace-map-drone-operations)).
- A Remote Pilot Certificate is not needed for nano drones or non-commercial micro drones. **Commercial site shoots by a micro or small drone need a certified pilot** and a UIN-registered drone (background knowledge; check against amendments).
- Hyderabad's Shamshabad airport (RGIA) and the Begumpet/Hakimpet/Dundigal air-force fields put many southern-corridor layouts near yellow or red zones (geography inferred, **UNVERIFIED** per site). States can declare temporary red zones.
- **Recommendation:** don't operate drones yourself. Accept developer-supplied orthophotos with a warranty that they were captured lawfully, or use certified drone-service partners.

### 3.7 Boundary-accuracy disclaimers
Developer layouts georeferenced onto satellite imagery will be off by metres. Use and display a standard disclaimer: "Plot boundaries are indicative, digitised from the sanctioned layout, not a survey; refer to the registered sale deed, sanctioned plan, and FMB/tippan sketch". Landeed similarly states its maps show "spatial layout and geometry, not legal title" ([Landeed](https://web.landeed.com/products/bihar/plot-map)). A disclaimer reduces but does **not** eliminate liability under RERA s.12 or Consumer Protection Act claims, so accuracy controls matter more than wording.

### 3.8 AI-generated content and consumer protection
- **IT Rules amendment on "synthetically generated information"** (notified 10 Feb 2026, in force 20 Feb 2026, per secondary sources): intermediaries must prominently label AI-generated visuals that "appear real", embed non-removable metadata where feasible, and meet faster takedown deadlines ([MediaNama](https://www.medianama.com/2026/02/223-meity-amendments-it-rules-synthetic-media-deepfakes/), [Legal500](https://www.legal500.com/intelligence/india/media-telecoms-it-entertainment/2026-it-rules-amendments-ai-content-labelling-and-intermediary-obligations), [DSCI](https://www.dsci.in/resource/content/it-amendment-rules-2026)). Photoreal 3D houses and AI-enhanced site photos should carry a visible "AI-generated / artist's impression" label plus C2PA-style metadata.
- **CCPA:** the Dark Patterns Guidelines (30 Nov 2023, 13 patterns) and the 5 June 2025 advisory asking platforms to self-audit within 3 months ([Business Standard](https://www.business-standard.com/industry/news/ccpa-dark-patterns-advisory-online-platforms-125060800474_1.html), [Tribune](https://www.tribuneindia.com/news/business/ccpa-issues-advisory-to-e-commerce-platforms-for-self-audit-within-3-months-to-detect-dark-patterns)) are relevant to a credit system. Avoid:
  - drip pricing (hidden credit costs)
  - subscription traps (hard-to-cancel auto-renew)
  - false urgency ("only 2 plots left" when untrue, which is also a RERA s.12 issue)
- The CCPA's 2022 misleading-advertisement guidelines and the Consumer Protection Act 2019 also apply to AI-written plot descriptions (background knowledge). The 13-pattern list was not retrieved here.

---

## 4. Go-to-market

**Wedge: Hyderabad-periphery plotted developers with RERA-registered, HMDA/DTCP-approved layouts**, on the ORR/RRR corridors (e.g. Shadnagar, Maheshwaram, Bibinagar, Sadashivpet — corridors seen in developer listings: [Young India Housing](https://www.youngindiahousing.com/blog/rrr-hmda-layouts-5km-shortlist/), [CMN Housing](https://cmnhousing.com/property-details/CMNPL00000557/hyderabad/maheshwaram-town?property_title=hmda-rera-approved-open-plots-in-maheshwaram-near-orr-exit-14)).

**Why this city and customer:**
- Hyderabad is the top plot-launch city.
- Its market is soft, so developers are hungry for conversion tools.
- Buyer trust is damaged (HYDRAA, LRS, Dharani errors), so a **verified, compliant** map is a differentiator.
- The founder's likely language and network fit is Telugu (**assumption**).

**Offer: "Trust-first interactive layout"**
1. Layout PDF/DXF to a georeferenced plot map in under 24h, AI-assisted with Claude vision plus human QA.
2. Live inventory and plot-hold, with WhatsApp share cards that auto-carry the RERA number, Authority website and QR.
3. A buyer-side "build a house on this plot" 3D configurator as a lead magnet, with intent signals sent to the developer CRM.
4. Overlay of official HMDA lake/FTL data where notified, with clear "not notified" states.

**Pricing:** per project per month plus AI credits. **Distribution:** CREDAI/NAREDCO Telangana chapters, and top channel-partner firms who carry 10–30 projects each.

**Pilot goal:** 10 paying projects, and a measured CPL or site-visit conversion lift against the developer's baseline.

**Expand:** Bengaluru (BMRDA/BIAAPA plotted villa projects), then Chennai (TNRERA "Layout" registrations, the highest state project count), then AP.

### Top 5 reasons this could fail
1. **Commodity product, low switching costs.** At least seven Indian vendors already sell interactive plot maps with inventory and CRM, and Blindersoe/MapBhoomi offers unlimited projects. "Okara-style UI" is not a moat to a developer who buys on price and relationships.
2. **Wrong payer.** A B2C credits model targets buyers who transact once or twice in a lifetime and have free government portals. CAC (₹300–2,500 per lead even for developers) would exceed B2C LTV.
3. **Compliance blow-ups.** Listing an unregistered or unauthorised layout (common in Telangana and AP, with 25 lakh LRS applications) or a 3D render that diverges from the sanctioned plan creates RERA s.3/s.12 exposure for customers and possibly agent-registration exposure (s.62) for you if you take lead or success fees.
4. **Data dependency and quality.** Government land records are unverified, error-prone and legally risky to scrape. FTL data covers about 150 of 2,569 lakes. If the map is wrong once, trust and the product are gone.
5. **Market cyclicality and sales cycle.** Hyderabad is in a two-year slowdown, proptech venture funding outside Infra.Market is thin, and selling to small promoters means many in-person demos, cash-flow-driven churn when a project sells out, and Claude API costs that must be metered tightly or margins vanish.

**Data to collect next (I could not search further this session):**
- channel-partner commission rates on plots
- competitor pricing (Blindersoe, Plotex, SiteBoard)
- an exact count of live plotted projects per state RERA portal
- each land portal's terms of use
- current Drone Rules amendments