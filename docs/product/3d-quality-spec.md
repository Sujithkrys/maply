# 3D quality spec: "architect-render" studio

**Goal:** a client opening a broker's 3D share or WhatsApp image should think "an architect made this", not "a game demo". Everything here is a **reusable kit**: we build it once and reuse it for every plot and flat.

**Constraints:**
- No external model or texture files; everything is procedural in code (owned, licence-free, tiny downloads).
- Allowed libraries: three 0.187, @react-three/fiber 9.8, @react-three/drei 10.7, @react-three/postprocessing 3.2.2, postprocessing 6.39.6, n8ao 2.0.2 (transitive).
- No other new dependencies.

## 1. Quality tiers (one scene, three render paths)
| Tier | When | Settings |
|---|---|---|
| **Lite** | auto on low-end phones (deviceMemory ≤4 or cores ≤4) or user toggle | dpr ≤1.25, no post, baked-look hemisphere + 1 dir light, shadows off or 1024 map, `frameloop="demand"` |
| **Standard** (interactive default) | everything else | dpr ≤1.75, PCF soft shadows 2048, N8AO half-res, SMAA, AgX/Neutral tone mapping, IBL from procedural Lightformers |
| **Render HD** (button) | exports: stills, WhatsApp card, video key frames | offscreen render at 2–3× target size, N8AO full-res high quality, shadows 4096 + accumulated soft shadows (drei AccumulativeShadows/RandomizedLight, 40–100 frames), slight vignette, optional DOF; progress UI; output PNG at 2160×2700 (card) / 2160×3840 (story) / 3000×2000 (landscape) then downscale for WhatsApp ≤400 KB variant |

The editor always shows Standard (or Lite). "Render HD" produces the premium image in ~5–20 s with a progress bar, even on a phone (it just takes longer).

## 2. Look and lighting
- **Tone mapping:** `THREE.AgXToneMapping` (or Neutral if AgX looks dull), exposure ~1.0, sRGB output.
- **Image-based lighting without files:** drei `<Environment resolution={256} frames={1}>` containing `<Lightformer>`s:
  - sky dome gradient
  - 2–3 soft rectangular "softboxes"
  - a warm ground bounce

  Time-of-day presets (morning / noon / golden hour / dusk / night) change the Lightformer colours and intensities **and** the sun (directional light) from SunRig.
- **Sky:** gradient background (zenith → horizon haze), distant fog matching horizon, optional soft cloud banding. Night shows a dark blue gradient, warm interior emissive windows and exterior lights on.
- **Shadows:** sun casts crisp-but-soft shadows (PCFSoft, radius tuned); contact shadows under furniture and objects (drei ContactShadows in Standard; Accumulative in HD).
- **Ambient occlusion:** N8AO (halfRes in Standard, full in HD), tuned so corners and contact read clearly without dirty halos.
- **Colour grading:** subtle warm highlights / cool shadows, light vignette in HD only.
- **Camera:** hero camera = 3/4 view, fov 35–40, eye height 1.6 m for interiors and 6–12 m for exteriors, framing via bounds (rule of thirds; house fills ~55–65% of the frame). Presets: Hero, Front elevation (orthographic-like long lens), Top plan, Walk (1.6 m), Orbit.

## 3. Material library (`lib/scene/materials/`)
API (stable, used by every builder):
```ts
type MaterialId =
  | "paint.white" | "paint.warmWhite" | "paint.greige" | "paint.terracotta" | "paint.sage" | "paint.charcoal"
  | "plaster.texture" | "concrete.exposed" | "brick.red" | "stone.sandstone" | "stone.granite.black" | "stone.kota"
  | "wood.teak" | "wood.walnut" | "wood.oak.light" | "wood.cladding.slats"
  | "metal.black" | "metal.brushed" | "metal.bronze" | "glass.clear" | "glass.tinted" | "glass.frosted"
  | "tile.vitrified.600" | "tile.vitrified.800" | "tile.marble.statuario" | "tile.marble.beige" | "tile.antiskid.300" | "tile.wall.subway" | "tile.wall.large"
  | "floor.wood.planks" | "floor.terrazzo" | "roof.mangalore" | "roof.membrane" | "paver.grey" | "paver.terracotta"
  | "grass.lawn" | "soil" | "asphalt" | "kerb" | "water.pool"
  | "fabric.linen.beige" | "fabric.linen.grey" | "fabric.velvet.green" | "fabric.velvet.blue" | "leather.tan" | "rug.wool"
  | "quartz.white" | "quartz.black" | "ceramic.white" | "chrome" | "brass" | "led.warm" | "leaf.green" | "bark";
function material(id: MaterialId, opts?: { repeat?: [number, number]; tint?: string; world?: [number, number] /* size in m → auto repeat */ }): THREE.Material
function finishPack(id: FinishPackId): Record<"wall" | "accentWall" | "roof" | "floor" | "frame" | "door" | "railing" | "cladding", MaterialId>
```
- Textures are generated once with `CanvasTexture` (sizes 512–1024; mipmaps; anisotropy 4–8) and cached: colour + roughness + normal (normal derived from a height canvas), as needed:
  - wood grain with planks
  - marble veins (statuario white / beige)
  - tile grids with grout and slight colour variation per tile
  - brick bond with mortar
  - stone cladding with irregular courses
  - wood slat cladding
  - fabric weave
  - grass with blade noise
  - pavers
  - asphalt aggregate
  - Mangalore roof tile rows
  - plaster micro-noise
