/**
 * Optimise the Meshy community (CC0) furniture/plant/outdoor GLBs into web-ready library assets.
 *
 *   node scripts/optimize-meshy.mjs [--in <raw dir>] [--in-outdoor <raw dir>] [--out <dir>] [--meta <file>] [--only id1,id2]
 *
 * Defaults: --in         <repo>/../maply-raw/meshy           (interior raw downloads + manifest.json, never committed)
 *           --in-outdoor <repo>/../maply-raw/meshy-outdoor   (outdoor raw downloads + manifest.json, never committed)
 *           --out        apps/web/public/models/meshy
 *           --meta       lib/scene/models/meshy-meta.ts, or <out>/meshy-meta.ts when --out is not the default
 * Each asset names its raw set (`src`, default 'interior'). manifest.json, CREDITS.md and meshy-meta.ts are merged:
 * assets that are skipped (--only) or whose raw set is not on disk keep their previous entry, and entries for ids no
 * longer in ASSETS are kept at the end, so a partial run never drops an asset.
 *
 * Per asset: weld + dedup -> bake orientation/scale/floor/centre into the vertices (library
 * contract: metres, front faces +Z, origin at floor centre) -> attribute-aware meshoptimizer
 * simplification to a triangle budget -> material fixes (metal/roughness, stripped slots) ->
 * textures resized and re-encoded as WebP (EXT_texture_webp) -> prune ->
 * quantise + meshopt compression (KHR_mesh_quantization, EXT_meshopt_compression).
 * Writes <out>/<id>.glb, <out>/hd/<id>.webp, <out>/manifest.json, <out>/CREDITS.md and
 * lib/scene/models/meshy-meta.ts (content version, mean colour and HD map per file, read at runtime).
 *
 * Texture budget (docs/product/3d-quality-spec.md, 40 MB GPU for a scene): the GLB carries 512 px maps
 * (base colour and normal; metallic-roughness at 256 px, or dropped for scalar factors when it is
 * near-uniform). A 1024 px base colour ships beside it (hd/<id>.webp) and is swapped in only for HD stills.
 *
 * Runtime loading needs GLTFLoader.setMeshoptDecoder(MeshoptDecoder) (both ship in three/examples/jsm).
 * Build-time only: every package used here is a devDependency.
 */
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, weld, prune, meshopt, getBounds } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(here, '..');
const repoRoot = path.resolve(webRoot, '..', '..');

const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
/** raw download folders per asset set (each holds the GLBs plus a manifest.json with id, file, title, creator, url) */
const IN_DIRS = {
  interior: path.resolve(arg('--in', path.join(repoRoot, '..', 'maply-raw', 'meshy'))),
  outdoor: path.resolve(arg('--in-outdoor', path.join(repoRoot, '..', 'maply-raw', 'meshy-outdoor'))),
};
const DEFAULT_OUT = path.join(webRoot, 'public', 'models', 'meshy');
const OUT_DIR = path.resolve(arg('--out', DEFAULT_OUT));
const ONLY = arg('--only', '') ? new Set(arg('--only', '').split(',')) : null;
const META_TS = path.resolve(arg('--meta', OUT_DIR === path.resolve(DEFAULT_OUT)
  ? path.join(webRoot, 'lib', 'scene', 'models', 'meshy-meta.ts') : path.join(OUT_DIR, 'meshy-meta.ts')));
/** max texture size in the GLB (Standard tier), the HD base colour sidecar, and metallic-roughness maps */
const TEX_PX = 512, HD_PX = 1024, MR_PX = 256;
/** a metallic-roughness map whose roughness and metalness vary less than this (std dev, 0..1) becomes factors */
const MR_FLAT = 0.05;

/**
 * Per-asset settings.
 * fit: which real-world dimension (w = x, d = z, h = y, metres) the uniform scale is solved for.
 * rotY: radians about +Y baked into the vertices before fitting so the front faces +Z. The furniture
 *      and plants already face +Z; the lamp is turned so its handle loop points to the back.
 * src: raw set the asset comes from ('interior', the default, or 'outdoor'; see IN_DIRS).
 * tris: triangle budget for the simplifier (sources at or under budget are left alone).
 * keep: false marks an asset that failed visual review (still built, so its record and numbers stay reproducible).
 * simplify: { permissive, uvWeight, maxError } lets meshoptimizer collapse across UV seams (UVs weighted as
 *      attributes so the texture does not smear); only for sources whose
 *      fragmented texture atlas otherwise blocks reaching the budget (checked visually).
 * mat: material fixes. rough/metal: constant factors (texture dropped when `dropMR`).
 *      roughMap: remap the roughness channel so its surface mean lands on `mean`, keeping
 *      `spread` of the original variation. metalMap: multiply the metallic channel.
 *      dropNormal / dropEmissive: strip that slot. keepMR: never replace the metallic-roughness map by
 *      factors (small metal parts, e.g. chair base or sofa legs, barely move the surface statistics).
 */
