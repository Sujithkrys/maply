# Broker Studio v1: product brief (pilot name: maply)

**Status:** draft, 27 Nov 2026. This brief replaces the "who pays" section of the research report. The founder's direction is now fixed: **brokers come first, the product is several small services, and buyers pay with maply credits.** The company holds Claude API credits and uses them as its own cost of running the service. Customers only ever buy maply credits.

## 1. The customer and the job

A broker (channel partner) works 20–30 plots or flats at once across a few projects. To close a deal, they have to *show* each client the unit:
- where it is
- which way it faces
- what the layout and community look like
- what could be built on it
- how the inside could look

Today they forward the developer's brochure PDF and layout JPEG on WhatsApp, and maybe a Google Maps pin.

**Job to be done:** "In a few minutes, on my phone, turn the developer's material for *this* unit into something polished and branded with my name that I can send or show to *this* client."

## 2. v1 services (each one costs credits and produces a download or share link)

| # | Service | Input the broker actually has | Output | Who does the work | Credit idea* |
|---|---|---|---|---|---|
| 1 | **Layout presentation** | Layout JPEG or PDF from the developer (WhatsApp quality) | Clean redrawn layout: plot highlighted, available plots marked, dimensions, road widths, **N arrow and facing**, amenities legend, broker branding. PNG, PDF and link | Claude vision reads plot numbers, dimensions, north arrow and legend. Code builds the geometry. The broker confirms the plot | 20 |
| 2 | **Directions / facing sheet** | Output of #1, or flat floor plan | Facing, road sides, corner or not, and Vastu zone overlay (deterministic rules; Claude only explains) | Code + Claude | 5 |
| 3 | **Location and community map** | Project name or map pin | Branded map image: project on satellite with ORR, metro, schools and hospitals at real distances, plus a community amenities callout | MapLibre + Esri imagery + curated POIs; Claude writes captions from tool data only | 10 |
| 4 | **3D plot scene** | Output of #1 | 3D view of the plot with its compound wall, roads and neighbours, plus a **concept house** (pick a G/G+1/G+2 template that fits the setbacks). Stills, a 360° orbit video and an interactive link | three.js parametric engine; Claude turns "3BHK east-facing duplex" into parameters | 50 |
| 5 | **Interior concepts** (flats/villas) | Floor plan image or photos of the empty flat | 3–4 furnished concept images in a chosen style | **An image-generation model, not Claude.** Claude only writes the brief. This is a separate vendor with a separate cost | 40 |
| 6 | **Unit one-pager** | Outputs of #1–#5 | One branded page: unit facts, layout, map, 3D, interiors, **project RERA number + QR + agent RERA number**, "artist's impression" labels | Template engine | 10 |
| 7 | **Project library** (shared) | n/a | The first time any broker digitises a project, the clean layout is saved; later brokers start from it | Platform | Free reuse |

*Indicative values, assuming 1 credit ≈ ₹1. Set them from measured cost per output; see the research report §6–7.

**Why the project library matters most.** In a given city, dozens of brokers sell the *same* projects. When the first broker digitises a layout, it can serve everyone after them. That:
- cuts AI and QA cost per output
- makes the product faster every week
- builds a database of projects and layouts no single broker could build alone

It also needs rules:
- Who can see what? Every broker sees the layout; nobody sees anyone else's clients or branding.
- Layouts are versioned against the sanctioned plan.
- The developer can ask for correction or removal.

## 3. What I'd push back on (please read)

1. **Brokers don't spend much, and some tools reach them free.** MapBhoomi's channel-partner portal gives brokers branded share links for free when the *developer* pays (₹30k+ per layout).
   - Our pitch has to be: works for *any* project, takes minutes, looks far better, and covers things the developer didn't give them (3D, interiors, facing sheets, location maps).
   - Expect ₹199–999 packs, not big subscriptions. **Validate with 10 brokers before building**: show mockups, ask them to pre-buy a ₹199 pack.
2. **Inputs are messy.** WhatsApp-compressed layout JPEGs are often skewed or cropped, and plot numbers can be a few pixels tall.
   - Service #1 needs a quick "confirm your plot and the north arrow" step, plus tiling for small text.
   - It must never present a guessed dimension as fact.
   - Test on 30 real broker-forwarded layouts before promising quality.
3. **Interiors are an image-model job.** Claude can't generate images, so #5 needs a second AI vendor. Its per-image cost has to be checked and priced into credits.
   - Keeping the same room consistent across 4 shots is hard.
   - Ship it after #1–#4.
4. **RERA exposure falls on the broker, so the product has to protect them:**
   - Brokers must be RERA-registered agents. Section 10 bars agents from facilitating unregistered projects.
   - Every output auto-stamps the **project's RERA number, the Authority website/QR and the broker's agent number**.
   - Warn or block when a project has no RERA number.
   - Every 3D and AI visual is labelled **"Artist's impression, not part of the sanctioned plan"**. Section 12 lets a buyer claim compensation over misleading ads and models.
5. **Avoid lead or success fees** from brokers or developers, or we risk being treated as an agent ourselves. Keep the model to credits for outputs.
6. **Mobile first.** Brokers live on WhatsApp and mid-range Android phones. Outputs need to be WhatsApp-ready (image ≤1–2 MB, short MP4, link preview). The 3D viewer needs the performance budget in research §5.

## 4. Suggested build order

1. **Layout presentation (#1) + facing sheet (#2) + unit one-pager (#6)**, with the project library and credits wallet. This alone is a usable product.
2. **Location and community map (#3).**
3. **3D plot scene (#4)**, starting with 3–4 house templates and one state's setback table.
4. **Interior concepts (#5)**, after choosing the image vendor and checking costs.
5. Later: a developer side (publish an official layout to the library), WhatsApp bot, video walkthroughs.

## 5. Credits (unchanged principles)
- Customers only ever buy **maply credits**, for maply services. We never sell or expose Claude or "Claude credits", and there is no open chat box.
- Show the credit price on the button. Refund automatically if a job fails.
- Purchased credits are valid 12 months. Credits cannot be cashed out, transferred, or spent on third parties (RBI closed-system PPI).
- Our Claude credits are a cost subsidy that expires. Price features at full API cost so margins hold once those credits run out.

## 6. Open questions for the founder
1. Plots only at first, or plots and flats? This decides whether interiors (#5) are in v1.
2. Which city first?
3. Telugu/Hindi output on the one-pager from day one?
4. Should the broker's logo and phone be on every output by default?
