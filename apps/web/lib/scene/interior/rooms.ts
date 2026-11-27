/**
 * Built-in joinery per room: fluted TV wall with floating console, built-in wardrobes (two-tone shutters,
 * long profile handles, loft in Walk), upholstered headboard walls, floating study desks, carved teak
 * pooja unit with bells and diya glow, foyer shoe console with mirror.
 * Positions are per floor-plan type (FIXTURES); kitchens and baths are generated (kitchen.ts, bath.ts).
 */
import * as THREE from "three";
import type { FloorPlan } from "@/lib/floorplans";
import type { Finish } from "@/lib/scene/interior/batch";
import { CEIL, type Side } from "@/lib/scene/interior/plan";
import { edge, roomById, wallFrame, wpos, type Ctx, type WallFrame } from "@/lib/scene/interior/kit";

type FixtureType = "tv" | "wardrobe" | "headboard" | "study" | "pooja" | "console";
interface Fixture { type: FixtureType; room: string; side: Side; u0: number; u1: number }

/** built-in positions per plan (plan metres along the wall) */
export const FIXTURES: Partial<Record<FloorPlan["type"], Fixture[]>> = {
  "3BHK": [
    { type: "tv", room: "liv", side: "bottom", u0: 2.92, u1: 4.66 },
    { type: "wardrobe", room: "bd1", side: "right", u0: 7.2, u1: 9.6 },
    { type: "headboard", room: "bd1", side: "left", u0: 7.0, u1: 9.7 },
    { type: "wardrobe", room: "bd2", side: "left", u0: 6.2, u1: 8.0 },
    { type: "headboard", room: "bd2", side: "right", u0: 7.15, u1: 9.65 },
    { type: "study", room: "bd2", side: "bottom", u0: 6.25, u1: 7.5 },
    { type: "wardrobe", room: "bd3", side: "right", u0: 6.3, u1: 8.1 },
    { type: "headboard", room: "bd3", side: "left", u0: 8.1, u1: 9.4 },
    { type: "study", room: "bd3", side: "bottom", u0: 11.05, u1: 12.3 },
    { type: "pooja", room: "pja", side: "bottom", u0: 11.2, u1: 12.2 },
    { type: "console", room: "fyr", side: "top", u0: 6.5, u1: 8.3 },
  ],
  "2BHK": [
    { type: "tv", room: "liv", side: "bottom", u0: 2.92, u1: 4.66 },
    { type: "wardrobe", room: "bd1", side: "right", u0: 6.9, u1: 9.3 },
    { type: "headboard", room: "bd1", side: "left", u0: 6.7, u1: 9.3 },
    { type: "wardrobe", room: "bd2", side: "left", u0: 6.2, u1: 8.35 },
    { type: "headboard", room: "bd2", side: "right", u0: 6.75, u1: 9.15 },
    { type: "study", room: "bd2", side: "bottom", u0: 6.3, u1: 7.5 },
    { type: "pooja", room: "din", side: "bottom", u0: 8.65, u1: 9.55 },
  ],
};

const KICK: Finish = { id: "paint.charcoal" };
const LED: Finish = { id: "led.warm" };
const TEAK: Finish = { id: "wood.teak" };
const BRASS: Finish = { id: "brass" };
const MARBLE: Finish = { id: "tile.marble.statuario" };
const SCREEN: Finish = { id: "quartz.black" };
const BLACK: Finish = { id: "metal.black" };
const BOOKS: Finish[] = [{ id: "paint.charcoal" }, { id: "fabric.linen.beige" }, { id: "brass" }];

export function buildFixtures(c: Ctx) {
  const list = FIXTURES[c.plan.type] ?? [];
  for (const fx of list) {
    const r = roomById(c, fx.room);
    if (!r) continue;
    const f = wallFrame(c, edge(r, fx.side));
    if (!c.s.furnished) continue;
    if (fx.type === "pooja") pooja(c, f, fx.u0, fx.u1);
    if (fx.type === "tv") tvWall(c, f, fx.u0, fx.u1);
    else if (fx.type === "wardrobe") wardrobe(c, f, fx.u0, fx.u1);
    else if (fx.type === "headboard") headboard(c, f, fx.u0, fx.u1);
    else if (fx.type === "study") study(c, f, fx.u0, fx.u1);
    else if (fx.type === "console") consoleUnit(c, f, fx.u0, fx.u1);
  }
}