const ASSETS = [
  { id: 'sofa-charcoal', category: 'sofa', fit: { h: 0.88 }, tris: 20000,
    mat: { metal: 0, rough: 0.55 },
    notes: 'Grey leather 2-seater on a wood plinth. Base colour carries baked highlights/AO in the tufting. Single material, so the wood base shares the leather roughness (0.55).' },
  { id: 'sofa-anthracite', category: 'sofa', fit: { w: 2.0 }, tris: 20000,
    mat: { metal: 0, rough: 0.85 },
    notes: 'Dark minimal sofa. Base colour has strong baked shading (reads almost like leather); roughness set to fabric 0.85.' },
  { id: 'sofa-mustard', category: 'sofa', fit: { w: 2.2 }, tris: 22000,
    mat: { metalMap: 1, roughMap: { mean: 0.9, spread: 0.5 }, dropNormal: true, keepMR: true },
    notes: 'Mustard fabric sofa, black metal legs. Source normal map was perfectly flat (stripped). Roughness remapped to fabric ~0.9; metallic texture kept so the legs stay metal.' },
  { id: 'armchair-leather-swivel', category: 'armchair', fit: { w: 0.88 }, tris: 12000,
    mat: { metalMap: 2.5, roughMap: { mean: 0.52, spread: 0.6 }, keepMR: true },
    notes: 'Brown leather swivel lounge chair, 4-star metal base. Base colour has baked leather sheen. Source roughness was ~0.33 (too glossy); remapped to leather ~0.52; metallic boosted so the star base reads as metal.' },
  { id: 'plant-monstera', category: 'plant', fit: { h: 1.0 }, tris: 12000,
    mat: { metal: 0, roughMap: { mean: 0.65, spread: 0.6 } },
    notes: 'Monstera in terracotta pot. The plant is a flat fan (about 0.24 m deep); place it against a wall facing the room. Metallic forced to 0; roughness ~0.65 (leaves 0.6, pot slightly shinier than ideal, single material).' },
  { id: 'plant-snake', category: 'plant', fit: { h: 0.9 }, tris: 24000, simplify: { permissive: true, uvWeight: 1 },
    mat: { metal: 0, roughMap: { mean: 0.7, spread: 0.7 } },
    notes: 'Snake plant in dark stone pot. Metallic forced to 0; roughness kept near source (~0.7).' },
  { id: 'bed-upholstered-grey', category: 'bed', fit: { d: 2.1 }, tris: 12000,
    mat: { metal: 0, rough: 0.9 },
    notes: 'King-size bed, grey upholstered headboard, grey throw, striped pillows. Base colour has baked fold shading. Fabric roughness 0.9.' },
  { id: 'bed-wooden-platform', category: 'bed', fit: { d: 2.1 }, tris: 20000,
    mat: { metal: 0, roughMap: { mean: 0.75, spread: 0.6 }, dropEmissive: true },
    notes: 'Queen wooden bed with white linen. Source had an emissive map at factor 1 that made the linen glow (stripped); metallic forced to 0; roughness ~0.75 (linen and oiled wood share one material).' },
  { id: 'lamp-brass-diya-stand', category: 'lamp', fit: { h: 1.05 }, rotY: Math.PI / 2, tris: 15000,
    mat: { metal: 1, metalMap: 1, roughMap: { mean: 0.35, spread: 0.6 } },
    notes: 'Tiered brass lamp (source title "Aarti diya"): it has a curved handle loop at the base, so it is really a hand-held aarti lamp scaled up to a 1.05 m standing vilakku. Rotated 90 degrees about Y (baked) so the handle points to the back (-Z, wall side). Metallic 1 from source; roughness remapped from ~0.24 to brass ~0.35.' },

  // Outdoor set (raw folder maply-raw/meshy-outdoor, src: 'outdoor'). Seen from a distance on plots, often several
  // per scene, so the triangle budgets are lower than for the interior pieces. Every raw model already faced +Z
  // (checked from four sides), so none needs a baked rotation. All are one opaque, double-sided material; foliage
  // is real geometry (no alpha cutout), and double-sidedness is kept so single-sheet leaves render from both sides.
  // Most sources are 270k-840k triangles with fragmented UV atlases, so they need the permissive simplifier with a
  // strong UV weight (16; at 1 the canopy and bench slats picked up dark texture specks).
  { id: 'garden-fountain', src: 'outdoor', category: 'fountain', fit: { h: 1.5 }, tris: 10000,
    mat: { metal: 0, rough: 0.9 },
    notes: 'Three-tier cream stone fountain, round basin 1.34 m across, 1.5 m high. Base colour carries weathering (dark streaks at the basin foot). Stone: metallic 0, roughness 0.9.' },
  { id: 'terrace-lounge-set', src: 'outdoor', category: 'seating', fit: { h: 0.8 }, tris: 16000,
    mat: { metal: 0, rough: 0.9 },
    notes: 'Low L-shaped floor-seating set (majlis / baithak): black base cushions, mustard and patterned back cushions, black low table, floor cushions on a rug at the open (+Z) side. 2.5 x 2.4 m, 0.8 m to the top of the back cushions. Cushion prints are soft close up and the set reads dark: use on terraces, seen from a distance. Fabric roughness 0.9.' },
  { id: 'birdbath', src: 'outdoor', category: 'decor', fit: { h: 0.85 }, tris: 6000, simplify: { permissive: true, uvWeight: 16, maxError: 0.3 },
    mat: { metal: 0, rough: 0.9 },
    notes: 'Stone birdbath: scalloped white bowl with painted water and a small bird finial on a grey carved pedestal. The bowl is wide for its height (1.12 m across at 0.85 m), so it reads as a small garden basin. Stone roughness 0.9.' },
  { id: 'planter-flowers', src: 'outdoor', category: 'planter', fit: { w: 1.1 }, tris: 14000, simplify: { permissive: true, uvWeight: 32, maxError: 0.3 },
    mat: { metal: 0, rough: 0.75 }, keep: false,
    notes: 'REJECTED. Pine planter box of mixed flowers. The 82k-triangle source is thousands of tiny UV islands (flowers and leaves): seam-preserving simplification stalls at 30k triangles (730 KB), and the permissive simplifier at the 8k-14k decor budget smears flower texture across the box sides and turns petals into spikes. Use the procedural planter.' },
  { id: 'patio-umbrella', src: 'outdoor', category: 'shade', fit: { h: 2.5 }, tris: 8000, simplify: { permissive: true, uvWeight: 16, maxError: 0.3 },
    mat: { metal: 0, roughMap: { mean: 0.85, spread: 0.6 }, dropNormal: true },
    notes: 'Square red market parasol (source title says blue; the canopy is red), 1.96 m canopy, 2.5 m high, black pole on a round weighted base. Flat source normal map stripped; metallic ~0 in the source (map dropped for factors); canvas roughness raised from ~0.36 to 0.85.' },
  { id: 'garden-bench', src: 'outdoor', category: 'seating', fit: { h: 0.8 }, tris: 10000, simplify: { permissive: true, uvWeight: 16, maxError: 0.3 },
    mat: { metalMap: 1, roughMap: { mean: 0.72, spread: 0.6 }, dropNormal: true, keepMR: true },
    notes: 'Park bench: orange-oiled wooden slats on cast-iron ends, seat facing +Z. Scaled for a 0.8 m backrest, which makes it 2.12 m long (the source has three-seater proportions; uniform scale keeps them). Flat normal map stripped; metallic map kept so the iron ends stay metal; roughness remapped to ~0.72.' },
  { id: 'bicycle', src: 'outdoor', category: 'vehicle', fit: { w: 1.75 }, tris: 15000, simplify: { permissive: true, uvWeight: 16, maxError: 0.3 },
    mat: { metalMap: 1, roughMap: { mean: 0.5, spread: 0.8 }, dropNormal: true, keepMR: true },
    notes: 'Black Edwardian ladies bicycle with a wicker front basket, 1.75 m long along x, 1.02 m high; its side faces +Z. Spokes survive as geometry at 15k. Flat normal map stripped; metallic map kept (frame and rims metal, basket and saddle not); roughness ~0.38 raised to ~0.5.' },
  { id: 'stone-lantern', src: 'outdoor', category: 'decor', fit: { h: 1.15 }, tris: 6000,
    mat: { metal: 0, rough: 0.9 },
    notes: 'Japanese toro stone lantern in mossy grey-green stone, 1.15 m high, 0.56 m base; the light-box opening faces +Z. Source is 2.9k triangles (not simplified). Stone roughness 0.9.' },
  { id: 'kids-swing-set', src: 'outdoor', category: 'play', fit: { h: 2.15 }, tris: 8000, simplify: { permissive: true, uvWeight: 16, maxError: 0.3 },
    mat: { metal: 0, roughMap: { mean: 0.5, spread: 0.6 }, dropEmissive: true },
    notes: 'Red painted steel A-frame swing with two seats on chains, 2.22 m wide, 2.15 m high; seats face +Z. Emissive map stripped; painted metal treated as dielectric (metallic 0) with roughness ~0.5.' },
  { id: 'banana-plant', src: 'outdoor', category: 'plant', fit: { h: 3.0 }, tris: 10000, simplify: { permissive: true, uvWeight: 16, maxError: 0.3 },
    mat: { metal: 0, roughMap: { mean: 0.65, spread: 0.6 }, dropEmissive: true },
    notes: 'Clump of large paddle leaves on upright stalks, 3 m high, 1.9 x 2.1 m spread. It has no banana pseudostem trunk, so it reads more like a giant bird of paradise (Strelitzia nicolai) or heliconia clump than a banana tree. Bright yellow-green base colour: tone it down at runtime. Emissive stripped; metallic 0; leaf roughness ~0.65.' },
  { id: 'coconut-palm', src: 'outdoor', category: 'tree', fit: { h: 8 }, tris: 12000,
    mat: { metal: 0, roughMap: { mean: 0.68, spread: 0.6 }, dropEmissive: true },
    notes: 'Coconut palm, 8 m high with a gently curved ringed trunk and a 4.2 m crown with coconuts. Stylised (chunky serrated fronds, saturated green), but the silhouette reads as a coconut palm at plot distance. Source 21k triangles, fronds kept readable at 12k. Emissive stripped; metallic 0; roughness ~0.68.' },
  { id: 'tropical-planting', src: 'outdoor', category: 'plant', fit: { w: 1.6 }, tris: 20000, simplify: { permissive: true, uvWeight: 4, maxError: 0.3 },
    mat: { metal: 0, roughMap: { mean: 0.68, spread: 0.6 }, dropEmissive: true }, keep: false,
    notes: 'REJECTED. Dense planting bed (areca palms, monstera, ficus, ferns) on a dark soil slab, 1.6 x 1.3 m, 1.8 m high. The source is 838k triangles with 4096 px maps; at the 20k budget (2.4%) the palm fronds shred into a few strips and the monstera and ficus leaves crumple into faceted, texture-smeared shapes. Build beds from individual plants instead.' },
  { id: 'gazebo', src: 'outdoor', category: 'structure', fit: { h: 3.3 }, tris: 16000,
    mat: { metal: 0, rough: 0.75 },
    notes: 'Open rustic gazebo of whitewashed round logs on a plank deck, hipped plank roof, 3.0 x 3.0 m, 3.3 m high; the same from all four sides. Weathered grey-white rather than painted white. Wood roughness 0.75.' },
  { id: 'pergola-dining', src: 'outdoor', category: 'structure', fit: { w: 3.0 }, tris: 18000,
    mat: { metal: 0, rough: 0.78 },
    notes: 'Dark-stained timber pergola with lattice ends and rafters, a square table and two chairs (not benches) under it, 3.0 x 1.85 m, 2.6 m high. The open long side faces +Z. Wood roughness 0.78.' },
  { id: 'terracotta-pot', src: 'outdoor', category: 'planter', fit: { h: 0.7 }, tris: 5000,
    mat: { metal: 0, roughMap: { mean: 0.9, spread: 0.5 }, dropEmissive: true },
    notes: 'Large round terracotta pot with a rolled rim and a moulded diamond band, 0.69 m across, 0.7 m high, open and empty. Emissive stripped; metallic 0; roughness raised from ~0.46 to terracotta 0.9.' },
  { id: 'rope-hammock', src: 'outdoor', category: 'seating', fit: { w: 3.5 }, tris: 12000,
    mat: { metal: 0, roughMap: { mean: 0.9, spread: 0.5 }, dropEmissive: true }, keep: false,
    notes: 'REJECTED for the library. Rope-net hammock with spreader bars and end ropes, 3.4 m long, and nothing to hang from: no stand or posts. On the floor-origin contract its sag touches the ground and the ropes end in mid-air 1.5 m up. Geometry and texture survive simplification well, so it could come back with a stand or tree anchors.' },
  { id: 'jhula', src: 'outdoor', category: 'seating', fit: { h: 2.3 }, tris: 15000,
    mat: { metal: 0, rough: 0.7 }, keep: false,
    notes: 'REJECTED. Carved canopy with a red-cushioned seat, 2.46 x 1.52 m, 2.3 m high (it has its own frame). The seat is a fixed bench on the plinth (no chains or hanging rods), so it is not really a swing, and the carving is melted into soft blobs in a saturated orange-red that reads as painted plastic rather than teak. Not simplified (10k source triangles).' },
];

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder,
});

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Bake rotation about Y, uniform scale and translation directly into the vertex data. */
function bakeTransform(doc, rotY, scale, offset) {
  const c = Math.cos(rotY), s = Math.sin(rotY);
  const done = new Set();
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    for (const [sem, isPos] of [['POSITION', true], ['NORMAL', false], ['TANGENT', false]]) {
      const acc = prim.getAttribute(sem); if (!acc || done.has(acc)) continue; done.add(acc);
      const n = acc.getElementSize(); const a = acc.getArray().slice();
      for (let i = 0; i < a.length; i += n) {
        const x = a[i], z = a[i + 2];
        a[i] = c * x + s * z; a[i + 2] = -s * x + c * z;
        if (isPos) { a[i] = a[i] * scale + offset[0]; a[i + 1] = a[i + 1] * scale + offset[1]; a[i + 2] = a[i + 2] * scale + offset[2]; }
      }
      acc.setArray(a);
    }
  }
  for (const node of doc.getRoot().listNodes()) node.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
}