- World-scale UVs: helper to set `repeat` from object size so tiles, bricks and planks are real-size (600 mm tiles, 230×75 mm brick, 150 mm planks).
- Glass: MeshPhysicalMaterial with envMap reflections, slight tint and low roughness. Use `transmission` only in HD; in Standard use opacity 0.35 with reflections.
- **Finish packs** (user-selectable in the Materials panel and AI-addressable):
  - "Contemporary" (white + teak + black metal)
  - "Warm earthy" (terracotta + sandstone + oak)
  - "Monochrome luxe" (charcoal + walnut + bronze)
  - "Kerala traditional" (white + Mangalore roof + teak)
  - "Minimal Japandi" (warm white + light oak + linen)

## 4. Architecture kit (`lib/scene/arch/`): reused by all plot templates
Parametric elements (sizes in metres, real proportions, small 10–20 mm chamfers on visible edges):
- **Walls** with openings (Shape + holes + ExtrudeGeometry), plinth band (450 mm), floor bands, parapet with coping and drip edge.
- **Window units:** frame + mullions/transoms + glass + sill + optional **chajja** (RCC sunshade, very Indian), louvers, MS grills (optional).
- **Doors:** main door (teak, panelled or grooved, brass handle, frame with architrave); French/sliding glass doors (thin black frames).
- **Balconies:** cantilever slab with edge band, glass + steel railing or MS railing, planters.
- **Roofs:**
  - flat with parapet, waterproof membrane and solar water heater option
  - sloped gable/hip with Mangalore tiles, ridge and eaves fascia
  - pergola terrace (wood/metal slats)
- **Elevation features:** wood slat cladding panels, stone cladding feature wall, fluted vertical fins, jaali screens (CNC pattern via shape holes), cantilever "box" frames, columns.
- **Staircase:** internal block or external spiral (G+1); terrace headroom (mumty) with door.
- **Site:** compound wall (plastered or stone, pillars with caps and wall lights), sliding MS gate (laser-cut pattern), driveway pavers, walkway, lawn with edging, planters, bollard lights, a sump/OHT tank option, borewell cap, nameplate board.
- **Context:** road with kerb, footpath and markings; neighbour massing in soft neutral (not clutter); street trees.

**Plot templates** (all sized from the plot and setbacks, oriented to the road):
1. **Contemporary G+1 villa:** white box + teak cladding, cantilever bedroom box, glass balcony, chajjas, car porch, terrace pergola.
2. **Duplex with sloped roof:** Mangalore tile roof, verandah with columns, warm earthy pack.
3. **Compact ground-floor home:** porch, jaali screen, small garden (good for 30×40).
4. **G+2 urban home with stilt parking:** narrow plots (20–30 ft), vertical fins, terrace garden.
5. **Empty plot:** survey pegs, boundary stones, plot number board, levelled earth, compound wall optional.

Each template must look **finished**: landscaping, lights, gate and paving, with no bare grey boxes.

## 5. Interior kit (`lib/scene/interior/`): reused by all flat templates
- **Floors** per room kind with real-scale textures: vitrified or marble in living/dining, wood planks or vitrified in bedrooms, anti-skid in baths, wall tiles to 2.1 m in baths, backsplash in kitchen. Skirting (100 mm) everywhere, thresholds at doors.
- **Walls:** paint pack; feature wall in living (fluted wood TV panel or stone); door frames and doors (open by default in dollhouse); windows with frames, sills and curtains on exterior walls; balcony glass railing.
- **Ceiling:** cutaway in dollhouse; false-ceiling cove with warm LED strip (emissive) in living/dining when the ceiling is on (Walk mode).
- **Kitchen:** L/parallel modules from the room shape: base cabinets with shutters and handles, quartz counter, sink + faucet, hob, chimney, wall cabinets, tall unit, fridge.
- **Bathrooms:** wall-hung WC, vanity with basin and mirror, shower glass partition, towel rail.
- **Bedrooms:** bed with headboard, bedding (soft rounded mattress, pillows, throw), side tables + lamps, wardrobe with shutters/handles, study nook in bed 2/3.
- **Living/dining:** sofa set (cushions, rounded), coffee table, rug, TV unit + wall panel, floor lamp, plants, dining table + chairs + pendant light, crockery unit.
- **Pooja:** carved teak unit with bells and diya (emissive glow).
- **Balcony:** chairs, planters, swing (jhula).
- **Finish packs** for interiors (same IDs as §3).