/* ---------------- TV wall ---------------- */
function tvWall(c: Ctx, f: WallFrame, u0: number, u1: number) {
  const s = c.s, top = CEIL - 0.02, um = (u0 + u1) / 2;
  // backing board + vertical flutes
  f.rect(u0, u1, 0, 0.018, 0, top, s.tvPanel, { uvSwap: true });
  const fw = 0.036, n = Math.floor((u1 - u0) / fw);
  const off = (u1 - u0 - n * fw) / 2;
  for (let i = 0; i < n; i++) {
    const a = u0 + off + i * fw;
    f.rect(a + 0.003, a + fw - 0.003, 0.018, 0.04, 0.12, top, s.tvPanel, { round: 0.011, uvSwap: true });
  }
  // feature slab behind the screen
  if (s.tvFeature.id !== s.tvPanel.id) f.rect(um - 0.72, um + 0.72, 0.04, 0.055, 0.62, 1.72, s.tvFeature);
  // warm LED washes at both panel edges
  f.rect(u0 - 0.012, u0, 0.01, 0.03, 0.12, top, LED, { shadow: false });
  f.rect(u1, u1 + 0.012, 0.01, 0.03, 0.12, top, LED, { shadow: false });
  // floating console with three drawers and an under-glow
  const cw = Math.min(0.85, (u1 - u0) / 2 - 0.02);
  f.rect(um - cw, um + cw, 0.055, 0.45, 0.26, 0.56, s.joinery, { round: 0.006, clip: false });
  for (let i = 0; i < 3; i++) {
    const a = um - cw + 0.005 + ((2 * cw - 0.01) * i) / 3;
    f.rect(a + 0.004, a + (2 * cw - 0.01) / 3 - 0.004, 0.45, 0.452, 0.28, 0.54, KICK, { shadow: false, clip: false });
    f.rect(a + 0.008, a + (2 * cw - 0.01) / 3 - 0.008, 0.452, 0.466, 0.282, 0.538, s.joinery, { round: 0.003, clip: false });
  }
  f.rect(um - cw + 0.05, um + cw - 0.05, 0.2, 0.42, 0.252, 0.26, LED, { shadow: false, clip: false });
  // 55" screen on a slim pedestal
  f.rect(um - 0.14, um + 0.14, 0.18, 0.32, 0.56, 0.575, BLACK, { clip: false });
  f.rect(um - 0.03, um + 0.03, 0.2, 0.22, 0.575, 0.7, BLACK, { clip: false });
  f.rect(um - 0.62, um + 0.62, 0.21, 0.24, 0.68, 1.39, BLACK, { round: 0.006, clip: false });
  f.rect(um - 0.61, um + 0.61, 0.24, 0.242, 0.69, 1.38, SCREEN, { shadow: false, clip: false });
  // soundbar
  f.rect(um - 0.45, um + 0.45, 0.25, 0.34, 0.56, 0.62, BLACK, { round: 0.02, clip: false });
}

/* ---------------- wardrobe ---------------- */
function wardrobe(c: Ctx, f: WallFrame, u0: number, u1: number) {
  const s = c.s, H = 2.1, D = 0.6;
  // dollhouse: cut at the section height like the walls, with a dark section cap
  const o = { clip: c.dollhouse } as const;
  f.rect(u0, u1, 0, D - 0.06, 0, 0.08, KICK, { ...o, shadow: false });
  f.rect(u0, u1, 0, D - 0.02, 0.08, H, s.wardrobe, o);
  const L = u1 - u0, n = Math.max(2, Math.round(L / 0.5)), w = L / n;
  for (let i = 0; i < n; i++) {
    const a = u0 + i * w + 0.002, b = u0 + (i + 1) * w - 0.002;
    f.rect(a, b, D - 0.02, D, 0.082, H - 0.002, s.wardrobe, { ...o, round: 0.003, uvSwap: true });
    // inset panel (two-tone)
    f.rect(a + 0.07, b - 0.07, D, D + 0.004, 0.5, 1.8, s.wardrobeInset, { ...o, shadow: false, uvSwap: true });
    // long profile handle at the meeting edge of each pair
    const hu = i % 2 === 0 ? b - 0.035 : a + 0.035;
    f.rect(hu - 0.008, hu + 0.008, D + 0.004, D + 0.03, 0.75, 1.45, s.hardware, { ...o, round: 0.006 });
  }
  if (!c.dollhouse) {
    // loft to the ceiling
    f.rect(u0, u1, 0, D - 0.02, H + 0.01, CEIL - 0.08, s.wardrobe);
    for (let i = 0; i < n; i++) {
      const a = u0 + i * w + 0.002, b = u0 + (i + 1) * w - 0.002;
      f.rect(a, b, D - 0.02, D, H + 0.012, CEIL - 0.082, s.wardrobe, { round: 0.003, uvSwap: true });
    }
  }
}