/** Bounds of the mesh vertices after rotY only (scale 1). */
function rotatedBounds(doc, rotY) {
  const c = Math.cos(rotY), s = Math.sin(rotY);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    const a = prim.getAttribute('POSITION').getArray();
    for (let i = 0; i < a.length; i += 3) {
      const p = [c * a[i] + s * a[i + 2], a[i + 1], -s * a[i] + c * a[i + 2]];
      for (let k = 0; k < 3; k++) { if (p[k] < min[k]) min[k] = p[k]; if (p[k] > max[k]) max[k] = p[k]; }
    }
  }
  return { min, max };
}

function countTris(doc) {
  let t = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    const idx = p.getIndices(); t += (idx ? idx.getCount() : p.getAttribute('POSITION').getCount()) / 3;
  }
  return t;
}

/** Attribute-aware simplification of every triangle primitive to a shared triangle budget. */
function simplifyToBudget(doc, budget, opts = {}) {
  const total = countTris(doc);
  if (total <= budget) return { before: total, after: total, error: 0 };
  let worst = 0;
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    const idxAcc = prim.getIndices(); if (!idxAcc) throw new Error('unindexed primitive (weld should have indexed it)');
    const indices = new Uint32Array(idxAcc.getArray());
    const pos = new Float32Array(prim.getAttribute('POSITION').getArray());
    const nrmAcc = prim.getAttribute('NORMAL');
    const target = Math.max(3, Math.floor((indices.length * budget) / total / 3) * 3);
    let out, err;
    const uvAcc = prim.getAttribute('TEXCOORD_0');
    if (nrmAcc && opts.uvWeight && uvAcc) {
      // Normals + UVs as attributes: in permissive mode the UV term keeps collapses across atlas seams from smearing the texture.
      const nrm = nrmAcc.getArray(), uv = uvAcc.getArray(), nv = pos.length / 3, attr = new Float32Array(nv * 5);
      for (let i = 0; i < nv; i++) { attr.set(nrm.subarray(i * 3, i * 3 + 3), i * 5); attr[i * 5 + 3] = uv[i * 2]; attr[i * 5 + 4] = uv[i * 2 + 1]; }
      const w = opts.uvWeight;
      [out, err] = MeshoptSimplifier.simplifyWithAttributes(indices, pos, 3, attr, 5, [0.2, 0.2, 0.2, w, w], null, target, opts.maxError ?? 0.05, opts.permissive ? ['Permissive'] : []);
    } else if (nrmAcc) {
      const nrm = new Float32Array(nrmAcc.getArray());
      [out, err] = MeshoptSimplifier.simplifyWithAttributes(indices, pos, 3, nrm, 3, [0.35, 0.35, 0.35], null, target, opts.maxError ?? 0.05, opts.permissive ? ['Permissive'] : []);
    } else {
      [out, err] = MeshoptSimplifier.simplify(indices, pos, 3, target, opts.maxError ?? 0.05, opts.permissive ? ['Permissive'] : []);
    }
    worst = Math.max(worst, err);
    idxAcc.setArray(out);
  }
  return { before: total, after: countTris(doc), error: worst };
}

