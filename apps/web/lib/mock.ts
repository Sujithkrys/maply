/**
 * Mock data for the pilot. All projects, numbers and RERA ids are FICTIONAL.
 * Layout coordinates are in feet, origin top-left, north = up (northDeg = 0).
 */

export type UnitKind = "plot" | "flat";
export type UnitStatus = "available" | "hold" | "booked" | "sold";
export type Facing = "N" | "S" | "E" | "W";

export interface Rect { x: number; y: number; w: number; h: number }

export interface Unit {
  id: string;            // `${projectId}:${no}`
  projectId: string;
  kind: UnitKind;
  no: string;
  status: UnitStatus;
  price: number;         // INR
  facing: Facing[];      // first = main road side; corner plots have two
  // plots
  widthFt?: number;
  depthFt?: number;
  areaSqYd?: number;
  roadWidthFt?: number;
  corner?: boolean;
  rect?: Rect;
  // flats
  floor?: number;
  flatType?: "2BHK" | "3BHK";
  carpetSqft?: number;
  superSqft?: number;
}

export interface Road extends Rect { widthFt: number; label: string }
export interface Amenity extends Rect { label: string; kind: "park" | "clubhouse" | "temple" | "water" }
export interface Poi { name: string; kind: "school" | "hospital" | "metro" | "highway" | "airport" | "mall" | "it"; lat: number; lng: number }

export interface Project {
  id: string;
  name: string;
  kind: UnitKind;
  developer: string;
  locality: string;
  city: string;
  state: string;
  rera: string;
  reraSite: string;
  approval: string;
  lat: number;
  lng: number;
  ratePerSqYd?: number;
  ratePerSqft?: number;
  layout?: { width: number; height: number; roads: Road[]; amenities: Amenity[]; northDeg: number };
  tower?: { name: string; floors: number; flatsPerFloor: number };
  pois: Poi[];
  units: Unit[];
}

/* deterministic pseudo-random so the mock is stable across reloads */
function rand(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}
function pickStatus(seed: string): UnitStatus {
  const r = rand(seed);
  return r < 0.55 ? "available" : r < 0.68 ? "hold" : r < 0.8 ? "booked" : "sold";
}

interface BlockDef { x: number; y: number; cols: number; w: number; d: number; topRoad: number; bottomRoad: number; cornerLeft?: boolean; cornerRight?: boolean; sideRoad?: number }

function plotsFromBlocks(projectId: string, blocks: BlockDef[], rate: number): Unit[] {
  const units: Unit[] = [];
  let n = 1;
  for (const b of blocks) {
    for (const row of [0, 1] as const) {
      for (let c = 0; c < b.cols; c++) {
        const no = String(n++);
        const rect = { x: b.x + c * b.w, y: b.y + row * b.d, w: b.w, h: b.d };
        const facing: Facing[] = [row === 0 ? "N" : "S"];
        const corner = (c === 0 && !!b.cornerLeft) || (c === b.cols - 1 && !!b.cornerRight);
        if (corner) facing.push(c === 0 ? "W" : "E");
        const areaSqYd = Math.round(((b.w * b.d) / 9) * 10) / 10;
        let price = areaSqYd * rate;
        if (corner) price *= 1.1;
        if (facing.includes("E") || facing[0] === "N") price *= 1.05;
        units.push({
          id: `${projectId}:${no}`, projectId, kind: "plot", no, status: pickStatus(projectId + no),
          price: Math.round(price / 1000) * 1000, facing, widthFt: b.w, depthFt: b.d, areaSqYd,
          roadWidthFt: row === 0 ? b.topRoad : b.bottomRoad, corner, rect,
        });
      }
    }
  }
  return units;
}

const FLAT_TYPES: { type: "2BHK" | "3BHK"; carpet: number; sup: number; facing: Facing }[] = [
  { type: "3BHK", carpet: 1420, sup: 1850, facing: "E" },
  { type: "2BHK", carpet: 960, sup: 1250, facing: "E" },
  { type: "3BHK", carpet: 1260, sup: 1650, facing: "N" },
  { type: "3BHK", carpet: 1260, sup: 1650, facing: "N" },
  { type: "2BHK", carpet: 960, sup: 1250, facing: "W" },
  { type: "3BHK", carpet: 1420, sup: 1850, facing: "W" },
];

function flats(projectId: string, floors: number, perFloor: number, rate: number): Unit[] {
  const units: Unit[] = [];
  for (let f = 1; f <= floors; f++) {
    for (let i = 1; i <= perFloor; i++) {
      const t = FLAT_TYPES[(i - 1) % FLAT_TYPES.length];
      const no = `${f}${String(i).padStart(2, "0")}`;
      const floorRise = Math.max(0, f - 5) * 50;
      units.push({
        id: `${projectId}:${no}`, projectId, kind: "flat", no, status: pickStatus(projectId + no),
        price: Math.round(((rate + floorRise) * t.sup) / 10000) * 10000, facing: [t.facing],
        floor: f, flatType: t.type, carpetSqft: t.carpet, superSqft: t.sup,
      });
    }
  }
  return units;
}

