# Plot environment: critique and target spec (premium pass)

**Founder (28 Nov 2026):** "for plots the building was good, but the trees, roads, grass and besides house and all the environment was not at all good, so work on those and get premium assets and must build by yourself."

**Scope:**
- The house and its own compound wall and gate stay as they are.
- Everything around the house gets rebuilt to a premium standard:
  - trees, shrubs, lawn, soil
  - road, kerbs, footpaths, drains
  - street furniture, poles and wires
  - neighbours, vacant plots, the horizon
- We build all of it ourselves: procedural geometry, procedural, canvas or shader textures, and the CC0 assets already installed.
- `@pmndrs/assets` 1.7 has HDRIs, detail normals, matcaps and a cloud texture, but no vegetation or street models. So **every environment asset is built in code**.

**Setting:**
- A Hyderabad gated plotted layout, 2 to 5 years after launch.
- Some lots are built (G+1 and G+2 houses) and many are still vacant, with red soil.
- Avenue trees are mature. The colony has a park.

**Audience:** clients open a broker's link on a mid-range Android phone. The scene must look premium in the first 10 seconds and hold 45–60 fps on Standard.

Before renders, kept for the before/after review: the session scratchpad `env/before/` (contact sheets `before_sheet_desktop.jpg` and `before_sheet_phone.jpg`; the ~10 night frame was re-shot after the refactor, because a concurrent night-lighting change blanked the first capture).
- Plots: sunrise-meadows~42, ~23, ~10 (corner), ~81, aranya-greens~3.
- Views: phone and desktop hero, plus golden, night, top, front, empty-plot and Lite views of ~42 and the corner plot.

## 1. Critique (environment only)

| Element | What the client sees now |
|---|---|
| **Trees** | Two styles that don't match. The library ashoka and neem use leaf cards and read as realistic, but the ashoka is a neon "Christmas tree" green. Next to them sit "model trees": 4–7 faceted icosahedron blobs on a straight 7-sided stick. They read as lollipop or Lego placeholders with a plastic sheen, and every one has the same silhouette, trunk and crown height. There are no palms, no flowering trees and no understorey. The street trees stand on an exact 8.5 m grid. The yard trees of the neighbours either side are huge and cut the frame edges. |
| **Tree shadows** | Large, hard, nearly black shadow shapes from off-frame trees and poles lie across the foreground asphalt in every hero view. They read as dirt, not shade. |
| **Shrubs, hedges, beds** | Hedges are perfect green boxes. Shrubs are 2–4 green balls. Flower beds are scattered icosahedron beads. There are no crotons, hibiscus, ixora or golden duranta, and no ground cover or edging plants. |
| **Grass and lawn** | One flat, saturated yellow-green covers everything: verges, park, neighbours' lots and the ground to the horizon. It reads as a golf course or a game board. It has no mow stripes, no dry patches and no colour variation. Edges are hard 90° rectangles with no soil or tuft transitions at kerbs, walls and tree bases. |
| **Soil** | Soil is used only as a box under planters. There is no Deccan red-brown laterite anywhere, although it is the defining ground colour of a Hyderabad layout. |
| **Road** | The carriageway is a uniform blue-grey slab and fills 35–45% of the phone frame, so it is the biggest surface on screen. There is no visible texture at viewing distance. It has a single bright centre dash and nothing else: no patches, seams, wheel-track wear, edge lines, manholes or speed breaker. At golden hour it turns navy or purple-black. |
| **Junction (corner plot)** | Square 90° kerb corners and square paved infill. It reads as a CAD drawing, with no kerb radii, ramps or crossing. |
| **Kerbs** | A thin, uniform pale strip with no joints or bevel. There are no drop kerbs at gates and no painted kerbs at the junction. |
| **Footpaths** | Grey pavers tile too regularly and the footpath runs flat straight into gates, with no crossovers. There are no tree pits or tree guards on the verge. |
| **Drains** | None. Real colonies have covered RCC storm drains with cast-iron grates. |
| **Street furniture** | The only fixture is the library lamp post at the hero's gate. There is no rhythm of street lights, no electricity poles or wires, no transformer, no bins, no street-name board and no benches in the park. |
| **Night** | Only the hero is lit. The street and the park are black, the road can't be read, and there are no pools of light (the art direction asks for both). Every neighbour window has the same uniform orange glow. |
| **Neighbour houses** | Near-identical cream boxes: three tints of about #EFE9DF on hero-white, so the hero doesn't stand out. Windows are tiny and punched. There are no balconies, grills, railings, parapet detail, staircase head-rooms with Sintex tanks, solar heaters, porches, gates or pillared compound walls. Front walls are plain 0.85 m blocks with box hedges. The roofs are flat and empty, which is obvious in the Top view. The two side lots take up a third of the frame each. |
| **Empty plots** | There are no vacant lots in the context at all, which is unrealistic for a plotted layout. The empty-plot template itself is a bare soil slab with survey pegs in a full-lawn neighbourhood. |
| **Others' boundary walls** | Plain blocks only. Rubble, MS grill and precast walls are missing, and there are no gates. |
| **Background and horizon** | The "tree line" is a row of faceted icosahedron mounds at 40–60 m. They read as low-poly green mountains, too saturated, too tall and too close, and they repeat. They add to the faceted hills that the sky shader (SunRig) also draws. There is no layering (near trees, far tree line, haze) and no landmarks such as distant towers, palms or a water tank. |
| **Scale cues** | Only two toy-like white scooters. There are no parked cars on the street, no people and no cycles. |
| **Colour harmony** | Greens are yellow and high-chroma against a cool sky and a warm grade. Neighbours are cream on cream. Asphalt is cold. At golden hour the road goes blue-purple. At night everything is a blue-teal monochrome. |