**Flat templates:** "Modern furnished", "Warm wood", "Luxe marble", "Bare shell (tiles + paint only)".

## 6. Object library (`lib/scene/library.ts` + `lib/scene/models/`)
- Rebuild **every** item to the same standard: real dimensions, rounded/bevelled edges (drei RoundedBox or custom), material library only, 1–6k triangles each, shared geometries.
- Add premium items: L-sofa with chaise, accent chair, marble coffee table, sideboard, queen bed, bunk bed, dressing table, study desk + chair, bookshelf, indoor plants (monstera, snake plant, areca palm), outdoor: neem, coconut palm, ashoka (columnar), bougainvillea shrub, hedge, lawn lamp, bollard, swing, sedan + SUV + scooter, solar panel, water tank, pergola, garden bench, tulsi planter (tulsi kota).
- **Trees and plants:** trunk/branches with taper + instanced leaf cards (procedural alpha leaf texture), colour variation, subtle wind sway (vertex shader or gentle rotation) disabled in HD/export.
- **Thumbnails:** render each item offscreen once with the Standard look (transparent background) to a small PNG data URL cache, and use those as library tiles instead of flat SVG icons.
- **Detailed GLB items** (`lib/scene/models/glb.ts`, `model()` in `lib/scene/library.ts`, files in `public/models/meshy/`, CC0, built by `scripts/optimize-meshy.mjs`): `build()` stays synchronous. On Standard / HD it returns the model once its file has loaded, else the closest procedural item fitted to the same footprint, swapped for the model in place on arrival (shaders compiled and textures uploaded first via `registerGlbWarmer`, so the swap does not stall the tour). Materials are tuned per asset (`GlbTune`: roughness, de-bake, gain, warm-white multiplier, sheen); furniture recolours keep their texture detail. **Lite never fetches GLBs**: `build(c, { glb: false })` returns the procedural stand-in, and the Studio library tiles on Lite show it too. Load errors keep the stand-in (its thumbnail is not persisted, so it is retried next visit). The GLBs carry 512 px maps (metallic-roughness 256 px, or scalar factors when near-uniform); HD stills swap in a 1024 px base colour (`glbHd`, `public/models/meshy/hd/`). Files are requested with their content version (`?v=`, `lib/scene/models/meshy-meta.ts`, generated) and served `immutable`. Library thumbnails fetch a model only when its tile is on screen, and stills wait only for the models their scene uses (`whenGlbReady(ms, files)`). Dev stats include the textures of the models the canvas draws (`__maplyStats.textureMB`, `glbTextureMB`): 9.6 MB for the four models of a furnished 1201 tour (was 37 MB for three at 1024 px); the procedural interior alone is already about 49 MB, above the 40 MB target below. Flat template defaults use them where they pass review: sofas (all three furnished templates; modern tinted warm grey, luxe tinted bottle green), the warm platform bed, the luxe swivel chair, two monsteras (living corner, foyer) and the brass vilakku (a flame on every cup, 28). Triangles on the 1201 hero view (golden hour, Standard): modern 254k, luxe 273k, warm 285k, under the 300k flat budget (the lamp is simplified to 15k and the chair to 12k triangles).

## 7. Performance budgets
- Standard interactive: plot scene ≤ 250k triangles, flat ≤ 300k, ≤ 300 draw calls (merge static architecture per material with `BufferGeometryUtils.mergeGeometries`, instancing for repeated items such as leaves, slats, railings and tiles).
- Textures: ≤ 40 MB GPU memory in Standard (reuse canvases, 1024 max), HD may use 2048.
- First interactive frame ≤ 2.5 s on a mid laptop; Lite must stay ≥ 30 fps on a ₹15k Android (verify with Lite toggles: no post, small shadow map).

## 8. Acceptance (review loop)
For each template (5 plot + 4 flat), render HD stills from Hero, Front and Top (+ Walk for flats) in "Contemporary" and one other pack, at morning and golden hour. A reviewer checks:
1. Proportions read as real Indian architecture (floor heights 3.0–3.2 m, sill 0.9 m, door 2.1 m, parapet 1.0–1.2 m).
2. Nothing looks like a plain box: every surface has a material with texture or variation.
3. Lighting has depth (AO in corners, soft shadows, sky reflections in glass).
4. Composition: the subject is well framed, the horizon is level, no clipping, no z-fighting, no floating objects.
5. It is not cluttered, and colours are harmonious.
6. Interiors: furniture fits rooms with clearances, nothing intersects walls.

Fix and re-render until the reviewer passes it.
