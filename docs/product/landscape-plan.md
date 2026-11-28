# Plot landscaping: premium plan and Meshy shopping list

Written 2026-11-29 from a read-only audit (code reader, art-director renders, landscape research, lead plus completeness critic). Scope: everything outside the house. The houses are out of scope.

Context: the 13 optimised outdoor GLBs are in apps/web/public/models/meshy (commit 50bcfef). An unfinished placement attempt (library items, en/hi/te names, AI keywords, lib/scene/garden.ts) is kept in git stash 'WIP outdoor garden placement'. Before using it, convert SceneCanvas.tsx, TourViewer.tsx and app/dev/viewer/page.tsx back to LF line endings. In the code plan below, "batch 2" means that stashed placement work, which was stopped before review.

## Summary

Outside the house, the plot reads as a foam architectural model. Every street, park and neighbour tree is a smooth icosahedron "lollipop" (site.ts:256 modelTree), the horizon is a row of faceted blob mounds (site.ts:276 treeBand) sitting in front of a sky-dome tree-line that already exists, hedges are green boxes, flowers are 20-face gems, and shaded foliage goes black: back-facing cards get almost no light (leaves.ts:294 floor of 0.1). The draft treated the hero plot as if it had garden space, but by the bye-law table it does not. The 30x40 and 30x50 plots have a 2 m front setback and 1 m sides and rear, with the entry steps taking about 1 m of the front. The 40x60 plots have 3 m front and 1.5 m sides and rear. So the premium gain has to come from the street frontage, the front-wall bed, the narrow side strips, context trees, the horizon and better shade lighting, not from rear lawns, gazebos or swing sets. The binding budget is texture memory, not triangles: Standard already uses 33.9 MB of the 40 MB spec on the sm42 hero. So new vegetation has to be procedural, built from one shared leaf atlas, and only a few hardscape GLBs can be added per plot.

## Meshy shopping list (CC0 only; confirm the licence on each post page before downloading)

### 1. Entrance urn pair. First choice: reuse the already-kept terracotta-pot.glb (no download). Optional upgrade: Marble Urn on a Pedestal, meshy.ai/posts/019efa19-f981-75d8-898b-abede4cfc202 (found on tag 'urn'; licence not captured).