/* ---------------- headboard wall ---------------- */
function headboard(c: Ctx, f: WallFrame, u0: number, u1: number) {
  const s = c.s;
  const L = u1 - u0, n = Math.max(3, Math.round(L / 0.32)), w = L / n;
  f.rect(u0, u1, 0, 0.012, 0.1, 1.32, s.joinery);
  for (let i = 0; i < n; i++) {
    const a = u0 + i * w + 0.006, b = u0 + (i + 1) * w - 0.006;
    f.rect(a, b, 0.012, 0.06, 0.16, 1.26, s.headboard, { round: 0.025 });
  }
  f.rect(u0, u1, 0, 0.07, 1.32, 1.35, s.joinery, { round: 0.004 });
  // wall sconces either side (Walk)
  for (const u of [u0 + 0.22, u1 - 0.22]) f.rect(u - 0.05, u + 0.05, 0.02, 0.1, 1.55, 1.7, LED, { shadow: false, round: 0.02 });
}

/* ---------------- study nook ---------------- */
function study(c: Ctx, f: WallFrame, u0: number, u1: number) {
  const s = c.s;
  f.rect(u0, u1, 0, 0.55, 0.74, 0.775, s.joinery, { round: 0.005 });
  f.rect(u1 - 0.45, u1, 0, 0.5, 0.58, 0.74, s.joinery, { round: 0.004 });
  f.rect(u1 - 0.42, u1 - 0.03, 0.5, 0.505, 0.6, 0.72, KICK, { shadow: false });
  // wall shelf with books (Walk)
  f.rect(u0 + 0.05, u1 - 0.05, 0, 0.24, 1.35, 1.375, s.joinery, { round: 0.004 });
  let u = u0 + 0.1;
  for (let i = 0; u < u0 + 0.62; i++) {
    const bw = 0.03 + ((i * 7) % 3) * 0.008, bh = 0.2 + ((i * 5) % 4) * 0.025;
    f.rect(u, u + bw, 0.03, 0.21, 1.375, 1.375 + bh, BOOKS[i % BOOKS.length]);
    u += bw + 0.004;
  }
  // laptop + lamp glow on the desk
  const um = (u0 + u1) / 2 - 0.15;
  f.rect(um - 0.17, um + 0.17, 0.12, 0.36, 0.775, 0.79, { id: "paint.charcoal" }, { round: 0.006 });
}

