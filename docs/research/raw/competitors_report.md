# Track: Related platforms and competitors (India first, then global)

**Research caveat.** This session's network blocked direct fetches to mapbhoomi.com, blindersoe.com, id.land, regrid.com, zillow.com and the other target sites (DNS fails for anything outside the allowlist). So every finding below comes from search-engine results and indexed page snippets, not from using the products. Vendor claims are marked as such. Anything I could not confirm against a primary page is marked UNVERIFIED. Before making any decision that depends on a product's exact features, someone should look at the product directly.

---

## 1. Bottom line

1. **MapBhoomi is a B2B sales tool for developers, not a consumer marketplace.** It's a self-serve "Map Studio" from Blindersoe Pvt Ltd (Kurnool/Hyderabad). Developers upload a site plan (PNG/JPG/WebP up to 15 MB, scanned PDF, or DXF/PDF exported from CAD), draw the units, colour-code availability, and share a live interactive map ([mapbhoomi.com/features/interactive-maps](https://mapbhoomi.com/features/interactive-maps); [blindersoe.com](https://blindersoe.com/)). Blindersoe says it has "200+ real estate companies" and "₹5000Cr+ inventory". Those figures are self-reported and UNVERIFIED. Pricing is "contact for pricing" ([blindersoe.com/terms](https://blindersoe.com/terms.html)).
2. **The Indian "interactive plot layout" category is crowded and commoditised.** I found at least 12 small vendors offering much the same product: Plotex, Naavik Plotter, Naksha, Layouts360, BrickBytes, The Layout Studio, PlotPro, Interactive3D, Plots99, Mappingg, Khurana Web Services, and Blindersoe/MapBhoomi. None publishes rupee pricing, none shows evidence of venture funding, and at least one (Plotex) says in its terms that the 3D conversion is "currently performed manually by our team" ([plotex.in/pricing](https://plotex.in/pricing)). A tenth MapBhoomi clone has no moat.
3. **The big portals are buying 3D, not building it.** Square Yards bought PropVR in March 2021 ([Tracxn](https://tracxn.com/d/companies/propvr/__fxfC8TaKSo-pQjF3eHGxpoGKi42M-Rrr4XUnuX1ecfY)). MagicBricks took a majority stake in PropViz on 12 Dec 2024 ([Zee Business/PTI](https://zeebiz.com/companies/news-magicbricks-acquires-majority-stake-in-propviz-to-offer-advanced-tech-solutions-to-developers-332645)). PropTiger bought 3dphy ([Tribune](https://www.tribuneindia.com/news/archive/wide-angle/proptiger-acquires-3dphy-to-boost-3d-capabilities-279802)). In the US, CoStar bought Matterport for about $1.9B in total consideration, closing 28 Feb 2025 ([CoStar 10-Q](https://www.sec.gov/Archives/edgar/data/1057352/000105735225000067/csgp-20250331.htm)). 3D visualisation is becoming a feature that portals bundle, not a standalone business.
4. **The real white space** is the consumer and plot-buyer side, specifically connecting three things nobody in India connects today:
   - (a) the developer's layout plot,
   - (b) the government survey-number and cadastral record, plus RERA registration,
   - (c) a 3D "what can I build on this plot" configurator that respects local bylaws (setbacks, FSI, height) and gives a cost estimate.
   
   In the US, Higharc, Zonda Envision and Anewgo do (c) for production homebuilders. Land id and Regrid do the parcel side of (b). Nobody in India does (c) for plot buyers, and nobody joins (a) to (b) in a way a buyer can verify.

---

## 2. India landscape by segment

### 2A. Developer plot-inventory and interactive layout SaaS (MapBhoomi's direct segment)

| Player | What it does | Pricing (as found) | Notes / skepticism |
|---|---|---|---|
| **MapBhoomi / Blindersoe** | Self-serve map studio: upload plan, draw units, availability stages, share link. SVG snapshots republish when you save. "No GIS skills required" | Contact for pricing; GST extra | Claims 200+ developers and a launch that sold "92% inventory on day one, ₹100+ crore in under 6 hours" ([blindersoe.com](https://blindersoe.com/)). UNVERIFIED. No independent coverage or funding found |
| **Plotex** (plotex.in) | Layout PDF → interactive "3D" site plan with Available/Booked/Sold status, shareable by WhatsApp or QR, plus lead capture | First plot free, then per-project "price on request" | Terms say the conversion is done manually ([plotex.in/pricing](https://plotex.in/pricing)). This is a services business presented as SaaS |
| **Naavik.ai Plotter** | Plan → clickable plots, villas and apartments over Google Maps or OSM, linked to price, availability and enquiry forms | Third-party directories say from $25/mo. UNVERIFIED | Gujarat case study ([naavik.ai](https://naavik.ai/en/casestudies/interactive-map-with-attractive-layout)) |
| **Naksha** (naksha-map.in) | PDF, CAD or KML → clickable map with live availability and enquiries | Not published | [naksha-map.in](https://naksha-map.in/) |
| **Layouts360** | Plot inventory plus CRM and booking (blocked plots, broker lead ownership, phases) | Not published | Sells on CRM depth, not visuals ([layouts360.com](https://layouts360.com/real-estate-crm-software)) |
| **BrickBytes** (BrickNova Tech) | Custom software covering bookings, payments, broker commissions and a plot map | Custom | [brickbytes.in](https://brickbytes.in/) |
| **The Layout Studio** (Karnataka) | Survey or CAD PDF → branded plot-map website with dimensions, satellite view, "3D view" and WhatsApp enquiry | Not published | [thelayoutstudio.in](https://thelayoutstudio.in/) |
| **PlotPro** | "Sell plots on a living, interactive map" | Per project per month, no setup fee | [plotpro.co](https://plotpro.co/) |
| **Interactive3D** | Browser-based master plan with live plot availability, unit exploration and enquiry capture | Not published | [interactive3d.in](https://interactive3d.in/) |
| **Mappingg** (Associatte PropTech) | Map-first project discovery: 912 projects across Bengaluru, Pune, Mumbai, NCR, Hyderabad and Dubai, with MahaRERA numbers and plot-by-plot layouts | Free to view; live map needs sign-in | Its homepage says the examples shown are "for illustration" ([mappingg.com/projects](https://www.mappingg.com/projects)) |

**My read:** the product here is mostly "SVG polygons drawn over a raster plan, plus a status colour, plus a WhatsApp CTA." Almost nobody georeferences plots precisely enough to match the cadastral survey. Plotex claims its boundaries match the sanctioned plan, which is a vendor claim. The sales motion is founder-led selling to developers in Tier-2 and Tier-3 South Indian markets (Kurnool, Shadnagar, Gujarat). Margins are probably thin and pricing opaque, which usually means it's negotiated per deal. Freelancers on Freelancer.com quote ₹1,500–12,500 to build a one-off clickable plot map ([search result](https://www.freelancer.co.ro/projects/angular/build-interactive-clickable-site-plot)). That sets a very low price anchor.

### 2B. Immersive 3D sales and experience centres for developers

- **PropVR (Square Yards).** Chennai-based, founded 2016, acquired by Square Yards on 17 Mar 2021. Revenue was under ₹10 Cr as of FY20, which is the latest figure available ([Tracxn](https://tracxn.com/d/companies/propvr/__fxfC8TaKSo-pQjF3eHGxpoGKi42M-Rrr4XUnuX1ecfY)). It is an authorised Unreal Engine partner for digital twins. Products include "Spatial Holo" holographic table models, which are hardware-heavy ([propvr.ai blog](https://propvr.ai/blog/what-is-an-experience-centre-the-complete-guide-for-indian-pro)), and a Dubai "metaverse" covering 2,000+ projects ([Remtimes](https://www.remtimes.com/blogs/news/square-yards-launches-3d-metaverse-platform-for-dubai-real-estate.php)). Capterra lists pricing as "per feature, contact vendor."
- **PropViz (MagicBricks).** MagicBricks acquired a majority stake on 12 Dec 2024. PropViz claims 125M sq ft of virtual spaces and 1,800+ interactive spatial layouts ([The Realty Today](https://therealtytoday.com/news/magicbricks-expands-developer-solutions-with-3d-immersive-tech-by-propviz-acquires-majority-stake)).
- **Studios** that build per project: Flik Explorer (UE5, aimed at replacing sample flats) ([flik.in](https://www.flik.in/)), SQUAREI ([squarei3d.com](https://www.squarei3d.com/services/vr-ar-experience)), Surbhi Infotech ("Raghava Halo", UE 5.6 with pixel streaming) ([Unreal forum](https://forums.unrealengine.com/t/raghava-halo-interactive-real-estate-sales-experience-unreal-engine-5-6-pixel-streaming/2735885)), and Khurana Web Services (custom Google Maps).

**My read:** this segment is high-ticket and project-based (an Unreal build costs lakhs or more). Studio-quality 3D is a services moat, not a software moat. Pixel streaming is expensive per concurrent user, which makes it a poor fit for a mass consumer platform.

### 2C. Big portals (map search and 3D as features)

- **99acres (Info Edge).** FY26 revenue was ₹488 Cr (+19%) with a ₹59 Cr loss. Q4 FY26 was the first profitable quarter, partly because of a ₹20 Cr provision reversal ([Inc42](https://inc42.com/buzz/info-edge-q4-profit-increases-12-to-%e2%82%b9756-cr-declares-dividend-of-%e2%82%b93-60/); [Info Edge concall](https://www.infoedge.in/pdfs/financial_pdfs/f_Earnings/investor-concall-transcript-28May2026.pdf)). Even India's #2 portal barely breaks even, which says a lot about how hard it is to monetise listings.
- **Square Yards.** FY26 revenue was about ₹2,086 Cr (+48%) and EBITDA about ₹176 Cr. It raised ₹900 Cr in June 2026 at roughly $1.6B+. The IPO has slipped past its FY26 target ([Inc42](https://inc42.com/buzz/exclusive-square-yards-to-file-drhp-for-inr-2000-cr-ipo-by-the-end-of-fy26); [Wikipedia](https://en.wikipedia.org/wiki/Square_Yards_(company))). These figures come from press reports, not a DRHP, so treat them as UNVERIFIED until one is filed.
- **Housing.com.** Map-first search has been its differentiator since 2012, and it has a "Slice View" floor-level visualisation for new launches ([markhub24](https://www.markhub24.com/post/housing-com-s-map-based-property-search-innovation), a secondary source). I could not confirm current 3D features.
- **NoBroker and MagicBricks.** No specific plot-layout or 3D-house feature was found beyond PropViz.

**My read:** the portals own buyer traffic and developer ad budgets. A newcomer can't compete with them on listings. A newcomer can only win by being the tool developers embed and that portals might later license or acquire.

### 2D. Land records, title and land-intelligence startups

- **Landeed.** YC-backed. Raised an $8.3M seed (Jan 2023, Draper Associates, YC, Bayhouse) and a $5M "Series X" (Jan 2025, 10x Founders) that funded "Landeed Labs" ([YourStory](https://yourstory.com/2025/01/proptech-startup-landeed-series-x-funding-round-ai-powered-property-title-search-platform); [Inc42](https://inc42.com/buzz/landeed-bags-5-mn-to-boost-its-ai-ml-stacks)). It claims 5M+ downloads across 24 states. AI products: AI Property Analyzer, LandGPT, Landeed Lens (OCR), and "Terra", a property-intelligence layer the company says is trained on 500M+ title documents (2026) ([realtynmore](https://realtynmore.com/landeed-launches-terra-to-transform-fragmented/)). This is the strongest funded AI-on-land-records player in India. It is a likely partner or data source, and also a likely competitor if it adds maps.
- **1acre.in.** A land and plot marketplace focused on Telangana: 7,531 "verified" listings in Telangana and up to 19 map data layers per parcel, including the FCDA "Future City" masterplan overlay ([1acre.in Telangana](https://1acre.in/lands-for-sale/telangana); [FCDA layer](https://1acre.in/map-layers/telangana/future_city)). This is the closest thing in India to a consumer "Land id". Funding was not found (UNVERIFIED).
- **Aggregator and SEO sites** that wrap state portals: tslandgrid.com, farmer.in, telanganaencumbrance.com, and the "BhooSnap" app on Google Play. These show that consumers demand survey-number maps, and that the government UX is poor.
- **Hyderabad open-plot listing sites** (myopenplots.com, hmdaplots.in, ownaplot.in) list HMDA and DTCP ventures with layout images and RERA numbers ([myopenplots](https://www.myopenplots.com/hmda-open-plots)). They're broker-run, low-tech, and often just a PDF behind a form.

### 2E. Government and public data (the substrate you'd build on)

- **Telangana: Bhu Bharati.** Replaced Dharani on 14 Apr 2025 under the Telangana Bhu Bharati (Record of Rights in Land) Act, 2025. Secondary sources disagree on whether it has a usable survey-map viewer ([1acre research](https://1acre.in/research/dharani-portal-telangana-bhu-bharati); [tslandgrid](https://www.tslandgrid.com/guides/dharani-map-survey-number/)). UNVERIFIED. Check bhubharati.telangana.gov.in directly.
- **Andhra Pradesh: MeeBhoomi and Resurvey 2.0.** MeeBhoomi serves village and FMB maps. Resurvey 2.0 is drone-based, has completed 3,750 villages in phases 1–4, has 1,343 villages in phase 5 (July 2026), and targets March 2027 for completion ([Deccan Chronicle](https://www.deccanchronicle.com/amp/southern-states/andhra-pradesh/ap-governments-land-resurvey-advances-to-1343-villages-in-phase-5-1972023)). AP is producing modern, precise parcel geometry, which would make it a good first state to launch in.
- **Karnataka: Bhoomi and Dishaank (KSRSAC).** Dishaank shows the survey number at your GPS location and has measurement tools. It is based on 1960s survey maps, and the government says it should not be used for legal purposes ([Housing.com news](https://housing.com/news/dishaank-app-how-to-download-karnataka-land-records); [GKToday](https://www.gktoday.in/karnatakas-dishaank-app/)).
- **Bhunaksha (NIC).** A GeoTools-based parcel-map tool that many states use. Cadastral map digitisation stood at about 68% nationally under DILRMP as of 2025 ([MyGov blog](https://blog.mygov.in/?p=204263); [Bhunaksha doc](https://bhunaksha.nic.in/resources/Bhunaksha2.0.pdf)).
- **Bhuvan (ISRO/NRSC).** Has state viewers with cadastral layers. It explicitly says these are "not valid for measurements and regulatory applications" ([Bhuvan](https://bhuvan-app1.nrsc.gov.in/moe_ncert/sb/sb.php)).
- **NAKSHA and ULPIN.** NAKSHA is an urban drone and GIS land survey launched 18 Feb 2025 as a pilot in 152 ULBs across 26 states and 3 UTs, with a ₹194 Cr budget. Survey of India does the aerial survey and MPSeDC builds the web-GIS ([DoLR NAKSHA booklet](https://cdnbbsr.s3waas.gov.in/s3d69116f8b0140cdeb1f99a4d5096ffe4/uploads/2025/03/20250311644815872.pdf)). ULPIN ("Bhu-Aadhaar") is a 14-digit parcel ID. Over 2026–2028 these will produce authoritative urban parcel geometry. A platform built so it can link to ULPIN later will age well.
- **RERA.** K-RERA rules require disclosure of the sanctioned and layout plans. In practice, IIHS found that fewer than 25% of registered projects in Karnataka and Telangana met full disclosure on 13 parameters ([IIHS 2023](https://iihs.co.in/knowledge-gateway/wp-content/uploads/2023/11/The-State-of-Real-Estate-Regulation-in-India-2023.pdf)). TG-RERA has ruled that layout approval does not replace RERA registration, and fined the Bentley Woods promoter ₹98 lakh for unregistered villa sales ([Aurum](https://www.aurumproptech.in/pulse/media/telangana-rera-layout-approval-cannot-replace-registration)). A "RERA-verified layout" badge would be useful to buyers, and the data gap is real.

### 2F. Drone-survey firms

There are dozens of small vendors (AiRotor, Aeroyantra, SpatialCraft, Surveying India) selling orthomosaics, DTMs, KML/DXF files and "property layout visualisations" at about ₹800–2,000 per acre, according to vendor listings ([airotor.in](https://www.airotor.in/land-survey); [aeroyantra](https://www.aeroyantra.com/services/drone-land-survey)). These are partners or suppliers, not competitors. Their orthomosaic plus DXF output is exactly the georeferenced input a good layout map needs.

### 2G. AI and 3D home design (India)

- **Snaptrude.** Indian-origin browser BIM. Raised $14M Series A (Nov 2023, Foundamental and Accel), about $21.8M in total. v3.0 launched June 2025 with AI that generates a LOD-300 model from an RFP ([TechCrunch](https://techcrunch.com/2023/11/09/snaptrude-funding-series-a); [Dezeen](https://www.dezeen.com/2025/06/25/snaptrude-3-0/)). It's for architects, not consumers.
- **Interiors players** (Livspace, HomeLane, Interioverse, SuperBolter) do 3D interior configuration. I found no Indian product that lets a plot buyer configure a whole house in 3D on a specific plot under that plot's bylaws.

---

## 3. Global analogues

- **Land id (formerly MapRight; Bozeman MT and Austin TX).** The best analogue for the consumer and agent "map a parcel and share it" use case. About 45,000 users, 2M+ maps created, 2.5M map views a month (Dec 2025 press release) ([Morningstar/PRN](https://www.morningstar.com/news/pr-newswire/20251203da38068/land-id-strikes-partnership-with-luxury-presence-to-elevate-listing-reach-with-dynamic-mapping-geospatial-storytelling)). Tiered pricing: Discover $7/mo annual, Premium $12/mo (launched July 2025, 3 maps), Pro $33–67/mo annual, plus done-for-you maps from $99–199 ([id.land/pricing](https://id.land/pricing); [Yahoo/PR](https://finance.yahoo.com/news/land-id-launches-premium-plan-142300860.html)). Growjo estimates revenue around $4.6M (UNVERIFIED). Lesson: even the category leader is a modest business, and it monetises professionals, not consumers.
- **Regrid / LandGlide / Acres.** US parcel data. Regrid's Pro app is about $10/mo, its API starts around $375/mo to roughly $25k/yr, and county files cost $100–200 ([Regrid datastore](https://regrid.com/blog/datastore); [scoutdata](https://scoutdata.com/guides/regrid-pricing)). LandGlide is $9.99/mo and covers 158M parcels. Acres has Plus at $7.49/mo and Pro at $94.99/mo ([landowl compare](https://www.landowl.com/compare/)). None of them covers India. Their whole value rests on clean county parcel data, which India does not yet have nationally.
- **Zillow.** Free 3D Home tours and AI-generated interactive floor plans (built from photos and 360° panoramas). March 2026 AI image updates. "SkyTour" uses Gaussian splatting to turn drone footage into a real-time 3D model on Showcase listings ([Zillow SkyTour](https://www.zillow.com/news/take-home-listings-to-new-heights-with-skytour/); [Zillow 3D](https://www.zillow.com/news/how-zillow-made-virtual-tours-feel-even-more-like-being-there-in-person/)). Gaussian splats from cheap drone video are a practical, low-cost way to get 3D of plotted sites in India.
- **Matterport / CoStar.** Closed 28 Feb 2025. $902M cash plus about 11.7M CoStar shares, roughly $1.9B in total consideration ([CoStar 10-Q](https://www.sec.gov/Archives/edgar/data/1057352/000105735225000067/csgp-20250331.htm)). Capture-based 3D is now owned by a portal.
- **Higharc.** AI platform for production homebuilders: sketch or plan image → 3D model, plus a buyer-facing configurator. Raised $53M Series B and a $95M Series C (30 Jun 2026, Insight Partners), more than $170M in total ([Insight Partners](https://www.insightpartners.com/ideas/higharc-raises-95m-series-c-to-scale-ai-for-homebuilding/); [Inman](https://www.inman.com/2025/02/14/higharcs-ai-seeks-to-pick-up-the-pace-of-home-construction/)). This is the clearest proof that "configurable 3D house plus cost" is a large, fundable business. In the US it is sold to builders, not consumers.
- **Zonda (Envision, Interactive Site Map Bundle, Zonda Dimensional) and Anewgo.** US interactive site plans with lot selection plus options configurators that integrate with builder ERPs ([Zonda](https://zondahome.com/digital-solutions/envision-for-builders/); [Anewgo](https://anewgo.com/communities-and-interactive-site-plans/)). This is the mature version of what MapBhoomi does, joined to home configuration.
- **Maket.ai.** AI floor plans and renders for homeowners on a credit model. Free tier of 30 credits. $20/mo for 300 credits, $100/mo for 3,000. A floor plan costs 20 credits and a render 10 ([maket.ai/pricing](https://www.maket.ai/pricing)). It shows a credit model working for consumer AI home design, at small scale.
- **Feasibility tools (TestFit, Autodesk Forma, Archistar, Giraffe).** Aimed at developers and architects, priced from about $100/mo to $10k+/yr. Third-party prices conflict widely, so treat them as UNVERIFIED ([hektar.ai comparison](https://www.hektar.ai/post/comparing-early-stage-feasibility-tools-2026-forma-giraffe-finch-testfit-hektar)). They're the professional end, not consumer.
- **3D basemaps.**
  - *Google Photorealistic 3D Tiles:* $6 per 1,000 root-tileset requests after a 1,000-request monthly free cap. It's an Enterprise SKU and is billed again when the page reloads ([Google pricing](https://developers.google.com/maps/billing-and-pricing/pricing)). Coverage is 2,500+ cities in 49+ countries, but I could not confirm coverage for Hyderabad or Bengaluru (UNVERIFIED). Google's 70% India price cut from Aug 2024 applies to "Core Services" ([Google India FAQ](https://developers.google.com/maps/billing-and-pricing/india)). Whether it covers 3D tiles is UNVERIFIED.
  - *Ola Maps:* launched a free tier of 5M calls a month ([The Register](https://www.theregister.com/2024/07/19/google_maps_india_price_cuts_ola_response/)).
  - *Cesium ion:* Commercial plan from $149/mo ([cesium.com/pricing](https://cesium.com/pricing/)).

---

## 4. Comparison table

| Player | Segment | Customer | Model | Map/layout | 3D buildings/site | House configurator | Govt-record link | AI | Funding / scale |
|---|---|---|---|---|---|---|---|---|---|
| MapBhoomi/Blindersoe | Plot-inventory SaaS | Developers | Quote; "unlimited projects" | Yes (raster + polygons) | Claims "3D layout" | No | No | No evidence | Self-claim 200+ clients; no funding found |
| Plotex | Plot-inventory | Developers, brokers | Per-project quote; first free | Yes | "3D" plot map | No | Claims sanctioned-plan match | No (manual) | None found |
| Naavik Plotter | Plot-inventory | Developers | ~$25/mo (3rd-party) | Yes, on GMaps/OSM | Limited | No | No | Name only | None found |
| Layouts360 | CRM + inventory | Developers | Quote | Yes | No | No | No | No | None found |
| Mappingg | Discovery map | Buyers | Free | Yes | No | No | MahaRERA numbers | No | None found |
| 1acre.in | Land marketplace | Buyers/sellers | Listings | Yes, 19 layers (TG) | No | No | Partial (layers) | Unknown | Not found |
| Landeed | Title/records | Buyers, lenders | App + enterprise | Limited/UNVERIFIED | No | No | Deep (titles) | Strong (LandGPT, Terra) | ~$13–24M raised; 5M+ downloads (claim) |
| PropVR (Square Yards) | Immersive 3D | Developers | Per feature/project | Masterplans | Yes (Unreal) | Unit-level | No | Little | Inside a ₹2,086 Cr-revenue parent |
| PropViz (MagicBricks) | Immersive 3D | Developers | Project | Yes | Yes | Walkthroughs | No | Unknown | Majority-owned by Times group |
| 99acres / Housing | Portals | Buyers + advertisers | Ads/listings | Map search | Limited | No | No | Limited | 99acres ₹488 Cr FY26 rev |
| Land id | Parcel mapping | Agents, landowners | $7–67/mo + services | Yes (US parcels) | Terrain 3D | No | Yes (US county data) | "AI smart search" | ~45k users |
| Regrid/LandGlide/Acres | Parcel data | Pros, devs | $10/mo–$25k/yr | Yes | No | No | Yes (US) | Some | US only |
| Zillow | Portal | Buyers | Ads | Map search | SkyTour splats, 3D tours | No | Public records | AI floor plans | Public company |
| Higharc | Builder platform | US homebuilders | SaaS enterprise | Lot/site | Yes | **Yes** | No | Strong | $170M+ raised |
| Zonda/Anewgo | Site plans + options | US builders | SaaS | **Yes** | Partial | **Yes** | No | Some | Private |
| Maket.ai | AI home design | Homeowners, pros | **Credits** $20–100/mo | No | Renders | Floor plans | No | Core | Small |
| Snaptrude | Browser BIM | Architects | Seats | Site | Yes | Pro-grade | No | Yes | ~$21.8M raised |

---

## 5. White space: what nobody in India does well yet

1. **A plot buyer's "build on this plot" configurator.** In plotted ventures (very large in AP, Telangana, Karnataka and Tamil Nadu), the buyer gets a bare plot and a PDF. No Indian product lets them choose a plot on the live layout, see a bylaw-compliant buildable envelope (setbacks, FAR/FSI, height limits per HMDA, DTCP or BBMP rules), drop in a parametric 3D house (G+1 or G+2, Vastu orientation, number of bedrooms), and get an approximate construction cost and a sanction-drawing-ready plan. Higharc and Zonda prove the model in the US, but there it's builder-paid. In India the developer could pay for it as a conversion tool ("see your future home on plot 47"), and the plot buyer could pay credits for AI designs and variants. This is where Claude credits make sense: Claude reads the bylaws and a free-text brief, produces structured JSON parameters, and those feed a deterministic three.js/geometry engine. Claude should not be asked to generate the geometry itself.
2. **Linking a developer layout to the survey number, cadastral map and RERA record.** The interactive-map vendors stop at the developer's PDF. Landeed and 1acre stop at government records. A "verified layout" that overlays the developer's plots on the Bhunaksha, MeeBhoomi or resurvey parcel polygons, shows the RERA ID and approval number, and flags mismatches would be valuable to buyers and banks. RERA disclosure is under 25% in Karnataka and Telangana (IIHS), which shows the information gap. Caveat: legal-grade accuracy isn't possible from the public maps. Dishaank and Bhuvan both disclaim legal use. The product has to be framed as "indicative plus documents," not a guarantee.
3. **Truly self-serve AI conversion of layout PDF to georeferenced map.** Competitors either make developers draw polygons (MapBhoomi) or do the conversion manually (Plotex). A vision-model pipeline could extract plot numbers, dimensions and polygons, then snap them to a drone orthomosaic or satellite base with 3–4 user-placed control points. That would cut onboarding from days to minutes and is a real wedge into the crowded B2B segment. Expect 80–95% automated accuracy plus a human-in-the-loop editor. I have not tested this; it's an estimate.
4. **Cheap 3D of the actual site.** Use Gaussian splats from a ₹ few-thousand drone flight, the approach behind Zillow's SkyTour, instead of lakh-rupee Unreal builds. Nobody in India sells this as self-serve.
5. **Channel-partner and broker tooling around the map**: per-broker share links, attribution, plot holds with expiry, and WhatsApp-native flows. Layouts360 touches this. It's mostly done badly, and Indian plotted sales run heavily through brokers.

**What's not white space:** another generic map studio with colour-coded plots (more than 10 vendors already), an immersive Unreal experience centre (studios plus PropVR and PropViz), and a listings portal (99acres, MagicBricks, Housing, Square Yards, NoBroker).

---

## 6. Things that would not work, or are overstated

- **Consumer credit purchases alone won't fund the business.** Land id, the global leader in consumer and pro parcel mapping, has about 45k users. Maket's credit tiers are small. Indian consumers pay little for software. Credits work as an add-on (AI house designs, bylaw reports, cost estimates) on top of developer-paid B2B revenue, not as the main revenue line.
- **Claude can't produce 3D on its own.** The 3D configurator needs a real geometry and rules engine (three.js, IFC or glTF, a constraint solver). Claude is good at turning briefs into parameters, interpreting bylaws, summarising documents (EC, pahani, RERA) and extracting data from layout PDFs. All outputs need validation. Claude's per-token cost has to fit inside credit pricing.
- **"3D" claims in Indian vendor marketing** usually mean an extruded 2.5D plot map or a tilted Mapbox view, not modelled buildings.
- **Google 3D Tiles are not a safe dependency for Indian plotted sites.** Coverage is limited to major cities and India coverage is unconfirmed. Most ventures sit on the urban periphery, where there is no photogrammetry.
- **Depending on government portals is fragile.** Bhu Bharati replaced Dharani in April 2025 and features broke during the transition. Scraping portals carries terms-of-service and legal risk, and data quality varies by state. Landeed's whole business is managing that risk.
