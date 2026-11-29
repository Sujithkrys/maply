/**
 * Night lighting: a generic scan of a built scene for everything that should glow after dusk.
 *
 * Sources, strongest hint first:
 *  1. tagged objects: `obj.userData.nightLight = { kind, intensity?, color?, radius? }` (library lamp posts,
 *     lawn lamps, bollards; any builder can tag a group). The light head is the object's emissive part.
 *  2. point lists: `userData.nightLights = [{ p: [x, y, z], kind?, ... }]` or the kits' `userData.lamps`
 *     (V3[], kind from the height: low = bollard, high off the house = street, else wall / soffit).
 *  3. any other warm emissive geometry (merged LED bulbs): one light per connected piece.
 *  4. lit glass (window / tinted / frosted): each pane gets a per-vertex `mpWin` (brightness, warmth,
 *     curtain) read by the glass shader (lib/scene/materials) so windows vary; the hero's ground-floor
 *     panes also spill light onto the ground in front.
 * Plus a few architectural uplights grazing the hero house's front.
 *
 * The renderer (components/studio/render/NightLights.tsx) turns the result into glow halos, ground pools
 * and wall washes (decals, no lights) and a strict budget of real point lights (Standard only).
 * Pure three.js, no React. World units are metres, +Y up, the road-facing front is +Z.
 */
import * as THREE from "three";

export type NightLightKind = "street" | "bollard" | "wall" | "down" | "window" | "uplight";
export interface NightLightTag {
  kind: NightLightKind;
  /** multiplier on the kind's default strength */
  intensity?: number;
  /** sRGB hex; default warm white ~2800K */
  color?: string;
  /** ground pool radius (m) */
  radius?: number;
}

/** tag a lamp object so the night system lights it (additive; safe to call on any Object3D) */
export function tagNightLight<T extends THREE.Object3D>(o: T, tag: NightLightTag): T {
  o.userData.nightLight = tag;
  return o;
}

export interface NightLight {
  kind: NightLightKind;
  /** light head (world) */
  pos: THREE.Vector3;
  /** ground height under the head (pool plane) */
  ground: number;
  /** wall / window outward normal (horizontal), when known */
  normal: THREE.Vector3 | null;
  color: THREE.Color;
  /** relative strength (1 = the kind's default) */
  intensity: number;
  /** pool radius (m) */
  radius: number;
  /** window / wash width (m) and height (m) */
  width: number;
  height: number;
  /** inside the hero plot */
  hero: boolean;
  source: "tag" | "point" | "emissive" | "window" | "auto";
}

export interface HeroRect { x: number; z: number; w: number; d: number }

export interface NightScan {
  lights: NightLight[];
  /** lit panes found (hero / context) */
  panes: { hero: number; context: number; off: number };
  ms: number;
}

/* ------------------------------------------------------------------------------------------ */
const WARM = "#FFC88A";
const KIND_RADIUS: Record<NightLightKind, number> = { street: 7.5, bollard: 1.6, wall: 2.6, down: 2.2, window: 2.6, uplight: 0.9 };
const GLOW_GLASS = new Set(["glass.window", "glass.tinted", "glass.frosted"]);

const matId = (m: THREE.Material): string | undefined => (m.userData?.lib ?? m.userData?.derivedFrom ?? m.userData?.id) as string | undefined;

function isEmissive(m: THREE.Material) {
  const s = m as THREE.MeshStandardMaterial;
  if (!s.emissive || !(s.emissiveIntensity > 0.3)) return false;
  const e = s.emissive;
  // warm white only (vehicle LEDs / tail lamps are neutral or red)
  return e.r > 0.4 && e.b < e.r * 0.86 && e.g > e.r * 0.3 && !(matId(m) ?? "").startsWith("glass");
}