const HYD_POIS: Record<string, Poi[]> = {
  shadnagar: [
    { name: "ORR Exit 15 (Shamshabad)", kind: "highway", lat: 17.2390, lng: 78.3940 },
    { name: "Rajiv Gandhi Intl Airport", kind: "airport", lat: 17.2403, lng: 78.4294 },
    { name: "Delhi Public School, Shadnagar", kind: "school", lat: 17.0780, lng: 78.2160 },
    { name: "Area Hospital Shadnagar", kind: "hospital", lat: 17.0690, lng: 78.2040 },
    { name: "NH 44", kind: "highway", lat: 17.0650, lng: 78.2130 },
  ],
  maheshwaram: [
    { name: "ORR Exit 14 (Tukkuguda)", kind: "highway", lat: 17.2020, lng: 78.4720 },
    { name: "Hardware Park", kind: "it", lat: 17.2130, lng: 78.4940 },
    { name: "Rajiv Gandhi Intl Airport", kind: "airport", lat: 17.2403, lng: 78.4294 },
    { name: "Oakridge International School", kind: "school", lat: 17.1560, lng: 78.4510 },
  ],
  kokapet: [
    { name: "ORR Exit 1 (Narsingi)", kind: "highway", lat: 17.3860, lng: 78.3600 },
    { name: "Financial District", kind: "it", lat: 17.4150, lng: 78.3430 },
    { name: "Continental Hospitals", kind: "hospital", lat: 17.4170, lng: 78.3390 },
    { name: "Raidurg Metro", kind: "metro", lat: 17.4410, lng: 78.3780 },
    { name: "Gaudium School", kind: "school", lat: 17.4030, lng: 78.3170 },
  ],
  gachibowli: [
    { name: "Gachibowli Stadium", kind: "mall", lat: 17.4470, lng: 78.3480 },
    { name: "Raidurg Metro", kind: "metro", lat: 17.4410, lng: 78.3780 },
    { name: "AIG Hospitals", kind: "hospital", lat: 17.4430, lng: 78.3660 },
    { name: "ORR Exit 2 (Gachibowli)", kind: "highway", lat: 17.4290, lng: 78.3410 },
  ],
};