/** standard deviation of one channel at the vertex UVs (see sampleAtUVs) */
function sampleStd(doc, material, raw, info, channel) {
  const mean = sampleAtUVs(doc, material, raw, info, channel);
  let s2 = 0, n = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    if (p.getMaterial() !== material) continue;
    const uv = p.getAttribute('TEXCOORD_0'); if (!uv) continue;
    const a = uv.getArray();
    for (let i = 0; i < a.length; i += 2) {
      let u = a[i] % 1, v = a[i + 1] % 1; if (u < 0) u += 1; if (v < 0) v += 1;
      const x = Math.min(info.width - 1, Math.floor(u * info.width)), y = Math.min(info.height - 1, Math.floor(v * info.height));
      const d = raw[(y * info.width + x) * info.channels + channel] / 255 - mean; s2 += d * d; n++;
    }
  }
  return n ? Math.sqrt(s2 / n) : 0;
}

/** Sample a decoded RGBA image at every vertex UV of primitives using this material (surface-weighted stats). */
function sampleAtUVs(doc, material, raw, info, channel) {
  let sum = 0, n = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    if (p.getMaterial() !== material) continue;
    const uv = p.getAttribute('TEXCOORD_0'); if (!uv) continue;
    const a = uv.getArray();
    for (let i = 0; i < a.length; i += 2) {
      let u = a[i] % 1, v = a[i + 1] % 1; if (u < 0) u += 1; if (v < 0) v += 1;
      const x = Math.min(info.width - 1, Math.floor(u * info.width)), y = Math.min(info.height - 1, Math.floor(v * info.height));
      sum += raw[(y * info.width + x) * info.channels + channel]; n++;
    }
  }
  return n ? sum / n / 255 : 0;
}

