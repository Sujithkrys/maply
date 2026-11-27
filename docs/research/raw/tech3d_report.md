## Track: maps, 3D buildings and customizable 3D houses for "maply" (web-first, India)

**Method note.** This session's network blocked direct fetches of mapbox.com, maptiler.com, cesium.com, supabase.com, developers.google.com, location.arcgis.com, mapbhoomi.com and okara.ai. Prices from those sites come from search-engine extracts of their official pages, so treat them as *medium* confidence and re-check them before you budget. Package versions and licenses were read **directly from the npm and PyPI registries on 2026-11-27**. Google's Terms of Service were read directly from cloud.google.com.

---

### TL;DR recommendation

| Layer | Pick | Why |
|---|---|---|
| Map engine | **MapLibre GL JS 6.20.0** (BSD-3), latest on npm | Free, no per-load fees, works with any tile source, has fill-extrusion, terrain and globe built in |
| Basemap (vector) | **Protomaps PMTiles India extract** self-hosted on Cloudflare R2, with a Survey of India-compliant boundary layer | Fixed cost close to zero; ODbL attribution only |
| Satellite | **Esri World Imagery via ArcGIS Location Platform, *session* pricing**, plus **your own drone orthophotos** for featured projects | Cheapest licensed hi-res option at scale; drone imagery is current and you own it |
| Plot data | QGIS/GDAL + ezdxf pipeline → **PostGIS** → GeoJSON (per project) or PMTiles/Martin (city-wide) | Standard and auditable |
| 3D on map | MapLibre `fill-extrusion` for context buildings, plus a **raw three.js custom layer** (or deck.gl 9.4 interleaved) for hero GLB models | Threebox is abandoned |
| House configurator | **React Three Fiber 9.8 + drei 10.7 + three r187**: a parametric generator driven by a floorplan JSON schema. Claude writes the JSON; deterministic code builds the geometry | Claude cannot output meshes; JSON is checkable |
| Real sites | Gaussian splats via **Spark 2.4** (MIT) or three.js r186+ native splats | Photoreal model flats and site walkthroughs |
| Backend | **Next.js 16.4** + **Supabase** (Postgres + PostGIS, Auth, Storage) in **Mumbai ap-south-1**; R2 + Cloudflare CDN for tiles and GLB | Data localisation, low latency |

---

### 1. Map rendering: engine choice