export const PROJECTS: Project[] = [
  {
    id: "sunrise-meadows",
    name: "Sunrise Meadows\u00a0· Phase 1",
    kind: "plot",
    developer: "Sunrise Infra Developers (fictional)",
    locality: "Shadnagar",
    city: "Hyderabad",
    state: "Telangana",
    rera: "P02400012345",
    reraSite: "rera.telangana.gov.in",
    approval: "HMDA LP No. 000123/LO/Plg/HMDA/2026 (mock)",
    lat: 17.0712,
    lng: 78.2047,
    ratePerSqYd: 28000,
    layout: {
      width: 640, height: 430, northDeg: 0,
      roads: [
        { x: 0, y: 0, w: 640, h: 40, widthFt: 40, label: "40 FT MAIN ROAD" },
        { x: 0, y: 120, w: 640, h: 30, widthFt: 30, label: "30 FT ROAD" },
        { x: 0, y: 250, w: 640, h: 30, widthFt: 30, label: "30 FT ROAD" },
        { x: 0, y: 400, w: 640, h: 30, widthFt: 30, label: "30 FT ROAD" },
        { x: 300, y: 0, w: 40, h: 430, widthFt: 40, label: "40 FT ROAD" },
      ],
      amenities: [
        { x: 340, y: 280, w: 170, h: 120, label: "PARK", kind: "park" },
        { x: 510, y: 280, w: 130, h: 120, label: "CLUBHOUSE", kind: "clubhouse" },
        { x: 280, y: 280, w: 20, h: 120, label: "", kind: "park" },
      ],
    },
    pois: HYD_POIS.shadnagar,
    units: plotsFromBlocks("sunrise-meadows", [
      { x: 0, y: 40, cols: 10, w: 30, d: 40, topRoad: 40, bottomRoad: 30, cornerRight: true },
      { x: 340, y: 40, cols: 10, w: 30, d: 40, topRoad: 40, bottomRoad: 30, cornerLeft: true },
      { x: 0, y: 150, cols: 10, w: 30, d: 50, topRoad: 30, bottomRoad: 30, cornerRight: true },
      { x: 340, y: 150, cols: 10, w: 30, d: 50, topRoad: 30, bottomRoad: 30, cornerLeft: true },
      { x: 0, y: 280, cols: 7, w: 40, d: 60, topRoad: 30, bottomRoad: 30 },
    ], 28000),
  },
  {
    id: "aranya-greens",
    name: "Aranya Greens",
    kind: "plot",
    developer: "Aranya Estates (fictional)",
    locality: "Maheshwaram",
    city: "Hyderabad",
    state: "Telangana",
    rera: "P02400067890",
    reraSite: "rera.telangana.gov.in",
    approval: "DTCP LP No. 45/2026/H (mock)",
    lat: 17.1362,
    lng: 78.4368,
    ratePerSqYd: 34000,
    layout: {
      width: 520, height: 310, northDeg: 0,
      roads: [
        { x: 0, y: 0, w: 520, h: 40, widthFt: 40, label: "40 FT MAIN ROAD" },
        { x: 0, y: 160, w: 520, h: 30, widthFt: 30, label: "30 FT ROAD" },
        { x: 0, y: 280, w: 520, h: 30, widthFt: 30, label: "30 FT ROAD" },
        { x: 240, y: 0, w: 40, h: 310, widthFt: 40, label: "40 FT ROAD" },
      ],
      amenities: [{ x: 280, y: 190, w: 240, h: 90, label: "PARK & TEMPLE", kind: "temple" }],
    },
    pois: HYD_POIS.maheshwaram,
    units: plotsFromBlocks("aranya-greens", [
      { x: 0, y: 40, cols: 6, w: 40, d: 60, topRoad: 40, bottomRoad: 30, cornerRight: true },
      { x: 280, y: 40, cols: 6, w: 40, d: 60, topRoad: 40, bottomRoad: 30, cornerLeft: true },
      { x: 0, y: 190, cols: 8, w: 30, d: 45, topRoad: 30, bottomRoad: 30, cornerRight: true },
    ], 34000),
  },
  {
    id: "kokapet-heights",
    name: "Kokapet Heights\u00a0· Tower B",
    kind: "flat",
    developer: "Heights Realty (fictional)",
    locality: "Kokapet",
    city: "Hyderabad",
    state: "Telangana",
    rera: "P02400045678",
    reraSite: "rera.telangana.gov.in",
    approval: "HMDA BP No. 0789/2025 (mock)",
    lat: 17.3934,
    lng: 78.3262,
    ratePerSqft: 9500,
    tower: { name: "Tower B", floors: 20, flatsPerFloor: 6 },
    pois: HYD_POIS.kokapet,
    units: flats("kokapet-heights", 20, 6, 9500),
  },
  {
    id: "lake-view",
    name: "Lake View Residency",
    kind: "flat",
    developer: "Lakeside Homes (fictional)",
    locality: "Gachibowli",
    city: "Hyderabad",
    state: "Telangana",
    rera: "P02400098765",
    reraSite: "rera.telangana.gov.in",
    approval: "GHMC BP No. 1122/2025 (mock)",
    lat: 17.4402,
    lng: 78.3489,
    ratePerSqft: 11200,
    tower: { name: "Main tower", floors: 12, flatsPerFloor: 4 },
    pois: HYD_POIS.gachibowli,
    units: flats("lake-view", 12, 4, 11200),
  },
];

export const ALL_UNITS: Unit[] = PROJECTS.flatMap((p) => p.units);
export const projectById = (id: string) => PROJECTS.find((p) => p.id === id);
export const unitById = (id: string) => ALL_UNITS.find((u) => u.id === id);
/** route-safe id: "sunrise-meadows:42" -> "sunrise-meadows~42" */
export const unitSlug = (id: string) => id.replace(":", "~");
export const unitFromSlug = (slug: string) => unitById(decodeURIComponent(slug).replace("~", ":"));

/** The broker's shortlist ("My units") */
export const MY_UNIT_IDS = [
  "sunrise-meadows:42", "sunrise-meadows:7", "sunrise-meadows:23", "sunrise-meadows:61", "sunrise-meadows:88",
  "aranya-greens:3", "aranya-greens:14", "aranya-greens:30",
  "kokapet-heights:1201", "kokapet-heights:1503", "kokapet-heights:802", "kokapet-heights:1906",
  "lake-view:704", "lake-view:1002", "lake-view:301",
];

export const MOCK_BROKER = {
  name: "Ravi Kumar",
  email: "ravi@ravirealty.in",
  phone: "+91 98480 12345",
  agency: "Ravi Realty",
  reraAgentNo: "A02400004567",
};

export const STATUS_COLOR: Record<UnitStatus, string> = {
  available: "var(--plot-available)",
  hold: "var(--plot-hold)",
  booked: "var(--plot-booked)",
  sold: "var(--plot-sold)",
};

/** haversine distance in km */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371, toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