async function fixMaterials(doc, cfg, log) {
  const root = doc.getRoot();
  for (const mat of root.listMaterials()) {
    const c = cfg.mat || {};
    if (c.dropEmissive) { mat.setEmissiveTexture(null); mat.setEmissiveFactor([0, 0, 0]); }
    if (c.dropNormal) mat.setNormalTexture(null);
    // Meshy writes occlusionTexture rarely; the packed MR texture's red channel is unused by three (no aoMap set).
    const mr = mat.getMetallicRoughnessTexture();
    if (mr && (c.roughMap || c.metalMap !== undefined)) {
      const { data, info } = await sharp(Buffer.from(mr.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const meanR = sampleAtUVs(doc, mat, data, info, 1), meanM = sampleAtUVs(doc, mat, data, info, 2);
      const rm = c.roughMap, ms = c.metalMap ?? 1;
      for (let i = 0; i < data.length; i += info.channels) {
        if (rm) data[i + 1] = Math.round(255 * clamp01(rm.mean + (data[i + 1] / 255 - meanR) * rm.spread));
        if (ms !== 1) data[i + 2] = Math.round(255 * clamp01((data[i + 2] / 255) * ms));
        data[i] = 255; // unused (no occlusion slot)
      }
      const png = await sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } }).removeAlpha().png().toBuffer();
      mr.setImage(new Uint8Array(png)).setMimeType('image/png');
      const after = await sharp(png).raw().toBuffer({ resolveWithObject: true });
      log.mr = { roughBefore: +meanR.toFixed(3), roughAfter: +sampleAtUVs(doc, mat, after.data, after.info, 1).toFixed(3), metalBefore: +meanM.toFixed(3), metalAfter: +sampleAtUVs(doc, mat, after.data, after.info, 2).toFixed(3) };
      mat.setRoughnessFactor(1);
      mat.setMetallicFactor(c.metal ?? 1);
      // near-uniform map (e.g. all-dielectric linen and wood): scalar factors instead of a texture
      const sdR = sampleStd(doc, mat, after.data, after.info, 1), sdM = sampleStd(doc, mat, after.data, after.info, 2);
      log.mr.std = [+sdR.toFixed(3), +sdM.toFixed(3)];
      if (!c.keepMR && sdR < MR_FLAT && sdM < MR_FLAT) {
        mat.setRoughnessFactor(log.mr.roughAfter);
        mat.setMetallicFactor(+((c.metal ?? 1) * log.mr.metalAfter).toFixed(3));
        mat.setMetallicRoughnessTexture(null);
        log.mr.dropped = true;
      }
    } else {
      if (c.metal !== undefined) mat.setMetallicFactor(c.metal);
      if (c.rough !== undefined) mat.setRoughnessFactor(c.rough);
      if (c.dropMR) mat.setMetallicRoughnessTexture(null);
    }
    if (c.metal !== undefined) mat.setMetallicFactor(c.metal);
    log.material = { metallicFactor: mat.getMetallicFactor(), roughnessFactor: mat.getRoughnessFactor(), slots: ['base', mat.getMetallicRoughnessTexture() && 'metalRough', mat.getNormalTexture() && 'normal', mat.getEmissiveTexture() && 'emissive', mat.getOcclusionTexture() && 'occlusion'].filter(Boolean) };
  }
  // Tangents are not needed by three (derivative-based normal mapping) and the bake/simplify would leave them stale.
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) if (p.getAttribute('TANGENT')) p.setAttribute('TANGENT', null);
}