- Priority: high
- Tags to try: urn, planter, pot (https://www.meshy.ai/tags/<tag>)
- Size: 0.7-1.0 m tall, 0.45-0.6 m diameter
- Used where: Pair at the entry steps (replaces the charcoal cylinders at plots.ts:92-99); optional pair at the gate pillars on 40 ft plots. Lite uses a procedural lathe urn.
- Accept only if: CC0 shown on the post page. 5k triangles or fewer, 0.4 MB or less. Matte stone or terracotta, with no melted relief and no handles. Open top so procedural card shrubs can be planted in it. Feet flat at y=0.

### 2. Gate-pillar lantern or wall sconce. No verified post yet: search tags 'lantern' and 'sconce', and skip the medieval, enchanted and Japanese results that dominate the 'lantern' tag.

- Priority: medium
- Tags to try: lantern, sconce (https://www.meshy.ai/tags/<tag>)
- Size: 0.35-0.5 m on a 1.8-2.1 m pillar cap
- Used where: Two per gate on the pillar caps (Standard). Lite keeps the existing procedural fixture.
- Accept only if: CC0. 3k triangles or fewer. The glass is a separate material that can take an emissive. Black or bronze, not gold, not Gothic.

### 3. Granite boulders: Cracked Granite Boulder, meshy.ai/posts/019d55bb-e8b7-70d5-81b1-359081bf56ee (licence not captured), and Grey Boulder, 019db4e8-b072-762c-91c6-c078692c1c1e (CC0 captured, 744k faces at source).

- Priority: medium
- Tags to try: boulder, rock (https://www.meshy.ai/tags/<tag>)
- Size: 0.6-2.5 m, reused at 3-4 scales
- Used where: Context only: the layout park and the entrance island, in clusters of 3-5 (Standard). On 40 ft plots, one accent rock in the front bed. Lite uses a procedural displaced-icosahedron rock.
- Accept only if: Rounded Deccan granite form, pale grey with rust seams. 3k triangles or fewer, 0.3 MB or less. Not shiny. Sits half-buried.

### 4. Modern street lamp: meshy.ai/posts/01977bb5-a3fa-70b6-a026-7e1de3923a97 (CC0 captured). Fallback: Solar Streetlight 01966e1c-aa11-71de-a86e-b3b0e46a7d42 (CC0 captured, 10k faces).

- Priority: medium
- Tags to try: lamppost, streetlight (https://www.meshy.ai/tags/<tag>)
- Size: 6-7 m pole
- Used where: Context street lights every 25-30 m on alternate verges, 1.5 m or more from the gate pillars. Could replace the procedural lampPost on Standard.
- Accept only if: 4k triangles or fewer, one material so it merges cheaply. Slim single arm. The head can take an emissive.

### 5. Green Globe Topiary in a Ceramic Pot: meshy.ai/posts/019d5160-12c5-7ec9-8ccd-6551addeb858 (CC0 captured). Test only.

- Priority: low
- Tags to try: topiary, planter (https://www.meshy.ai/tags/<tag>)
- Size: 1.2-1.5 m including the pot
- Used where: Entry-flank pair on 40 ft plots, Standard only. Procedural card topiary everywhere else.
- Accept only if: Reject on any leaf smear, the same failure as the batch-1 planter. 6k triangles or fewer. Foliage chroma matches the procedural greens after GlbTune. Neutral pot.

### 6. Wooden Arch Swing (jhula replacement): meshy.ai/posts/01960eb9-38e7-72c3-9092-e6064602ad63 (licence not captured). Conditional on roof or verandah placement.

- Priority: low
- Tags to try: swing, jhula, arbor (https://www.meshy.ai/tags/<tag>)
- Size: about 2.2 m wide x 2.2 m tall
- Used where: Terrace or verandah only. It does not fit the ground of any test plot. Download only if roof placement is approved (open question 3).
- Accept only if: The seat visibly hangs on chains or ropes. 12k triangles or fewer. Timber not melted. Muted teak. CC0 confirmed.

### 7. Lily Pad Cluster: meshy.ai/posts/01a0c52f-94e8-7788-b174-d24a050c2a10 (licence not captured). Conditional on the urli.

- Priority: low
- Tags to try: lily, pond (https://www.meshy.ai/tags/<tag>)
- Size: cluster about 0.6 m
- Used where: Inside the procedural urli and the fountain basin, Standard only. Lite uses flat cards.
- Accept only if: 1.5k triangles or fewer. Pads flat, with no z-fighting against water.pool. Muted colour.

## Budgets

**Spec (docs/product/3d-quality-spec.md:117-119):**
- Plot: 250k triangles or fewer, 300 draw calls or fewer.
- Textures: 40 MB GPU or less on Standard.
- First interactive frame: 2.5 s or less on a mid laptop.
- Lite: 30 fps or more on a ₹15k Android.

**Measured baseline (code/out/*.json):**

| Scene | Scene triangles | renderer.info (incl. shadow pass) | Textures | Meshes |
|---|---|---|---|---|
| sunrise-meadows~42, Standard | 95k | 180k triangles / 159 calls | 33.9 MB | 79 |
| sunrise-meadows~42, Lite | 95k | 97k triangles / 84 calls | – | – |
| aranya-greens~3, Standard | 113k | 214k / 167 calls | – | – |

**Texture memory is the binding limit, not triangles.** About 6 MB of headroom is left:
- All new vegetation shares one 1024² leaf atlas (about 5.6 MB), plus two 256-res ground recipes (pebble, gravel).
- Use no new per-species 512² canvases (about 1.4 MB each).
- Allow 3 or fewer GLBs per default plot (about 1-1.5 MB of GPU texture each at the 512 px live maps).

**Standard, per plot view:**
- Scene triangles 160k or fewer; renderer.info 240k or fewer; 220 draw calls or fewer; textures 40 MB or less including GLBs.
- Breakdown:
  - Plot cards (hedge skin, shrubs, flowers, palms, specimen, fringe): 40k or fewer
  - Near context trees: 8 × 2.4k or fewer
  - Far context trees: about 40 × 300, cast:false
  - Horizon: 0 extra (sky dome), or 1 strip of 1k or fewer
  - Decals and uplights: 2k or fewer, merged
- Outdoor GLBs on the plot: in line with the optimiser budgets of the kept set (5k-18k triangles each, 92-385 KB each on disk): 45k triangles or fewer and 1.2 MB or less download per default plot.
- Shadow casters: only the plot, the plot-side verge and the sun-side neighbour trees.

**Lite:**
- Zero GLB fetches (already enforced at SceneCanvas.tsx:741); procedural stand-ins in the same zones.
- Scene triangles 110k or fewer, 110 draw calls or fewer.
- Plot foliage cards 12k or fewer, hedges stay boxes, no fringe or groundcover cards, alphaToCoverage on foliage (MSAA is already on).
- Kept on Lite: the shade and colour fix, lawn macro-noise and stripes, decals and uplight discs (no new lights), the sky tree-line.
- Shadows are baked once.
- Template build time on a mid phone: 600 ms or less, measured.

**Top and aerial camera:** there is no 3D multi-plot layout view. Layouts are 2D (components/LayoutSvg.tsx) and the map, so the draft's layout budget is dropped. The top camera of a plot scene must stay inside the Standard numbers above. The draft's top view measured 345k / 319 calls in render3.log; recheck after removing treeBand and setting far greenery to cast:false.

**Dropped from the draft's shopping list:** these Meshy foliage items contradict the audit's own finding that foliage GLBs smear or read cartoon-green, and most do not fit 1-3 m setbacks:
- Washingtonia palm (290k faces)
- Date palm
- Alternative coconut palm
- Bamboo grove
- Hibiscus shrub
- Oblong bush
- Jacaranda (2.59M faces)
- Colourful flower bed
- Olive in a planter

The hammock (3.2 m between posts), cabana and chaise lounger are also dropped: none of them fit on the ground of any test plot.

## Code plan

### 0. Sequencing and guardrails (new).

- Batch A, starts now with no conflict with the running batch-2 GLB placement: steps 1-5. They touch only site.ts context(), shrub() and hedge(), the vegetation/*, materials/* and SunRig, and leave plots.ts, templates.ts and library.ts alone.
- Batch B, starts only after batch 2 merges, rebased onto it: steps 6-12, which edit plots.ts, templates.ts and library.ts.
- What reaches existing scenes: geometry built in buildPlot reaches every saved scene and share link. Changes to plotDefaults only reach new docs and template switches, because saved docs keep their objects (templates.ts:305-321, localStorage store). So structural planting goes in buildPlot; only movable furniture goes in doc.objects.

- Files: Process only. Batch A: lib/scene/arch/site.ts (context, shrub, hedge), lib/scene/vegetation/*, lib/scene/materials/*, components/studio/SunRig.tsx. Batch B: lib/scene/arch/plots.ts, lib/scene/templates.ts, lib/scene/library.ts, lib/scene/build-plot.ts, lib/scene/build.ts
- Why: The draft had every step waiting on batch 2. It also put tree and palm planting in plotDefaults, which never reaches existing saved scenes or links that brokers have already shared.
- Impact: high
- Lite: Not applicable.
- Risk: Low. Coordinate the zone names (step 7) with the batch-2 agent before Batch B.

### 1. Fix dark shade foliage, then grade colour (outdoor only).

- Shade first, because it is the main cause of the black shrubs (verified in r/sunrise-meadows_42_golden_garden.png):
  - Raise the foliage sky floor (leaves.ts:294, now tint*0.1) to a hemisphere-weighted term of about 0.25-0.3.
  - Let translucency work in shade.
  - For back-facing cards, blend the normal toward up instead of NORMAL_NO_FLIP. Today cards facing away from the sun go black.
  - Lift the roundShrub core (#2E4422, trees.ts:150) or delete it.
- Then colour:
  - Ashoka leaf texture S 55-65% / L 20-29% (leaves.ts:117-122): about S 35-40%, L 28-36%, olive hue.
  - Bougainvillea bracts toward #B4407E at about -20% saturation.
  - Grass G1/G2 (textures.ts:531): grade gently toward #5E6E48 / #7A8760. The current G1 is already S 0.42.
  - Widen leafTint's value range rather than its chroma.
- Asphalt: the colour that renders is the base #45464A in the textures.ts asphalt() recipe (:563-578). materials/index.ts:366 is only the UI swatch table. Add a wheel-track and gutter tone, and check the golden-hour look in render/look.ts for the magenta cast.

- Files: lib/scene/vegetation/leaves.ts (LEAF_TRANSLUCENCY :284-295, foliage() :301-342, TEX ashoka :117-122, leafTint :410), lib/scene/vegetation/trees.ts (roundShrub :143-153, bougainvillea), lib/scene/materials/textures.ts (grass :525-544, asphalt :563-578), components/studio/render/look.ts (golden ground and asphalt cast, inspect first)
- Why: In every garden-level frame, shaded foliage reads as black cut-outs and the ashoka reads neon.

HSV saturation is a misleading metric here:
- Shaded lawn sampled S 0.80 at V 0.18.
- Standard and Lite sample almost the same (verge S 0.47 / 0.50; ashoka 0.94 / 0.95; r/sunrise-meadows_42_morning_hero{,_lite}.png), so post-processing is not the cause.
- The fix is mostly brighter shade plus a few over-chroma textures.
- Impact: high
- Lite: Identical and free: shader terms and texture constants only.
- Risk: Medium.
- foliage() clones leaf.green and is shared with the indoor plants in flat tours (monstera, snake, tulsi). leaf.green is also used by interior/openings.ts:14.
- So gate the new shader terms behind an outdoor flag (for example opts.outdoor, or wind > 0), and do not retint leaf.green itself.
- Re-render one flat tour to prove the interiors did not change.
- Measure with OKLCH chroma on sunlit mid-tones, plus a minimum value of at least 0.2 for shaded foliage, instead of HSV S.

### 2. Context trees: replace the modelTree lollipops with card trees (site.ts only).

- Add seed and variant parameters to the tree builders, with 3 variants per species chosen by rng(hash(unit.id)).
- New card species from leaves.ts: rain tree (umbrella crown) and pongamia (dense round crown). One flowering accent (Tabebuia rosea or Cassia) one plot away from the hero.
- Near trees (plot-side verge i<3, neighbour yards): about 400-600 cards, 1.6-2.4k triangles.
- Far trees (far verge, park): 40-60 crown-cluster cards, about 300 triangles, cast:false.
- Alternate species, with ±1 m spacing jitter and ±15% scale.
- Add a granite pit ring and mulch disc at each street tree.
- Move the near neighbour-yard tree (site.ts:511-512) off the hero-camera side.

- Files: lib/scene/vegetation/trees.ts (seeds at :20, :54, :98, :130, :150), lib/scene/vegetation/leaves.ts (new atlas regions, step 5), lib/scene/arch/site.ts (modelTree :256-273; callers :351, :360, :367, :398-399, :511 via the neighbour code at about :439-513)
- Why: These are the largest greenery in the hero, front and street frames, and the strongest 'toy model' cue. The card technique is already proven by the neem in the sm10 corner render.
- Impact: high
- Lite: Lite: near trees at about half the cards, all other trees use the far cards. Far greenery is cast:false on both tiers. Lite bakes its shadows once (SceneCanvas.tsx:602-614).
- Risk: Medium.
- branchGeo caches by its key string (`br|${key}`, leaves.ts:452-453). Each variant must put its seed in every branch key (for example `neem.trunk|s3`), or the variants silently reuse the first trunk.
- modelTree consumes the shared context rng `tr`. Changing how many draws it makes reshuffles every later tree position, so re-check the hero and front sight-lines on all five plots.
- Art direction 3d-art-direction.md:38 asks for soft 'architectural model' neighbours: real card trees in front of white massing is a change of direction (open question 1).
- mergeStatic merges all foliage per material into one mesh, so there is no frustum culling. Keep the far-tree cards low.

### 3. Horizon: delete treeBand, and use the sky tree-line that already exists.

- Remove the treeBand blob rings (site.ts:276-282, :403-415).
- Tune the procedural hill and tree-line silhouette already in the sky dome (SunRig.tsx:99-107). It runs on every plot tier, Lite included (detail=1 at :158). Give it more crown variation and 2 haze layers.
- Add one alpha-tested cylindrical strip at 60-90 m only if the gap beyond the park reads empty after that.
- Tint the far context ground slightly dry olive.

- Files: lib/scene/arch/site.ts (treeBand, lineZ, side bands), components/studio/SunRig.tsx (sky shader :99-107)
- Why: The faceted mounds are obvious behind the house in the sm42 morning hero and the sm10 hero. The sky silhouette costs zero geometry and is already there.
- Impact: high
- Lite: Same on Lite, and cheaper: removes about 180 blob instances.
- Risk: Low. With a strip, use alphaTest rather than blending, to avoid sorting problems against the sky.

### 4. Street, verge and footpath (context only).

- Two-tone footpath (border band plus field) and a single granite kerb. Both footpaths already use FOOT_PAVE (site.ts:314), so the colour mismatch at the sm10 corner is UV direction or lighting, not material: trace it first.
- Add a low groundcover band (Rhoeo or wedelia cards) at the verge's kerb edge.
- Add large-scale tone variation to the asphalt (patches, a lighter wheel track, a darker gutter band).

- Files: lib/scene/arch/site.ts (streetSection and bandBox :308-319, street trees :341-369), lib/scene/materials/textures.ts (asphalt)
- Why: Road, footpath and verge fill 35-50% of the street and phone frames.
- Impact: medium
- Lite: Same on Lite. The groundcover band is at half density.
- Risk: Low.

### 5. Hedges, shrubs and flowers as cards, from one leaf atlas.

- Add one 1024² leaf atlas for the new species: croton, ixora, golden duranta, hibiscus, marigold, vinca, spider lily, mondo grass, rain tree, pongamia and a flower-bract tile. It costs about 5.6 MB with mips, instead of about 1.4 MB for each separate 512² canvas.
- hedge() becomes a dark core plus a card skin of 50-70 cards/m², with a rounded top and a base-dark vertex gradient. Use this within about 20 m of the plot.
- Far and park hedges stay boxes, with a leaf-cluster map and a vertical gradient.
- shrub() becomes species card shrubs of about 120 cards each.
- flowers() (plots.ts:104-114, Batch B) becomes low card clumps every 0.25-0.3 m, massed in drifts of one hue plus white.
- On Lite, set alphaToCoverage on foliage, since Lite already runs MSAA (antialias: lite, SceneCanvas.tsx:762).

- Files: lib/scene/vegetation/leaves.ts (atlas, new region UVs in cardsGeometry), lib/scene/arch/site.ts (shrub :19-29, hedge :31-33; used by neighbours :459, :464, :512 and the park :387-400), lib/scene/arch/plots.ts (flowers, BLOOM; Batch B)
- Why: Box hedges fill the hero foreground, and the shrub blobs and flower gems read as plastic. Separate per-species textures would break the 40 MB texture budget: 33.9 MB is already used, measured in code/out/sunrise-meadows_42_hero_l0.json.
- Impact: high
- Lite: Lite keeps box hedges with the new material and gradient. Shrub and flower cards at half count. No groundcover cards.
- Risk: Medium.
- Overdraw from alpha-tested cards (discard defeats early-Z on Mali and Adreno GPUs) is the real Android cost, and headless Chrome cannot measure it.
- Canvas texture generation runs in JS on every device. Time the first build on Lite.

### 6. Redesign the plot frontage and setbacks to their real sizes (Batch B).

- Replace the blanket siteBase paving (plots.ts:42-45). Pave only the drive, the entry landing, a 0.9 m service path and a 0.45 m plinth apron. Put flush 6 mm steel or granite edges where lawn meets paving.
- 30 ft plots (2 m front, with the steps about 1 m in front of the envelope: zHouse = E.z1+0.95 at :252 and :354, entry at E.z1+1.0): no lawn, because there is no room.
  - A layered front-wall bed: a 0.6 m planter with duranta or ixora, a spider-lily edge and a bougainvillea at the pillar.
  - River pebble or mondo groundcover with flush granite slabs to the steps.
  - An urn pair at the entry steps.
- 40 ft plots (3 m front): a 1.2-1.8 m lawn with a flush edge, the layered bed and a specimen spot.
- Side and rear strips of 1-1.5 m: a pebble or gravel service strip (new 'pebble.river' and 'gravel' recipes from cells()/fbm), plus a 0.4-0.5 m bed against the compound wall. Sides of 1.5 m or more also get a procedural areca screen showing over the wall.
- Corner plot sm10: plant the side-road setback and the outside of the side wall.
- Neighbour yards: a paved drive and a bed line, so the hero lot is the lushest in frame.
- Steppers flush with the lawn or pebble top, with 60-100 mm gaps.

- Files: lib/scene/arch/plots.ts (siteBase :42-45, driveway :48-57, frontGarden :60-101; callers :252, :354, :428, :521), lib/scene/arch/site.ts (lawn :60-64, steppers :73-81, planter, neighbour lot lawn), lib/scene/materials/textures.ts and materials/index.ts (pebble, gravel)
- Why: Setbacks come from the bye-law table (bylaws.ts:16-20):
- Under 200 m²: 2 / 1 / 1 m.
- 200-300 m²: 3 / 1.5 / 1.5 m.
- Rear setbacks of 3 m or more exist only above 500 m².

The draft's 'rear garden ≥3 m / ≥6 m' rules never trigger on any of the 5 test plots, and a lawn cannot fit in a 2 m front setback that has steps in it. Top views show the hero lot greyer than its neighbours (r/sunrise-meadows_81_morning_top.png).
- Impact: high
- Lite: Same geometry on Lite, with two cheap ground textures. About net-zero triangles.
- Risk: Medium.
- lawn() is also used for a roof-terrace lawn (plots.ts:514), which belongs to the house: keep its current edge there or check it.
- Doc objects are always placed at y=0, because commit snaps y to 0 (SceneCanvas.tsx commit, templates.ts obj()), while paving and lawn tops sit at 0.03-0.06 m. Check GLB feet against the new ground levels.
- Check that the drive, sump lid, porch and the four templates are correct at 30x40, 30x50 and 40x60, mirrored and on the corner plot.

### 7. Garden zones as pure geometry, and tier plumbing (Batch B).

- Compute the zone rectangles (front bed, front lawn, side strips, entry flanks, gate-pillar spots, specimen spot) in plotGeom or sceneInfo (templates.ts:224-243). Do not put them in buildPlot's root.userData.
- Then plotDefaults, ai.ts placement (:217, :225) and StudioEditor addItem (:181) can all use them before anything is built, and plots.ts reads the same rectangles.
- Pass lite through Template → buildTemplate → buildPlot. Canvas is already keyed by tier (SceneCanvas.tsx:758), so a tier switch remounts and rebuilds. Adding the tier to buildKey (:476) is only for clarity.
- HD stills started on a Lite device should build at Standard density.

- Files: lib/scene/templates.ts (plotGeom, sceneInfo :224-243, plotDefaults :269-301), lib/scene/ai.ts, components/studio/StudioEditor.tsx, lib/scene/build.ts:121, lib/scene/build-plot.ts:70, components/studio/SceneCanvas.tsx (Template :470-484, ApiBridge HD path)
- Why: GLB furniture reaches the plot only as doc.objects: plotDefaults, AI placement or the editor. None of these see buildPlot's userData, so zones published there would be unusable for placement. Card density per tier also needs the tier inside the build.
- Impact: medium
- Lite: Lite gets half the cards and procedural stand-ins in the same zones.
- Risk: Low-medium. Agree the zone names with the batch-2 placement code. An HD still from a Lite device needs a one-off Standard-density rebuild, or else accept the Lite density.

### 8. Procedural palms and a specimen tree, sized to the plots (Batch B).

- Foxtail palm: grey trunk 4-6 m, plumose fronds, 1.5-2.5k triangles.
- Areca clump: 5-9 canes, 2.5-4 m, wind.
- Plumeria (champa) specimen: 3-4 m candelabra with leaf rosettes and cream flower cards.
- Placement:
  - 30 ft plots: the foxtail pair goes in the verge street-tree slots either side of the gate, outside the wall. Areca appears only as the screen behind the side wall.
  - 40 ft plots: plumeria in the front-lawn corner off the door axis, and an areca clump in sides of 1.5 m or more.
- Build these as buildPlot props, so they reach saved scenes. Also expose them as library OUT items for manual placement.

- Files: lib/scene/vegetation/trees.ts (coconutPalm :52-93 for ribbonGeo and branchGeo rings), lib/scene/vegetation/plants.ts (arecaPalm :76), lib/scene/arch/kit.ts:87 (PropKind), lib/scene/build-plot.ts (PROP_BUILD :48-50), lib/scene/library.ts
- Why: Palms and plumeria are the signature of Hyderabad villa frontages. No palm is placed today (templates.ts:269-301). The procedural coconut (7.6 m, 4.2 m crown) is the wrong scale for a 30 ft plot.
- Impact: high
- Lite: Fewer fronds and cards on Lite, all procedural.
- Risk: Low-medium. Check frond scale on the sm42 and sm23 hero frames. Keep palms out of the front-elevation corridor.

### 9. Lawn shader.

- On all grass: world-xz macro value, hue and dryness noise at about 1/23 m and 1/61 m.
- A grass.mown material with 0.6-0.9 m stripes, used only where a real lawn exists: 40 ft plots, the park and neighbour lots, with macro noise only on the neighbours.
- A grass-fringe card ribbon along lawn and bed edges, Standard only.

- Files: lib/scene/materials/textures.ts (grass), lib/scene/materials/index.ts (grass.lawn :103, new grass.mown), lib/scene/arch/site.ts (lawn, verge :316-317, park :384)
- Why: The 2 m tile reads as fake turf in top and hero views. Stripes are the classic signal of a manicured lawn.
- Impact: medium
- Lite: Macro noise and stripes on Lite too (one extra texture fetch). No fringe.
- Risk: Low. Ground planes are only 28 triangles, so the cost is shader-only.

### 10. Night and dusk garden lighting (moved from golden).

- Additive light-pool decals under every lamp in userData.lamps, and wall scallops behind the wall and pillar lights.
- Flush uplight discs, plus an emissive canopy-underside term, at the specimen tree, the palms and the gate pillars.
- Drive the opacity from look.night: Lamps already renders only when night > 0.2 (SunRig.tsx:315).
- Golden hour gets the shade lift from step 1 and a low bollard emissive, not uplights.
- No new real lights. At most one SpotLight, and only in the HD still path.

- Files: lib/scene/arch/site.ts (bollard :51-58), lib/scene/arch/plots.ts:75-79, components/studio/SunRig.tsx (Lamps :424-459), lib/scene/vegetation/leaves.ts (uniform)
- Why: A night mood exists (time=night), but the audit never rendered it. Uplights in sunlit golden frames would read as washed-out glow. At night the garden is dark apart from 2-4 real fixtures.
- Impact: medium
- Lite: Decals and emissive discs work on Lite with zero extra lights.
- Risk: Low. Lift decals 5 mm and use polygonOffset. Adding a real light would recompile every material, so avoid it.

### 11. Water and local paving finishes, sized to the plots.

- A procedural brass urli: a 0.6-0.8 m lathe bowl on a granite plinth, using the existing water.pool material, with floating marigold cards. It goes in the 30 ft front-wall bed or entry landing, or on the 40 ft front lawn.
- Finish options: stone.tandur.yellow, stone.tandur.blue, and granite cobble setts for the drive threshold band where it crosses the footpath.
- Dropped from the draft: the rear rill (no rear setback of 3 m or more on these plots) and the ribbon drive (drives here are only 2-3 m long).
- The fountain GLB (1.34 m basin) goes only on 40 ft front lawns with at least 2.5 x 2.5 m free, outside the gate sight-line.

- Files: lib/scene/arch/plots.ts, lib/scene/arch/finish.ts, lib/scene/materials/textures.ts and index.ts
- Why: There is no water on any plot today, and an urli is the culturally right premium water feature for a small Hyderabad setback.
- Impact: low
- Lite: About 300 triangles, Lite-safe.
- Risk: Low.

### 12. Zone the 13 kept GLBs by the space that actually exists. Merge this into batch-2's placement rather than duplicating it.

- Fits on the ground of the test plots:
  - terracotta pot (0.69 m): an entry pair
  - stone lantern (0.56 m base): at most one, in the bed
  - birdbath: in the bed or on a 40 ft lawn
  - bicycle: beside the car in the porch bay
  - garden bench (1.6 x 0.6 m): only on 40 ft lawns or sides of 1.5 m or more
  - fountain: only on 40 ft lawns
  - banana clump: only in a 40 ft side corner
  - coconut palm: rear corner on 40 ft plots, or the verge
- Does not fit on the ground of any test plot: gazebo (3x3 m), pergola-dining (3x1.85 m), patio umbrella, kids' swing set (2.2 m) and lounge set. Doc objects cannot sit on the terrace (y is snapped to 0), so these are library-only items or large-plot items until roof placement exists (open question 3).
- Tone: red umbrella and red swing set to sand or teak via GlbTune; desaturate coconut and banana (sat about 0.6). The Japanese lantern at most once, out of the hero frame.

- Files: lib/scene/templates.ts (plotDefaults), lib/scene/models/glb.ts (GlbTune sat/deepen :46-51), lib/scene/library.ts
- Why: This stops furniture from stacking on paving or clipping walls in 1-2 m setbacks. It also follows the batch-1 review notes (palm and banana cartoon-green, red items loud).
- Impact: medium
- Lite: Procedural stand-ins in the same zones; Lite never fetches GLBs (SceneCanvas.tsx:741).
- Risk: Medium. Overlaps the running batch-2 work. Each GLB adds about 1-1.5 MB of GPU texture, so allow 3 or fewer GLBs per default plot.

### 13. Verification gate for every step.

- Headless matrix: 5 plots × hero, front, top, garden, street and gate, at morning, golden and night, phone size and Lite.
- One flat tour: indoor plants must be unchanged.
- Probes per view: scene triangles, renderer.info calls and triangles, textureMB (__maplyStats), meshes, GLB bytes, Template build time in ms.
- Colour: OKLCH chroma on sunlit foliage and a minimum value in shade.
- Lite fps: one check on a real ₹15k-class Android in the hero and walk views. Headless runs cannot measure fill-rate or overdraw.

- Files: Scratch tooling only: playwright-core, /dev/viewer?...&time=morning|golden|night&lite=0|1, window.__viewerShot
- Why: Baseline is sunrise-meadows~42 at 95k scene / 180k renderer / 159 calls / 33.9 MB. The spec requires Lite to hold 30 fps or more on a ₹15k Android (3d-quality-spec.md:119).
- Impact: medium
- Lite: Lite runs and one real-device check are required gates.
- Risk: Low.

## Open questions for the product owner

1. **Context style.** The art-direction doc (3d-art-direction.md:38) asks for neighbours as soft white 'architectural model' massing, and the sage blob trees match it. Should context trees become realistic card trees in front of white-massing neighbours (a common arch-viz look, but a change of direction), or stay stylised but better made? Either way, the doc needs updating.

2. **No lawn on 30 ft plots.** 30x40 and 30x50 plots have a 2 m front setback with the steps taking about 1 m. A lawn does not physically fit. Is a layered planted bed with pebble groundcover and flush granite slabs acceptable there, with real lawns only on 40 ft and larger plots?

3. **Terrace placement for large outdoor items.** The gazebo, pergola-dining, patio umbrella, kids' swing set, lounge set and the jhula replacement do not fit on the ground of any test plot, and the editor always places objects at y=0. The choice is:
   - build roof and verandah placement (an editor change), or
   - keep these items library-only, and only for large plots of 500 m² or more?

4. **Red patio umbrella and red kids' swing set.** Recolour them to sand or teak through GlbTune, or only keep them out of the hero sight-line?

5. **Kept coconut palm and banana GLBs.** Desaturate them through GlbTune, or retire them in favour of the procedural palms and areca, if a side-by-side render favours the procedural ones?

6. **Existing scenes.** Procedural landscaping reaches every saved scene and shared link automatically. New default objects (urns, lantern, fountain) reach only new scenes and template switches. Should existing saved docs have their template-seeded objects re-seeded?

7. **Vastu.** Placement could follow Vastu (water to the NE, tallest planting to the SW). unit.facing exists (it is used on the plot board in build-plot.ts:87), so this is now only a product decision.

8. **Phone hero framing.** Road takes about 35-40% of the phone hero frame. May the phone hero camera be tightened so the frame ends on the wall bed and verge? The house itself would be unchanged.

9. **A Lite test device.** Fill-rate on a ₹15k-class Android cannot be measured headless. Is a real phone available for one 30 fps check per batch?

10. **Licences to confirm at download.** Research captured CC0 for only 6 of the 21 posts in the draft, and the urn and lantern posts are not yet verified.

**Verified myself in this review (read-only):**
- Setbacks: bylaws.ts:16-20.
- frontGarden and siteBase: plots.ts:42-101.
- plotDefaults and sceneInfo anchors: templates.ts:224-301.
- Canvas keyed by tier and GLBs skipped on Lite: SceneCanvas.tsx:741, :758.
- buildKey: SceneCanvas.tsx:476.
- Shade floor: leaves.ts:294. branchGeo cache key: leaves.ts:452.
- Sky tree-line: SunRig.tsx:99-107, :158.
- Asphalt recipe: textures.ts:563-578. Swatch table: materials/index.ts:366.
- Both footpaths use FOOT_PAVE: site.ts:314.
- GLB sizes and triangle budgets: public/models/meshy, scripts/optimize-meshy.mjs:112-160.
- textureMB 33.9: code/out/sunrise-meadows_42_hero_l0.json.
- HSV samples: Standard vs Lite hero.
- Draft render paths: sheets/sunrise-meadows_42.jpg and sheets/sunrise-meadows_10.jpg do not exist.