**Verdict:** the context reads as placeholder blockout, so it undercuts the premium house. The single biggest wins are, in order:
1. Replace the blob trees with real-silhouette species.
2. Give the ground variety: red soil, vacant lots, lawn variation and soft edges.
3. Turn the road foreground into a detailed, worn, believable street with kerbs, drains, lights and poles.
4. Make the neighbours read as real G+1 and G+2 South Indian houses that are calmer than the hero.

## 2. Target look: premium stylised-realistic South Indian colony

**Principles:**
- **Real silhouettes, simplified surfaces.** Shapes are true to the species or object; textures are clean and procedural, never noisy photo-bash.
- **Hierarchy.** The hero is the most saturated and most contrasted object. Context is lighter, warmer and 20–35% less saturated, and haze increases with distance.
- **Variation everywhere, repetition nowhere.** Use seeded per-instance scale, rotation, tint and species mix, and world-space macro noise on every ground material to kill tiling.
- **Deterministic.** Every random stream is seeded, so the same plot looks identical on every phone, thumbnail and share.

### Palette (sRGB, before grade)

| Surface | Colours |
|---|---|
| Lawn (Bermuda / Mexican grass) | base #5E7D3E–#6F8B47; mow stripes ±5% value; dry patches #9C9662 |
| Verge grass | drier and patchier, #738848 with straw #A39E6A |
| Laterite soil | #8A5A3C, dry #A0694A, murram / gravel #B08A64 |
| Asphalt | #3E3F42 (albedo ≈ 0.08); wheel tracks #55555A; patches #2E2F31; oil band slightly darker at the centre |
| Kerb | precast concrete #B9B4AA; at the junction and colony gate only, painted black #1D1D1D and yellow #E3B23C |
| Footpath | grey interlocking pavers #8F8B84 with a terracotta border course #A45A3E |
| Neighbour paints (desaturated pastels) | sand #EAD9C0, peach #E6CBB8, sage #D9DFD0, powder blue #D8E2E6, lemon #EFE3B8, lilac #E3D3DE; trims #F2EEE6; grills #2B2B2D |
| Foliage greens (hue 75–110°, saturation 30–45%, value 28–45%, never neon) | neem #4E6B35, rain tree #56703A, mango #3B5A2C, ashoka #3F6A2E (glossy), gulmohar #5E7A3A with flame flowers #E0502A, coconut fronds #7A8A3E with yellowed old fronds #A89A4E, bougainvillea #C8327A and #E46AA0 |

### Species and planting

| Species | Where | Form |
|---|---|---|
| Neem (Azadirachta indica) | avenue, verges, backyards | 8–12 m, rounded open crown, fine pinnate leaves, dark fissured bark |
| Pongamia (kanuga) | avenue | 7–10 m, dense glossy dome; can share the neem rig with a different leaf card and tint |
| Rain tree (Samanea saman) | park | 10–15 m crown spread, umbrella shape with low sweeping limbs |
| Gulmohar (Delonix regia) | park, a corner lot | flat-topped spreading crown, ferny leaves, red-orange flower clusters |
| Coconut palm | backyards, park edge, horizon | 8–12 m curved ringed trunk, 14–18 fronds, nut cluster |
| Ashoka (Polyalthia pendula) | rows along compound walls | 6–9 m columnar, weeping, dark glossy |
| Mango | backyards | 6–9 m dense dark dome |
| Shrubs | gardens, park borders | bougainvillea cascading over walls, crotons (variegated yellow / red / green), hibiscus (red), ixora (red / orange clusters), golden duranta clipped hedges (lime), areca palm clumps, tulsi |
| Ground cover | bed and lawn edges | wedelia, spider lily edging, mulch or soil circles 1–1.5 m round tree bases with brick or MS tree guards |

