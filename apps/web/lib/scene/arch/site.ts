/**
 * Plot environment orchestration: derives the shared layout (rights of way, the hero camera's side and sight
 * wedge) and calls the three environment builders in a fixed order. Owned by the orchestrator: builders change
 * their own modules, not this file.
 *
 *   street        lib/scene/arch/street.ts + lib/scene/materials/ground.ts      buildStreet(k, L, rand)
 *   neighbourhood lib/scene/arch/neighbourhood.ts + materials/neighbourhood.ts  buildNeighbourhood(k, L, opts)
 *   vegetation    lib/scene/vegetation/**                                       plantTree / plantShrub / hedgeRow /
 *                                                                               planter / flowerBed / grassTufts
 * The hero plot's own compound wall and gate are in ./compound.ts (house design, frozen).
 * World frame: plot centred at the origin, +Z = main road, ground at y = 0.
 */
import { rng, type Kit } from "@/lib/scene/arch/kit";
import { buildStreet, streetSection, type StreetSection } from "@/lib/scene/arch/street";
import { buildNeighbourhood } from "@/lib/scene/arch/neighbourhood";

export interface ContextSpec {
  W: number; D: number; roadM: number; sideRoad: -1 | 0 | 1;
  /** neighbour houses (false keeps the street empty) */
  neighbours?: boolean;
  /** the hero is the empty-plot template (its neighbours are built lots) */
  heroEmpty?: boolean;
  seed: number;
}

/** the shared layout every environment builder reads (never mutate it) */
export interface ContextLayout {
  /** plot width (x) and depth (z), m */
  W: number; D: number;
  /** main road width (right of way), m */
  roadM: number;
  /** the corner plot's side road: +1 on +x, -1 on -x, 0 none */
  sideRoad: -1 | 0 | 1;
  seed: number;
  /** half-size of the modelled ground square, m */
  EXT: number;
  /** the street cross-section (streetSection(roadM)) */
  st: StreetSection;
  /** main road right of way: z from ma (the plot's front boundary) to mb */
  ma: number; mb: number;
  /** side road right of way (corner plots): x from sa to sb */
  sa: number; sb: number;
  /** the hero camera's side (the corner road's side, else +x): keep its line of sight clear */
  camSide: 1 | -1;
  /** run fn over the x-range [-EXT, EXT], split around the side road's right of way */
  runX(fn: (a: number, b: number) => void): void;
  /** false when x falls in (or within 1.5 m of) the side road's right of way */
  clearOf(x: number): boolean;
  /**
   * true when x is inside the hero camera's sight wedge, i.e. must stay EMPTY: |x| < W/2 + far on the camera's
   * side, |x| < W/2 + near on the other side
   */
  heroClear(x: number, near: number, far: number): boolean;
}

export function contextLayout(S: ContextSpec): ContextLayout {
  const { W, D, roadM, sideRoad, seed } = S;
  const EXT = 70;
  const st = streetSection(roadM);
  const ma = D / 2, mb = D / 2 + st.row;
  const sa = sideRoad > 0 ? W / 2 : -W / 2 - st.row, sb = sa + st.row;
  const camSide: 1 | -1 = sideRoad || 1;
  return {
    W, D, roadM, sideRoad, seed, EXT, st, ma, mb, sa, sb, camSide,
    runX: (fn) => { if (!sideRoad) return fn(-EXT, EXT); fn(-EXT, sa); fn(sb, EXT); },
    clearOf: (x) => !sideRoad || x < sa - 1.5 || x > sb + 1.5,
    heroClear: (x, near, far) => (x * camSide > 0 ? Math.abs(x) < W / 2 + far : Math.abs(x) < W / 2 + near),
  };
}

/** ground, street (footpaths, verges, trees), the park across the road, neighbours and a soft tree-line horizon */
export function context(k: Kit, S: ContextSpec) {
  const L = contextLayout(S);
  // one random stream shared in a fixed order (street first, then the horizon), so scenes are deterministic
  const rand = rng(S.seed + 17);
  buildStreet(k, L, rand);
  buildNeighbourhood(k, L, { rand, neighbours: S.neighbours !== false, heroEmpty: S.heroEmpty });
}
