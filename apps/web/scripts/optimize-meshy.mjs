/**
 * Optimise the Meshy community (CC0) furniture/plant GLBs into web-ready library assets.
 *
 *   node scripts/optimize-meshy.mjs [--in <raw dir>] [--out <dir>] [--only id1,id2]
 *
 * Defaults: --in  <repo>/../maply-raw/meshy   (raw downloads + manifest.json, never committed)
 *           --out apps/web/public/models/meshy
 *
 * Per asset: weld + dedup -> bake orientation/scale/floor/centre into the vertices (library
 * contract: metres, front faces +Z, origin at floor centre) -> attribute-aware meshoptimizer
 * simplification to a triangle budget -> material fixes (metal/roughness, stripped slots) ->
 * textures resized (max 1024 px) and re-encoded as WebP (EXT_texture_webp) -> prune ->
 * quantise + meshopt compression (KHR_mesh_quantization, EXT_meshopt_compression).
 * Writes <out>/<id>.glb, <out>/manifest.json and <out>/CREDITS.md.
 *
 * Runtime loading needs GLTFLoader.setMeshoptDecoder(MeshoptDecoder) (both ship in three/examples/jsm).
 * Build-time only: every package used here is a devDependency.
 */
import fs from 'node:fs';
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
const IN_DIR = path.resolve(arg('--in', path.join(repoRoot, '..', 'maply-raw', 'meshy')));
const OUT_DIR = path.resolve(arg('--out', path.join(webRoot, 'public', 'models', 'meshy')));
const ONLY = arg('--only', '') ? new Set(arg('--only', '').split(',')) : null;

/**
 * Per-asset settings.
 * fit: which real-world dimension (w = x, d = z, h = y, metres) the uniform scale is solved for.
 * rotY: radians about +Y baked into the vertices before fitting so the front faces +Z. The furniture
 *      and plants already face +Z; the lamp is turned so its handle loop points to the back.
 * tris: triangle budget for the simplifier (sources at or under budget are left alone).
 * simplify: { permissive, uvWeight } lets meshoptimizer collapse across UV seams (UVs weighted as
 *      attributes so the texture does not smear); only for sources whose
 *      fragmented texture atlas otherwise blocks reaching the budget (checked visually).
 * mat: material fixes. rough/metal: constant factors (texture dropped when `dropMR`).
 *      roughMap: remap the roughness channel so its surface mean lands on `mean`, keeping
 *      `spread` of the original variation. metalMap: multiply the metallic channel.
 *      dropNormal / dropEmissive: strip that slot.
 */
const ASSETS = [
  { id: 'sofa-charcoal', category: 'sofa', fit: { h: 0.88 }, tris: 20000, tex: 1024,
    mat: { metal: 0, rough: 0.55 },
    notes: 'Grey leather 2-seater on a wood plinth. Base colour carries baked highlights/AO in the tufting. Single material, so the wood base shares the leather roughness (0.55).' },
  { id: 'sofa-anthracite', category: 'sofa', fit: { w: 2.0 }, tris: 20000, tex: 1024,
    mat: { metal: 0, rough: 0.85 },
    notes: 'Dark minimal sofa. Base colour has strong baked shading (reads almost like leather); roughness set to fabric 0.85.' },
  { id: 'sofa-mustard', category: 'sofa', fit: { w: 2.2 }, tris: 22000, tex: 1024,
    mat: { metalMap: 1, roughMap: { mean: 0.9, spread: 0.5 }, dropNormal: true },
    notes: 'Mustard fabric sofa, black metal legs. Source normal map was perfectly flat (stripped). Roughness remapped to fabric ~0.9; metallic texture kept so the legs stay metal.' },
  { id: 'armchair-leather-swivel', category: 'armchair', fit: { w: 0.88 }, tris: 18000, tex: 1024,
    mat: { metalMap: 2.5, roughMap: { mean: 0.52, spread: 0.6 } },
    notes: 'Brown leather swivel lounge chair, 4-star metal base. Base colour has baked leather sheen. Source roughness was ~0.33 (too glossy); remapped to leather ~0.52; metallic boosted so the star base reads as metal.' },
  { id: 'plant-monstera', category: 'plant', fit: { h: 1.0 }, tris: 12000, tex: 1024,
    mat: { metal: 0, roughMap: { mean: 0.65, spread: 0.6 } },
    notes: 'Monstera in terracotta pot. The plant is a flat fan (about 0.24 m deep); place it against a wall facing the room. Metallic forced to 0; roughness ~0.65 (leaves 0.6, pot slightly shinier than ideal, single material).' },
  { id: 'plant-snake', category: 'plant', fit: { h: 0.9 }, tris: 24000, tex: 1024, simplify: { permissive: true, uvWeight: 1 },
    mat: { metal: 0, roughMap: { mean: 0.7, spread: 0.7 } },
    notes: 'Snake plant in dark stone pot. Metallic forced to 0; roughness kept near source (~0.7).' },
  { id: 'bed-upholstered-grey', category: 'bed', fit: { d: 2.1 }, tris: 12000, tex: 1024,
    mat: { metal: 0, rough: 0.9 },
    notes: 'King-size bed, grey upholstered headboard, grey throw, striped pillows. Base colour has baked fold shading. Fabric roughness 0.9.' },
  { id: 'bed-wooden-platform', category: 'bed', fit: { d: 2.1 }, tris: 20000, tex: 1024,
    mat: { metal: 0, roughMap: { mean: 0.75, spread: 0.6 }, dropEmissive: true },
    notes: 'Queen wooden bed with white linen. Source had an emissive map at factor 1 that made the linen glow (stripped); metallic forced to 0; roughness ~0.75 (linen and oiled wood share one material).' },
  { id: 'lamp-brass-diya-stand', category: 'lamp', fit: { h: 1.05 }, rotY: Math.PI / 2, tris: 25000, tex: 1024,
    mat: { metal: 1, metalMap: 1, roughMap: { mean: 0.35, spread: 0.6 } },
    notes: 'Tiered brass lamp (source title "Aarti diya"): it has a curved handle loop at the base, so it is really a hand-held aarti lamp scaled up to a 1.05 m standing vilakku. Rotated 90 degrees about Y (baked) so the handle points to the back (-Z, wall side). Metallic 1 from source; roughness remapped from ~0.24 to brass ~0.35.' },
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
    } else {
      if (c.metal !== undefined) mat.setMetallicFactor(c.metal);
      if (c.rough !== undefined) mat.setRoughnessFactor(c.rough);
      if (c.dropMR) mat.setMetallicRoughnessTexture(null);
    }
    if (c.metal !== undefined) mat.setMetallicFactor(c.metal);
    log.material = { metallicFactor: mat.getMetallicFactor(), roughnessFactor: mat.getRoughnessFactor(), slots: ['base', mr && 'metalRough', mat.getNormalTexture() && 'normal', mat.getEmissiveTexture() && 'emissive', mat.getOcclusionTexture() && 'occlusion'].filter(Boolean) };
  }
  // Tangents are not needed by three (derivative-based normal mapping) and the bake/simplify would leave them stale.
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) if (p.getAttribute('TANGENT')) p.setAttribute('TANGENT', null);
}