### Ground

**Lawn:**
- Mow stripes 0.6–0.9 m wide.
- Macro colour patches 3–8 m across.
- Dry, worn lines where people walk.
- Darker, richer grass in tree shade.
- Soft edges: a 0.1–0.2 m soil or bevel transition with scattered tufts at pavers, walls and kerbs. No hard rectangle meets a wall.

**Verges:** patchier, with soil showing at tree pits and near the kerb, plus tufts.

**Beyond the lots:** dry grass and laterite mixed with a world-space macro shader, fading into haze.

**Vacant plots (2–4 in the context):**
- Laterite with tyre tracks and gravel.
- Wild-grass and parthenium patches.
- Corner boundary stones painted white and red.
- A plot-number stone.
- One "Plot for sale" board.
- On one lot, a sand and brick heap.

### Street

**Colony road:**
- 6–9 m carriageway in a 30–40 ft right of way, with a 2% camber.
- Fine aggregate, lighter wheel tracks and a darker centre oil band.
- 3–6 crisp-edged patch repairs and a few sealed cracks.
- Faded centre dashes (3 m dash, 4.5 m gap, 60% faded), optional edge lines.
- Round cast-iron manhole covers about every 30 m.
- One speed breaker with black and yellow stripes near the junction.

**Kerbs:** precast 150 × 300 mm sections with 0.6 m joints and a bevelled top, curved at the junction (3–4.5 m radius), with drop kerbs at every gate crossing.

**Footpath:** 1.5 m of interlocking zigzag or dumbbell pavers with a coloured border course. Tree pits in the verge with guards.

**Storm drain:** a covered RCC slab drain about 0.45 m wide along the plot frontage, with cast-iron grates every 6 m or kerb inlets every 15 m.

**Street lights:**
- 7.5–9 m galvanised octagonal poles with a single LED arm, on one side, 25–30 m apart.
- Each lamp point goes into `k.lamps`, so night lighting gives 12–15 m warm-white pools on the road.
- Keep clear of the hero's default library lamp post at `x = side × (W/2 − 0.6), z = D/2 + 1.15` (templates.ts `plotDefaults`).

**Electricity:**
- 9 m PSC poles (tapering rectangular section) with cross-arms and insulators.
- 3–4 sagging conductors spanning 30–40 m with a sag of 2–3% of the span, as catenary curves.
- Service drops to a few houses.
- One 2-pole transformer structure with a fence and meter boxes, away from the hero frame.

**Scale cues:**
- 2–3 parked cars (hatchback or sedan, satin "model" finish) and 2–4 two-wheelers at the kerb.
- A cycle, a few bins and a street-name board.
- 2–3 simplified people (optional).

### Neighbourhood

**Houses:**
- Mix: G+1 60%, G+2 25%, G 15%.
- Plain pastel paints with white trims.
- Front balcony with an MS grill or glass railing.
- Window grills and chajjas.
- Parapet with simple steps or jali.
- Staircase head-room (mumty) with a black or blue Sintex tank, 1000–2000 L.
- Solar heater on one house in three.
- Portico or car porch.
- 1.5 m compound wall with pillars and a coloured MS gate.
- Name board, a parked two-wheeler or car, potted plants or a tulsi.
- One or two with a Mangalore-tile sloped canopy.

**Hierarchy:** the two adjacent lots stay lower or set back, lighter and less saturated, with planting in front so the hero reads first. Varied storeys, setbacks and roof clutter break the skyline.

**Other lots' walls:** a mix of rendered and painted, exposed rubble, precast panel and MS grill walls, with gates.

**Park:**
- Railing and low wall.
- Lawn with a walking track.
- Rain trees and gulmohar.
- Benches, lights, a few palms.

**Horizon, in three layers:**
1. A near tree line at 60–90 m: instanced mid-LOD trees with mixed species, including palms.
2. A far tree line at 150–300 m: two alpha silhouette strips with 30–60% haze tint.
3. A few distant G+14 apartment towers and a water tower at 400–800 m, heavily hazed, to signal the Hyderabad outskirts.

Retire the faceted mounds. Haze colour follows the sky's horizon colour for each mood.

### Moods