**MapLibre GL JS.** The current version is 6.20.0, BSD-3-Clause, published 2026-11-27 ([npm registry](https://registry.npmjs.org/maplibre-gl/latest)). v6.0.0 (July 2026) is breaking: it ships **ESM only**, **requires WebGL2**, and removed the internal `map.transform` ([CHANGELOG](https://raw.githubusercontent.com/maplibre/maplibre-gl-js/main/CHANGELOG.md); [MapLibre newsletter Aug 2026](https://maplibre.org/news/2026-09-02-maplibre-newsletter-august-2026/)). Removing `map.transform` matters because older three.js plugins reached into it. Recent releases added `fill-extrusion-rounded-corner-distance`, data-driven `fill-extrusion-opacity` (6.20), experimental custom-layer terrain draping (`renderToTerrainTile`, 6.13), and many terrain and globe fixes. MapLibre has **no native glTF "model" layer**. 3D models go through custom layers, and the official examples use [three.js](https://maplibre.org/maplibre-gl-js/docs/examples/add-a-3d-model-using-threejs/) or Babylon.

**Mapbox GL JS 3.36.0.** Proprietary ("SEE LICENSE IN LICENSE.txt" on [npm](https://registry.npmjs.org/mapbox-gl/latest)). The license lets you use the SDK only "with the relevant Mapbox product(s) through their Mapbox account", and it ends automatically if the account lapses ([LICENSE mirror](https://web.stanford.edu/group/deepsolar/test/deepsolar_web/node_modules/mapbox-gl/LICENSE.txt)). Pricing is 50,000 free map loads a month, then $5 / $4 / $3 / $2.50 per 1,000 across the volume bands ([Mapbox pricing](https://www.mapbox.com/pricing/)). One map load covers all Mapbox tiles in that session, satellite included. At 100k MAU (about 400k loads) that comes to roughly $1,250 a month: competitive, but you are locked in. Mapbox has a native `model` layer for glTF ([docs](https://docs.mapbox.com/style-spec/guides/using-3d-models/)), which MapLibre lacks. **Verdict:** a valid paid fallback. Keep your style and data layer engine-agnostic so you can switch.

**Google Maps JS / Map Tiles API.**
- **India pricing is attractive.** Eligible India-billed customers get **70,000 free Essentials events per SKU a month** (35k Pro, 7k Enterprise), and prices were cut up to 70% in Aug 2024 ([Google India FAQ](https://developers.google.com/maps/billing-and-pricing/india)).
- **Photorealistic 3D Tiles is an Enterprise SKU.** Globally it is 1,000 free root requests, then $6 per 1,000 ([pricing list](https://developers.google.com/maps/billing-and-pricing/pricing)). One root request opens a renderer session of up to three hours ([afi.io](https://blog.afi.io/blog/what-is-the-google-photorealistic-3d-tiles-api/)). 2D Map Tiles: 100k free, then $0.60 per 1,000.
- **The Terms are the real blocker.** I read them directly from the [Google Maps Platform ToS](https://cloud.google.com/maps-platform/terms), last modified Aug 26, 2026:
  - **3.2.3(e) "No Use With Non-Google Maps":** "Customer will not use the Google Maps Core Services with or near a non-Google Map."
  - **(c) "No Creating Content From Google Maps Content":** explicitly bans "trace or digitize roadways, building outlines…from the Maps JavaScript API Satellite base map type" and "create 3D building models from 45° Imagery".
  - **(b) No caching**, except where the service terms allow it.
  - **(d)(iii)** bans using Core Services "in a listings or directory service". A real-estate plot marketplace could plausibly be read as one. That is my interpretation, not settled; get legal review.
  - The Map Tiles policies also forbid deriving overlays from 3D Tiles and require that attribution is never obscured ([Map Tiles policies](https://developers.google.com/maps/documentation/tile/policies)).
- **Consequence:** you cannot use Google satellite as the backdrop for tracing plot boundaries. You also cannot put Google 3D Tiles on the same screen as an OSM or MapLibre basemap. A Google-only stack (Google map plus your own GeoJSON overlays from CAD) is technically fine and cheap at low volume in India, but it carries the listings-clause risk and full lock-in. India city coverage for Photorealistic 3D Tiles is **UNVERIFIED**: the 2023 launch claimed 2,500+ cities in 49 countries ([Google blog](https://mapsplatform.google.com/resources/blog/create-immersive-3d-map-experiences-photorealistic-3d-tiles/)).

**CesiumJS 1.147.0** (Apache-2.0, [npm](https://registry.npmjs.org/cesium/latest)) is the best true-globe 3D Tiles renderer. Cesium ion hosting is free on the Community tier (non-commercial or evaluation only), **$149 a month for Commercial Individual and $524 for Team** ([Cesium pricing](https://cesium.com/platform/cesium-ion/pricing/)). The bundle is heavy and mobile performance is weak for a consumer marketplace. Use it only if you commit to photoreal 3D Tiles; you can self-tile with open tools instead of using ion.

**deck.gl 9.4.2** (MIT). It interleaves with MapLibre through `@deck.gl/mapbox` (9.4.2). `Tile3DLayer` (loaders.gl 4.5.5) handles 3D Tiles and `ScenegraphLayer` handles glTF. It is a good choice for data visualisation: price heatmaps, thousands of plots, instanced trees.

**ArcGIS Maps SDK (`@arcgis/core` 5.2.9).** Proprietary license. Powerful, but it is a whole ecosystem; not needed unless you use Esri services heavily.

#### Satellite imagery for India

| Option | Terms and price | Notes |
|---|---|---|
| **Esri World Imagery** (ArcGIS Location Platform) | Tiles: 2M free a month, then $0.15 per 1k. **Sessions: 1,000 free, then $4 per 1,000** ([Esri blog](https://www.esri.com/arcgis-blog/products/platform/announcements/basemap-sessions)). Esri's own launch release names real-estate portals as a target ([Esri newsroom](https://www.esri.com/about/newsroom/announcements/esri-arcgis-location-platform-adds-session-usage-pricing-for-basemaps)) | Bulk tile export through session tokens is prohibited ([E300 terms](https://www.esri.com/content/dam/esrisites/en-us/media/legal/product-specific-terms-of-use/e300.pdf)). Airbus 30 cm imagery for about 2,000 cities is being added from H2 2026 ([Esri](https://www.esri.com/about/newsroom/announcements/esri-expands-world-imagery-with-airbus-high-resolution-basemap-coverage-for-2000-cities-worldwide)). Whether tracing is allowed: **UNVERIFIED**, check before digitizing over it |
| **MapTiler Cloud** | Flex about $25–30 a month, Unlimited about $295 a month for 5M requests (third-party figures that conflict; [G2](https://www.g2.com/products/maptiler/pricing), [Stadia](https://stadiamaps.com/switch-to-stadia/from-maptiler/)) | Satellite tier pricing: **UNVERIFIED** |
| **Mapbox Satellite** | Included in map loads when you use Mapbox GL JS | Quality in Indian peri-urban areas: **UNVERIFIED** |
| **Bhuvan / Bhoonidhi (ISRO)** | Free at 5 m and coarser (LISS-IV). Finer data (Cartosat 2.5 m down to 0.3 m) is sold commercially by NSIL ([Bhoonidhi deck](https://bhoonidhi.nrsc.gov.in/bhoonidhi_resources/help/UIM2024/4-UIM2024-Bhoonidhi_SpacePolicy_Implementation.pdf)). Bhuvan's 1 m imagery is "for visualization" ([Bhuvan FAQ](https://bhuvan.nrsc.gov.in/wiki/index.php/Frequently_Asked_Questions)) | 5 m is useless for plot-level display. Commercial redistribution terms for the WMS: **UNVERIFIED** |
| **Maxar (Vantor) / Planet / Airbus direct** | Enterprise contracts | Pricing **UNVERIFIED**; usually five figures in USD for a city-scale archive |
| **Your own drone orthophotos** | About ₹15–50k per site sortie (**UNVERIFIED** market estimate) | The best option for *new* layouts on former farmland, where every satellite basemap is out of date. Requires compliance with the DGCA Drone Rules. The 2021 Geospatial Guidelines removed licensing for Indian entities, but data finer than the threshold must be stored in India ([DST guidelines](https://dst.gov.in/sites/default/files/Final%20Approved%20Guidelines%20on%20Geospatial%20Data.pdf); [Economic Survey](https://indiabudget.gov.in/economicsurvey/ebook_es2022/files/basic-html/page362.html)) |

**Vector basemap.** Protomaps daily builds are ODbL, downloadable whole and free for self-hosting. The *hosted* Protomaps API is non-commercial on its free tier ([Protomaps FAQ](https://protomaps.com/faq); [styles repo](https://github.com/protomaps/styles)). Cut an India extract with `pmtiles extract` (`pmtiles` 4.5.0, BSD-3), put it on R2, and MapLibre reads it through HTTP range requests. OpenFreeMap is free and needs no key, but SLA and commercial terms are **UNVERIFIED**; use it only as a dev or fallback source. **India boundary compliance:** political maps must show the Survey of India boundary. OSM-based tiles show the de facto lines, so overlay or patch the J&K and Arunachal boundaries from SOI data at low zooms ([OSM wiki: India rendering](https://wiki.openstreetmap.org/wiki/India/Rendering_server); [SOI usage](https://wiki.openstreetmap.org/wiki/SOI_Usage_clarification)).

---

### 2. Plot and layout pipeline (developer PDF or CAD → georeferenced plots)

This is the core of the product and the main source of operational cost. The recommended pipeline:

1. **Ingest.**
   - **DXF/DWG:** convert DWG to DXF with the ODA File Converter. Its licensing for commercial server use is **UNVERIFIED**; LibreDWG (GPL) is the alternative. Parse with **ezdxf 1.4.5** (MIT, [PyPI](https://pypi.org/pypi/ezdxf/json)): closed `LWPOLYLINE` and `POLYLINE` entities become plot rings, and `TEXT`/`MTEXT` inside each ring become plot numbers. GDAL's DXF driver (`ogr2ogr`) also works. In the browser, `dxf-parser` 1.1.2 (MIT) gives previews.
   - **Vector PDF:** extract path geometry with pdfplumber or pypdfium2. **Avoid PyMuPDF on the server**: it is AGPL-3.0 or a paid Artifex license ([PyPI](https://pypi.org/pypi/pymupdf/json)), which is a SaaS licensing trap.
   - **Scanned PDF or image:** rasterize, then either digitize by hand in QGIS or use a vision-assisted extraction (below).
2. **Georeference.** CAD is in local coordinates (often feet). Pick 3–6 control points (layout corners, road junctions) and match them to imagery or a DGPS survey. Fit a **similarity or affine transform** for CAD vectors, and use QGIS Georeferencer / `gdal_translate -gcp` + `gdalwarp` for rasters. Store the residual error (RMSE in metres) on every project and show "indicative" badges in the UI.
3. **Attributes.** Plot number, area (sq.yd / sq.ft / guntha), dimensions, facing, road width, corner flag, status (available / booked / sold), price per sq.yd, and the RERA project ID.
4. **QA editor.** Use a browser editor built on **terra-draw 1.40.0** (MIT), which supports MapLibre. Run automatic checks in PostGIS: `ST_IsValid`, no `ST_Overlaps` between plots, and computed `ST_Area(geom::geography)` within ±3% of the stated area.
5. **Serve.**
   - A project with fewer than about 5k plots: serve a plain **GeoJSON** from the CDN.
   - The city-wide "all projects" view: **PMTiles built with tippecanoe** on publish, or **Martin** (Rust tile server, v1.x since Nov 2025, auto-discovers PostGIS tables) ([MapLibre newsletter Nov 2025](https://maplibre.org/news/2025-12-02-maplibre-newsletter-november-2025/); [docs.rs](https://docs.rs/crate/martin/1.14.0)). pg_tileserv is an alternative.
   - **Key design point:** geometry is static and status is dynamic. Keep sold/available out of the tiles. Push it through `map.setFeatureState()` from a small status API or Supabase Realtime, so you never re-tile when a plot sells.

**Where Claude fits in this pipeline.** Claude vision is good at *reading* a layout sheet: plot-number labels, dimension strings ("30'×40'"), area tables, road widths, the north arrow, and legend items. Return them as JSON through structured outputs (`output_config.format`). Claude should **not** be trusted to output polygon coordinates. Pixel-accurate geometry is not what an LLM does reliably, and an error here becomes a mis-sold plot.

The workable hybrid has three steps:
- Deterministic code extracts polygons (vector paths or CV contour detection).
- Claude labels each polygon from crops ("which plot number and dimensions are in this crop?").
- Code cross-checks the dimensions Claude read against the polygon's geometry.

**Rough cost per sheet** (prices from the claude-api skill model table, cached 2026-11-03):
- Claude Sonnet 5.5 is $2 / $10 per MTok and Opus 5.5 is $4 / $20.
- One sheet with 200 plots is about 5–15k input tokens (image plus crops) and about 10–20k output tokens.
- That works out to about **$0.15–0.25 per sheet on Sonnet 5.5** and about twice that on Opus. This is cheap compared with the human QA time it saves.
- Use the Batches API (50% off) for back-office ingestion.

**PostGIS data model (minimal).**
- `projects(id, developer_id, rera_id, name, boundary geometry(MultiPolygon,4326), georef_rmse_m, source_files[], status)`
- `plots(id, project_id, plot_no, geom geometry(Polygon,4326), area_sqft numeric, dims jsonb, facing text, road_width_ft, attrs jsonb, status, price, updated_at)` with a GIST index on `geom`
- `buildings(id, project_id, footprint geometry, height_m, floors, glb_asset_id)`
- `assets(id, kind['glb','splat','ortho','pmtiles'], r2_key, bytes, lod)`
- `house_designs(id, user_id, plot_id, floorplan jsonb, version)`
- `credit_ledger(id, user_id, delta, reason, claude_usage jsonb, created_at)`. Store token usage from `response.usage` on every AI call.

---

### 3. 3D buildings on the map

- **Context buildings** come from extruded footprints. Footprint sources:
  - **Overture buildings:** ODbL; OSM plus Microsoft ML plus Google Open Buildings conflated; monthly releases ([Overture buildings guide](https://docs.overturemaps.org/guides/buildings); [2026-08-19 notes](https://docs.overturemaps.org/blog/2026/08/19/release-notes/)).
  - **Google Open Buildings 2.5D Temporal:** covers India, 2016–2023, heights relative to ground of 0–100 m, licensed **CC-BY 4.0 or ODbL at your choice** ([Earth Engine catalog](https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_Research_open-buildings-temporal_v1)). Height data has 4 m effective resolution and is noisy for individual houses. Use it for skyline context only.

  Render with MapLibre `fill-extrusion` (fast and native). If you merge OSM/Overture data into your own database and redistribute it, ODbL share-alike may apply to the derivative database; keep it in a separate layer.
- **Hero models** (the developer's villa or tower) are GLB rendered in a three.js custom layer using the matrix MapLibre passes to `render()`. **Threebox** (`threebox-plugin` 2.2.7) was last published **2022-06-03** ([npm](https://registry.npmjs.org/threebox-plugin)), and MapLibre v6 removed internals that old plugins used. Do not build on it. `@dvt3d/maplibre-three-plugin` 1.7.1 (Apache-2.0) exists, but its v6 compatibility is **UNVERIFIED**. Writing the custom layer yourself (about 150 lines, following the official example) is the safer option.
- **3D Tiles** (Google photoreal or your own drone meshes): use deck.gl `Tile3DLayer`, CesiumJS, or `3d-tiles-renderer` 0.5.4 (Apache-2.0) for three.js. Remember that Google tiles cannot sit next to a non-Google basemap.

---

### 4. Customizable 3D house

**Stack:** three 0.187.0 (r187), @react-three/fiber 9.8.2, @react-three/drei 10.7.9, all MIT ([npm](https://registry.npmjs.org/)). Inside the map, a static preview is shown; the configurator opens as a separate full-screen R3F canvas. Don't try to run the configurator inside the map's WebGL context.

**Parametric generator (the moat).** Define a versioned `FloorplanV1` JSON schema:
- `site`: plot polygon, setbacks, north angle
- `levels[]`: elevation, height
- `walls[]`: polyline, thickness, height, material
- `openings[]`: wall id, offset, width, height, sill, type door/window, style id
- `rooms[]`: polygon, name, floor material
- `stairs[]`
- `roof`: flat, gable or hip; pitch; overhang
- `finishes`: material slots

**Geometry approach.**
- Build walls as 2D `THREE.Shape` segments with **opening holes, then `ExtrudeGeometry`**. This is much cheaper and more robust than boolean subtraction.
- Use booleans only for unusual cases: **three-bvh-csg 0.0.19** (MIT, still pre-1.0), `@react-three/csg` 4.0.0, or **manifold-3d 3.5.5** (Apache-2.0, WASM, robust).
- Floors and slabs are extruded room polygons.
- Roofs: support flat and gable first, and hip for rectangular footprints. Hip roofs on arbitrary L/U footprints need a straight-skeleton algorithm, which is a known hard problem; budget for it.
- Furniture is a GLB catalogue snapped to rooms.

**Configurator.**
- Swap materials through material slots and the glTF `KHR_materials_variants` extension.
- Use undo/redo on the JSON, never on the meshes.
- Treat Vastu-orientation hints and setback/FAR checks as deterministic validators, not LLM judgements.

**Asset pipeline.**
- Model in Blender, export glTF, then run `gltf-transform optimize` (`@gltf-transform/*` 4.5.1, MIT) with **Meshopt** (`meshoptimizer` 1.3.0) or Draco, plus **KTX2/Basis** textures.
- Generate 2–3 LODs, bake ambient occlusion and lightmaps, and serve from R2 with immutable cache headers.

**Performance budget for mid-range Android (~₹12–20k phones).** These are engineering heuristics, not vendor specs:
- ≤150k visible triangles and ≤100 draw calls (use instancing for furniture and trees)
- 1K–2K KTX2 textures and ≤8 MB initial download
- DPR capped at 1.5, baked shadows rather than real-time, and `frameloop="demand"`

Test on real Mali and Adreno devices from week 1. WebGL2 is required by MapLibre v6.

**AI generation options (realistic roles).**
- **Claude:** natural language to a validated `FloorplanV1` ("3BHK east-facing duplex on this 30×40 plot, pooja room NE"). Then explanations, cost and BOQ estimates (with disclaimers), comparisons, and support. Cost:
  - A floorplan generation is about 5k input and 4k output tokens.
  - That is about **$0.05 on Sonnet 5.5** or **$0.10 on Opus 5.5**, at $2/$10 vs $4/$20 per MTok (claude-api skill model table, cached 2026-11-03).
  - Haiku 5.5 ($0.10 / $0.50) suits chat and FAQ.
  - Always reject or repair JSON that fails geometry validation, then retry.
- **Text/image-to-3D** (Meshy, Tripo, Rodin, Hunyuan3D, TRELLIS) is useful **for props and decor only**. The output is not dimensionally accurate, has baked lighting, and often has messy topology, so it is unsuitable for the house shell.
  - Meshy API: about 20 credits for a mesh preview plus 10 for a 2K/4K texture refine ([Meshy docs](https://docs.meshy.ai/api/pricing)). The dollar value of a credit is **UNVERIFIED**.
  - Tripo: third-party figures conflict ([3daistudio](https://www.3daistudio.com/3d-generator-ai-comparison-alternatives-guide/ai-3d-generator-pricing-compared)).
  - TRELLIS.2 is MIT and self-hostable on a GPU ([DeepWiki](https://deepwiki.com/microsoft/TRELLIS.2/9.1-license)).
  - The Hunyuan3D 2.x community license excludes the EU, UK and South Korea, and reportedly needs a separate license above 1M MAU ([license](https://huggingface.co/tencent/Hunyuan3D-2.1/blob/main/LICENSE)).
- **Gaussian splatting for real sites** (model flats, show villas, drone site captures) gives a photoreal walkthrough cheaply.
  - **Spark 2.4.0** (MIT, World Labs) adds LoD streaming in 2.x ([World Labs](https://worldlabs.ai/blog/spark-2.0); [npm](https://registry.npmjs.org/@sparkjsdev/spark/latest)).
  - **three.js r186 ships a native `GaussianSplat` renderer** with no LoD ([radiancefields](https://radiancefields.com/three.js-ships-its-native-gaussian-splat-renderer-and-splat-raycasting-in-r186)).
  - Capture with Polycam, Luma or similar; their 2026 export terms are **UNVERIFIED**. Use SPZ compression.

**IFC/BIM.** For developers who supply BIM: `@thatopen/components` 3.6.0 (MIT) and `web-ifc` 0.0.81 (MPL-2.0). This is phase 3; most Indian plotted-layout developers deliver PDF or DWG, not IFC (**UNVERIFIED**, but likely).

---

### 5. Backend and infrastructure

- **Next.js 16.4.6** (App Router) on **Vercel** in the Mumbai `bom1` region. Pro is $20 per seat with 1 TB transfer, and `bom1` overage is **$0.20/GB** ([Vercel regional pricing](https://vercel.com/docs/pricing/regional-pricing/bom1)). Do **not** serve tiles or GLB through Vercel, because the egress gets expensive.
- **Supabase** (Postgres + PostGIS, Auth, Storage, Realtime) in **ap-south-1 Mumbai** ([regions](https://supabase.com/docs/guides/platform/regions)):
  - Pro is about $25 a month and includes $10 of compute credit ([docs](https://supabase.com/docs/guides/platform/billing-on-supabase)).
  - Egress: 250 GB included, then $0.09/GB uncached ([egress](https://supabase.com/docs/guides/platform/manage-your-usage/egress)).
  - Hosting in Mumbai also covers the localisation rule for fine-resolution geodata.
- **Cloudflare R2 + CDN** for PMTiles, GeoJSON, GLB, splats and orthophotos: $0.015 per GB-month, **zero egress**, Class B reads at $0.36 per million with 10M free ([R2 pricing](https://developers.cloudflare.com/r2/pricing)).
- **Martin** on a small VM in Mumbai, only once you need dynamic city-wide tiles.
- **Workers** for Claude calls: a server-side credit check, then the Claude call, then a ledger debit using `usage` tokens. Turn on prompt caching for the fixed schema and system prompt.

**Reference architecture.**

The browser runs Next.js with a MapLibre view, a three.js custom layer and an R3F configurator. It reads from three places:
- **Cloudflare CDN backed by R2:** basemap PMTiles, project GeoJSON/PMTiles, GLB, splats, drone orthophoto tiles.
- **Esri imagery sessions:** satellite tiles.
- **Next.js API on Vercel `bom1`:** auth, credits, status, AI routes. Behind it sit Supabase in Mumbai (PostGIS, Auth, Realtime for plot status) and the Claude API.

The back office ingests developer files (DXF/PDF), then runs a Python worker (ezdxf, GDAL, tippecanoe, and Claude vision through the Batch API). Output goes through human QA in a terra-draw editor, then publishes to PostGIS and to PMTiles on R2.

**Rough monthly infrastructure cost** (excludes Claude, which credits pass through, plus drones and staff):

Assumptions: 4 sessions per MAU per month; about 150 vector-tile reads per session; satellite turned on in about 60% of sessions; about 30% of sessions open 3D at about 6 MB each.

| | 1k MAU | 10k MAU | 100k MAU |
|---|---|---|---|
| Vercel Pro (2 seats) | $40 | $40 | $40–200 (if bandwidth leaks) |
| Supabase (Pro + compute) | $25 | $60–110 | $250–600 |
| R2 storage and ops | ~$1 | ~$3 | ~$25 |
| Esri imagery (session model) | $0–10 (inside 1k free) | ~$100 | ~$950 |
| Martin VM / workers | $0–10 | $20 | $60–150 |
| Error and analytics tools | $0 | $30 | $100–300 |
| **Total** | **≈ $70–90** | **≈ $250–300** | **≈ $1.4k–2.2k** |

The comparable all-Mapbox stack would cost about $0, about $0, and about $1,250 in map loads. A Google stack would be largely free at 1k–10k thanks to India's 70k free cap, but carries the ToS constraints above. **Imagery is the dominant scaling cost.** Drone orthophotos for featured projects cut both cost and staleness.

---

### 6. Hardest technical risks (critical view)

1. **Georeferencing accuracy is a legal risk, not just a technical one.** Developer layouts are schematic. A 5–15 m offset over satellite imagery puts plot 42 on the neighbour's land. You need survey control points, published RMSE, "indicative" labelling, and RERA-approved layouts only.
2. **Ingestion does not scale on its own.** Every developer's CAD is different: layers, units, broken polylines, text outside polygons. Expect hours of human QA per project at first. AI shortens this but does not remove it.
3. **Google's ToS make a "Google satellite plus our plots" design non-compliant** if you trace from it, cache it, or mix it with a non-Google basemap.
4. **India boundary compliance** on OSM-based basemaps.
5. **Mobile GPU limits.** Map, extrusions, a three.js layer and satellite together will stutter on low-end Android unless you hold the budgets above. MapLibre v6 drops WebGL1 entirely.
6. **The procedural house generator is a scope trap.** Multi-storey stairs, arbitrary hip roofs, and structural or bylaw validity are hard. AI-generated plans may be non-buildable, so legal disclaimers and architect review are needed.
7. **Library churn.** MapLibre v6 has breaking changes and monthly releases; three.js ships monthly; three-bvh-csg is still 0.0.x. Pin versions and wrap them behind your own adapters.
8. **Licensing traps:** ODbL share-alike, PyMuPDF AGPL, the Hunyuan territory clause, and the Mapbox SDK being tied to an account.

**Things to save for later:** nothing from memory was used. The useful fact from this session: this cloud environment blocks direct fetches to mapbox.com, maptiler.com, cesium.com, supabase.com, developers.google.com, location.arcgis.com and mapbhoomi.com. The npm/PyPI registries, cloud.google.com and raw.githubusercontent.com are reachable.