/**
 * Resize and encode every texture as WebP; strip alpha (all materials are opaque). Returns the 1024 px base
 * colour WebP for the HD sidecar (encoded from the full-size source, not from the downsized GLB copy).
 */
async function texturesToWebP(doc) {
  let hd = null;
  doc.createExtension(EXTTextureWebP).setRequired(true);
  const root = doc.getRoot();
  const slotOf = new Map();
  for (const mat of root.listMaterials()) {
    if (mat.getNormalTexture()) slotOf.set(mat.getNormalTexture(), 'normal');
    if (mat.getMetallicRoughnessTexture()) slotOf.set(mat.getMetallicRoughnessTexture(), 'mr');
    if (mat.getBaseColorTexture()) slotOf.set(mat.getBaseColorTexture(), 'base');
    if (mat.getEmissiveTexture()) slotOf.set(mat.getEmissiveTexture(), 'emissive');
  }
  for (const tex of root.listTextures()) {
    const slot = slotOf.get(tex) || 'base';
    const quality = slot === 'normal' ? 90 : slot === 'mr' ? 80 : 86;
    const src = Buffer.from(tex.getImage());
    const enc = (px) => sharp(src).removeAlpha().resize(px, px, { fit: 'inside', withoutEnlargement: true, kernel: 'lanczos3' })
      .webp({ quality, effort: 6, smartSubsample: slot === 'base' }).toBuffer();
    if (slot === 'base' && !hd) hd = await enc(HD_PX);
    const webp = await enc(slot === 'mr' ? MR_PX : TEX_PX);
    tex.setImage(new Uint8Array(webp)).setMimeType('image/webp').setURI(`${tex.getName() || slot}.webp`);
  }
  return hd;
}

