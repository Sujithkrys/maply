# Track: where Claude helps in a real-estate maps and 3D product, and how to build it

**Research note, please read first.** The web-search budget for this workflow run was already used up when this track started, and this session's network blocks most hosts. Both `mapbhoomi.com` and `arxiv.org` failed DNS resolution. I could reach Anthropic's docs (platform.claude.com) and GitHub, so every pricing number and Claude capability limit below comes from the live official docs as of 2026-11-27. Open-source project facts come from the GitHub repos. Indian regulatory facts, competitor features and third-party prices (image models, WhatsApp, Google Maps) come from what I already knew, and they are marked **UNVERIFIED**. Re-check them before any decision. To fix this, allow arxiv.org, mapbhoomi.com and the Indian government portals in the session's network settings, and raise the search limit.

---

## 1. The main design rule: Claude interprets and explains, while your data and code decide

A real-estate product gets judged on facts: plot sizes, facing, distance to the ORR, zoning, approval status and price. An LLM will confidently make up any of these. The pattern that works in every feature below is the same:

1. **Claude turns fuzzy human input into a typed query or plan.** It uses structured outputs or strict tool use.
2. **Deterministic systems produce the facts.** These are PostGIS queries, routing engines, rule engines, constraint solvers and pricing models.
3. **Claude explains the results and cites them.** It only uses tool results or source documents, and it renders no numbers that did not come from a tool.

Anthropic's own docs back this up. The vision docs warn that "Claude's coordinate and localization outputs are approximate" and that Claude "might hallucinate or make mistakes when interpreting low-quality, rotated, or very small images" ([Vision: limitations](https://platform.claude.com/docs/en/build-with-claude/vision)). Structured outputs guarantee schema-valid JSON but do **not** support `minimum`/`maximum`/`multipleOf` or string-length constraints on the wire. Any numeric rule, such as a setback of 1.5 m or more, has to be checked in your code ([Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)). Citations and structured outputs **cannot be combined in one request** (the API returns 400). A grounded answer with citations and a JSON payload therefore need two calls ([Citations](https://platform.claude.com/docs/en/build-with-claude/citations)).

