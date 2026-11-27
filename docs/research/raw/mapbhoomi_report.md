# MapBhoomi deep dive (research track)

**Important limitation:** this session's network allowlist blocks mapbhoomi.com, blindersoe.com and web.archive.org. curl got HTTP 403 from the egress proxy, and WebFetch could not resolve the host. Because of that I could not load the site in Playwright, list its network requests or JS libraries, or take screenshots, so no `mapbhoomi-*.png` files exist. Everything below comes from search-engine indexes of the vendor's own pages and from third-party directories. The **Technology** section is therefore UNVERIFIED. To finish that part, mapbhoomi.com and blindersoe.com have to be allowed in the session's network settings, and then the Playwright inspection can be run again.

---

## 1. What MapBhoomi actually is (and is not)

MapBhoomi is **not** a buyer-facing land portal, a government land-records tool or a satellite GIS. It is a **self-serve B2B SaaS tool for drawing inventory maps**, and it is the "do-it-yourself" spin-off of an Indian PropTech vendor called **Blindersoe Private Limited**.

- The homepage title is "MapBhoomi — Interactive Inventory Maps for Modern Teams". It describes "cloud-based visual inventory mapping with instant setup" and tells visitors to "complete checkout and start mapping right away" ([mapbhoomi.com](https://mapbhoomi.com/)).
- The workflow, per the feature page, is: **upload a site plan → draw units → colour-code availability "stages" → share a live interactive map**. It is pitched as "Self-service — no GIS required" ([mapbhoomi.com/features/interactive-maps](https://mapbhoomi.com/features/interactive-maps)).
- **Inputs** (from the FAQ on the same page): PNG, JPG or WebP plan images up to 15 MB, scanned PDFs, and CAD drawings as DXF or CAD-exported PDF. The FAQ says CAD files "come in with plots already outlined", so vector input skips manual drawing.
- **Outputs:** public map links and embeds that viewers open **without logging in**. Stage and status changes show up on public maps, and **SVG snapshots are republished when you save in "Map Studio"** (the editor's name) ([feature page](https://mapbhoomi.com/features/interactive-maps)). The architecture this implies is a raster or vector site plan used as the base, with clickable unit polygons drawn on top and exported as SVG. **Nothing indexed shows georeferencing, satellite imagery, 3D or distances to amenities on MapBhoomi itself.** This is UNVERIFIED because the site could not be loaded. The wording ("site plan", "no GIS", "SVG snapshots") strongly points to an image-space map rather than a geographic one.
- **Positioning by the parent company:** Blindersoe's homepage lists MapBhoomi as a new launch that lets developers "map your own spaces without paying per project", with "unlimited projects, unlimited revisions, full control" ([blindersoe.com](https://blindersoe.com/)). The generic tagline ("Inventory Maps for Modern Teams") hints at a horizontal tool that could serve plots, flats, stalls and so on, but every indexed example is real estate.
- **Pricing:** not findable. No indexed page shows tiers, INR prices, unit limits or trial terms. We only know there is a self-serve checkout. UNVERIFIED.

**Implication for the founder:** if "MapBhoomi" in your head means "plot layouts on a satellite map with 3D", you are describing a *combination* of MapBhoomi (DIY drawing), Blindersoe (booking, CRM, 3D claims) and competitors such as Naavik.ai and Plotex (map overlay and 3D). See §6.

## 2. The parent company: Blindersoe Private Limited

| Item | Finding | Source |
|---|---|---|
| Legal entity | Blindersoe Private Limited, CIN U72200AP2023PTC123908 (software NIC code, Andhra Pradesh) | [blindersoe.com/terms.html](https://blindersoe.com/terms.html), [Tracxn](https://tracxn.com/d/legal-entities/india/blindersoe-private-limited/__VTk2BjrVs2OvswRoNyOIBfuUI9aslvoyI7k-OdvpiSM) |
| Incorporated | 16 Jan 2023 | Tracxn (not checked against MCA21) |
| Directors | Gopenna Uppari (Director) and Dinesh Uppara (MD) | Tracxn only, UNVERIFIED with MCA |
| Other people | Manu Krishnamurthy (Board Member, Hyderabad; co-founder of the sister firm The Web Blinders); Shaik Basith (COO, per ZoomInfo) | [LinkedIn](https://www.linkedin.com/in/manohar-bachu-krishnamurthy/), [ZoomInfo](https://www.zoominfo.com/c/blindersoe-private-ltd/1335003463) |
| HQ | Registered address in Kurnool, Andhra Pradesh; GSTIN 37AALCB3789P1ZO | blindersoe.com (as indexed), [Facebook](https://www.facebook.com/blindersoe) |
| Funding | Listed as **Unfunded** | [Tracxn](https://tracxn.com/d/legal-entities/india/blindersoe-private-limited/__VTk2BjrVs2OvswRoNyOIBfuUI9aslvoyI7k-OdvpiSM) |
| Lineage | Appears linked to "The Web Blinders", a web-dev agency ([thewebblinders.in](https://www.thewebblinders.in/)), through a shared co-founder. Blindersoe also builds developer websites: client sites carry a "Designed and Developed by Blindersoe" credit, e.g. [welltowerestate.in](https://welltowerestate.in/) and [aalam.homes](https://www.aalam.homes/) | search index |

In short, this is a small, bootstrapped team from a tier-3 city that began as a web agency and became a vertical SaaS vendor. That matters: the competitor is not a well-funded platform. It is an agency-style product sold through relationships with plot developers.

## 3. Who it serves and where

**Customers are developers and venture owners, not buyers.** The paying customer is the plotting or apartment developer. Buyers and agents are end users of the layouts the developer publishes.

- **Claimed scale:** "Trusted by 200+ real estate companies" and "Manage ₹5000Cr+ inventory" ([blindersoe.com](https://blindersoe.com/)). ZoomInfo says "100+ customers", which contradicts this. The homepage's structured data shows a self-assigned **4.9 from 200 ratings**, while another page shows 4.8 from 200 reviews. The [Facebook page](https://www.facebook.com/blindersoe) shows **0 reviews**. I found **no independent reviews** on G2, Capterra or Google. Treat the traction numbers as marketing.
- **Named logos and testimonials:** AIPL / Peninsula Land ("AshokVistas"), Roongta Utopiaa, Dharitri Infra, Sri Sai Sudha Developers, Angel Infra Projects and RS Infra Projects (all from vendor pages, unverified).
- **Geography seen in live deployments:**
  - **Andhra Pradesh:** Kurnool ([pgrinfrastructures.com](https://pgrinfrastructures.com/), which also has an "Archer Homes 3d" plot-availability page) and Nandyal ([welltowerestate.in](https://welltowerestate.in/)).
  - **Telangana:** a sample project is mentioned. [darkhorseconstructions.com](https://www.darkhorseconstructions.com/projects/plot-availability-by-blindersoe/1) "Elite Nature Farms" may be in the Shadnagar area (UNVERIFIED).
  - **Maharashtra:** Vision Realty's Shayona Valley 3, Ranala/Kamptee, Nagpur, a 70-plot NMRDA/RERA project ([visionrealitygroups.com](https://visionrealitygroups.com/projects/plot-availability-by-blindersoe/28), [visionrealtygroup.net](https://visionrealtygroup.net/shayona-valley-3/)).
  - **Mauritius:** Tayelamay Group "Highlands" near Ebene ([tayelamaygroup.blindersoe.com](https://tayelamaygroup.blindersoe.com/projects/highlands-2)).
  - Others: Sagar Infra "Manasa Megacity", Anandi Buildcon "Nandigram Township", New Sneha "SLV Township" ([sagarinfraprojects.com](https://sagarinfraprojects.com/projects/plot-availability-by-blindersoe/27), [anandibuildcon.com](https://anandibuildcon.com/projects/plot-availability-by-blindersoe/25), [newsnehabuildersanddevelopers.com](https://newsnehabuildersanddevelopers.com/projects/plot-availability-by-blindersoe/30)).
- The centre of gravity is **AP/Telangana plotted developments** with scattered customers elsewhere, which fits a Kurnool-based founding team.

## 4. Feature inventory (Blindersoe suite + MapBhoomi)

All of the following comes from vendor pages and is unverified in practice.

**Inventory and layout**
- Interactive digital plot and apartment layouts with live status (Available / Booked / On-Hold), filters by status, facing and category, and "instant enquiries" tied to the selected unit ([product page](https://www.blindersoe.com/real-time-real-estate-plots-management-software/index.html)).
- An **embed code** for interactive layouts, which developers paste into their own sites. This is the "plot-availability-by-blindersoe/NN" URL pattern on client domains ([support.blindersoe.com](https://support.blindersoe.com/)).
- Bulk upload of plots and flats, and bulk actions to set plot type, facing and measurements (KB index on the support site).
- Township module: "zoom from the main highway into specific layout phases and individual units", covering plots, villas and commercial zones ([townships page](https://www.blindersoe.com/industry/townships/index.html)).
- Apartments: tower and block management, floor-wise units, construction status, and **"Digital Floor Plans & 3D Views"**. The company describes itself as offering "interactive 3D layout visualization". The quality and nature of this 3D are UNVERIFIED. It could be pre-rendered images, a Three.js scene, or simply marketing language.

**Sales operations**
- Online booking with **token payments**, agency bookings, admin approvals, installments and loan/EMI tracking ([blog/5](https://support.blindersoe.com/blog/5), [KB/38](https://support.blindersoe.com/knowledgebase/38)).
- **Launch-day protocol:** time-boxed unit holds that release automatically. The product page says 15 minutes; another page says 3 minutes. Testimonials claim "80% of East-facing inventory in 12 minutes" and "92% sold on day one / ₹100 Cr in under 6 hours", and the 92% figure is credited to two different developers on different pages, which undermines it ([launch-day page](https://blindersoe.com/product/real-estate-launch-day.html)).
- Agent portal: allot plots to agents, track agent commissions, role-based access. There is an "Approved Agents" page per tenant, e.g. [thulirenterprises.blindersoe.com/approved-agents](https://thulirenterprises.blindersoe.com/approved-agents).

**Lead capture**
- **"Verified Lead Engine":** a **WhatsApp OTP gate** before the layout opens (or on plot click or brochure request). The verified number and the plot that was clicked are pushed to CRM, and the agent gets a push notification. It claims integrations with Salesforce, HubSpot, Zoho and "15+ real-estate CRMs". It also says ">60% of visitors drop at OTP" and spins this as filtering bots and competitors ([verified-lead-engine](https://www.blindersoe.com/product/verified-lead-engine.html)). For the founder, this is the real monetisation insight: **developers pay for qualified leads tied to a specific unit**.

**Media and integration**
- 360° drone panoramas and 4K aerial tours with hotspots, embeddable. This looks like a services offering, since operators visit the site ([360 drone page](https://www.blindersoe.com/product/360-degree-drone-shots.html)).
- API keys for syncing availability and pushing booking events. Endpoint docs, rate limits and webhooks are "per plan" and require contacting sales ([api-documentation](https://www.blindersoe.com/api-documentation.html)).
- White-label tenant microsites on `*.blindersoe.com`.

**Pricing for the full suite:** "Contact for pricing" in schema.org data. The terms say prices exclude GST, the software is licensed rather than sold, and clients get 30 days' notice of price changes ([terms](https://blindersoe.com/terms.html)). MapBhoomi is the self-serve, card-checkout entry tier, and the suite is sales-led. This is a classic land-and-expand setup.

## 5. Data sources, and what MapBhoomi does *not* use

- The data is **developer-supplied**: the layout image, PDF or DXF, plus unit attributes entered by hand or bulk upload. I found no evidence that MapBhoomi or Blindersoe integrates **government land records** such as AP's Meebhoomi, Telangana's **Bhu Bharati** (which replaced Dharani in April 2025 under the Telangana Bhu Bharati (RoR) Act 2025, per secondary sources [1acre.in](https://1acre.in/research/dharani-portal-telangana-bhu-bharati) and [mypatta.in](https://mypatta.in/blog/dharani-to-bhu-bharati-telangana-land-records-explained/)) or Karnataka's Bhoomi, and none of cadastral survey maps, DTCP/HMDA approval verification or RERA lookups.
- Because there is no georeferencing, the obvious buyer question, "where exactly is plot 47 relative to the highway, metro or school?", cannot be answered with real distances inside MapBhoomi. That is UNVERIFIED, but likely.

## 6. Related platforms that already cover the parts MapBhoomi lacks

These matter because they occupy the "map + 3D" positioning the founder has in mind:

- **Naavik.ai Plotter:** overlays approved layouts on **Google Maps / OpenStreetMap** with clickable units, live availability, nearby landmarks and a 3D site plan. A case study claims Shyam Infrastructure manages 1,200+ units on it. Slashdot lists pricing "from $25/month" (UNVERIFIED) ([naavik.ai/en/plotter](https://naavik.ai/en/plotter), [slashdot](https://slashdot.org/software/p/Naavik.ai/)).
- **Plotex:** "3D Plot Maps & 3D House Walk-throughs for Builders" built from a developer's layout PDF, plus booking software and a CRM. **First plot free**, then per-project quotes, with no per-lead fees ([plotex.in](https://plotex.in/), [plotex.in/pricing](https://plotex.in/pricing)). It already has SEO pages for DTCP-approved layouts, e.g. [plotex.in/plots/chennai](https://plotex.in/plots/chennai).
- **Velken.land:** a 3D layout shown at the real Google Maps location, with setbacks and buildable envelopes ([velken.land](https://www.velken.land/)).
- **Interactive3D:** 3D plots, buildings and apartments with walkthroughs, Amravati projects ([interactive3d.in](https://interactive3d.in/)).
- **Khurana Web Services:** custom Google Maps/Earth plot overlays as a service, promoted through a paid ANI/VMPL advertorial in May 2026 ([ThePrint](https://theprint.in/ani-press-releases/a-company-named-khurana-web-services-is-creating-interactive-google-maps-for-real-estate-developers-but-how/2928134/)).

The "plot layout on a map with 3D" category is crowded with small Indian vendors, and almost all of them sell to developers at quote-based prices. None that I found has an indexed **AI layer** or a **buyer-side cross-project discovery** experience.

## 7. Mobile apps and social presence

- **No Play Store or App Store app** turned up for MapBhoomi or Blindersoe. The product is web-only and responsive, described as "Web-based, Cross-platform". So there are no app ratings or reviews to mine. UNVERIFIED, because Play Store search pages could not be fetched directly.
- Social: a Facebook page in Kurnool with 0 reviews. I found no MapBhoomi-specific LinkedIn, Instagram or Product Hunt presence. MapBhoomi appears to be very new, with only two pages indexed (home and the interactive-maps feature page).

## 8. Technology (UNVERIFIED: site blocked in this environment)

What can be inferred:
- MapBhoomi exports **SVG snapshots** of drawn plans and has a "Map Studio" editor that accepts **DXF**. That suggests an SVG/canvas polygon editor over an image base layer: something like Fabric.js or Konva, or Leaflet/OpenLayers in a simple pixel CRS. It is less likely to be Mapbox or Google Maps.
- Blindersoe client pages use numeric project IDs (`/projects/plot-availability-by-blindersoe/27`) and multi-tenant subdomains, which fits a conventional server-rendered multi-tenant web app.
- **To do once access is allowed:** run Playwright against mapbhoomi.com and a client embed such as visionrealitygroups.com, capture the `requestfinished` URLs (looking for tiles.mapbox.com, maps.googleapis.com, tile.openstreetmap.org, threejs/cesium bundles), read `window.__NEXT_DATA__` / `__NUXT__` / React DevTools hooks, and take screenshots.

## 9. Weaknesses and openings for "maply"

1. **No geographic context in MapBhoomi.** Image-space site plans give no real distances, commute times, flood zones or neighbourhood amenities. A georeferenced overlay (MapLibre + satellite + OSM POIs) is table stakes for the founder, but Naavik and Velken already do it, so it is not a differentiator on its own.
2. **Manual drawing.** Users "draw units" unless they own a clean DXF. Most small AP/Telangana developers have **scanned DTCP/HMDA layout PDFs**. **AI-assisted extraction** (Claude vision proposing plot polygons, plot numbers, dimensions and road widths from a scanned layout, then human correction) is a real wedge. But accuracy on noisy scans will be well below 100%, so the UX has to be "AI draft + human snap/fix", not "auto".
3. **No buyer-side marketplace.** Each layout lives on a developer's site. A cross-project, map-first **discovery layer** for plotted developments in Tier-2/3 AP and Telangana is unaddressed by Blindersoe. The founder would compete with 99acres/MagicBricks listings and Plotex SEO pages.
4. **"3D" is shallow or unproven everywhere.** No one I found offers **buyer-customisable 3D houses on a specific plot**, meaning picking a plot and getting a parametric G+1/G+2 house that respects setbacks, facing and Vastu, with a rough cost estimate. Plotex's "3D house walk-throughs" come closest. This is the founder's most differentiated idea, and also the hardest to build.
5. **No land-records or approval verification.** Linking a plot to its survey number, DTCP/HMDA/RERA approval number and a Bhu Bharati/Meebhoomi lookup link is a trust feature buyers value. Note that it carries **accuracy liability**.
6. **Opaque pricing and weak social proof.** Inconsistent self-reported ratings, contradictory customer counts and recycled testimonials make transparent pricing plus a free tier an easy differentiator against this incumbent.
7. **Lead-gen friction.** The OTP wall loses more than 60% of visitors by Blindersoe's own number. A softer gate (browse freely, verify to book, chat or download) is an opening.

## 10. Critical read on the founder's business model vs. what MapBhoomi teaches

- **Who pays.** In this category, **developers pay** (SaaS plus services), and their willingness is driven by **verified, unit-specific leads and launch-day booking**. Indian plot buyers rarely pay to browse. A **consumer credit wallet for Claude features** (AI Q&A, 3D customisation renders, cost estimates) will likely see low conversion unless the outputs are concrete and valuable: a downloadable plan and BOQ estimate for a chosen plot, or an "is this plot legit?" report. A more realistic split is **developer credits** (AI layout digitisation per project, AI brochure and listing generation, AI sales-chat on their layout) plus a **small buyer paywall** for premium reports.
- **Unit economics.** Claude vision calls on large layout scans and multi-turn 3D-design chats are not cheap. Credit pricing needs metering per call type, a margin buffer and caching. Other tracks should model this.

## 11. Things that would not work or need care

- **Google satellite tiles cannot legally be used inside a Mapbox, MapLibre or Leaflet map.** They are available only through Google's own Maps JS SDK under its terms. Pick one stack early, either the Google Maps Platform (India pricing applies) or MapLibre with licensed imagery such as Esri, Maxar or Mapbox. This is general knowledge with medium confidence, so check current ToS.
- **Displaying survey numbers or cadastral boundaries** taken from state portals raises scraping, ToS and accuracy liability issues. Link out rather than re-host.
- **Under RERA**, project advertisements generally must show the RERA registration number. A platform that publishes layouts for unregistered layouts above RERA thresholds invites regulator and consumer risk. This is general knowledge, so check AP RERA, TG RERA and MahaRERA rules.
- **Naming:** **maply.com is an existing mapping SaaS** (Singapore, formerly Geolytics, listed on G2 with a free tier and a $10/mo plan) ([G2](https://www.g2.com/products/maply/reviews), [Slashdot](https://slashdot.org/software/p/Maply/)). "Maply" as a public brand risks trademark and SEO conflict.

## Sources consulted
[mapbhoomi.com](https://mapbhoomi.com/) · [mapbhoomi.com/features/interactive-maps](https://mapbhoomi.com/features/interactive-maps) · [blindersoe.com](https://blindersoe.com/) · [product page](https://www.blindersoe.com/real-time-real-estate-plots-management-software/index.html) · [terms](https://blindersoe.com/terms.html) · [verified lead engine](https://www.blindersoe.com/product/verified-lead-engine.html) · [launch day](https://blindersoe.com/product/real-estate-launch-day.html) · [townships](https://www.blindersoe.com/industry/townships/index.html) · [360 drone](https://www.blindersoe.com/product/360-degree-drone-shots.html) · [API docs](https://www.blindersoe.com/api-documentation.html) · [support](https://support.blindersoe.com/) · [Tracxn](https://tracxn.com/d/legal-entities/india/blindersoe-private-limited/__VTk2BjrVs2OvswRoNyOIBfuUI9aslvoyI7k-OdvpiSM) · [ZoomInfo](https://www.zoominfo.com/c/blindersoe-private-ltd/1335003463) · [Facebook](https://www.facebook.com/blindersoe) · [naavik.ai](https://naavik.ai/en/plotter) · [plotex.in](https://plotex.in/pricing) · [velken.land](https://www.velken.land/) · [interactive3d.in](https://interactive3d.in/) · [ThePrint advertorial](https://theprint.in/ani-press-releases/a-company-named-khurana-web-services-is-creating-interactive-google-maps-for-real-estate-developers-but-how/2928134/) · [1acre.in on Bhu Bharati](https://1acre.in/research/dharani-portal-telangana-bhu-bharati) · [G2 Maply](https://www.g2.com/products/maply/reviews)