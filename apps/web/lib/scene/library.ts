/**
 * Object library: every item is built from primitives (lib/scene/build.ts) at real-world size,
 * front facing +Z, origin at floor centre. Names are i18n keys in the studio dict (obj.<id>).
 * Production: Claude only emits JSON ops that reference these ids; it never generates geometry.
 */
import * as THREE from "three";
import { ball, bar, box, cone, cyl, mat, rod, tcyl, GLASS } from "@/lib/scene/build";

export type LibCategory = "living" | "bedroom" | "kitchen" | "decor" | "outdoor";
export type LibIcon = "sofa" | "chair" | "table" | "tv" | "rug" | "lamp" | "shelf" | "bed" | "wardrobe" | "desk" | "counter" | "fridge" | "pooja" | "plant" | "frame" | "curtain" | "tree" | "palm" | "car" | "bike" | "swing" | "post" | "tank" | "solar" | "gate" | "wall" | "pergola";

export interface LibItem {
  id: string;
  category: LibCategory;
  icon: LibIcon;
  color: string;
  /** footprint [w, d] in metres and height */
  size: [number, number, number];
  /** outdoor items are placed in the plot; indoor items prefer rooms */
  outdoor?: boolean;
  build: (color: string) => THREE.Group;
}

const WOOD = "#7A5A40", DARK = "#2B2A29", METAL = "#8E9196", LEAF = "#5E7F45", LEAF2 = "#6F9150", LEAF3 = "#4E6E3A", BARK = "#6B5240";
const G = () => new THREE.Group();
const legs4 = (g: THREE.Group, w: number, d: number, h: number, r: number, c: string, inset = 0.05) => {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, r, h, [sx * (w / 2 - inset), 0, sz * (d / 2 - inset)], c, undefined, true);
};

