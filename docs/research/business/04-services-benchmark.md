# 04: Services benchmark and improvement specs

**Status:** research draft, 27 Nov 2026. Track: how each of the six maply services is done today (India and global), what clients look for, where our mock falls short, and a prioritised list of improvements.

**Method:** 25 web searches. Most direct page fetches were blocked by the session network (aurumproptech.in, roxyapi.com), so many facts rest on search-result summaries. **UNVERIFIED** marks vendor claims, single-source figures and anything I could not open myself. I also read the current code in `apps/web` (`lib/vastu.ts`, `lib/services.ts`, `lib/scene/*`, `components/{map,onepager,studio}`, `LayoutSvg.tsx`) and the brief `docs/product/broker-studio-v1.md`.

**Credit convention:** 1 credit ≈ ₹1, as in `lib/services.ts`. "Price impact" means the suggested change to the service's credit price, or a new add-on SKU. Effort: **S** ≤ 3 dev-days, **M** 1–2 weeks, **L** 3+ weeks.

---

## 0. Summary

1. **The bar for "looks polished" is low. The bar for "trustworthy" is rising.** Brokers today forward the developer's brochure PDF, a layout JPEG and a Maps pin. Regulators now police what that material says. MahaRERA requires the project registration number, a QR code and the Authority's website on every ad, including WhatsApp and social media, in a font at least as large as the contact details (April 2025 circular), with fines up to ₹50,000 ([Free Press Journal](https://www.freepressjournal.in/mumbai/maharera-mandates-prominent-display-of-regulatory-details-in-real-estate-ads); [The Realty Today](https://therealtytoday.com/news/regulatory/maharera-makes-qr-code-registration-number-mandatory-in-ads-50000-penalty-for-violations/)). TNRERA, UP-RERA and WBRERA have similar circulars ([Housing.com UP-RERA](https://housing.com/news/up-rera-issues-project-advertisement-guidelines); [WBRERA PDF](https://www.livelaw.in/pdf_upload/wbrera-notification-regarding-advartisementcrdownload-532985.pdf); [TNRERA](https://community.verified.realestate/article/tnrera-puts-a-price-on-non-compliant-property-ads-new-circular-introduces-penalties-up-to-%E2%82%B95-lakh/)). **A "compliant by construction" output is a selling point, not just a cost.**
2. **Convincing beats pretty.** In global benchmarks the engagement lift comes from *interactive floor plans and 3D tours* rather than nicer stills. Zillow claims Showcase listings get +79% views, +76% saves and +91% shares versus comparable listings ([Zillow Group](https://www.zillowgroup.com/news/zillow-showcase-brings-listings-to-life), UNVERIFIED vendor stat). Its interactive floor plans earlier claimed +49% to +79% saves ([zillow.com/3d-home/floor-plans](https://www.zillow.com/3d-home/floor-plans/), UNVERIFIED).
3. **The share link is the product.** Indian clients consume material inside WhatsApp ([chakrahq](https://chakrahq.com/article/whatsapp-for-real-estate-brokers); [Brongo on WhatsApp](https://www.whatsapp.com/stories/business/India/brongo?lang=en)). Tools that tell the broker *"your client opened plot 47's page, spent 2 minutes on the 3D"* already exist (Privyr, Squarefoot Hub; [Privyr](https://www.privyr.com/blog/interest-tracking-real-estate-tips/), UNVERIFIED). We should make every output a tracked link page with an image or PDF attached, not only a file.
4. **Our biggest content gaps:**
   - The Vastu sheet is too thin to be credible: 4-way facing, one score, no padas, shape, slope or corners.
   - Location distances are straight-line only; the code labels them `sheet.straight`.
   - 3D has no video, no time-of-day and no share link.

---

## 1. Layout presentation

### How it's done today
- **Brokers** forward the developer's layout JPEG/PDF, which is often WhatsApp-compressed, or a screenshot with a circle drawn on it. Some use Canva. Canva has generic real-estate flyer and brochure templates but no plot-layout or site-plan template, so the broker pastes the JPEG in ([Canva real-estate collection](https://www.canva.com/templates/s/real-estate/); [DesignWiz plot flyers](https://designwiz.com/flyer/templates/plots)).
- **Developers (India)** use interactive layout SaaS:
  - MapBhoomi: upload plan, draw units, colour by status, share a live map; WhatsApp OTP lead gate.
  - Plotex: PDF to "3D" plan with status and a WhatsApp/QR link; its terms say the conversion is done manually ([plotex.in/pricing](https://plotex.in/pricing)).
  - Naavik Plotter, Khurana Web Services (Google Maps overlays with a share link or QR, [Lokmat Times](https://www.lokmattimes.com/business/a-company-named-khurana-web-services-is-creating-interactive-google-maps-for-real-estate-developers-but-how/)), and about 10 clones (see `docs/research/raw/competitors_report.md`).
- **Global best-in-class (US builders):**
  - Anewgo: click a homesite to see status, premium, acreage and *which plans fit this lot*; start from a lot or from a plan; excluded lots greyed out; filter by size, premium and completion date; hotspots for amenities and construction photos ([Anewgo features PDF](https://anewgo.com/wp-content/uploads/2022/01/Interactive-Site-Plans-FULL-FEATURES.pdf)).
  - Zonda Interactive Site Map Bundle: one source of lot status synced to the website, Google Maps, listing portals *and print* ([Zonda](https://zondahome.com/digital-solutions/interactive-site-map-bundle)).
  - Higharc Showroom: lot-specific, "always in-sync" collateral with lot premiums ([Higharc](https://higharc.com/product/showroom)).

### What clients look for
- Where *my* plot is relative to the entrance gate, park and clubhouse.
- Exact dimensions, and the width of the road in front.
- Corner or not, and the facing.
- Which neighbouring plots are already sold. Buyers read sold plots as social proof; they also show who the neighbours will be.
- The approved layout reference (DTCP/HMDA/BDA LP number).
- In plotted ventures they also ask: how far is the plot from the main road, the HT line, the nala or the burial ground? Brochures never show this.

### Our current state and gaps
`LayoutSvg` redraws from mock geometry with status colours, a branded title, an N arrow and a highlighted unit. Gaps:
- no real ingestion pipeline yet (brief §3.2);
- no "plot-to-landmark" walking path inside the layout;
- no neighbour-status privacy option: the broker may not want to show sold or blocked status;
- no lot-fit "which house templates fit" link to service #4;
- facing is limited to N/E/S/W, but many Indian layouts are tilted (NE-, SW-facing plots);
- no interactive share link, only PNG and print.

### Prioritised improvements
| # | Improvement | Spec | Data | Effort | Price impact |
|---|---|---|---|---|---|
| L1 | **True-bearing north and tilted facing** | The confirm step asks the broker to align the north arrow; we store `northDeg` (0–359). Facing becomes 8-way plus degrees ("ENE, 72°"). Every downstream service (Vastu, 3D sun, map) reads it | North arrow from the layout, plus an optional satellite match of road geometry | S | None. This is a correctness fix |
| L2 | **Interactive unit link page** | `maply.link/u/<id>`: pinch-zoom layout with the unit pulsing, tap other *available* plots (if the broker allows), sticky "Call / WhatsApp broker" bar. Status toggle: show all / available only / hide status | Layout geometry, broker profile | M | Included in L (20) |
| L3 | **Gate-to-plot path and landmark distances inside the layout** | Dashed route from the main gate along internal roads, with labels like "180 m from main gate · 60 m to park". Computed on the road graph extracted from the layout | Internal road centre-lines | M | +5 credits, or included |
| L4 | **"Fits on this plot" chips** | Next to the plot: "Fits G+1 3BHK (1,850 sft) under HMDA setbacks", linking to the 3D service. This is the Anewgo "plans that fit this lot" pattern | Setback table per authority (one state first) | M | Drives upsell to #4 |
| L5 | **Multi-unit shortlist sheet** | Broker ticks 3–5 plots and gets one layout with A/B/C markers and a comparison table (size, facing, road, corner, price). This matches how brokers show 20–30 units | Unit table | S | 30 credits per shortlist |
| L6 | **Approval badge and source stamp** | "Redrawn from developer layout v2 (LP No. …), dated …; dimensions as per developer". Unconfirmed values are shown in grey with "?" | Project library versioning | S | None (trust) |

---

## 2. Facing and Vastu sheet

### How it's done today
- **Brokers say it verbally:** "east-facing, corner, Vastu-perfect." Buyers then hire a consultant or ask a relative.
- **Demand is real, though the figures vary a lot.** Housing.com: 93% seek Vastu-compliant homes. 99acres: 62% prefer them and 44% will pay more. JLL Homes: about 55% consider it important ([Business Standard](https://business-standard.com/article/companies/93-of-home-buyers-seek-vastu-compliant-homes-115120700351_1.html); [Punekar News](https://punekarnews.in/vastu-shastra-boosts-sales-in-real-estate-with-62-of-buyers-preferring-vastu-compliant-homes); [JLL Homes](https://www.jllhomes.co.in/blogs/beyond-bricks-mortar-the-vaastu-factors-in-indian-homebuying)). All are UNVERIFIED methodology.
- **The facing premium is weaker than the preference.** One survey puts it at 3–5% for E/N facing; higher 8–15% claims lack transaction data ([RealtyHunting](https://realtyhunting.com/east-facing-house-vastu/); [Mohali Aerotropolis](https://www.mohaliaerotropolis.com/pa/article/north-facing-vs-south-facing-aerotropolis-plots-whether-orientation-affects-price-and-what-buyers-actually-prefer-in-punjab)), UNVERIFIED.
- **What a credible consultant report contains** (composite from several sources; most are blogs, UNVERIFIED):
  1. **Compass method.** Physical compass with magnetic declination correction, versus GPS or satellite screening. Buyers are advised to ask which was used ([Aurum PropTech, via search](https://www.aurumproptech.in/pulse/blog/vastu-report-format-in-india-what-a-vastu-audit-covers)).
  2. **Centre (Brahmasthan) and 16 zones** of 22.5°, each tied to an element and a life aspect ([Landeed Telangana Vaastu Report](https://web.landeed.com/products/telangana/vastu-report)).
  3. **32 entrance padas** of 11.25° around the centre, as in the MahaVastu school. Schools disagree on which padas are auspicious ([Dynamite News](https://www.dynamitenews.com/vastu-tips/vastu-tips-which-of-the-32-entrance-zones-is-most-auspicious-for-your-home); [sohemvastu](https://sohemvastu.blogspot.com/2026/05/16-directions-32-entrances-and-45.html)).
  4. **Plot shape:**
     - square or rectangle preferred;
     - *Gaumukhi* (cow-faced) suits homes and *Shermukhi* (lion-faced) suits commerce, though sources disagree on which end is wider;
     - cut corners, especially NE, are flagged;
     - extended corners are acceptable only in the NE ([Housing.com](https://housing.com/news/vastu-tips-for-gaumukhi-and-shermukhi-plots); [Square Yards](https://www.squareyards.com/blog/gaumukhi-and-shermukhi-plots-vastuart); [NoBroker irregular plots](https://www.nobroker.in/blog/irregular-plot-vastu/)).
  5. **Slope:** land should fall towards N/E ([Housing.com plots](https://housing.com/news/vastu-shastra-for-buying-land-plot)).
  6. **Surroundings:** T-junction or "veedhi shoola" road hitting the plot, temples, tall buildings, water bodies.
  7. **Room placement** for the planned house: kitchen SE, master bed SW, pooja NE, toilets avoiding NE and the centre.
  8. **Doshas and remedies**, usually non-structural.
  9. A **score or grade** in productised reports (Landeed and RoxyAPI-style reports score the main door, [roxyapi](https://roxyapi.com/docs/tutorials/vastu-property-report), UNVERIFIED).
- **How the broker and buyer use it:**
  - The broker uses it as a *conversation opener* and an *objection pre-empt*, e.g. "it's south-facing but the door can go in pada S3/S4…".
  - The buyer forwards it to family elders or their own consultant.
  - Sources consistently say Vastu must never override title or approvals ([Housing.com](https://housing.com/news/vastu-tips-for-gaumukhi-and-shermukhi-plots)).

### Our current state and gaps
`lib/vastu.ts` gives 4-way facing, corner detection, the flat main-door direction, a 16-zone table that is **defined but not drawn against the actual plot or floor plan**, and a hard-coded score (E 88, N 86, W 72, S 66, ±corner). The gaps:
- No padas, shape, cut/extended corners, slope or road-hit check.
- No room-zone overlay on the flat floor plan.
- A single score number penalises S/W plots by default. That **harms the broker's ability to sell half the inventory**, and it is the least defensible element. Because the score is computed, not opinion, it may also count as a misleading claim.
- No "measured vs. derived from layout" provenance.

### Prioritised improvements
| # | Improvement | Spec | Data | Effort | Price impact |
|---|---|---|---|---|---|
| V1 | **Replace the score with a checklist and highlights** | Use 8–10 deterministic checks, each shown as Favourable / Neutral / Needs attention, with a one-line remedy for every "attention" item. The headline is a *positive framing* per facing ("South-facing: main door in S3–S4 padas; heavy SW construction"). Keep a score only as opt-in | Existing geometry | S | Keep 5 |
| V2 | **16-zone overlay drawn on the actual unit** | Grid the plot or floor-plan polygon from its true centroid using `northDeg` (L1), shade the 16 sectors, and label the rooms in each zone. For flats, flag "kitchen in SE ✓, toilet in NE ✗" | Floor-plan room polygons, `northDeg` | M | Raise to 10–15 credits as "Vastu Plus" |
| V3 | **32-pada entrance strip** | Show each road-side edge split into 8 padas with suggested gate and door positions, keeping the school-neutral default (e.g. N3–N4, E3–E4, S3–S4, W3–W4) and labelling the school used. For flats, mark which pada the actual door falls in | Edge geometry | S | Included in V2 |
| V4 | **Shape and corner checks** | Detect cut or extended corners from the polygon (corner angle ≠ 90° ± 3°, or an area deficit in a corner quadrant). Classify Gaumukhi/Shermukhi using the front/rear width ratio from the road side | Plot polygon | S | Included |
| V5 | **Surroundings flags (plots)** | Road-hit (T-junction facing the plot) from the layout road graph. Optional broker-entered slope direction and nearby temple/water | Layout road graph, broker input | M | Included |
| V6 | **Provenance and disclaimer block** | "North taken from the developer layout, not a site compass reading. Cultural guidance, not engineering or legal advice. Confirm title and approvals first." Add a CTA: "Get a site compass reading", a lead-out to partner consultants later (possible referral revenue, but avoid broker success fees) | — | S | None |
| V7 | **Telugu/Hindi/Kannada/Tamil text** | Vastu text is the most forwarded to elders, so localise it first (the i18n dict already exists) | Translations | S | None |

---

## 3. Location map

### How it's done today
- **Brochures** have a "Location advantages" page: a stylised schematic with drive times ("35 minutes drive from IGI Airport", "Domestic Airport – 25 minutes"), metro proximity, and a lot of *upcoming* infrastructure ("proposed metro station", "upcoming DP road") ([Signature Global](https://sites.google.com/view/signatureglobal-superbia/location); [Godrej BKC](https://www.godrejproperties.com/old/images/godrejbkc/Godrej_BKC_Brochure.pdf); [Adani 9 PBR](https://www.adanirealty.com/-/media/project/realty/brochure/mumbai/9-pbr-borchure_final.ashx); [Lodha Dombivli](https://www.lodhagroup.com/projects/residential-property-in-dombivli/lodha-villa-premium/location); [Sobha Nesara](https://www.sobha.com/blog/why-location-matters-connectivity-advantage-sobha-nesara/)). Several "upcoming" claims are now out of date (e.g. Adani's airport "tentatively 2025").
- **Brokers** send a Google Maps pin, sometimes a Google My Maps custom map.
- **Global practice** has moved from radius to **drive-time isochrones and commute search**. Homes.com via TravelTime lets users search by commute "rush hour / no traffic" ([TravelTime case study](https://traveltime.com/case-study/realtor-commute-search-traveltime)). Vendors stress that a 10 km radius and a 10-minute isochrone rarely match, and that departure time matters ([MapAtlas](https://mapatlas.eu/blog/what-is-an-isochrone); [Mapbox](https://www.mapbox.com/blog/using-isochrones-to-understand-reachability-in-web-and-mobile-applications)), UNVERIFIED.

### What clients look for
- Commute time to *their* office (Financial District, Hitec City, etc.).
- The school their kids will attend.
- Nearest multi-speciality hospital.
- Airport and ORR exit.
- **What is coming:** metro, RRR, an IT park.
- Whether the brochure's "10 mins to airport" is honest. Buyers are cynical about drive times.

### Our current state and gaps
`LocationMapView` uses MapLibre with OSM/Esri tiles, curated POIs, straight lines from project to POI, and km distances explicitly labelled straight-line. Gaps:
- no drive time;
- no peak vs off-peak;
- no "my office" custom point;
- no upcoming-infrastructure layer with status and source;
- no isochrone;
- no short video;
- the POI list is curated by hand.

### Prioritised improvements
| # | Improvement | Spec | Data | Effort | Price impact |
|---|---|---|---|---|---|
| M1 | **Road distance and drive time (off-peak and peak)** | Per POI: "14.2 km · 22 min (8 am: ~35 min)". Cache per project, since a route matrix for 15 POIs costs one call per project, not per broker. Keep the straight-line km in small type | Ola Maps Distance Matrix, about ₹0.2 per pair after 100k free ([Ola pricing](https://maps.olakrutrim.com/pricing)), or Google Routes India (70k free elements, then about $1.50 per 1k Essentials, [Google India pricing](https://developers.google.com/maps/billing-and-pricing/pricing-india)) | S | Keep 10. The cost is pennies per project |
| M2 | **"Add your client's places"** | Broker types the client's office or school, and it is added as a pin with drive time. That makes a personal map *for this client* | Geocoding plus matrix | S | +5 credits per custom set |
| M3 | **Upcoming infrastructure layer** | Curated per city: metro lines (operational / under construction / proposed), RRR, IT parks, with a **status chip and source link and date** on each. Never shown as operational unless it is | City-level curation (HMDA, HMRL, NHAI notices) | M | Raises perceived value. Keep 10, or 15 "Pro" |
| M4 | **Isochrone rings** | 10/20/30-min drive polygons around the project instead of straight lines | OSRM/Valhalla self-hosted, or a vendor isochrone | M | Included in Pro |
| M5 | **Brochure-style schematic export** | Besides the real map, a clean vertical "metro-line" style list (project at top, POIs with minutes), sized 1080×1350 for WhatsApp | Same data | S | Included |
| M6 | **8–12 s map fly-in MP4** | Satellite zoom from the city to the project, POIs popping in with minutes, broker card at the end | MapLibre frame capture, server render | M | +10 credits ("Map reel") |

---

## 4. 3D plot scene (concept house)

### How it's done today
- **India plotted ventures:** brochures show 1–2 generic villa renders, if any. Developers like Godrej advertise "design your home" plots (30×40 to 40×60 options) but rarely offer per-plot house visuals ([Godrej Verdania blog](https://www.godrejproperties.com/blog/why-families-choose-godrej-verdania-estate-as-their-dream-plot); [Housiey Godrej plots](https://housiey.com/projects/godrej-plots)). Buyers commission a local architect later (₹15–50k for plans, UNVERIFIED).
- **Global best in class:**
  - Higharc Showroom: plans, elevations, palettes and options picked on a web 3D configurator with 360° views, lot premiums and pricing in sync ([Higharc](https://higharc.com/product/showroom); [help: Showroom overview](https://intercom.help/higharc-ee9866fba7c9/en/articles/17313589-showroom-overview)).
  - Zillow SkyTour: drone imagery turned into a **Gaussian-splat exterior 3D** you fly around in the browser, showing the lot and the neighbourhood ([Zillow](https://www.zillowgroup.com/news/take-home-listings-to-new-heights-with-skytour); [Zillow tech](https://www.zillow.com/news/how-structured-drone-capture-powers-immersive-3d-skytour)).
  - Shadowmap: date/time slider for sun and shadow on real 3D surroundings, sold to real estate ([Shadowmap](https://shadowmap.org/real-estate)).
  - Sketchfab-based configurators run on any device in the browser ([Sketchfab](https://sketchfab.com/blogs/enterprise/real-estate-3d)).

### What makes 3D convincing on a phone
- **A guided camera path**, rather than free orbit: gate, then front elevation, then a top-down showing the plot boundary, then the neighbours.
- **Real context:** the actual road width, neighbouring plots (empty or built), compass.
- **Sun at the right angle for that facing.** "Morning sun on your front porch" is the emotional proof of "east-facing".
- **Before/after:** empty plot ↔ house.
- **Numbers on screen:** built-up area, setbacks, floors, a rough construction cost.
- **One tap to share,** with no app.
- *Not* photorealism. Stylised but honest beats fake-real, and the RERA s.12 exposure from misleading models makes honesty safer (`broker-studio-v1.md` §3.4).

### Our current state and gaps
`SceneCanvas` (r3f): 3 house templates plus an empty plot, a material presets panel, about 35 library objects, camera presets iso/top/front/orbit, shadows, and PNG export only. Gaps:
- no video;
- no time-of-day or sun from the real north and latitude;
- no share/embed link;
- no setback or bylaw envelope shown;
- no cost estimate;
- no neighbour context beyond the plot;
- no before/after;
- no dimensions overlay.

### Prioritised improvements
| # | Improvement | Spec | Data | Effort | Price impact |
|---|---|---|---|---|---|
| D1 | **Auto camera-path MP4 (15 s, 9:16 and 1:1)** | Scripted path: aerial establish, then a drift to the gate, then the front elevation, then a top-down with dimensions, then an end card (broker name, phone, RERA nos., "Artist's impression"). Rendered server-side headless (or client-side with MediaRecorder at 720p, ≤ 4 MB) | Scene doc | M | **Core of the 50 credits.** Add a 1080p variant for +10 |
| D2 | **Real sun and time-of-day slider** | Sun position from project lat/lng, `northDeg` and date (SunCalc). Presets: "7 am", "noon", "5 pm", "dusk with lights on". Show the facing claim visually | Lat/lng, `northDeg` | S | Included |
| D3 | **Setback envelope and compliance strip** | Translucent buildable envelope from the authority's setback table by plot size and road width. The house must fit, otherwise a warning is shown. Strip text: "Setbacks F 3 m / R 1.5 m / S 1 m · FAR used 1.6 of 2.0 · G+1" | Setback/FAR table per authority (start with HMDA/DTCP-TS) | M | Justifies 50 |
| D4 | **Interactive share link (lightweight viewer)** | Same r3f scene, Draco-compressed GLB ≤ 3 MB, guided "next view" buttons instead of free orbit, and an AR Quick Look/Scene Viewer button on supported phones | GLB export | M | Included |
| D5 | **Before/after slider and neighbour context** | Empty plot ↔ house wipe. Neighbouring plots from the layout drawn as empty land or massing boxes (sold = generic G+1 massing) | Layout geometry | S | Included |
| D6 | **Rough construction cost band** | "₹X–Y lakh at ₹1,900–2,400/sft (Hyderabad, standard spec), indicative" from built-up area | City cost table, updated quarterly | S | +5 or included. High conversion value |
| D7 | **Brief-to-house parameters** | Broker types "3BHK east-facing duplex with car parking". Claude maps the brief to template parameters (already sketched in `lib/scene/ai.ts`). Vastu-aware room placement uses V2 | Template parameter schema | M | Included |
| D8 | **More templates (8–10), Indian elevations** | Contemporary flat-roof G+1, sloped-roof Kerala/Konkan, duplex with a balcony over the porch, G+2 rental (ground parking + 2 units), and a compact 30×40 plan. These cover most plot sizes in AP/TS/KA | Design work | L | None |

---

## 5. 3D flat interior

### How it's done today
- **Developers** show one show-flat or 3D renders per BHK type in the brochure. Brokers forward those regardless of the client's actual unit and floor.
- **Interior firms** (HomeLane SpaceCraft, Livspace with YoFloor-derived tools) give a *free* first 3D design and costing from the floor plan, as a lead magnet for ₹5–15 lakh fit-outs ([HomeLane](https://www.homelane.com/design-ideas/buying-guides/how-spacecraft-virtual-design-works/); [Entrepreneur on Livspace/YoFloor](https://www.entrepreneur.com/en-in/technology/with-yofloor-acquisition-livspace-aims-to-bring-3d/250549)). Brokers could partner with them rather than compete.
- **DIY tools:**
  - Planner 5D: photo of a floor plan to 3D on mobile, but scaling often needs a manual fix.
  - Coohom: claims unlimited 8K renders and video on paid tiers.
  - Homestyler: broad library, with mobile behind web ([unite.ai review](https://www.unite.ai/?p=351515); [Coohom comparison](https://www.coohom.com/article/floor-plan-creator-vs-planner-5d)), UNVERIFIED vendor claims.
- **Capture:** Matterport via Propstack in India; ₹5,000–20,000 per tour from metro providers ([Matterport/Propstack](https://matterport.com/en-gb/updates/matterport-announces-collaboration-leading-technology-and-data-company-propstack); [Housing.com](https://housing.com/news/how-to-create-virtual-tour-for-property-listing/)), UNVERIFIED. This only applies to built flats.
- **AI virtual staging** is now regulated abroad. California AB 723 (from 1 Jan 2026) requires disclosure of digitally altered listing photos and access to the originals. MLSs such as ARMLS require an on-image "Digitally Altered" mark ([StagePro on AB 723](https://www.stageproai.com/blog/california-ab-723-virtual-staging-disclosure-what-agents-must-know); [AZ Big Media](https://azbigmedia.com/real-estate/inside-armlss-disclosure-rules-how-arizona-agents-are-staging-listings-with-ai-in-2026/)), UNVERIFIED secondary sources. This is a good template for our labels.

### What clients look for
- "Will my king bed and wardrobe fit in the second bedroom?"
- "Where does the TV go?"
- "How does the living room look from the balcony?"
- "How much light?"
- "Where is the pooja space?"

They want *their* unit (floor and facing), not the show flat.

### Our current state and gaps
- Three interior templates (modern, warm, bare) and a room-object library (bed, wardrobe, pooja unit, dining, etc.), with a dollhouse view.
- The brief planned an image-model "interior concepts" service. The code has a parametric interior instead, which is good for honesty.

Gaps:
- no eye-level walk-through;
- no view out of the window by floor;
- no measured fit check;
- no daylight by facing;
- no style-render "beauty shot";
- no video.

### Prioritised improvements
| # | Improvement | Spec | Data | Effort | Price impact |
|---|---|---|---|---|---|
| I1 | **Eye-level room tour (tap-to-move hotspots)** | Matterport-style dots per room at 1.6 m eye height. Tap to glide; 8–10 s auto tour video. Follows the Zillow interactive-floor-plan pattern: a mini-plan with "you are here" ([Zillow floor plans](https://www.zillow.com/3d-home/floor-plans/)) | Room polygons, door positions | M | Core of 40 |
| I2 | **Furniture fit check with real sizes** | Drag a "King bed 6×6.5 ft" and get green/red clearance (≥ 0.6 m walkway). Dimension lines on every wall | Library sizes (already in `library.ts`) | S | Included |
| I3 | **Daylight by facing and floor** | Sun through the actual window wall for the unit's facing; a "morning / evening" toggle | `northDeg`, window positions | S | Included |
| I4 | **AI "beauty render" from the parametric scene** | Use the 3D render as structure (depth/edge control) for an image model to produce 2–3 photoreal stills that stay **geometrically consistent** with the honest 3D. This solves the "same room across 4 shots" problem noted in the brief. Each still is watermarked "AI-styled artist's impression" | Image vendor | M | +15 credits per set of 3 (cost-plus) |
| I5 | **Window view by floor** | A backdrop placeholder from a drone or satellite view at the floor's height, or a simple sky/skyline by floor band | Optional drone stills | M | Later |
| I6 | **Interior-partner handoff** | "Get a free detailed design" button that passes the floor plan to a partner (HomeLane/Livspace/local). This must be a *client* lead, not a broker success fee (brief §3.5) | Partnership | S | Possible B2B revenue |

---

## 6. Unit one-pager

### How it's done today
- **Developer brochures** are 20–40-page PDFs (5–30 MB) that are hard to read on WhatsApp. Brokers crop pages into images.
- **Global flyer best practice** ([Highnote](https://highnote.io/real-estate-flyers-guide-for-agents/); [aihomedesign](https://aihomedesign.com/blog/real-estate-marketing/real-estate-flyer/); [RISMedia](https://rismedia.com/2020/04/02/ultimate-guide-real-estate-flyers/); [Zillow flyer templates](https://www.zillow.com/agents/real-estate-listing-flyer-templates)):
  - one message, one hero image, one call to action;
  - a benefit headline, not the address;
  - scannable bullets with icons;
  - agent headshot and contact;
  - a QR to a *mobile* page (tour or full details);
  - test the QR on two phones;
  - **a separate tracked QR or short link per placement**;
  - dynamic QR that can switch to "Sold" later ([the-qrcode-generator](https://www.the-qrcode-generator.com/?p=866)).
- **India compliance:**
  - s.11(2) (promoter ads must show the Authority website and registration number);
  - the MahaRERA QR orders (Aug 2023, Apr 2025) covering WhatsApp and social media, with font-size parity ([Housing.com](https://housing.com/news/qr-code-display-in-all-maharera-registered-projects-mandatory-from-aug-1-2023); [Taxguru](https://taxguru.in/corporate-law/matter-non-display-quick-response-qr-code-promotions-advertisement-real-estate-projects-registered-maharera.html));
  - a MahaRERA fine for a *blurred* QR in a newspaper ad ([LiveLaw](https://www.livelaw.in/amp/consumer-cases/maharera-fines-promoter-for-publishing-newspaper-ad-without-clear-rera-registration-and-qr-code-518299));
  - TNRERA requires the registration number plus the Form-C QR;
  - TG RERA has warned promoters, agents *and* advertising platforms ([Deccan Chronicle](https://deccanchronicle.com/southern-states/telangana/telangana-developers-violate-rera-rules-on-promotions-1881919));
  - s.12 compensation for false advertisement applies to brochures and model flats ([Khurana & Khurana](https://www.khuranaandkhurana.com/when-the-brochure-lies-rera-complaints-over-brochure-to-site-mismatch); [Taxclue](https://taxclue.in/blog/section-12-rera-act-2016-false-advertisement-or-prospectus/)).
  - Whether an "artist's impression" label shields anyone is legally untested (same sources). Labels reduce risk but do not remove it.

### What clients look for
- Price and price per sq ft or sq yd.
- Size, facing, road and corner.
- Approval and RERA.
- One good visual.
- "How far is it really."
- Who to call.

The family forwards it, so it must be legible as a WhatsApp image without zooming.

### Our current state and gaps
`Sheet.tsx` is a good start:
- A4 with broker header, title, layout zoom or floor plan + tower, a facts table, price/status, compass rose and Vastu score, 5 nearest POIs (straight-line), project RERA + verify site, agent RERA no., a QR mock, and the `disc.ai` disclaimer;
- print-to-PDF and WhatsApp share.

Gaps:
- **A4 is the wrong primary format for WhatsApp.** We need a 1080×1350 portrait image and a 1080×1920 story.
- The QR is a mock and the project-QR rule is not met. Maharashtra/Tamil Nadu need the *Authority's* project QR, not ours.
- No font-size parity check.
- No per-client personalisation ("Prepared for Mr. Rao").
- No tracked link.
- No Telugu/Hindi output (an open question in the brief).
- No price validity date.
- No "unregistered project" block.

### Prioritised improvements
| # | Improvement | Spec | Data | Effort | Price impact |
|---|---|---|---|---|---|
| O1 | **Three formats from one template** | (a) WhatsApp card 1080×1350 JPEG ≤ 400 KB with the hero visual, 5 facts, price, broker strip and RERA strip; (b) story/status 1080×1920; (c) A4 PDF ≤ 1.5 MB. One credit purchase gives all three | Same data | M | Keep 10 |
| O2 | **Compliance engine ("RERA strip")** | Auto-renders the project RERA no., Authority website, **the Authority's official project QR where the state mandates it** (MahaRERA, TNRERA Form-C), the agent RERA no., and "Artist's impression" on every AI/3D tile. Enforces font size ≥ the broker phone font. Blocks export if the project RERA no. is missing (with an "exempt project" override plus a reason) | State rule table, project library field for the QR URL | M | None. Make it the trust pitch |
| O3 | **Tracked smart link plus our own QR** | Second QR: "Scan for 3D, map and layout", pointing to the unit link page (X1) with a per-client token. Never replaces the Authority QR | Link service | S | Included |
| O4 | **Per-client personalisation** | "Prepared for <client> · <date> · Price valid till <date>". Optional comparison footer with 2 alternative units | Client name (stored for the broker only) | S | Included |
| O5 | **Regional language toggle** | Telugu/Hindi/Kannada/Tamil for all labels plus Vastu text; numbers in Indian format (lakh/crore) | i18n | S–M | +0 (adoption driver) |
| O6 | **Price per unit and charges disclosure** | Show ₹/sq yd or ₹/sft plus "excl. registration, GST, development charges" when known. This avoids s.12-type misleading-price complaints | Broker input | S | None |

---

## 7. Cross-cutting improvements

### X1. Unit link page with view tracking (highest leverage)
- **What:** `maply.link/<broker>/<unit>?c=<client-token>`. A mobile web page that bundles every output for the unit: one-pager card, interactive layout, map with drive times, 3D viewer or video, Vastu sheet. It has a sticky "WhatsApp / Call <broker>" bar and the RERA strip in the footer.
- **Tracking:** the broker gets a WhatsApp/push alert when the client opens the page, with a per-section dwell summary ("Opened 3×, 2 m 10 s on 3D, viewed Vastu"). This mirrors Privyr and Squarefoot Hub ([Privyr](https://www.privyr.com/blog/interest-tracking-real-estate-tips/); [Squarefoot Hub](https://apps.apple.com/us/app/-/id6754443383)), UNVERIFIED.
- **Link preview:** OG card 1200×630, JPEG under 300 KB. WhatsApp's documentation says < 600 KB and ≥ 300 px wide, while community reports say about 300 KB ([Meta link previews](https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/); [Flarum thread](https://discuss.flarum.org/d/39207-whatsapp-embed)). Previews are best-effort, so always send the image too.
- **Privacy:** client name and phone visible only to the broker; DPDP-compliant notice on the page; no OTP gate by default. MapBhoomi's OTP gate reportedly loses more than 60% of visitors (`raw/mapbhoomi_report.md`).
- **Effort / price:** M; free with any paid output. It drives retention.

### X2. Share-format matrix (send the right thing)
| Format | Best for | Spec |
|---|---|---|
| WhatsApp image card | First touch; family forwarding | 1080×1350 JPEG ≤ 400 KB, legible at 50% zoom |
| Short MP4 (8–15 s) | Status/Reels; "wow" moment for 3D and map | 720p H.264 ≤ 4 MB, burnt-in captions and broker end card, 9:16 and 1:1 |
| Link page (X1) | Serious prospects; tracking | See X1 |
| A4 PDF | Office visits, print, NRI clients, email | ≤ 1.5 MB, vector text |

- **Evidence on video:** the "403% more inquiries with video (NAR)" stat is widely repeated but traces to no NAR study, so we should not use it in marketing ([fact-check via search](https://resimpli.com/blog/real-estate-video-statistics/)). Vendors say brochures and video sent on WhatsApp are opened far more than email attachments ([go4whatsup](https://www.go4whatsup.com/blog/how-realtors-can-convert-more-leads-using-whatsapp-automation/)), UNVERIFIED.
- **Validation:** measure it ourselves in the pilot with X1 tracking. Measure image vs video vs link click-through for each broker.

### X3. "Unit reel" bundle
- **What:** one button renders a 20–25 s vertical video built from the other outputs: layout zoom to the unit, facing/sun shot, map fly-in with drive times, 3D camera path, then the price and broker end card with the RERA strip.
- **Audio:** stock music, plus optional Telugu/Hindi captions.
- **Effort / price:** L; 60–80 credits, or a bundle discount if the components were already bought.

### X4. Branding kit (set once)
- Logo, agency colours (2), headshot, phone and WhatsApp, agent RERA no. with expiry date (warn 30 days before), tagline, language default.
- Applied to every output, with a "white-label" toggle that hides the maply mark for paid packs.
- Effort S. The white-label toggle is a pack perk (Broker/Team).

### X5. Provenance and "confidence" layer
- Every number carries a source tag: *developer layout v2*, *broker-entered*, *computed*, *AI-read (confirmed / unconfirmed)*.
- Unconfirmed values render grey with "?" and are excluded from the WhatsApp card.
- This is our defence under s.12 and the reason a buyer trusts a broker's sheet over a random Canva flyer.

### X6. Multi-unit shortlists
Brokers show 20–30 units, so every service should accept a 3–5-unit shortlist: a comparison card, a layout with A/B/C markers, and one link page with tabs. Volume pricing at about 70% of the single-unit price.

---

## 8. Credit price implications (summary)
| Service | Now | Proposed | Notes |
|---|---|---|---|
| Layout | 20 | 20 (shortlist 30) | Link page included |
| Facing/Vastu | 5 | 5 basic / 15 "Vastu Plus" (zones, padas, shape) | Basic stays cheap as a hook |
| Location map | 10 | 10 (with drive times) / 15 Pro (infra layer, isochrones, custom places) / +10 map reel | API cost negligible if cached per project |
| 3D plot | 50 | 50 incl. MP4, sun and setbacks / +10 for 1080p | Video is what justifies 50 |
| 3D interior | 40 | 40 incl. tour / +15 AI beauty stills | Image vendor cost passed through |
| One-pager | 10 | 10 for all three formats | Compliance engine included |
| Unit reel | — | 60–80 | Bundle discount when components exist |

---

## Source notes
**Not reached (network-blocked):** aurumproptech.in and roxyapi.com. Their content is taken from search summaries only.
