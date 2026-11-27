/**
 * Flat scenes: the built-in fit-out of an Indian apartment from its floor plan (interior kit,
 * lib/scene/interior/). Movable furniture is separate (SceneDoc.objects, lib/scene/library.ts).
 *
 * Dollhouse (default editor view): walls cut at 1.1 m with dark section caps, no ceiling.
 * Walls up (Walk / dollhouse off): full 2.9 m walls, lintels, wall cabinets, lofts, ceilings with
 * false-ceiling cove + warm LED in living/dining, downlights and soft interior lights.
 * Everything static is merged per material (a few dozen draw calls).
 */
import type * as THREE from "three";
import type { Unit } from "@/lib/mock";
import type { SceneDoc } from "@/lib/scene/types";
import type { BuildOpts } from "@/lib/scene/build";
import { flatGeom } from "@/lib/scene/templates";
import { resolveScheme } from "@/lib/scene/interior/catalog";
import { CEIL, openings } from "@/lib/scene/interior/plan";
import { makeCtx } from "@/lib/scene/interior/kit";
import { buildShell } from "@/lib/scene/interior/shell";
import { buildOpenings } from "@/lib/scene/interior/openings";
import { buildKitchens } from "@/lib/scene/interior/kitchen";
import { buildBaths } from "@/lib/scene/interior/bath";
import { buildFixtures } from "@/lib/scene/interior/rooms";

/** dollhouse section height (m) */
export const DOLLHOUSE_CUT = 1.1;

/**
 * @param template flat template id (interior-modern | interior-warm | interior-luxe | interior-bare).
 *   When omitted it is inferred from the template's default colours in `M`.
 */
export function buildFlat(unit: Unit, M: SceneDoc["materials"], opts: BuildOpts, template?: string): THREE.Group {
  const { plan } = flatGeom(unit);
  const scheme = resolveScheme(template, M);
  const c = makeCtx(plan, scheme, openings(plan), opts.dollhouse, opts.dollhouse ? DOLLHOUSE_CUT : CEIL);
  buildShell(c);
  buildOpenings(c);
  buildKitchens(c);
  buildBaths(c);
  buildFixtures(c);
  const g = c.b.build("flat");
  g.userData.kind = "flat-interior";
  return g;
}