export const LIBRARY: LibItem[] = [
  /* ---------- Living ---------- */
  { id: "sofa3", category: "living", icon: "sofa", color: "#8A8F87", size: [2.1, 0.9, 0.85], build: (c) => {
    const g = G(); const soft = mat(c, { rough: 0.95 });
    legs4(g, 2.0, 0.8, 0.08, 0.025, DARK);
    box(g, [2.1, 0.32, 0.9], [0, 0.08, 0], soft);
    box(g, [2.1, 0.45, 0.2], [0, 0.4, -0.35], soft);
    for (const s of [-1, 1]) box(g, [0.18, 0.22, 0.9], [s * 0.96, 0.4, 0], soft);
    for (const x of [-0.6, 0, 0.6]) box(g, [0.6, 0.12, 0.6], [x, 0.4, 0.08], mat(c, { rough: 1 }));
    return g; } },
  { id: "lsofa", category: "living", icon: "sofa", color: "#9B9488", size: [2.6, 1.8, 0.85], build: (c) => {
    const g = G(); const soft = mat(c, { rough: 0.95 });
    box(g, [2.6, 0.4, 0.9], [0, 0.06, -0.45], soft);
    box(g, [0.9, 0.4, 0.9], [0.85, 0.06, 0.45], soft);
    box(g, [2.6, 0.42, 0.2], [0, 0.46, -0.8], soft);
    box(g, [0.2, 0.42, 1.7], [1.2, 0.46, -0.05], soft);
    box(g, [0.18, 0.2, 0.9], [-1.21, 0.46, -0.45], soft);
    for (const x of [-0.85, -0.05]) box(g, [0.75, 0.1, 0.65], [x, 0.46, -0.35], mat(c, { rough: 1 }));
    return g; } },
  { id: "armchair", category: "living", icon: "chair", color: "#B48A62", size: [0.85, 0.85, 0.85], build: (c) => {
    const g = G(); const soft = mat(c, { rough: 0.95 });
    legs4(g, 0.75, 0.75, 0.12, 0.022, WOOD);
    box(g, [0.85, 0.3, 0.85], [0, 0.12, 0], soft);
    box(g, [0.85, 0.45, 0.16], [0, 0.42, -0.34], soft);
    for (const s of [-1, 1]) box(g, [0.14, 0.2, 0.75], [s * 0.36, 0.42, 0.03], soft);
    return g; } },
  { id: "coffeeTable", category: "living", icon: "table", color: WOOD, size: [1.1, 0.6, 0.42], build: (c) => {
    const g = G();
    box(g, [1.1, 0.05, 0.6], [0, 0.37, 0], mat(c, { rough: 0.6 }));
    box(g, [1.0, 0.03, 0.5], [0, 0.1, 0], mat(c, { rough: 0.6 }));
    legs4(g, 1.0, 0.5, 0.37, 0.02, DARK);
    return g; } },
  { id: "tvUnit", category: "living", icon: "tv", color: "#5B4636", size: [1.8, 0.42, 1.35], build: (c) => {
    const g = G();
    box(g, [1.8, 0.45, 0.42], [0, 0.05, 0], mat(c, { rough: 0.6 }));
    box(g, [1.7, 0.02, 0.01], [0, 0.27, 0.212], DARK);
    box(g, [1.4, 0.8, 0.05], [0, 0.55, -0.05], mat("#111214", { rough: 0.3, metal: 0.2 }));
    box(g, [0.3, 0.05, 0.18], [0, 0.5, -0.05], DARK);
    return g; } },
  { id: "rug", category: "living", icon: "rug", color: "#C9B79C", size: [2.4, 1.7, 0.02], build: (c) => {
    const g = G();
    box(g, [2.4, 0.015, 1.7], [0, 0.005, 0], mat(c, { rough: 1 }), undefined, false);
    box(g, [2.0, 0.016, 1.3], [0, 0.006, 0], mat("#8B5E4A", { rough: 1 }), undefined, false);
    box(g, [1.8, 0.017, 1.1], [0, 0.007, 0], mat(c, { rough: 1 }), undefined, false);
    return g; } },
  { id: "floorLamp", category: "living", icon: "lamp", color: "#E8DCC4", size: [0.4, 0.4, 1.65], build: (c) => {
    const g = G();
    cyl(g, 0.16, 0.03, [0, 0, 0], DARK);
    cyl(g, 0.015, 1.35, [0, 0.03, 0], METAL);
    tcyl(g, 0.22, 0.3, 0.65, [0, 1.35, 0], mat(c, { rough: 1, emissive: "#5A4A2A" }));
    return g; } },
  { id: "bookshelf", category: "living", icon: "shelf", color: "#6E5440", size: [1.0, 0.35, 1.9], build: (c) => {
    const g = G(); const m = mat(c, { rough: 0.7 });
    for (const s of [-1, 1]) box(g, [0.03, 1.9, 0.35], [s * 0.485, 0, 0], m);
    box(g, [1.0, 1.9, 0.02], [0, 0, -0.165], m);
    const books = ["#A4513A", "#2F5D62", "#D9C8A9", "#3D3B38", "#B08D57"];
    for (let i = 0; i < 5; i++) {
      const y = i * 0.46;
      box(g, [0.97, 0.03, 0.33], [0, y, 0], m);
      if (i < 4) for (let b = 0; b < 6; b++) box(g, [0.05 + (b % 2) * 0.02, 0.26 + ((b * 7 + i) % 3) * 0.04, 0.24], [-0.38 + b * 0.09 + (i % 2) * 0.12, y + 0.03, 0.02], books[(b + i) % 5]);
    }
    return g; } },
  /* ---------- Bedroom ---------- */
  { id: "bedKing", category: "bedroom", icon: "bed", color: "#7C6A58", size: [1.95, 2.15, 1.1], build: (c) => {
    const g = G(); const m = mat(c, { rough: 0.7 });
    box(g, [1.95, 0.32, 2.1], [0, 0.05, 0.03], m);
    box(g, [1.85, 0.22, 2.0], [0, 0.37, 0.05], "#F1EEE8");
    box(g, [1.87, 0.05, 1.3], [0, 0.57, 0.4], mat("#C9B79C", { rough: 1 }));
    box(g, [1.95, 1.1, 0.08], [0, 0, -1.03], m);
    for (const s of [-1, 1]) box(g, [0.7, 0.14, 0.4], [s * 0.45, 0.58, -0.72], "#FFFFFF");
    return g; } },
  { id: "bedSingle", category: "bedroom", icon: "bed", color: "#8E7A64", size: [1.0, 2.05, 0.95], build: (c) => {
    const g = G(); const m = mat(c, { rough: 0.7 });
    box(g, [1.0, 0.3, 2.0], [0, 0.05, 0.02], m);
    box(g, [0.92, 0.2, 1.92], [0, 0.35, 0.04], "#F1EEE8");
    box(g, [0.94, 0.05, 1.1], [0, 0.53, 0.4], mat("#9FB2B8", { rough: 1 }));
    box(g, [1.0, 0.95, 0.06], [0, 0, -1.0], m);
    box(g, [0.6, 0.12, 0.35], [0, 0.55, -0.72], "#FFFFFF");
    return g; } },
  { id: "wardrobe", category: "bedroom", icon: "wardrobe", color: "#D8CDBB", size: [1.8, 0.6, 2.1], build: (c) => {
    const g = G();
    box(g, [1.8, 2.1, 0.6], [0, 0, 0], mat(c, { rough: 0.6 }));
    for (const x of [-0.3, 0.3]) box(g, [0.012, 2.0, 0.01], [x, 0.05, 0.302], DARK, undefined, false);
    for (const x of [-0.36, -0.24, 0.24, 0.36]) box(g, [0.02, 0.35, 0.03], [x, 0.95, 0.31], METAL, undefined, false);
    return g; } },
  { id: "sideTable", category: "bedroom", icon: "table", color: "#7A5A40", size: [0.45, 0.4, 0.5], build: (c) => {
    const g = G();
    box(g, [0.45, 0.45, 0.4], [0, 0.05, 0], mat(c, { rough: 0.6 }));
    box(g, [0.43, 0.005, 0.005], [0, 0.3, 0.202], DARK, undefined, false);
    legs4(g, 0.4, 0.35, 0.05, 0.015, DARK);
    tcyl(g, 0.08, 0.18, 0.6, [0.08, 0.5, -0.05], mat("#F0E6CF", { emissive: "#5A4A2A" }));
    return g; } },
  { id: "studyDesk", category: "bedroom", icon: "desk", color: "#B8A48A", size: [1.2, 0.6, 0.75], build: (c) => {
    const g = G(); const m = mat(c, { rough: 0.6 });
    box(g, [1.2, 0.04, 0.6], [0, 0.71, 0], m);
    for (const s of [-1, 1]) box(g, [0.04, 0.71, 0.58], [s * 0.58, 0, 0], m);
    box(g, [0.36, 0.02, 0.25], [0.15, 0.75, 0.02], METAL);
    box(g, [0.36, 0.23, 0.015], [0.15, 0.76, -0.1], mat("#1F2124", { rough: 0.3 }), [-0.25, 0, 0]);
    return g; } },
  { id: "chair", category: "bedroom", icon: "chair", color: "#3D3B38", size: [0.48, 0.5, 0.9], build: (c) => {
    const g = G(); const m = mat(c, { rough: 0.7 });
    legs4(g, 0.42, 0.44, 0.45, 0.015, METAL, 0.03);
    box(g, [0.48, 0.05, 0.5], [0, 0.45, 0], m);
    box(g, [0.46, 0.4, 0.04], [0, 0.5, -0.23], m);
    return g; } },
  /* ---------- Kitchen & dining ---------- */
  { id: "kitchenCounter", category: "kitchen", icon: "counter", color: "#E9E4DA", size: [2.4, 0.6, 2.2], build: (c) => {
    const g = G(); const m = mat(c, { rough: 0.6 });
    box(g, [2.4, 0.86, 0.6], [0, 0, 0], m);
    box(g, [2.44, 0.04, 0.64], [0, 0.86, 0.01], mat("#2E2C2A", { rough: 0.3 }));
    box(g, [0.55, 0.02, 0.4], [-0.6, 0.89, 0.02], mat("#B9BDC2", { rough: 0.2, metal: 0.8 }));
    box(g, [0.6, 0.02, 0.45], [0.55, 0.9, 0.02], "#111111");
    for (const x of [0.42, 0.68]) for (const z of [-0.1, 0.12]) cyl(g, 0.07, 0.012, [x, 0.92, z], METAL);
    box(g, [2.4, 0.7, 0.35], [0, 1.5, -0.12], m);
    for (let i = 0; i < 4; i++) box(g, [0.01, 0.84, 0.005], [-0.9 + i * 0.6, 0, 0.302], DARK, undefined, false);
    return g; } },
  { id: "fridge", category: "kitchen", icon: "fridge", color: "#C9CCCF", size: [0.7, 0.7, 1.8], build: (c) => {
    const g = G();
    box(g, [0.7, 1.8, 0.7], [0, 0, 0], mat(c, { rough: 0.3, metal: 0.5 }));
    box(g, [0.69, 0.01, 0.01], [0, 1.2, 0.352], DARK, undefined, false);
    for (const y of [0.85, 1.35]) box(g, [0.03, 0.3, 0.04], [0.28, y, 0.36], METAL);
    return g; } },
  { id: "diningTable6", category: "kitchen", icon: "table", color: "#8A5A35", size: [2.4, 1.9, 0.9], build: (c) => {
    const g = G(); const m = mat(c, { rough: 0.55 });
    box(g, [1.8, 0.05, 0.9], [0, 0.72, 0], m);
    legs4(g, 1.65, 0.75, 0.72, 0.03, c);
    const chair = (x: number, z: number, r: number) => {
      const cg = G(); cg.position.set(x, 0, z); cg.rotation.y = r;
      legs4(cg, 0.4, 0.4, 0.45, 0.014, c, 0.03);
      box(cg, [0.44, 0.05, 0.44], [0, 0.45, 0], mat("#D9C8A9", { rough: 0.95 }));
      box(cg, [0.42, 0.45, 0.04], [0, 0.5, -0.2], m);
      g.add(cg);
    };
    for (const x of [-0.55, 0.55]) { chair(x, 0.7, Math.PI); chair(x, -0.7, 0); }
    chair(-1.15, 0, Math.PI / 2); chair(1.15, 0, -Math.PI / 2);
    return g; } },
  { id: "diningChair", category: "kitchen", icon: "chair", color: "#8A5A35", size: [0.45, 0.45, 0.95], build: (c) => {
    const g = G(); const m = mat(c, { rough: 0.55 });
    legs4(g, 0.4, 0.4, 0.45, 0.014, c, 0.03);
    box(g, [0.44, 0.05, 0.44], [0, 0.45, 0], mat("#D9C8A9", { rough: 0.95 }));
    box(g, [0.42, 0.45, 0.04], [0, 0.5, -0.2], m);
    return g; } },
  /* ---------- Pooja & decor ---------- */
  { id: "poojaUnit", category: "decor", icon: "pooja", color: "#8B5A2B", size: [0.9, 0.45, 1.7], build: (c) => {
    const g = G(); const m = mat(c, { rough: 0.5 }); const gold = mat("#C9A227", { rough: 0.3, metal: 0.7 });
    box(g, [0.9, 0.75, 0.45], [0, 0, 0], m);
    box(g, [0.9, 0.95, 0.06], [0, 0.75, -0.2], m);
    box(g, [0.9, 0.08, 0.45], [0, 1.62, 0], m);
    for (const s of [-1, 1]) box(g, [0.06, 0.87, 0.4], [s * 0.42, 0.75, 0], m);
    box(g, [0.5, 0.55, 0.02], [0, 0.95, -0.165], gold);
    ball(g, [0.07, 0.07, 0.07], [0, 0.86, 0], gold);
    for (const s of [-1, 1]) { cyl(g, 0.04, 0.03, [s * 0.25, 0.75, 0.1], gold); ball(g, [0.012, 0.03, 0.012], [s * 0.25, 0.8, 0.1], mat("#FFB347", { emissive: "#FF8A00" })); }
    return g; } },
  { id: "plantPot", category: "decor", icon: "plant", color: "#B0644A", size: [0.45, 0.45, 1.0], build: (c) => {
    const g = G();
    tcyl(g, 0.2, 0.4, 1.25, [0, 0, 0], mat(c, { rough: 0.9 }));
    ball(g, [0.28, 0.32, 0.28], [0, 0.68, 0], LEAF);
    ball(g, [0.18, 0.22, 0.18], [0.12, 0.85, 0.06], LEAF2);
    ball(g, [0.16, 0.2, 0.16], [-0.12, 0.8, -0.05], LEAF3);
    return g; } },
  { id: "wallArt", category: "decor", icon: "frame", color: "#2F5D62", size: [1.0, 0.05, 2.1], build: (c) => {
    const g = G();
    box(g, [1.0, 0.7, 0.04], [0, 1.35, 0], DARK);
    box(g, [0.92, 0.62, 0.045], [0, 1.39, 0.002], "#EFE9DD", undefined, false);
    box(g, [0.5, 0.3, 0.05], [-0.12, 1.55, 0.002], c, undefined, false);
    box(g, [0.3, 0.2, 0.05], [0.22, 1.45, 0.003], "#C67B5C", undefined, false);
    return g; } },
  { id: "curtain", category: "decor", icon: "curtain", color: "#D9C8A9", size: [1.6, 0.12, 2.5], build: (c) => {
    const g = G(); const m = mat(c, { rough: 1 });
    rod(g, 0.015, 1.7, [0, 2.45, 0], METAL, [0, 0, Math.PI / 2]);
    for (let i = 0; i < 9; i++) cyl(g, 0.055, 2.4, [-0.72 + i * 0.18, 0, (i % 2) * 0.04 - 0.02], m, undefined, true);
    return g; } },
  /* ---------- Outdoor ---------- */
  { id: "neem", category: "outdoor", icon: "tree", color: LEAF, outdoor: true, size: [4, 4, 6.5], build: (c) => {
    const g = G();
    tcyl(g, 0.22, 2.6, 0.65, [0, 0, 0], BARK);
    bar(g, [0, 2.2, 0], [0.9, 3.4, 0.3], 0.14, BARK);
    bar(g, [0, 2.3, 0], [-0.8, 3.5, -0.3], 0.13, BARK);
    const lm = mat(c, { rough: 1 }), lm2 = mat(LEAF2, { rough: 1 }), lm3 = mat(LEAF3, { rough: 1 });
    ball(g, [1.7, 1.25, 1.7], [0, 4.2, 0], lm);
    ball(g, [1.2, 1.0, 1.2], [1.0, 3.8, 0.4], lm2);
    ball(g, [1.15, 0.95, 1.15], [-1.0, 3.9, -0.5], lm3);
    ball(g, [1.0, 0.85, 1.0], [0.2, 5.1, -0.3], lm2);
    return g; } },
  { id: "palm", category: "outdoor", icon: "palm", color: "#6F9150", outdoor: true, size: [3, 3, 6], build: (c) => {
    const g = G();
    for (let i = 0; i < 6; i++) cyl(g, 0.17 - i * 0.012, 0.92, [i * 0.05, i * 0.9, 0], BARK, undefined, true);
    const top: [number, number, number] = [0.3, 5.4, 0];
    const fm = mat(c, { rough: 1 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      bar(g, top, [top[0] + Math.cos(a) * 1.7, top[1] - 0.55 - (i % 2) * 0.25, Math.sin(a) * 1.7], 0.12, fm);
    }
    ball(g, [0.25, 0.25, 0.25], top, "#7A6A3A");
    return g; } },
  { id: "shrub", category: "outdoor", icon: "plant", color: LEAF2, outdoor: true, size: [1, 1, 0.8], build: (c) => {
    const g = G(); const m = mat(c, { rough: 1 });
    ball(g, [0.5, 0.4, 0.5], [0, 0.38, 0], m);
    ball(g, [0.34, 0.3, 0.34], [0.28, 0.3, 0.18], mat(LEAF, { rough: 1 }));
    ball(g, [0.3, 0.28, 0.3], [-0.26, 0.28, -0.12], mat(LEAF3, { rough: 1 }));
    return g; } },
  { id: "car", category: "outdoor", icon: "car", color: "#B8BCC2", outdoor: true, size: [1.8, 4.3, 1.45], build: (c) => {
    const g = G(); const body = mat(c, { rough: 0.35, metal: 0.6 });
    box(g, [1.78, 0.6, 4.3], [0, 0.3, 0], body);
    box(g, [1.6, 0.52, 2.2], [0, 0.9, -0.2], body);
    box(g, [1.62, 0.42, 2.0], [0, 0.94, -0.2], GLASS());
    for (const sx of [-1, 1]) for (const z of [-1.35, 1.35]) rod(g, 0.33, 0.24, [sx * 0.8, 0.33, z], "#1C1C1E", [0, 0, Math.PI / 2]);
    for (const sx of [-1, 1]) box(g, [0.3, 0.1, 0.03], [sx * 0.6, 0.65, 2.15], mat("#FFF6DA", { emissive: "#6B5E3A" }), undefined, false);
    for (const sx of [-1, 1]) box(g, [0.3, 0.1, 0.03], [sx * 0.6, 0.65, -2.15], mat("#C2453A", { emissive: "#5A1010" }), undefined, false);
    return g; } },
  { id: "bike", category: "outdoor", icon: "bike", color: "#2F3A46", outdoor: true, size: [0.7, 1.9, 1.1], build: (c) => {
    const g = G(); const m = mat(c, { rough: 0.4, metal: 0.5 });
    for (const z of [-0.65, 0.65]) rod(g, 0.3, 0.1, [0, 0.3, z], "#1C1C1E", [0, 0, Math.PI / 2]);
    box(g, [0.3, 0.35, 1.0], [0, 0.4, 0], m);
    box(g, [0.26, 0.08, 0.55], [0, 0.78, -0.25], DARK);
    bar(g, [0, 0.6, 0.45], [0, 1.05, 0.62], 0.05, METAL);
    rod(g, 0.02, 0.7, [0, 1.05, 0.62], METAL, [0, 0, Math.PI / 2]);
    return g; } },
  { id: "swing", category: "outdoor", icon: "swing", color: "#8A5A35", outdoor: true, size: [2.0, 1.2, 2.2], build: (c) => {
    const g = G(); const m = mat(c, { rough: 0.6 });
    for (const s of [-1, 1]) { bar(g, [s * 0.95, 0, -0.55], [s * 0.95, 2.15, 0], 0.07, m); bar(g, [s * 0.95, 0, 0.55], [s * 0.95, 2.15, 0], 0.07, m); }
    rod(g, 0.04, 2.0, [0, 2.15, 0], m, [0, 0, Math.PI / 2]);
    box(g, [1.3, 0.06, 0.5], [0, 0.45, 0], m);
    box(g, [1.3, 0.4, 0.05], [0, 0.5, -0.23], m);
    for (const s of [-1, 1]) rod(g, 0.01, 1.66, [s * 0.6, 1.32, 0], METAL, [0, 0, 0]);
    return g; } },
  { id: "lampPost", category: "outdoor", icon: "post", color: "#2E2E30", outdoor: true, size: [0.3, 0.3, 4], build: (c) => {
    const g = G(); const m = mat(c, { rough: 0.5, metal: 0.4 });
    cyl(g, 0.12, 0.3, [0, 0, 0], m);
    cyl(g, 0.05, 3.7, [0, 0.3, 0], m);
    bar(g, [0, 3.85, 0], [0, 3.9, 0.5], 0.05, m);
    box(g, [0.25, 0.1, 0.35], [0, 3.75, 0.55], m);
    box(g, [0.2, 0.02, 0.3], [0, 3.73, 0.55], mat("#FFF3CF", { emissive: "#FFD98A" }), undefined, false);
    return g; } },
  { id: "waterTank", category: "outdoor", icon: "tank", color: "#2B2B2B", outdoor: true, size: [1.2, 1.2, 1.4], build: (c) => {
    const g = G(); const m = mat(c, { rough: 0.6 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, [0.08, 0.3, 0.08], [sx * 0.4, 0, sz * 0.4], METAL);
    box(g, [1.0, 0.04, 1.0], [0, 0.3, 0], METAL);
    cyl(g, 0.55, 1.0, [0, 0.34, 0], m);
    for (const y of [0.55, 0.85, 1.1]) cyl(g, 0.56, 0.03, [0, 0.34 + y - 0.34, 0], mat("#1A1A1A"));
    cyl(g, 0.2, 0.06, [0, 1.34, 0], m);
    return g; } },
  { id: "solarPanel", category: "outdoor", icon: "solar", color: "#1F3550", outdoor: true, size: [1.7, 1.0, 1.0], build: (c) => {
    const g = G();
    for (const sx of [-0.75, 0.75]) { box(g, [0.05, 0.4, 0.05], [sx, 0, 0.35], METAL); box(g, [0.05, 0.95, 0.05], [sx, 0, -0.35], METAL); }
    const p = G(); p.position.set(0, 0.7, 0); p.rotation.x = -0.45; g.add(p);
    box(p, [1.7, 0.04, 1.0], [0, 0, 0], mat(c, { rough: 0.25, metal: 0.5 }));
    for (let i = 1; i < 6; i++) box(p, [0.01, 0.045, 0.98], [-0.85 + i * 0.283, 0, 0], "#C9CCCF", undefined, false);
    return g; } },
  { id: "gate", category: "outdoor", icon: "gate", color: "#2A2A2A", outdoor: true, size: [3.2, 0.2, 1.6], build: (c) => {
    const g = G(); const m = mat(c, { rough: 0.5, metal: 0.4 });
    box(g, [3.2, 0.06, 0.06], [0, 0.1, 0], m);
    box(g, [3.2, 0.06, 0.06], [0, 1.5, 0], m);
    for (let x = -1.55; x <= 1.56; x += 0.16) box(g, [0.035, 1.4, 0.035], [x, 0.1, 0], m);
    for (const s of [-1, 1]) box(g, [0.3, 1.75, 0.3], [s * 1.75, 0, 0], "#CFC6B6");
    return g; } },
  { id: "wallSegment", category: "outdoor", icon: "wall", color: "#CFC6B6", outdoor: true, size: [3, 0.2, 1.5], build: (c) => {
    const g = G();
    box(g, [3, 1.5, 0.2], [0, 0, 0], mat(c, { rough: 0.95 }));
    box(g, [3.04, 0.06, 0.26], [0, 1.5, 0], "#8E877A");
    return g; } },
  { id: "pergola", category: "outdoor", icon: "pergola", color: "#8A5A35", outdoor: true, size: [3, 3, 2.6], build: (c) => {
    const g = G(); const m = mat(c, { rough: 0.6 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, [0.14, 2.5, 0.14], [sx * 1.4, 0, sz * 1.4], m);
    for (const s of [-1, 1]) box(g, [3.1, 0.16, 0.1], [0, 2.4, s * 1.4], m);
    for (let i = 0; i < 9; i++) box(g, [0.06, 0.1, 3.1], [-1.4 + i * 0.35, 2.56, 0], m);
    return g; } },
  { id: "bench", category: "outdoor", icon: "chair", color: "#8A5A35", outdoor: true, size: [1.6, 0.5, 0.8], build: (c) => {
    const g = G(); const m = mat(c, { rough: 0.6 });
    for (const s of [-1, 1]) box(g, [0.06, 0.42, 0.45], [s * 0.7, 0, 0], DARK);
    for (let i = 0; i < 4; i++) box(g, [1.6, 0.03, 0.09], [0, 0.42, -0.17 + i * 0.11], m);
    box(g, [1.6, 0.3, 0.03], [0, 0.48, -0.22], m);
    return g; } },
  { id: "ashoka", category: "outdoor", icon: "tree", color: "#4E6E3A", outdoor: true, size: [1.2, 1.2, 3], build: (c) => {
    const g = G();
    cyl(g, 0.08, 0.6, [0, 0, 0], BARK);
    cone(g, 0.6, 2.4, [0, 0.5, 0], mat(c, { rough: 1 }));
    return g; } },
];

export const libById = (id: string) => LIBRARY.find((i) => i.id === id);
export const LIB_CATEGORIES: LibCategory[] = ["living", "bedroom", "kitchen", "decor", "outdoor"];