/** mean linear colour of an image (16 x 16 downscale, as the tint expects), 4 decimals */
async function meanLinear(buf) {
  const { data, info } = await sharp(buf).removeAlpha().resize(16, 16, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const acc = [0, 0, 0]; const n = info.width * info.height;
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) acc[k] += lin(data[i * info.channels + k]);
  return acc.map((v) => +(v / n).toFixed(4));
}

function sizeOf(doc) { const b = getBounds(doc.getRoot().listScenes()[0]); return { min: b.min, max: b.max, size: [b.max[0] - b.min[0], b.max[2] - b.min[2], b.max[1] - b.min[1]] }; }

async function main() {
  await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
  const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, ''));
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const manifestPath = path.join(OUT_DIR, 'manifest.json');
  const prev = fs.existsSync(manifestPath) ? readJson(manifestPath) : [];
  const srcManifests = {};
  const sourceOf = (set) => {
    if (!(set in srcManifests)) {
      const f = path.join(IN_DIRS[set], 'manifest.json');
      srcManifests[set] = fs.existsSync(f) ? readJson(f) : null;
      if (!srcManifests[set]) console.warn(`raw set '${set}' not found at ${IN_DIRS[set]}: keeping its previous outputs`);
    }
    return srcManifests[set];
  };
  const out = [];
  for (const cfg of ASSETS) {
    const set = cfg.src || 'interior';
    if (!IN_DIRS[set]) throw new Error(`${cfg.id}: unknown raw set '${set}'`);
    const keepPrev = () => { const p = prev.find(e => e.id === cfg.id); if (p) out.push(p); };
    if (ONLY && !ONLY.has(cfg.id)) { keepPrev(); continue; }
    const srcManifest = sourceOf(set);
    if (!srcManifest) { keepPrev(); continue; }
    const src = srcManifest.find(s => s.id === cfg.id);
    if (!src) throw new Error(`missing ${cfg.id} in the ${set} source manifest`);
    const t0 = Date.now();
    const doc = await io.read(path.join(IN_DIRS[set], src.file));
    const log = {};
    await doc.transform(dedup(), weld());
    // 1. orientation + real-world size + floor/centre, baked into vertices
    const rotY = cfg.rotY || 0;
    const rb = rotatedBounds(doc, rotY);
    const raw = { w: rb.max[0] - rb.min[0], d: rb.max[2] - rb.min[2], h: rb.max[1] - rb.min[1] };
    const [[dim, target]] = Object.entries(cfg.fit);
    const scale = target / raw[dim];
    const offset = [-(rb.min[0] + rb.max[0]) / 2 * scale, -rb.min[1] * scale, -(rb.min[2] + rb.max[2]) / 2 * scale];
    bakeTransform(doc, rotY, scale, offset);
    // 2. geometry budget
    log.simplify = simplifyToBudget(doc, cfg.tris, cfg.simplify);
    // 3. materials, 4. textures
    await fixMaterials(doc, cfg, log);
    const hd = await texturesToWebP(doc);
    await doc.transform(prune({ keepAttributes: false }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    const file = `${cfg.id}.glb`;
    await io.write(path.join(OUT_DIR, file), doc);
    const bytes = fs.statSync(path.join(OUT_DIR, file)).size;
    const v = crypto.createHash('sha1').update(fs.readFileSync(path.join(OUT_DIR, file))).digest('hex').slice(0, 10);
    let hdEntry = null, mean = [1, 1, 1];
    if (hd) {
      fs.mkdirSync(path.join(OUT_DIR, 'hd'), { recursive: true });
      hdEntry = { file: `hd/${cfg.id}.webp`, bytes: hd.length, v: crypto.createHash('sha1').update(hd).digest('hex').slice(0, 10) };
      fs.writeFileSync(path.join(OUT_DIR, hdEntry.file), hd);
      mean = await meanLinear(hd);
    }
    const b = sizeOf(doc);
    const entry = {
      id: cfg.id, file, size: b.size.map(v => +v.toFixed(3)), tris: countTris(doc), bytes, rotY: 0, bakedRotY: +rotY.toFixed(4),
      category: cfg.category, creator: src.creator, title: src.title, url: src.url, licence: 'CC0 1.0',
      keep: cfg.keep !== false, notes: cfg.notes,
      v, mean, hd: hdEntry,
    };
    // outdoor entries also record their raw set and download date (interior entries keep their original shape)
    if (set !== 'interior') Object.assign(entry, { set, downloaded: src.downloaded || null });
    out.push(entry);
    console.log(JSON.stringify({ id: cfg.id, v, hdBytes: hdEntry?.bytes, scale: +scale.toFixed(4), rawSize: [raw.w, raw.d, raw.h].map(v => +v.toFixed(3)), size: entry.size, floorY: +b.min[1].toFixed(4), centre: [+((b.min[0] + b.max[0]) / 2).toFixed(4), +((b.min[2] + b.max[2]) / 2).toFixed(4)], tris: entry.tris, simplifyError: +log.simplify.error.toFixed(5), bytes, srcBytes: src.bytes, mr: log.mr, material: log.material, ms: Date.now() - t0 }));
  }
  // never clobber: entries for ids that are no longer in ASSETS stay (at the end) until removed by hand
  for (const p of prev) if (!ASSETS.some(a => a.id === p.id)) { console.warn(`keeping manifest entry ${p.id} (not in ASSETS)`); out.push(p); }
  fs.writeFileSync(manifestPath, JSON.stringify(out, null, 2) + '\n');
  const meta = Object.fromEntries(out.map((e) => [e.file, { v: e.v, mean: e.mean, ...(e.hd ? { hd: `${e.hd.file}?v=${e.hd.v}` } : {}) }]));
  fs.mkdirSync(path.dirname(META_TS), { recursive: true });
  fs.writeFileSync(META_TS, [
    '/**',
    ' * GENERATED by apps/web/scripts/optimize-meshy.mjs: do not edit by hand.',
    ' * Per GLB file in public/models/meshy: content version (cache-busting query; the files are served immutable),',
    ' * mean linear colour of the base colour map (for tinting, so pixels are not read back at runtime) and the',
    ' * 1024 px base colour used for HD stills (the GLB itself carries 512 px maps).',
    ' */',
    'export interface MeshyMeta { v: string; mean: [number, number, number]; hd?: string }',
    `export const MESHY_META: Record<string, MeshyMeta> = ${JSON.stringify(meta, null, 2)};`,
    '',
  ].join('\n'));
  const rows = out.map(e => `| ${e.id} | ${e.title.replace(/\|/g, '/')} | ${e.creator} | ${e.url} | CC0 1.0 | ${e.downloaded || '2026-11-28'} |`);
  fs.writeFileSync(path.join(OUT_DIR, 'CREDITS.md'), [
    '# Meshy community models',
    '',
    'These models come from the Meshy community library (https://www.meshy.ai). Each was published under',
    'CC0 1.0 (public domain dedication), so no attribution is required. We credit and thank the creators anyway.',
    '',
    'The files here were optimised by `apps/web/scripts/optimize-meshy.mjs`: simplified, rescaled to real-world size,',
    'with WebP textures, quantised and meshopt-compressed geometry. The original downloads are not stored in this repository.',
    '',
    '| Asset id | Model title | Creator | Meshy URL | Licence | Downloaded |',
    '| --- | --- | --- | --- | --- | --- |',
    ...rows,
    '',
  ].join('\n'));
  console.log(`wrote ${out.length} assets to ${OUT_DIR}`);
}

main().catch(e => { console.error(e); process.exit(1); });