/* ---------------- pooja unit ---------------- */
function pooja(c: Ctx, f: WallFrame, u0: number, u1: number) {
  const o = { clip: false } as const;
  const um = (u0 + u1) / 2, hw = Math.min(0.5, (u1 - u0) / 2), D = 0.45;
  const a = um - hw, b = um + hw;
  // base cabinet with two shutters and brass knobs
  f.rect(a, b, 0, D - 0.02, 0.06, 0.78, TEAK, { ...o, round: 0.005 });
  f.rect(a + 0.02, b - 0.02, 0, D - 0.06, 0, 0.06, KICK, { ...o, shadow: false });
  for (const [sa, sb] of [[a + 0.015, um - 0.003], [um + 0.003, b - 0.015]] as [number, number][]) {
    f.rect(sa, sb, D - 0.02, D, 0.09, 0.74, TEAK, { ...o, round: 0.004, uvSwap: true });
    f.rect(sa + 0.05, sb - 0.05, D, D + 0.008, 0.18, 0.65, TEAK, { ...o, round: 0.006, uvSwap: true });
  }
  for (const u of [um - 0.04, um + 0.04]) c.b.cyl(0.012, 0.02, wpos(c, f.at(u, D + 0.008), 0.42), BRASS, { ...o, seg: 10 });
  // marble platform
  f.rect(a - 0.01, b + 0.01, 0, D + 0.01, 0.78, 0.82, MARBLE, { ...o, round: 0.004 });
  // backlit jaali back panel
  f.rect(a, b, 0, 0.03, 0.82, 1.78, TEAK, o);
  f.rect(a + 0.08, b - 0.08, 0.03, 0.034, 0.95, 1.6, LED, { ...o, shadow: false });
  const step = 0.07;
  for (let u = a + 0.08; u <= b - 0.08 + 1e-6; u += step) f.rect(u - 0.008, u + 0.008, 0.034, 0.05, 0.95, 1.6, TEAK, o);
  for (let h = 0.95; h <= 1.6 + 1e-6; h += step) f.rect(a + 0.08, b - 0.08, 0.034, 0.05, h - 0.008, h + 0.008, TEAK, o);
  // carved side pillars
  for (const u of [a + 0.05, b - 0.05]) {
    c.b.cyl(0.032, 0.92, wpos(c, f.at(u, D - 0.06), 0.82), TEAK, { ...o, seg: 12 });
    for (const h of [0.86, 1.3, 1.7]) c.b.cyl(0.042, 0.03, wpos(c, f.at(u, D - 0.06), h), BRASS, { ...o, seg: 12 });
  }
  // canopy + stepped shikhara + kalash
  f.rect(a - 0.03, b + 0.03, 0, D + 0.02, 1.74, 1.82, TEAK, { ...o, round: 0.006 });
  let tw = hw * 0.85, h = 1.82;
  for (let i = 0; i < 3; i++) {
    f.rect(um - tw, um + tw, 0.02, D - 0.06 - i * 0.07, h, h + 0.08, TEAK, { ...o, round: 0.006 });
    h += 0.08; tw *= 0.7;
  }
  const kp = wpos(c, f.at(um, D / 2 - 0.08), h);
  c.b.cyl(0.045, 0.06, kp, BRASS, { ...o, seg: 14, rTop: 0.03 });
  c.b.cyl(0.03, 0.08, [kp[0], h + 0.06, kp[2]], BRASS, { ...o, seg: 14, rTop: 0.004 });
  // bells hanging from the canopy
  for (const u of [a + 0.16, b - 0.16]) {
    const p = wpos(c, f.at(u, D - 0.08), 1.56);
    c.b.cyl(0.004, 0.18, p, BRASS, { ...o, seg: 6 });
    c.b.cyl(0.04, 0.07, [p[0], 1.5, p[2]], BRASS, { ...o, seg: 14, rTop: 0.012 });
  }
  // diyas with flames
  for (const du of [-0.18, 0.18]) {
    const p = wpos(c, f.at(um + du, D - 0.1), 0.82);
    c.b.cyl(0.04, 0.025, p, BRASS, { ...o, seg: 14, rTop: 0.05 });
    c.b.cyl(0.012, 0.045, [p[0], 0.845, p[2]], LED, { ...o, seg: 8, rTop: 0.001, shadow: false });
  }
  const glow = new THREE.PointLight("#FFB061", 0.9, 2.2, 2);
  glow.position.set(...wpos(c, f.at(um, D - 0.08), 0.95));
  glow.userData.interiorLight = true;
  c.b.extra(glow);
}

/* ---------------- foyer shoe console + mirror ---------------- */
function consoleUnit(c: Ctx, f: WallFrame, u0: number, u1: number) {
  const s = c.s, um = (u0 + u1) / 2, hw = Math.min(0.75, (u1 - u0) / 2);
  const a = um - hw, b = um + hw;
  f.rect(a, b, 0, 0.36, 0.16, 0.92, s.joinery, { round: 0.006, clip: false });
  const n = 3, w = (b - a) / n;
  for (let i = 0; i < n; i++) {
    const sa = a + i * w + 0.003, sb = a + (i + 1) * w - 0.003;
    f.rect(sa, sb, 0.36, 0.378, 0.165, 0.915, s.joinery, { round: 0.003, uvSwap: true, clip: false });
    f.rect(sa + 0.04, sb - 0.04, 0.378, 0.395, 0.86, 0.875, s.hardware, { round: 0.004, clip: false });
  }
  f.rect(a + 0.05, b - 0.05, 0.1, 0.3, 0.15, 0.158, LED, { shadow: false, clip: false });
  f.rect(a - 0.01, b + 0.01, 0, 0.38, 0.92, 0.95, s.counter, { round: 0.004, clip: false });
  // round-cornered mirror
  f.rect(um - 0.42, um + 0.42, 0, 0.02, 1.2, 2.05, s.hardware, { round: 0.008 });
  // smoky bronze mirror (a chrome mirror would reflect the sky map, not the room)
  f.rect(um - 0.4, um + 0.4, 0.02, 0.024, 1.22, 2.03, KICK, { shadow: false });
  f.rect(um - 0.4, um + 0.4, 0.024, 0.03, 1.22, 2.03, { id: "glass.tinted" }, { shadow: false });
  // brass bowl
  c.b.cyl(0.11, 0.06, wpos(c, f.at(um + 0.35, 0.18), 0.95), BRASS, { seg: 18, rTop: 0.14, clip: false });
}