### Current Claude pricing (official, checked 2026-11-27)
From [platform.claude.com/docs/en/about-claude/pricing](https://platform.claude.com/docs/en/about-claude/pricing):

| Model | Input $/MTok | Output $/MTok | Cache hit $/MTok | Batch (50% off) |
|---|---|---|---|---|
| Claude Haiku 5.5 (prompts ≤100K tokens) | 0.10 | 0.50 | 0.01 | 0.05 / 0.25 |
| Claude Sonnet 5.5 | 2.00 | 10.00 | 0.10 | 1 / 5 |
| Claude Opus 5.5 | 4.00 | 20.00 | 0.20 | 2 / 10 |

Other costs that matter here:
- Web search costs **$10 per 1,000 searches** plus tokens. Web fetch has no extra charge.
- The tool-use system prompt adds about 286 tokens on Opus 5.5, Sonnet 5.5 and Haiku 5.5.
- `inference_geo: "us"` adds a 1.1× multiplier. You don't need it.
- Images cost `⌈w/28⌉×⌈h/28⌉` tokens. Claude 4.7+ models accept up to a 2,576 px long edge, which is at most **4,784 tokens per image**. Older models go to 1,568 tokens. A 1000×1000 px image is about 1,296 tokens ([Vision](https://platform.claude.com/docs/en/build-with-claude/vision)).

**Budget for thinking tokens.** Haiku 5.5 and Opus 5.5 run adaptive thinking by default at effort `medium`, and those tokens are billed as output. Set `effort: "low"` on cheap parse routes. The costs below assume this and include a 1.5–2× output buffer.

Exchange rate assumption: about ₹88/USD (UNVERIFIED).

---

## 2. Feature-by-feature assessment

### 2.1 Natural-language map search ("east-facing 200 sq yd plots under 40L near ORR")
- **Who uses it and what they get:** This is high value for Indian plot buyers. Their queries mix units (sq yd, guntha, cents, ankanam), slang ("40L", "1.2 Cr"), facing and landmarks, and filter UIs handle that badly. US portals went this way first. Zillow launched natural-language search in 2023 and a ChatGPT app in Oct 2025 (UNVERIFIED, from memory, could not fetch).
- **How to build it with Claude:** A single call with **structured outputs** that returns a filter object: `{facing:["E"], area_sqyd:{min:180,max:220}, price_inr:{max:4000000}, near:[{feature:"ORR", max_km:5}], approval:["HMDA_LP","DTCP"]}`. Code then compiles it to PostGIS SQL, for example `ST_DWithin(plot.geom, orr.geom, 5000)`. Resolve landmarks ("near Gachibowli", "Kokapet") against your own gazetteer table first, and use a geocoder only as a fallback. Prompt-cache the system prompt and the unit/locality glossary. Note that the minimum cacheable prefix is 512–4,096 tokens depending on the model.
- **Other tools needed:** PostGIS, a locality gazetteer and optionally Valhalla for drive-time filters. Valhalla is MIT-licensed, OSM-based and supports isochrones and matrices ([valhalla/valhalla](https://github.com/valhalla/valhalla)).
- **Cost:** Assume about 3K cached + 100 fresh input tokens and about 300 output tokens. That is **≈$0.0002 on Haiku 5.5** (₹0.02) and ≈$0.004 on Sonnet 5.5. It is cheap enough to make free and not charge credits for.
- **Hallucination risk:** Low, because Claude never emits listings. The risks are a wrong unit conversion (do the conversion in code; Claude only tags the unit) and a wrong landmark (show the parsed filters as editable chips so the user can fix them).
- **Verdict:** **Build first.** It is cheap, it clearly sets you apart, and the risk is low.

### 2.2 Vastu analysis of plot and house orientation
- **Who uses it and what they get:** For Indian buyers this is probably the **most emotionally loaded feature**. Facing (east/north preferred), road position, plot shape (cut corners, extensions) and room placement (kitchen in SE, master bedroom in SW, pooja room in NE) drive real decisions. Many "Vastu compass" consumer apps exist (UNVERIFIED, could not search the app stores). As far as I know, few compute Vastu from a georeferenced plot polygon. That is your advantage: you already hold the geometry.
- **How to build it:** **Do not let Claude "do Vastu".** Build a deterministic rules engine:
  - compute the true-north bearing of each plot edge from the PostGIS polygon;
  - classify facing as the road-abutting edge(s);
  - detect shape irregularities (extensions or cuts in NE/SW);
  - overlay the 16-zone (or 8-direction) grid on the floor plan JSON and score room-zone matches against a versioned rule table.

  Claude's job is to explain the score in plain English, Telugu or Hindi, explain trade-offs and suggest layout changes. It reads the rule table from a cached system prompt.
- **Cost:** About 6K cached + 2K fresh input and about 1.5K output. That is ≈$0.02 on Sonnet 5.5 and ≈$0.001 on Haiku 5.5.
- **Risks:** Vastu schools disagree, so state which rule set is used and let users toggle "strict/moderate". Present it as a cultural preference, not engineering. Using magnetic north instead of true north is a classic bug: compute from geometry, not from the phone compass.
- **Verdict:** **Build early.** It pairs naturally with the 3D house customizer: "move the kitchen to SE, Vastu score 62 → 81".

### 2.3 Plot/layout PDF extraction with vision (developer onboarding)
- **Who uses it and what they get:** Very high, and this is the **supply-side bottleneck**. Developers have layout PDFs or JPEGs (HMDA/DTCP LP drawings, brochures) with hundreds of plots. Digitizing them by hand is the main cost of running a MapBhoomi-like product.
- **What Claude can and cannot do:** Claude reads plot numbers, dimension labels, area tables, road widths, the north arrow, LP numbers and the legend into structured JSON well. It **cannot reliably output precise polygon geometry**, because the docs say localization outputs are approximate.

  Split the pipeline:
  1. OpenCV/vectorization (or a human in a polygon editor) extracts the line work.
  2. The user georeferences the image by dragging 3–4 control points onto satellite imagery.
  3. Claude labels each polygon with its plot number, dimensions and facing from the text, and flags inconsistencies, for example "Plot 47 labelled 200 sq yd but dimensions 30×60 ft = 200 sq yd ✓" or "plot 112 missing".
  4. Code cross-checks every area against the polygon area.

  Dense layouts need **tiling**: crop into 4–9 tiles at ≤2,576 px so small plot numbers stay legible after resizing.
- **Cost:** Assume 4–9 tiles at ≤4,784 tokens each (≈20–45K input) and ≈8–15K output for 200 plots. That is **≈$0.12–0.25 on Sonnet 5.5** and ≈$0.25–0.50 on Opus 5.5. The Batch API halves this for bulk, non-urgent onboarding.
- **Avoid trained floorplan datasets for this.** CubiCasa5k is CC BY-NC 4.0, so non-commercial only ([license](https://github.com/CubiCasa/CubiCasa5k/blob/master/LICENSE)).
- **Verdict:** **Build first, as an internal and developer-side tool.** It has the highest ROI of anything here because it lowers your cost to acquire inventory.

### 2.4 Neighbourhood and infrastructure reports (metro, ORR/RRR, master-plan zoning)
- **Who uses it and what they get:** High, and "upcoming infrastructure" is how Hyderabad and Bengaluru plots are sold. The danger is that this is where brokers already lie, and an AI repeating hype ("RRR coming, price will double") damages trust and could breach RERA advertising norms.
- **How to build it:** The value is in **your curated GIS layers**, not in the LLM: the HMDA master plan land-use zones, BDA RMP zoning, metro alignments (built, under construction, proposed), ORR/RRR alignments, government notifications with dates, schools and hospitals.

  Claude then runs a tool loop: `get_zoning(plot_id)`, `get_infra_within(plot_id, km)`, `isochrone(plot_id, 20min)`, `get_notifications(layer_id)`. It writes a report in which **every claim carries a source and a status** ("proposed, G.O. dated X", not "coming"). Pre-generate reports per locality or layout with the Batch API and cache them. The per-user marginal cost then approaches zero.

  Avoid live web search for this. It costs $10/1,000 searches, it is unpredictable, and it is unverifiable for zoning.
- **Cost:** About 10–15K tool-result tokens and 1.5–2K output over 2–3 loop turns with caching. That is **≈$0.04–0.07 on Sonnet 5.5** on demand, or about $0.02–0.035 batched.
- **Risks:**
  - Master-plan PDFs are hard to digitize, so it is a one-time GIS effort per city.
  - Plans are revised: HMDA's jurisdiction expansion and the draft BDA RMP-2041 (UNVERIFIED specifics).
  - Show "data as of" dates.
- **Verdict:** **Build, but only on curated data.** It works well as a paid credit feature ("Plot Due-Diligence Report").

### 2.5 Document/legal checks (EC, title, LP/DTCP/HMDA approval, RERA)
- **Who uses it and what they get:** Very high. Title fraud and unapproved layouts are the top fears of plot buyers.
- **Liability: this is the most dangerous feature.** In India, the practice of law, including advisory work, is reserved to enrolled advocates under the Advocates Act 1961. The Supreme Court in *Bar Council of India v. A.K. Balaji* (2018) treated advisory work as practice of law (UNVERIFIED, from memory, could not fetch).

  Anthropic's Usage Policy also treats legal advice as a **high-risk use case**. It requires a qualified human in the loop and disclosure that AI is used (from memory; the policy is at [anthropic.com/legal/aup](https://www.anthropic.com/legal/aup), not fetched).

  A wrong "title is clear" answer on a ₹40L plot is a lawsuit.
- **What to build instead:** A **document organizer and checklist**, not an opinion.
  - Claude extracts the parties, survey numbers, dates, the transaction chain and the LP/permit numbers from the EC/sale deed with **citations** to page locations. `cited_text` doesn't count toward output tokens.
  - It builds an ownership-chain timeline and flags gaps ("no transaction 2009–2014", "seller name differs from EC entry 3").
  - It cross-checks the LP number against your approved-layouts table and the RERA registration against the state RERA site.
  - It outputs "questions to ask your lawyer". Upsell a partnered advocate's review for a fee.
- **Cost:** A 10–15 page scanned EC/deed at about 1.5–4.8K tokens per page is 30–60K input tokens. That is **≈$0.10–0.15 on Sonnet 5.5** or ≈$0.20–0.30 on Opus 5.5.
- **Risks:**
  - Scanned Telugu/Kannada documents of poor quality. OCR quality on Indic-script scans is **UNVERIFIED** and must be tested on 50+ real documents before launch.
  - Forged documents. Claude cannot detect forgery; the vision docs say it can't even judge whether an image is AI-generated.
  - DPDP Act obligations for personal data in deeds. The DPDP Rules were notified Nov 2025 with phased compliance (UNVERIFIED).
- **Verdict:** **Build in phase 2 as "Document Summary + Red-Flag Checklist + lawyer handoff".** Never as "title verification".

### 2.6 AI-generated house designs and floor plans for a plot, with setbacks
- **Who uses it and what they get:** High, and this is the "wow" bridge between a plot map and the 3D house customizer: "Show me a 2BHK east-facing duplex on this 30×40 plot".
- **What the research shows:**
  - The academic generators (House-GAN, House-GAN++, HouseDiffusion, Tell2Design) are poor commercial foundations. HouseDiffusion is **GPL-3.0**, has three commits and its README says the code "has not been cleaned" ([repo](https://github.com/aminshabani/house_diffusion)). Tell2Design's dataset is **CC BY-NC 4.0** ([repo](https://github.com/LengSicong/Tell2Design)). House-GAN is trained on Japanese LIFULL apartments ([repo](https://github.com/ennauata/housegan)), and RPLAN is academic-use (UNVERIFIED).
  - None of these models knows Indian independent-house typologies, setbacks or Vastu.
  - The pattern that holds up is **"LLM proposes, solver disposes"**. Holodeck (CVPR 2024, Apache-2.0) has an LLM generate a scene spec and then uses a DFS/MILP layout solver ([allenai/Holodeck](https://github.com/allenai/Holodeck)). LayoutGPT (NeurIPS 2023, MIT) has an LLM emit JSON layouts, including 3D indoor scenes ([repo](https://github.com/weixi-feng/LayoutGPT)).
- **MVP architecture:**
  1. A **setback/FAR calculator in code** from the state building rules (Telangana building rules G.O.Ms.168 of 2012, BBMP bylaws; UNVERIFIED specifics). Its inputs are plot dimensions, road width and plot area; its output is the buildable envelope polygon and the maximum built-up area.
  2. **Claude creates a design program as JSON** with strict schema: rooms, target sizes, adjacency, floor, Vastu zone preference and stair position.
  3. A **deterministic grid or rectangle-packing solver** places rooms inside the envelope. Use a small custom solver or OR-Tools CP-SAT.
  4. A **validator** checks min room sizes, setbacks, stair, ventilation and the Vastu score, and feeds failures back to Claude (2–4 iterations).
  5. **Parametric three.js extrusion:** walls at 230 mm, door and window openings, slab, parapet and a few style presets.
  6. Optionally export IFC with IfcOpenShell (LGPL-3.0 core, [repo](https://github.com/IfcOpenShell/IfcOpenShell)) and view it with That Open components (MIT, three.js-based, [repo](https://github.com/ThatOpen/engine_components)).

  Natural-language edits ("bigger kitchen, add a pooja room in NE") become JSON patch operations on the same program.
- **Cost:** About 6K cached + 2K fresh input and 2–3K output per iteration, times 3–4 iterations. That is **≈$0.08–0.15 per design on Sonnet 5.5** and ≈$0.15–0.30 on Opus 5.5.
- **Risks:** Users will treat outputs as buildable plans. Watermark them "concept only, not for sanction; consult a licensed architect". The solver is the real engineering effort, about 3–6 weeks for a decent rectangular-room solver.
- **Verdict:** **Build, as the signature paid feature, but scope it to rectangular rooms, 1–2 floors and standard plot sizes (20×30 to 40×60 ft).**

### 2.7 Interior restyling from photos
- This is an **image-model job, not a Claude job.** Use an image editing model such as Gemini image editing, Flux Kontext or OpenAI image edit. Prices are roughly $0.03–0.08 per image (UNVERIFIED, current prices not checked).
- Claude adds little beyond writing the style prompt. It is a crowded, commoditized category. The output is also **misleading in listings** if used as "virtual staging" without a label.
- **Verdict:** **Defer or avoid for MVP.** If you add it later, label every output "AI-generated visualisation".

### 2.8 Price estimation
- LLMs should **never generate price numbers.** India has no open transaction-price feed comparable to US MLS data. Listing prices are inflated, and the government guidance and market values (Telangana registration and stamps "market value", Karnataka guidance value) lag reality.
- Build a simple hedonic or gradient-boosted model on your own listings plus the guidance value. Show a **range plus comparables**, and let Claude explain the drivers ("about ₹X/sq yd above guidance; 3 comps within 2 km").
- In India, formal valuations fall under the registered-valuer regime of the Companies (Registered Valuers) Rules 2017 (UNVERIFIED). Call it a "price indicator", not a "valuation".
- **Verdict:** **Later.** Claude's part (the explanation) is cheap; the model and data are the real work.

### 2.9 Chat with a listing or layout
- This is RAG over the listing's documents, brochure and amenities, plus PostGIS tools for distances and the plot-availability table.
- Cost on Sonnet 5.5 is about $0.005–0.02 per turn with caching; on Haiku 5.5 it is under $0.001.
- It is useful, but it overlaps with 2.1 and 2.4. **Fold it into a single "Ask this layout" panel** rather than a separate chatbot.

### 2.10 WhatsApp sales assistant for developers (B2B)
- **Who pays and why:** High willingness to pay. Indian plot developers live on WhatsApp leads. A bot that answers "is plot 47 available, what's the price, send me the layout" from **live inventory** and books site visits is something they already pay agencies for.
- **How to build it:** WhatsApp Cloud API webhook → Claude with tools (`check_plot`, `send_layout_image`, `book_site_visit`, `handoff_to_human`). Prompt caching keeps each turn cheap: ≈$0.005–0.02 on Sonnet 5.5 or ≈$0.001 on Haiku 5.5.
- **Risks:**
  - Meta charges per message in India, about ₹0.8 per marketing template; service replies inside the 24h window are free (UNVERIFIED).
  - Meta's 2026 policy restricts *general-purpose* AI assistants on the WhatsApp Business API while allowing business-specific bots (UNVERIFIED, could not verify). Keep the bot narrowly scoped.
  - Developers will want price negotiation. Forbid the bot from quoting discounts.
- **Verdict:** **Build in phase 2 as the B2B revenue line.** It likely brings in more money than consumer credits.

---

## 3. Parametric 3D houses from LLM-made JSON: what's practical

| Approach | Practical for MVP? | Why |
|---|---|---|
| LLM → room-program JSON → solver → three.js extrusion | **Yes** | Deterministic, editable, cheap, fully under your control. Matches the Holodeck/LayoutGPT pattern. |
| LLM writes three.js or Blender Python directly | No (production) | Fragile, non-deterministic, and running generated code needs sandboxing. |
| BlenderMCP (36k stars, MIT) | **Internal only** | Good for marketing renders and asset prep. Its socket server has "no authentication or encryption", `execute_blender_code` runs arbitrary Python and safe mode is off by default ([repo](https://github.com/ahujasid/blender-mcp)). Not something to expose to users. |
| Text/image-to-3D (TRELLIS MIT, 16GB+ GPU; Hunyuan3D-2) | Props only | They produce meshes (GLB), not editable, dimensionally accurate buildings. Fine for furniture and trees. Hunyuan3D's license **excludes the EU, UK and South Korea** and needs a separate license above 1M MAU ([LICENSE](https://github.com/Tencent-Hunyuan/Hunyuan3D-2/blob/main/LICENSE)); TRELLIS needs an NVIDIA GPU with 16GB or more ([repo](https://github.com/microsoft/TRELLIS)). |
| Text2BIM-style multi-agent BIM generation | Later | Promising (LLM agents call BIM APIs plus rule checking) but research-grade; could not fetch the paper (arXiv blocked). |
| IFC export (IfcOpenShell) and IFC viewer (That Open) | Phase 2 | Useful when architects and developers want handoff files. |
| build123d / CadQuery (BREP) | No | Mechanical CAD (STEP/STL); wrong tool for architecture ([build123d](https://github.com/gumyr/build123d)). |

**Suggested JSON schema (sketch):** `{plot:{w_ft,d_ft,facing,road_sides[]}, envelope:{setbacks_m:{front,rear,left,right}} /*computed by code*/, floors:[{level, rooms:[{id,type,target_area_sqft,min_w_ft,zone_pref,adjacent_to[]}], stair:{type,position}}], style:{facade,roof,material_preset}}`. Claude only fills `floors` and `style`. Code owns `envelope`, and the solver owns the coordinates.

**About the Claude Agent SDK:** It is Claude Code packaged as a library with file and bash tools ([repo](https://github.com/anthropics/claude-agent-sdk-typescript)), under Anthropic's Commercial Terms. **It is the wrong tool for these consumer features.** The plain Messages API with tool use, structured outputs and prompt caching covers everything above with less latency and cost. Use the Agent SDK or Managed Agents only for back-office jobs, such as an agent that digitizes a new master-plan PDF set into GIS layers with a human reviewing the result.

---

## 4. Credit economics (rough)

| Feature | Model | Est. cost/use | Suggested credits (1 credit ≈ ₹1) |
|---|---|---|---|
| NL map search | Haiku 5.5 | ~$0.0002 | Free |
| Vastu explanation | Haiku/Sonnet 5.5 | $0.001–0.02 | 5 |
| Ask-this-layout chat turn | Sonnet 5.5 | $0.005–0.02 | 1–2 |
| Neighbourhood report (on demand) | Sonnet 5.5 | $0.04–0.07 | 49 (or pre-generated) |
| AI house design (3–4 iterations) | Sonnet 5.5 | $0.08–0.15 | 99 |
| Document summary + red flags | Sonnet/Opus 5.5 | $0.10–0.30 | 149 + lawyer upsell |
| Layout PDF digitization (developer) | Sonnet 5.5 (Batch) | $0.06–0.25 | B2B subscription |

Gross margins on Claude spend are high at these prices. The real costs sit elsewhere: GIS data curation, the solver, payments (Razorpay plus GST), and abuse. Per-user rate limits and a hard per-request `max_tokens` cap are mandatory, because one scripted user can burn through your Claude credits.

---

## 5. Ranked recommendations

**Top 5 AI features to build first**
1. **Natural-language map search**, structured output to PostGIS filters. Cheap, it sets you apart, low risk, and it makes the map feel "AI-native" in the okara-style UI.
2. **Layout PDF/image digitization assistant (developer side).** Claude labels and cross-checks while humans and code own the geometry. It cuts your inventory-onboarding cost.
3. **AI house concept designer**: Claude program JSON → setback calculator → solver → three.js. This is the signature paid feature and is tied to the 3D customizer.
4. **Vastu score and explainer** from the real plot polygon and floor-plan JSON. Deterministic engine, Claude explains it, and it reruns live as the user edits the 3D house.
5. **Grounded neighbourhood and infrastructure report** from curated GIS layers with source and status on every claim, pre-generated in batch.

Phase 2: the WhatsApp developer sales bot (B2B revenue), and the document summary with red-flag checklist and advocate handoff.

**Features to avoid or defer**
- **"AI title verification" or any legal opinion.** Unauthorized-practice and liability exposure, plus Anthropic's high-risk-use requirements.
- **LLM-generated prices or "valuations".** No reliable Indian transaction data, and it destroys trust.
- **Interior restyling as a core feature.** Commodity, not Claude, and misleading if unlabeled.
- **Open-web-search-powered "future growth" predictions.** Hype amplification, plus possible RERA advertising problems.
- **Text-to-3D mesh generation for houses.** Not editable or dimensionally correct; licensing traps (Hunyuan3D).
- **Building on House-GAN/HouseDiffusion/Tell2Design/CubiCasa.** GPL or non-commercial licenses, and wrong typology.
- **Exposing BlenderMCP or LLM-generated code execution to end users.**