/** Resize to <= maxPx and encode every texture as WebP; strip alpha (all materials are opaque). */
async function texturesToWebP(doc, maxPx) {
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
    const img = sharp(Buffer.from(tex.getImage())).removeAlpha().resize(maxPx, maxPx, { fit: 'inside', withoutEnlargement: true, kernel: 'lanczos3' });
    const webp = await img.webp({ quality, effort: 6, smartSubsample: slot === 'base' }).toBuffer();
    tex.setImage(new Uint8Array(webp)).setMimeType('image/webp').setURI(`${tex.getName() || slot}.webp`);
  }
}

function sizeOf(doc) { const b = getBounds(doc.getRoot().listScenes()[0]); return { min: b.min, max: b.max, size: [b.max[0] - b.min[0], b.max[2] - b.min[2], b.max[1] - b.min[1]] }; }

async function main() {
  await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
  const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, ''));
  const srcManifest = readJson(path.join(IN_DIR, 'manifest.json'));
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const manifestPath = path.join(OUT_DIR, 'manifest.json');
  const prev = fs.existsSync(manifestPath) ? readJson(manifestPath) : [];
  const out = [];
  for (const cfg of ASSETS) {
    const src = srcManifest.find(s => s.id === cfg.id);
    if (!src) throw new Error(`missing ${cfg.id} in source manifest`);
    if (ONLY && !ONLY.has(cfg.id)) { const p = prev.find(e => e.id === cfg.id); if (p) out.push(p); continue; }
    const t0 = Date.now();
    const doc = await io.read(path.join(IN_DIR, src.file));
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
    await texturesToWebP(doc, cfg.tex);
    await doc.transform(prune({ keepAttributes: false }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    const file = `${cfg.id}.glb`;
    await io.write(path.join(OUT_DIR, file), doc);
    const bytes = fs.statSync(path.join(OUT_DIR, file)).size;
    const b = sizeOf(doc);
    const entry = {
      id: cfg.id, file, size: b.size.map(v => +v.toFixed(3)), tris: countTris(doc), bytes, rotY: 0, bakedRotY: +rotY.toFixed(4),
      category: cfg.category, creator: src.creator, title: src.title, url: src.url, licence: 'CC0 1.0',
      keep: cfg.keep !== false, notes: cfg.notes,
    };
    out.push(entry);
    console.log(JSON.stringify({ id: cfg.id, scale: +scale.toFixed(4), rawSize: [raw.w, raw.d, raw.h].map(v => +v.toFixed(3)), size: entry.size, floorY: +b.min[1].toFixed(4), centre: [+((b.min[0] + b.max[0]) / 2).toFixed(4), +((b.min[2] + b.max[2]) / 2).toFixed(4)], tris: entry.tris, simplifyError: +log.simplify.error.toFixed(5), bytes, srcBytes: src.bytes, mr: log.mr, material: log.material, ms: Date.now() - t0 }));
  }
  fs.writeFileSync(manifestPath, JSON.stringify(out, null, 2) + '\n');
  const rows = out.map(e => `| ${e.id} | ${e.title.replace(/\|/g, '/')} | ${e.creator} | ${e.url} | CC0 1.0 | 2026-11-28 |`);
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
