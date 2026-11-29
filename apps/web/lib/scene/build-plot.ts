/**
 * Plot scenes: context (roads, neighbours), site (compound wall, gate, landscaping) and the house
 * template, all built with the architecture kit (lib/scene/arch/) and the material library.
 * Static architecture is merged per material: a plot scene is a few dozen meshes.
 */
import * as THREE from "three";
import type { Unit } from "@/lib/mock";
import type { SceneDoc } from "@/lib/scene/types";
import { Kit, type Prop } from "@/lib/scene/arch/kit";
import { vegetationProps } from "@/lib/scene/vegetation/props";
import { STREET_PROPS } from "@/lib/scene/arch/street";
import { NEIGHBOURHOOD_PROPS } from "@/lib/scene/arch/neighbourhood";
import { archMats } from "@/lib/scene/arch/finish";
import { compound } from "@/lib/scene/arch/compound";
import { context } from "@/lib/scene/arch/site";
import { noteTexture } from "@/lib/scene/materials";
import { PLOT_BUILDERS, canonical } from "@/lib/scene/arch/plots";
import { plotGeom, templateById, type TemplateId } from "@/lib/scene/templates";

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/* plot number board: a small canvas label (signage = data, not a surface material) */
const boardCache = new Map<string, THREE.MeshStandardMaterial>();
function boardMaterial(lines: string[]) {
  const key = lines.join("|");
  let m = boardCache.get(key);
  if (m) return m;
  const cv = typeof document !== "undefined" ? document.createElement("canvas") : null;
  if (!cv) return new THREE.MeshStandardMaterial({ color: "#F4F2EC" });
  cv.width = 512; cv.height = 320;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#F4F2EC"; g.fillRect(0, 0, 512, 320);
  g.fillStyle = "#1F5F5B"; g.fillRect(0, 0, 512, 18); g.fillRect(0, 302, 512, 18);
  g.fillStyle = "#1E1F21"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "700 112px system-ui, sans-serif"; g.fillText(lines[0], 256, 120);
  g.font = "500 40px system-ui, sans-serif";
  lines.slice(1).forEach((l, i) => g.fillText(l, 256, 215 + i * 50));
  const tex = new THREE.CanvasTexture(cv);
  noteTexture(`canvas.plotBoard:${key}`, 512 * 320 * 4 * 1.34);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 });
  boardCache.set(key, m);
  return m;
}

/* library items the kits asked for: vegetation instantiates its own (lib/scene/vegetation/props.ts); street and
   neighbourhood props are cloned here from one prototype per kind (shared geometry + materials). SceneCanvas
   merges plain meshes per material afterwards (InstancedMesh is left as is). */
const OTHER_PROPS: Record<string, (color?: string) => THREE.Group> = { ...STREET_PROPS, ...NEIGHBOURHOOD_PROPS };
function addProps(root: THREE.Group, props: Prop[], cam?: [number, number]) {
  const veg = vegetationProps(props, { cam });
  if (veg) root.add(veg);
  const rest = props.filter((p) => OTHER_PROPS[p.kind]);
  if (!rest.length) return;
  const g = new THREE.Group();
  g.name = "props";
  const proto = new Map<string, THREE.Group>();
  for (const p of rest) {
    const key = `${p.kind}|${p.color ?? ""}`;
    let src = proto.get(key);
    if (!src) { src = OTHER_PROPS[p.kind](p.color); proto.set(key, src); }
    const o = src.clone();
    o.position.set(...p.pos);
    o.rotation.y = p.rotY;
    o.scale.setScalar(p.scale);
    g.add(o);
  }
  root.add(g);
}

export function buildPlot(unit: Unit, template: TemplateId, materials: SceneDoc["materials"], doc?: Partial<SceneDoc>) {
  const root = new THREE.Group();
  root.name = "plot";
  const tpl = PLOT_BUILDERS[template] ? template : "villa-g1";
  const P = plotGeom(unit, tpl);
  const seed = hash(unit.id);
  const M = archMats(tpl, { ...(doc ?? {}), materials }, templateById(tpl).materials);

  // context: ground, roads, footpaths, neighbours
  const kc = new Kit();
  context(kc, { W: P.W, D: P.D, roadM: P.roadM, sideRoad: P.sideRoad, seed, neighbours: true, heroEmpty: tpl === "empty-plot" });
  root.add(kc.build("context"));

  // compound wall + gates (world frame; the empty plot keeps the land open)
  const ks = new Kit();
  if (tpl !== "empty-plot") compound(ks, { W: P.W, D: P.D, gate: P.gate, wicket: P.wicket, sideRoad: P.sideRoad, M });
  // house + on-plot landscaping, authored with the bay on +x and mirrored when needed
  const { P: Pc, mirrored } = canonical(P);
  if (mirrored) ks.push(new THREE.Matrix4().makeScale(-1, 1, 1));
  const out = PLOT_BUILDERS[tpl]({ k: ks, M, P: Pc, seed }) as { board?: { x: number; y: number; z: number; w: number; h: number } } | undefined;
  if (mirrored) ks.pop();
  root.add(ks.build("house"));
  // the hero camera stands ~33 deg off the front on the hero side, ~28 m out: trees near it get full detail
  const hs = P.sideRoad || 1;
  addProps(root, [...kc.props, ...ks.props], [hs * 15, P.D / 2 + 20]);

  if (out?.board) {
    const b = out.board;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), boardMaterial([
      `PLOT ${unit.no}`,
      `${unit.widthFt ?? "?"}' × ${unit.depthFt ?? "?"}' · ${unit.facing.join("/")} facing`,
      unit.areaSqYd ? `${unit.areaSqYd} sq yd` : "",
    ].filter(Boolean)));
    face.position.set(mirrored ? -b.x : b.x, b.y, b.z + 0.002);
    face.castShadow = false; face.receiveShadow = true;
    root.add(face);
  }

  let tris = 0;
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) { const g = (o as THREE.Mesh).geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  root.userData = {
    tris,
    /** emissive fixtures (world xyz) for night lighting */
    lamps: [...kc.lamps, ...ks.lamps],
    /** hooks for street trees from the object library (world xyz on the footpath) */
    treeSpots: kc.treeSpots,
    finishPack: M.pack,
    /** hero camera side: the corner road's side, else +x (the context keeps that side's line of sight clear) */
    heroSide: P.sideRoad || 1,
  };
  return root;
}