**Golden hour:**
- Asphalt reads warm grey, not blue (cap environment reflection on road materials).
- Foliage is backlit (subtle translucency in the foliage shader).
- Long soft shadows.

**Night:**
- Street-light pools.
- Neighbour windows vary: some dark, some bright, two colour temperatures.
- Porch lights at neighbours' gates.
- The road is readable; the park is dim but legible.

## 3. Budgets (per plot scene, phone)

Standard targets a mid-range Android (Adreno 610 / Mali-G57 class) at 45–60 fps. Lite targets low-end at 30 fps or more.

**Current state:**
- The context kit is about 35–42k triangles in 22–23 material buckets.
- The house kit is about 22–38k triangles.

| Element | Standard tris | Lite tris | Draws (Std / Lite) | Textures |
|---|---|---|---|---|
| Street trees (12–16) | 30k | 8k | 4 / 2 | shared leaf-card atlas 2048² (Lite 1024²) + bark 512² |
| Park and yard trees (20–30) | 25k | 6k | 3 / 2 | same atlas |
| Horizon (near line, far strips, towers) | 6k | 3k | 3 / 2 | silhouette strip 1024×256 ×2 |
| Hero-plot planting (beds, shrubs, hedges, bougainvillea) | 25k | 10k | 4 / 3 | leaf atlas |
| Grass tufts (hero lawn edges + verges within ~20 m) | 20k | 0 | 1 / 0 | tuft card 256² |
| Ground (lawn, soil, verges, vacant lots, beyond) | 2k | 2k | 3 / 3 | 512² recipes + world macro noise (no extra textures) |
| Road, kerbs, footpaths, drains, markings, manholes | 15k | 8k | 5 / 4 | asphalt 512² ×3 maps, paver 427², decal / marking atlas 1024² |
| Street furniture (lights, poles, wires, transformer, guards, bins, boards) | 20k | 8k | 4 / 3 | metal / concrete library maps |
| Parked cars + two-wheelers (+ people) | 25k | 10k | 4 / 3 | library |
| Neighbour houses (6–9 lots) | 60k | 25k | 12 / 8 | library paints (≤ 8 tints) |
| Vacant plots (2–4) + others' walls and gates | 10k | 5k | 3 / 2 | soil / murram recipe |
| **Environment total** | **≤ 240k** | **≤ 85k** | **≤ 46 / 32** | **≤ 24 MB / 12 MB** |

**Rules:**
- **Draw calls.** Every distinct `{ id, tint }` Mref is its own material and draw call (Kit buckets by tint). Cap tints per builder (neighbourhood ≤ 8 paints). Prefer a few shared tinted materials over per-object colours. If per-instance colour is needed, use `InstancedMesh.instanceColor` (vegetation) instead of new tints.
- **Instancing.** Repeated vegetation and furniture use `InstancedMesh`, one draw per species and LOD. `mergeStatic` in the studio leaves instanced meshes alone. Static, unique pieces go through the Kit, which merges them per material.
- **Shadows.** Only trees within about 30 m of the hero cast shadows. Far trees, horizon, grass tufts and ground cover never cast. On Lite the shadow map is baked once (`ShadowBake`), so nothing may animate shadows.
- **Wind.** Use the existing `WIND` uniform (lib/scene/vegetation/wind.ts) only. It must stay switchable off for HD renders and recordings.
- **Textures.** Procedural only, generated once and cached. Ground tiles ≤ 2 m at ≤ 256 px/m. Atlases rather than many small textures. Lite halves atlas resolution.

### LOD plan (distance from the orbit target, the house)

| Band | Trees | Shrubs and tufts | Neighbours |
|---|---|---|---|
| Near < 25 m | full card trees: branching skeleton (3 orders) + 400–900 leaf cards, 2.5–5k tris | full | full detail (balconies, grills, tanks) |
| Mid 25–60 m | clustered cards, 150–250 cards, 600–1.2k tris | clipped shapes only, no tufts | merged massing + key details (tank, parapet, balcony slab) |
| Far > 60 m | camera-facing impostor or crossed quads from a species impostor atlas, 2–8 tris | none | massing only |
| Horizon | silhouette strips + instanced far quads | none | none |

- LOD is chosen at build time from distance to the plot centre: the orbit is limited and the hero is always the target. A runtime switch is optional (THREE.LOD on instanced groups) and must never pop inside the hero frame.
- **Lite:** shift every band one step closer (mid from 15 m, impostors from 35 m). No tufts. No ground-cover cards.

## 4. Ownership: three builders, no shared edits

