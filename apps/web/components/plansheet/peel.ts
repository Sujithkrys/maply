/**
 * Page-peel geometry (pure). The grabbed corner C is dragged to P; the paper folds along the
 * perpendicular bisector of C-P. Everything on C's side of that line is lifted off the sheet and
 * lands mirrored across the fold (the flap). No canvas: the caller turns these polygons into a
 * CSS clip-path (the sheet that stays) and SVG polygons (flap, crease shading, cast shadow).
 */
export type Pt = { x: number; y: number };
export type Poly = Pt[];

export interface Fold {
  /** midpoint of C-P (a point on the fold line) */
  m: Pt;
  /** unit normal of the fold line, pointing from the fold towards the corner C */
  n: Pt;
  /** distance from C to P */
  len: number;
}

export function foldOf(C: Pt, P: Pt): Fold | null {
  const dx = C.x - P.x, dy = C.y - P.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) return null;
  return { m: { x: (C.x + P.x) / 2, y: (C.y + P.y) / 2 }, n: { x: dx / len, y: dy / len }, len };
}

/** signed distance of X from the fold line (> 0 on the corner side) */
const side = (f: Fold, X: Pt) => (X.x - f.m.x) * f.n.x + (X.y - f.m.y) * f.n.y;

/** Sutherland-Hodgman clip of a convex polygon by a half-plane (keep = corner side when `corner`) */
export function clipHalf(poly: Poly, f: Fold, corner: boolean): Poly {
  const out: Poly = [];
  const inside = (X: Pt) => (corner ? side(f, X) >= 0 : side(f, X) <= 0);
  for (let i = 0; i < poly.length; i++) {
    const A = poly[i], B = poly[(i + 1) % poly.length];
    const ia = inside(A), ib = inside(B);
    if (ia) out.push(A);
    if (ia !== ib) {
      const da = side(f, A), db = side(f, B);
      const t = da / (da - db);
      out.push({ x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t });
    }
  }
  return out;
}

/** mirror X across the fold line */
export function reflect(f: Fold, X: Pt): Pt {
  const d = side(f, X);
  return { x: X.x - 2 * d * f.n.x, y: X.y - 2 * d * f.n.y };
}

export const rectPoly = (w: number, h: number): Poly => [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];
export const polyAttr = (p: Poly) => p.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(" ");
export const polyClip = (p: Poly) => (p.length < 3 ? "polygon(0 0, 0 0, 0 0)" : `polygon(${p.map((q) => `${q.x.toFixed(1)}px ${q.y.toFixed(1)}px`).join(", ")})`);

/**
 * Travel along unit direction d from C after which the whole sheet is folded away
 * (every corner lies on C's side of the fold): 2 x the farthest projection, plus a margin.
 */
export function travelToClear(w: number, h: number, C: Pt, d: Pt) {
  let far = 0;
  for (const X of rectPoly(w, h)) far = Math.max(far, (X.x - C.x) * d.x + (X.y - C.y) * d.y);
  return far * 2 + 24;
}

export const unit = (v: Pt): Pt => { const l = Math.hypot(v.x, v.y) || 1; return { x: v.x / l, y: v.y / l }; };
export const lerpPt = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