/** small deterministic hash of a position -> [0, 1) */
function hash3(x: number, y: number, z: number, s = 0) {
  let h = Math.imul(Math.round(x * 20) | 0, 0x27d4eb2d) ^ Math.imul(Math.round(y * 20) | 0, 0x165667b1) ^ Math.imul(Math.round(z * 20) | 0, 0x1b873593) ^ Math.imul(s + 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** connected pieces of a mesh's triangles (vertices welded at 1 mm) */
function components(geo: THREE.BufferGeometry) {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const idx = geo.index;
  const triN = idx ? idx.count / 3 : pos.count / 3;
  // weld
  const weld = new Map<string, number>();
  const vid = new Int32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 1000)},${Math.round(pos.getY(i) * 1000)},${Math.round(pos.getZ(i) * 1000)}`;
    let w = weld.get(k);
    if (w === undefined) { w = weld.size; weld.set(k, w); }
    vid[i] = w;
  }
  const parent = new Int32Array(weld.size).map((_, i) => i);
  const find = (a: number): number => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  const unite = (a: number, b: number) => { a = find(a); b = find(b); if (a !== b) parent[b] = a; };
  const tv = (t: number, c: number) => (idx ? idx.getX(t * 3 + c) : t * 3 + c);
  for (let t = 0; t < triN; t++) { unite(vid[tv(t, 0)], vid[tv(t, 1)]); unite(vid[tv(t, 0)], vid[tv(t, 2)]); }
  const comp = new Map<number, number[]>();
  for (let t = 0; t < triN; t++) {
    const r = find(vid[tv(t, 0)]);
    let l = comp.get(r);
    if (!l) { l = []; comp.set(r, l); }
    l.push(t);
  }
  return { tris: [...comp.values()], tv };
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _n = new THREE.Vector3(), _e1 = new THREE.Vector3(), _e2 = new THREE.Vector3();

interface Tri { ax: number; ay: number; az: number; bx: number; by: number; bz: number; cx: number; cy: number; cz: number; nx: number; ny: number; nz: number }

/** world triangles of the opaque architecture (no glass, LEDs, foliage, instanced or skinned meshes) */
function opaqueTris(root: THREE.Object3D, skip: Set<THREE.Object3D>, filter: (t: Tri) => boolean): Tri[] {
  const out: Tri[] = [];
  root.traverse((o) => {
    const me = o as THREE.Mesh;
    if (!me.isMesh || !me.visible || skip.has(me) || (me as THREE.InstancedMesh).isInstancedMesh || (me as THREE.SkinnedMesh).isSkinnedMesh) return;
    if (Array.isArray(me.material)) return;
    const m = me.material as THREE.Material;
    const id = matId(m) ?? "";
    if (m.transparent || id.startsWith("glass") || id.startsWith("leaf") || id === "led.warm" || isEmissive(m)) return;
    const pos = me.geometry.attributes.position as THREE.BufferAttribute | undefined;
    if (!pos) return;
    const idx = me.geometry.index;
    const n = idx ? idx.count / 3 : pos.count / 3;
    if (n > 400000) return;
    for (let t = 0; t < n; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      _a.fromBufferAttribute(pos, i0).applyMatrix4(me.matrixWorld);
      _b.fromBufferAttribute(pos, i1).applyMatrix4(me.matrixWorld);
      _c.fromBufferAttribute(pos, i2).applyMatrix4(me.matrixWorld);
      _n.crossVectors(_e1.subVectors(_b, _a), _e2.subVectors(_c, _a));
      const l = _n.length();
      if (l < 1e-6) continue;
      _n.multiplyScalar(1 / l);
      const tri: Tri = { ax: _a.x, ay: _a.y, az: _a.z, bx: _b.x, by: _b.y, bz: _b.z, cx: _c.x, cy: _c.y, cz: _c.z, nx: _n.x, ny: _n.y, nz: _n.z };
      if (filter(tri)) out.push(tri);
    }
  });
  return out;
}

/** height of the up-facing triangle at (x, z), or null if outside */
function triHeight(t: Tri, x: number, z: number): number | null {
  const v0x = t.cx - t.ax, v0z = t.cz - t.az, v1x = t.bx - t.ax, v1z = t.bz - t.az, v2x = x - t.ax, v2z = z - t.az;
  const d00 = v0x * v0x + v0z * v0z, d01 = v0x * v1x + v0z * v1z, d11 = v1x * v1x + v1z * v1z, d20 = v2x * v0x + v2z * v0z, d21 = v2x * v1x + v2z * v1z;
  const den = d00 * d11 - d01 * d01;
  if (Math.abs(den) < 1e-12) return null;
  const u = (d11 * d20 - d01 * d21) / den, v = (d00 * d21 - d01 * d20) / den;
  if (u < -1e-4 || v < -1e-4 || u + v > 1 + 1e-4) return null;
  return t.ay + u * (t.cy - t.ay) + v * (t.by - t.ay);
}

/** ground sampler: the highest up-facing surface at (x, z) below a ceiling */
function groundSampler(tris: Tri[]) {
  // a coarse 2 m grid over the up-facing triangles
  const cell = 2, grid = new Map<string, Tri[]>();
  for (const t of tris) {
    const x0 = Math.floor(Math.min(t.ax, t.bx, t.cx) / cell), x1 = Math.floor(Math.max(t.ax, t.bx, t.cx) / cell);
    const z0 = Math.floor(Math.min(t.az, t.bz, t.cz) / cell), z1 = Math.floor(Math.max(t.az, t.bz, t.cz) / cell);
    if ((x1 - x0 + 1) * (z1 - z0 + 1) > 4000) continue;
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const k = `${i},${j}`;
      let l = grid.get(k);
      if (!l) { l = []; grid.set(k, l); }
      l.push(t);
    }
  }
  return (x: number, z: number, ceil: number): number | null => {
    const l = grid.get(`${Math.floor(x / cell)},${Math.floor(z / cell)}`);
    if (!l) return null;
    let best: number | null = null;
    for (const t of l) {
      const h = triHeight(t, x, z);
      if (h !== null && h < ceil && (best === null || h > best)) best = h;
    }
    return best;
  };
}

/* ------------------------------------------------------------------------------------------ */
/**
 * Scan a built scene. `site` = the hero plot (its lights and windows are the focal point), `house` = the hero
 * house box (uplights graze its front; defaults to the plot).
 */
export function scanNightLights(root: THREE.Object3D, area: { site: HeroRect; house?: HeroRect }, opts: { plot: boolean } = { plot: true }): NightScan {
  const hero = area.site, house = area.house ?? area.site;
  const t0 = typeof performance !== "undefined" ? performance.now() : 0;
  root.updateMatrixWorld(true);
  const lights: NightLight[] = [];
  const inHero = (x: number, z: number, pad = 0.6) => Math.abs(x - hero.x) < hero.w / 2 + pad && Math.abs(z - hero.z) < hero.d / 2 + pad;
  const mk = (kind: NightLightKind, pos: THREE.Vector3, source: NightLight["source"], tag?: Partial<NightLightTag>): NightLight => ({
    kind, pos, ground: 0, normal: null, color: new THREE.Color(tag?.color ?? WARM), intensity: tag?.intensity ?? 1,
    radius: tag?.radius ?? KIND_RADIUS[kind], width: 0, height: 0, hero: inHero(pos.x, pos.z), source,
  });
  const near = (p: THREE.Vector3, d: number) => lights.some((l) => l.pos.distanceTo(p) < d);

  // 1. tagged objects (their meshes are skipped by the geometry passes below)
  const skip = new Set<THREE.Object3D>();
  const box = new THREE.Box3();
  root.traverse((o) => {
    const tag = o.userData?.nightLight as NightLightTag | undefined;
    if (!tag || !tag.kind) return;
    // the head = the emissive part, else the top of the object
    const head = new THREE.Box3();
    o.traverse((c) => {
      const me = c as THREE.Mesh;
      if (!me.isMesh) return;
      skip.add(me);
      if (!Array.isArray(me.material) && isEmissive(me.material)) head.union(box.setFromObject(me));
    });
    const p = new THREE.Vector3();
    if (!head.isEmpty()) head.getCenter(p);
    else { box.setFromObject(o); box.getCenter(p); p.y = box.max.y - 0.1; }
    if (!near(p, 0.3)) lights.push(mk(tag.kind, p, "tag", tag));
  });

  // 2. point lists from the builders
  const classify = (p: THREE.Vector3): NightLightKind => {
    if (p.y < 0.95) return "bollard";
    if (p.y > 2.2 && Math.abs(p.x - house.x) < house.w / 2 + 0.6 && Math.abs(p.z - house.z) < house.d / 2 + 0.6) return "down";
    if (p.y > 2.6) return "street";
    return "wall";
  };
  root.traverse((o) => {
    const list = o.userData?.nightLights as { p?: number[]; pos?: number[]; kind?: NightLightKind; intensity?: number; color?: string; radius?: number }[] | undefined;
    if (Array.isArray(list)) for (const e of list) {
      const a = e.p ?? e.pos;
      if (!a) continue;
      const p = new THREE.Vector3(a[0], a[1], a[2]).applyMatrix4(o.matrixWorld);
      if (!near(p, 0.3)) lights.push(mk(e.kind ?? classify(p), p, "point", e));
    }
  });
  root.traverse((o) => {
    const list = o.userData?.lamps as number[][] | undefined;
    if (!Array.isArray(list)) return;
    for (const a of list) {
      if (!Array.isArray(a) || a.length < 3) continue;
      const p = new THREE.Vector3(a[0], a[1], a[2]).applyMatrix4(o.matrixWorld);
      if (!near(p, 0.3)) lights.push(mk(classify(p), p, "point"));
    }
  });

  // 3. other warm emissive geometry (merged LED pieces): one light per connected piece
  root.traverse((o) => {
    const me = o as THREE.Mesh;
    if (!me.isMesh || skip.has(me) || Array.isArray(me.material) || !isEmissive(me.material) || (me as THREE.InstancedMesh).isInstancedMesh) return;
    const pos = me.geometry.attributes.position as THREE.BufferAttribute | undefined;
    if (!pos || pos.count > 60000) return;
    const { tris, tv } = components(me.geometry);
    for (const list of tris) {
      const c = new THREE.Vector3();
      let n = 0;
      for (const t of list) for (let k = 0; k < 3; k++) { c.add(_a.fromBufferAttribute(pos, tv(t, k))); n++; }
      c.multiplyScalar(1 / n).applyMatrix4(me.matrixWorld);
      // posts and wall lights only: tiny step lights / tail lamps near the ground are left alone
      if (c.y < 0.3 || near(c, 0.6)) continue;
      lights.push(mk(classify(c), c, "emissive"));
    }
  });

  // geometry for grounds and walls
  // (the architecture only when it is known: loose library objects such as a parked car are not ground or walls)
  const arch = root.getObjectByName("plot") ?? root;
  const up = opaqueTris(arch, skip, (t) => t.ny > 0.85 && Math.min(t.ay, t.by, t.cy) < 1.2);
  const ground = groundSampler(up);
  const walls = opaqueTris(arch, skip, (t) => Math.abs(t.ny) < 0.25);

  // 4. lit glass: per-pane variation (mpWin attribute) + spill from the hero's ground-floor panes
  const panes = { hero: 0, context: 0, off: 0 };
  root.traverse((o) => {
    const me = o as THREE.Mesh;
    if (!me.isMesh || skip.has(me) || Array.isArray(me.material) || (me as THREE.InstancedMesh).isInstancedMesh) return;
    const id = matId(me.material) ?? "";
    if (!GLOW_GLASS.has(id)) return;
    const geo = me.geometry;
    const pos = geo.attributes.position as THREE.BufferAttribute | undefined;
    if (!pos || pos.count > 200000) return;
    const { tris, tv } = components(geo);
    const attr = new Float32Array(pos.count * 3);
    for (const list of tris) {
      // area-weighted centre, the dominant vertical normal and the extent
      const c = new THREE.Vector3(), nrm = new THREE.Vector3(), lo = new THREE.Vector3(Infinity, Infinity, Infinity), hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
      let area = 0;
      for (const t of list) {
        _a.fromBufferAttribute(pos, tv(t, 0)).applyMatrix4(me.matrixWorld);
        _b.fromBufferAttribute(pos, tv(t, 1)).applyMatrix4(me.matrixWorld);
        _c.fromBufferAttribute(pos, tv(t, 2)).applyMatrix4(me.matrixWorld);
        _n.crossVectors(_e1.subVectors(_b, _a), _e2.subVectors(_c, _a));
        const ar = _n.length() / 2;
        lo.min(_a).min(_b).min(_c); hi.max(_a).max(_b).max(_c);
        if (ar < 1e-6) continue;
        _n.normalize();
        if (Math.abs(_n.y) < 0.3) { area += ar; c.addScaledVector(_a.add(_b).add(_c).multiplyScalar(1 / 3), ar); nrm.addScaledVector(_n, ar * Math.sign(_n.x + _n.z + 1e-3)); }
      }
      if (area < 1e-4) continue;
      c.multiplyScalar(1 / area);
      const isHero = inHero(c.x, c.z, 0.3);
      const r1 = hash3(c.x, c.y, c.z, 1), r2 = hash3(c.x, c.y, c.z, 2), r3 = hash3(c.x, c.y, c.z, 3);
      const ground0 = c.y < 3.3;
      let bright: number;
      if (isHero) {
        // the hero glows: ground floor always lit, the odd upper room dim or dark
        bright = ground0 ? 0.85 + r1 * 0.45 : r1 < 0.12 ? 0.03 : r1 < 0.34 ? 0.45 + r2 * 0.25 : 0.8 + r2 * 0.55;
        panes.hero++;
      } else {
        // neighbours: dimmer and more often dark, so the hero reads first
        // ~45% of rooms lit (a lived-in street), dimmer than the hero's so it still reads first
        bright = r1 < 0.55 ? 0.02 : 0.34 + r2 * 0.36;
        panes.context++;
      }
      if (bright < 0.05) panes.off++;
      const warmth = r2, curtain = r3 < 0.35 ? 0.75 : 0.25;
      for (const t of list) for (let k = 0; k < 3; k++) { const v = tv(t, k); attr[v * 3] = bright; attr[v * 3 + 1] = warmth; attr[v * 3 + 2] = curtain; }
      // spill pools: the hero's lit ground-floor panes (front and sides), big enough to matter
      const ext = hi.clone().sub(lo);
      const wdt = Math.max(ext.x, ext.z), hgt = ext.y;
      if (!opts.plot || !isHero || !ground0 || bright < 0.3 || wdt * hgt < 0.5) continue;
      // outward: away from the hero's centre
      const n = new THREE.Vector3(nrm.x, 0, nrm.z);
      if (n.lengthSq() < 1e-6) continue;
      n.normalize();
      if (n.x * (c.x - house.x) + n.z * (c.z - house.z) < 0) n.negate();
      const p = c.clone().addScaledVector(n, 0.1);
      const L = mk("window", p, "window");
      L.normal = n; L.width = wdt; L.height = hgt; L.intensity = bright; L.hero = true;
      L.color.set(warmth > 0.6 ? "#FFD7A6" : "#FFC383");
      lights.push(L);
    }
    // rescans reuse the attribute (a new one would leave the old GPU buffer behind)
    const cur = geo.getAttribute("mpWin") as THREE.BufferAttribute | undefined;
    if (cur && cur.count === pos.count) { (cur.array as Float32Array).set(attr); cur.needsUpdate = true; }
    else geo.setAttribute("mpWin", new THREE.BufferAttribute(attr, 3));
  });

  // grounds, wall normals
  for (const L of lights) {
    // street lamps light the street (kerbs, footpaths, road), never a wall top or a car roof under them
    const ceil = Math.min(L.pos.y - 0.25, L.kind === "street" ? 0.45 : 1.1);
    const g0 = ground(L.pos.x, L.pos.z, ceil) ?? (L.kind === "street" ? 0.05 : 0);
    // the pool plane sits just above the highest nearby step (kerb, footpath) so nothing hides it
    let g = g0;
    const R = L.radius * 0.55;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const h = ground(L.pos.x + Math.cos(a) * R, L.pos.z + Math.sin(a) * R, ceil);
      if (h !== null && h > g && h < g0 + 0.3) g = h;
    }
    L.ground = g + 0.025;
    // tall street poles throw a wider pool (roughly the mounting height either way)
    if (L.kind === "street") L.radius = Math.max(L.radius, (L.pos.y - L.ground) * 1.05);
    if ((L.kind === "wall" || L.kind === "bollard" || L.kind === "street") && !L.normal) {
      // the nearest wall face within 0.45 m (wall lights sit 0.15 m off their face)
      let best = 0.45, bn: THREE.Vector3 | null = null;
      for (const t of walls) {
        if (L.pos.y < Math.min(t.ay, t.by, t.cy) - 0.05 || L.pos.y > Math.max(t.ay, t.by, t.cy) + 0.05) continue;
        const d = (L.pos.x - t.ax) * t.nx + (L.pos.y - t.ay) * t.ny + (L.pos.z - t.az) * t.nz;
        const ad = Math.abs(d);
        if (ad >= best) continue;
        // projection inside the triangle's horizontal extent
        const px = L.pos.x - t.nx * d, pz = L.pos.z - t.nz * d;
        if (px < Math.min(t.ax, t.bx, t.cx) - 0.02 || px > Math.max(t.ax, t.bx, t.cx) + 0.02 || pz < Math.min(t.az, t.bz, t.cz) - 0.02 || pz > Math.max(t.az, t.bz, t.cz) + 0.02) continue;
        best = ad;
        bn = new THREE.Vector3(t.nx, 0, t.nz).normalize().multiplyScalar(Math.sign(d) || 1);
      }
      if (bn && L.kind === "wall") { L.normal = bn; L.width = 1.4; L.height = 2.4; }
      else if (bn && L.kind === "street") L.normal = null;
    }
  }

  // 5. architectural uplights: solid ground-floor walls of the hero house (2 m+ of wall straight up from the
  //    ground with nothing big in front) get a warm beam grazing up near their corners. Front walls first,
  //    then the street half of the sides. Houses whose ground floor is all glass and porch get none.
  if (opts.plot && house.w > 2) {
    const inBox = (t: Tri) => {
      const cx = (t.ax + t.bx + t.cx) / 3, cz = (t.az + t.bz + t.cz) / 3;
      return Math.abs(cx - house.x) < house.w / 2 + 0.8 && Math.abs(cz - house.z) < house.d / 2 + 0.8;
    };
    const faces = walls.filter((t) => (t.nz > 0.9 || Math.abs(t.nx) > 0.9) && inBox(t));
    // rectangles: the two triangles of a quad share their bounding box
    const quads = new Map<string, { n: THREE.Vector3; u0: number; u1: number; y0: number; y1: number; w: number }>();
    for (const t of faces) {
      const front = t.nz > 0.9;
      const us = front ? [t.ax, t.bx, t.cx] : [t.az, t.bz, t.cz];
      const u0 = Math.min(...us), u1 = Math.max(...us), y0 = Math.min(t.ay, t.by, t.cy), y1 = Math.max(t.ay, t.by, t.cy);
      const w = front ? t.az : t.ax;
      const key = `${front ? "z" : t.nx > 0 ? "+x" : "-x"}|${u0.toFixed(2)}|${u1.toFixed(2)}|${y0.toFixed(2)}|${y1.toFixed(2)}|${w.toFixed(2)}`;
      if (!quads.has(key)) quads.set(key, { n: new THREE.Vector3(front ? 0 : Math.sign(t.nx), 0, front ? 1 : 0), u0, u1, y0, y1, w });
    }
    // nothing in front of the panel's centre (frames, columns, a porch)
    const clear = (q: { n: THREE.Vector3; u0: number; u1: number; y0: number; y1: number; w: number }, um: number) => {
      const ym = q.y0 + Math.min(1.0, (q.y1 - q.y0) / 2);
      for (const t of faces) {
        const front = t.nz > 0.9;
        if ((q.n.z > 0) !== front || (!front && Math.sign(t.nx) !== q.n.x)) continue;
        const us = front ? [t.ax, t.bx, t.cx] : [t.az, t.bz, t.cz];
        const w = front ? t.az : t.ax;
        if ((w - q.w) * (front ? 1 : q.n.x) <= 0.03) continue;
        // slim things in front (fins, mullions, a lamp post) do not block a grazing light; real walls do
        const du = Math.max(...us) - Math.min(...us), dy = Math.max(t.ay, t.by, t.cy) - Math.min(t.ay, t.by, t.cy);
        if (du < 0.35 || dy < 0.35) continue;
        if (um >= Math.min(...us) && um <= Math.max(...us) && ym >= Math.min(t.ay, t.by, t.cy) && ym <= Math.max(t.ay, t.by, t.cy)) return false;
      }
      return true;
    };
    // on the outer skin only (front / side faces of the house box), ground or first floor
    const outer = (q: { n: THREE.Vector3; w: number; y0: number }) => q.y0 < 3.8 && (q.n.z > 0 ? q.w > house.z + house.d / 2 - 1.6 : Math.abs(q.w - (house.x + q.n.x * house.w / 2)) < 1.6);
    // coplanar quads -> wall planes (a wall with windows is several quads around the openings)
    type Q = { n: THREE.Vector3; u0: number; u1: number; y0: number; y1: number; w: number };
    const planes = new Map<string, Q[]>();
    for (const q of quads.values()) {
      if (!outer(q)) continue;
      const key = `${q.n.x},${q.n.z}|${Math.round(q.w * 50)}`;
      const l = planes.get(key) ?? [];
      l.push(q);
      planes.set(key, l);
    }
    // the solid run straight up from a wall's foot at u: [base, top]
    const solidAt = (qs: Q[], u: number): [number, number] | null => {
      const at = qs.filter((q) => u >= q.u0 + 0.05 && u <= q.u1 - 0.05).sort((x, y) => x.y0 - y.y0);
      if (!at.length) return null;
      const base = at[0].y0;
      let top = at[0].y1;
      for (const q of at) if (q.y0 <= top + 0.05) top = Math.max(top, q.y1);
      return [base, top];
    };
    const cands: { q: Q; u: number; base: number; top: number; half: number; score: number }[] = [];
    for (const qs of planes.values()) {
      const u0 = Math.min(...qs.map((q) => q.u0)), u1 = Math.max(...qs.map((q) => q.u1));
      const y0 = Math.min(...qs.map((q) => q.y0));
      if (u1 - u0 < 1.2) continue;
      // grazers near the corners of the wall (the classic architectural look), and the middle of a long wall
      const us = u1 - u0 > 6 ? [u0 + 0.55, (u0 + u1) / 2, u1 - 0.55] : [u0 + 0.55, u1 - 0.55];
      for (const u of us) {
        const run = solidAt(qs, u);
        // from the ground only (a beam starting on a slab ledge reads as a stray halo), on the street half of a side
        if (!run || run[0] > y0 + 0.4 || run[0] > 1.0 || run[1] - run[0] < 2) continue;
        if (qs[0].n.z === 0 && u < house.z) continue;
        const q = qs.find((x) => u >= x.u0 && u <= x.u1 && Math.abs(x.y0 - run[0]) < 0.05) ?? qs[0];
        if (!clear(q, u)) continue;
        cands.push({ q, u, base: run[0], top: run[1], half: Math.min(0.7, u - u0, u1 - u), score: (q.n.z > 0 ? 10 : 0) + (run[1] - run[0]) });
      }
    }
    cands.sort((x, y) => y.score - x.score);
    let nFront = 0, nSide = 0;
    for (const c of cands) {
      const front = c.q.n.z > 0;
      if (front ? nFront >= 3 : nSide >= 2) continue;
      const x = front ? c.u : c.q.w, z = front ? c.q.w : c.u;
      const g = c.base < 1.0 ? (ground(x + c.q.n.x * 0.4, z + c.q.n.z * 0.4, 1.1) ?? c.base) : c.base;
      const p = new THREE.Vector3(x, g + 0.06, z).addScaledVector(c.q.n, 0.04);
      if (lights.some((l) => l.kind === "uplight" && l.pos.distanceTo(p) < 1.4)) continue;
      const L = mk("uplight", p, "auto");
      L.normal = c.q.n.clone(); L.width = c.half * 2; L.height = Math.min(6.5, Math.max(2, c.top - g)); L.ground = g + 0.01; L.hero = true;
      L.color.set("#FFC27C");
      lights.push(L);
      if (front) nFront++; else nSide++;
    }
  }

  return { lights, panes, ms: Math.round((typeof performance !== "undefined" ? performance.now() : 0) - t0) };
}

/** default warm practical colour (sRGB) */
export const NIGHT_WARM = WARM;