`context()` in `lib/scene/arch/site.ts` orchestrates:
1. Derive the shared `ContextLayout`.
2. `buildStreet(k, L, rand)`.
3. `buildNeighbourhood(k, L, { rand, neighbours })`.

The random stream is shared in that order, so scenes are byte-identical to the previous version. To decouple, a builder may switch to its own `rng(L.seed + N)` when it rebuilds its part.

The refactor was checked to be byte-identical: context and house kits for 5 plots × 5 templates produce the same positions, normals, UVs, props, lamps and tree spots.

| Builder | Owns (may edit) | Entry points others call |
|---|---|---|
| **A. Vegetation** | `lib/scene/vegetation/**`: `props.ts`, `garden.ts`, `trees.ts`, `leaves.ts`, `plants.ts`, `wind.ts`, `materials.ts` | `plantTree(k, kind, pos, opts)`, `treeTone(r)`, `vegetationProps(props)` (build-plot hands over every vegetation prop and gets one Object3D back, where instancing and LOD live), `plantShrub`, `hedgeRow`, `planter`, `flowerBed`, `grassTufts` (stub, records nothing yet), `frontGarden(c, …)` (the house templates' front-garden layout) |
| **B. Street** | `lib/scene/arch/street.ts`, `lib/scene/materials/ground.ts` | `buildStreet(k, L, rand)`, `streetSection(roadM)`, `buildLawn(k, rect, edge)`, `buildVerge(k, x0, x1, z0, z1)`, `paving`, `steppers`, `STREET_PROPS` and `StreetPropKind`. Ground materials (`paver.grey`, `paver.terracotta`, `grass.lawn`, `soil`, `asphalt`, `kerb`, and new ids) through `GROUND_IDS`, `GROUND_DEFS` and `GROUND_RECIPES` |
| **C. Neighbourhood** | `lib/scene/arch/neighbourhood.ts`, `lib/scene/materials/neighbourhood.ts` | `buildNeighbourhood(k, L, opts)` (park, horizon tree line, neighbour houses, and from now on vacant plots and other lots' walls and gates), `treeBand`, `peg`, `boundaryStone`, `stringLine`, `NEIGHBOURHOOD_PROPS` and `NeighbourhoodPropKind`. Materials through `NEIGHBOURHOOD_IDS`, `NEIGHBOURHOOD_DEFS` and `NEIGHBOURHOOD_RECIPES` |

**Frozen or shared** (orchestrator only; ask for a change rather than editing):
- `arch/site.ts`: `ContextLayout`, `contextLayout`, `context`.
- `arch/kit.ts`: the Kit recorder, `rng`, the `PropKind` union assembled from the three owners' kinds.
- `arch/compound.ts`: the hero's compound wall and gate, bollards, sump lid. Part of the house.
- `arch/plots.ts`, `arch/house.ts`, `arch/elements.ts`, `arch/finish.ts`.
- `build-plot.ts`, `templates.ts` (`plotDefaults` places the hero's library trees and lamp post).
- `materials/index.ts`, `materials/textures.ts`, `materials/texkit.ts` (shared noise, cells and encoders: copy a helper into your own file instead of editing), `materials/uv.ts`.
- `models/**`.
- `components/studio/**` and `components/viewer/**`, including the sky, the SunRig horizon hills and the night lights, which another stream is changing.

**Calling rules:**
- Street and neighbourhood decide **where** trees and shrubs go. Vegetation decides **what** they look like.
- Vegetation's `frontGarden` calls street's `buildLawn` and `steppers`.
- Calling another owner's entry point is fine. Changing its signature is not: extend with optional fields only.

**Coordination notes:**
- The hero camera wedge (`L.heroClear(x, near, far)` true = keep empty) and the front-elevation corridor must stay clear in every builder.
- Street-light and pole positions must avoid gate crossings and the hero's default lamp post.
- Neighbours must leave room for the street's drains and footpaths: everything inside the right of way `[L.ma, L.mb]` belongs to the street.
- Lamp points go into `k.lamps`. Tree hooks for other systems go into `k.treeSpots`.

## 5. Review

Use the review method in docs/product/3d-art-direction.md: the live viewer at phone 390×844 and desktop 1440×900, using `/dev/viewer?unit=…&time=…&cam=hero|front|top&intro=0&labels=0&lite=0|1`.
- Add `&tpl=empty-plot` (or any template id) to preview a fresh default document for that template.
- Capture with `window.__viewerReady` then `window.__viewerShot()`.
- Compare against the before sheet. Check the budgets above with `renderer.info` on Standard and Lite.
