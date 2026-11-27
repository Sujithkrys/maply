# 3D art direction: the premium pass

**Context (founder):** the 3D is never sent as a file. The broker shares a **link** on our domain (e.g. `maply.app/s/<token>`). The client opens it on their own phone and explores the **live 3D**. So what matters is how the live viewer looks and feels in the first 10 seconds and while exploring. HD stills are secondary.

**Current verdict:** the geometry is good, but it doesn't feel premium. The causes:

| Problem | What the client sees |
|---|---|
| Washed-out, grey colour | flat whites, pale sky, dull greens, weak sun, low contrast between sun and shade |
| Context overwhelms the house | grey neighbour boxes and a wide asphalt road fill half the frame |
| Viewer has no sense of occasion | no intro, no annotations, abrupt camera moves |

## Target look ("golden-hour architectural photography")
1. **Light.**
   - **Sun:** a warm key light (sun colour ~#FFE2B8 by day, deeper amber at golden hour), clearly brighter than the sky fill.
   - **Shadows:** cool blue-grey (fill/sky ~#9EB8D9), soft-edged, and **visible**: a house should cast a readable shadow on its lawn.
   - **Contact:** contact shadows and AO make objects sit on the ground.
   - **Glass:** strong sky reflections.
   - **Backlit fronts:** if the sun is behind the facade, add a soft fill so the front never goes flat (photographers' fill card).
2. **Colour grading:**
   - Contrast S-curve: lift blacks very slightly, protect highlights.
   - Saturation +10–20% on mid-tones; foliage and wood must feel rich, never neon.
   - Whites: warm (albedo ~0.80–0.86, never 0.95 pure white).
   - Subtle bloom only on very bright highlights and lamps.
   - Gentle vignette in the viewer.
   - Tone mapping: AgX "punchy" or ACES Filmic with exposure tuned so the facade sits at ~70–80% brightness. Compare against Neutral and pick the best-looking, not the safest.
3. **Sky:**
   - Deep blue zenith → warm, hazy horizon.
   - A few soft clouds (procedural shader or billboard layer).
   - A distant tree-line silhouette or soft hills so the horizon isn't an empty line.
   - **Night:** a deep gradient (not flat navy), a moon glow, a few stars, warm window light spilling on the ground, streetlights with pools of light, a readable road.
4. **Materials (calibrate):**
   - Albedo ranges: plaster 0.75–0.85, concrete 0.4–0.5, asphalt 0.06–0.1, grass 0.2–0.3 (rich green), teak warm mid-brown.
   - Roughness variation everywhere (no uniform plastic).
   - Visible but fine normal detail.
   - Metals and glass reflect the environment.
5. **Composition and context:**
   - **The house is the hero.** Neighbours are simplified, lighter, warmer and slightly desaturated, with trees in front of them. Use soft "architectural model" massing, never dark grey boxes.
   - **Street:** a narrower road in frame, footpath with street trees and lawn verges, a couple of parked two-wheelers, a hint of the park.
   - **Landscaping:** lush on the plot (lawn, hedges, flowering shrubs, a specimen tree, planters by the entrance).
   - **Hero camera:** a lower, more human 3/4 view (eye level ~5–8 m for plots) with the house filling ~60–65% of the frame.
   - Background softly fades into haze; optional slight depth of field on the far background in the viewer intro only.
6. **Interiors:**
   - Warm 3000K interior lights (coves, pendants, lamps).
   - Daylight through windows with visible sun patches on the floor.
   - Rich wood, marble with veins, soft fabrics.
   - Dollhouse shows clean wall caps with a subtle dark cut colour.

## Viewer experience (the link)
- **Branded loading screen:**
  - broker brand colour and name, "Preparing your 3D tour…" with real progress
  - first frame in ≤ 3 s on a mid phone (show a tasteful low-detail first pass, then refine)
- **Cinematic intro:** an 8–10 s camera fly-in from high and wide to the hero view. Can be skipped by any touch.
- **Idle:** after 6 s without touch, a very slow orbit. It stops on touch.
- **Annotations (tappable pins):**
  - Plots: plot number and size, facing arrow with compass, road width, setbacks, North marker.
  - Flats: room names with sizes (e.g. "Master bedroom · 4.2 × 4.5 m"), the main door with its direction, balcony direction.
  - Tapping a pin glides the camera to it.
- **Chips:** Hero · Front · Top · Walk (flats) · Morning · Golden hour · Night. Transitions are always eased (no jumps).
- **Small touches:**
  - compass that rotates with the camera
  - "Artist's impression" label kept subtle but visible
  - big Call / WhatsApp the broker buttons always reachable
  - fullscreen
- **Performance:**
  - Mid-range Android: Standard quality at 45–60 fps. Low-end: Lite, but it still looks premium (good colour grading and sky matter more than AO).
  - Never block on long precomputation; refine progressively.

## Review method
Render the **live viewer** (not HD) on desktop 1440×900 and phone 390×844 portrait, for:
- plots: sunrise-meadows~42, sunrise-meadows~23, aranya-greens~3
- flats: kokapet-heights~1201, lake-view~704

Each at Morning, Golden hour and Night, in two finish packs. **Compare side by side with the "before" renders.** Judge honestly against the bullets above, fix, and re-render until a client would say "wow, premium".

## Asset sources (founder decision, 28 Nov 2026)
- **CC0 assets where available.** `@pmndrs/assets` 1.7.0 (CC0-1.0; HDRIs derived from Poly Haven) is installed from npm. It supplies real HDRI image-based lighting (sky, park, sunrise, sunset, dawn, night, apartment, lobby…) and detail normal maps. Direct downloads from Poly Haven were not enabled in the build environment.
- **Everything else in code, with a deliberate stylised look:**
  - Architecture and interiors stay parametric so they fit each plot and flat.
  - Cars, two-wheelers and people are elegant "architectural model" entourage (satin finishes, simplified forms), not fake-realistic.
