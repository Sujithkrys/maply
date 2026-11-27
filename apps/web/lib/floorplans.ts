/**
 * Mock flat floor plans in METRES. Origin top-left; the top edge (balcony side) faces the flat's facing direction.
 * Used by: 2D plan (FloorPlanSvg), one-pager, and the 3D interior templates (walls are built from room edges).
 */
export type RoomKind = "living" | "dining" | "kitchen" | "bedroom" | "bath" | "balcony" | "utility" | "pooja" | "foyer";
export interface Room { id: string; kind: RoomKind; label: string; x: number; y: number; w: number; h: number }
/** door: centre point on a wall line, orientation of that wall, width in m.
 *  `arch` (optional): an open archway / cased opening with no door leaf (e.g. living to dining). */
export interface Door { x: number; y: number; orient: "h" | "v"; w: number; arch?: boolean }
/** window on an exterior wall: centre point on the wall line, width, sill and head heights in m (3D interior kit). */
export interface PlanWindow { x: number; y: number; orient: "h" | "v"; w: number; sill?: number; head?: number }
export interface FloorPlan {
  type: "2BHK" | "3BHK"; width: number; depth: number; rooms: Room[]; doors: Door[]; entry: Door;
  /** optional: exterior windows (3D). Older consumers can ignore them. */
  windows?: PlanWindow[];
}

export const FLOORPLANS: Record<"2BHK" | "3BHK", FloorPlan> = {
  "2BHK": {
    type: "2BHK", width: 10, depth: 9.9,
    rooms: [
      { id: "bal", kind: "balcony", label: "Balcony", x: 0, y: 0, w: 5.2, h: 1.4 },
      { id: "liv", kind: "living", label: "Living", x: 0, y: 1.4, w: 5.2, h: 4.6 },
      { id: "kit", kind: "kitchen", label: "Kitchen", x: 5.2, y: 1.4, w: 2.8, h: 3.0 },
      { id: "utl", kind: "utility", label: "Utility", x: 8.0, y: 1.4, w: 2.0, h: 3.0 },
      { id: "din", kind: "dining", label: "Dining", x: 5.2, y: 4.4, w: 4.8, h: 1.6 },
      { id: "bd1", kind: "bedroom", label: "Master bed", x: 0, y: 6.0, w: 4.2, h: 3.9 },
      { id: "bt1", kind: "bath", label: "Bath", x: 4.2, y: 6.0, w: 1.8, h: 2.0 },
      { id: "bt2", kind: "bath", label: "Bath", x: 4.2, y: 8.0, w: 1.8, h: 1.9 },
      { id: "bd2", kind: "bedroom", label: "Bedroom 2", x: 6.0, y: 6.0, w: 4.0, h: 3.9 },
    ],
    doors: [
      { x: 2.6, y: 1.4, orient: "h", w: 1.6 },
      { x: 5.2, y: 3.0, orient: "v", w: 0.9 },
      { x: 8.0, y: 3.0, orient: "v", w: 0.8 },
      { x: 2.4, y: 6.0, orient: "h", w: 0.9 },
      { x: 5.1, y: 6.0, orient: "h", w: 0.75 },
      { x: 6.0, y: 8.9, orient: "v", w: 0.75 },
      { x: 7.6, y: 6.0, orient: "h", w: 0.9 },
      { x: 5.2, y: 5.2, orient: "v", w: 1.3, arch: true },
    ],
    entry: { x: 10, y: 5.2, orient: "v", w: 1.0 },
    windows: [
      { x: 0, y: 3.9, orient: "v", w: 1.5 },
      { x: 6.6, y: 1.4, orient: "h", w: 1.2, sill: 1.05 },
      { x: 9.0, y: 1.4, orient: "h", w: 0.9, sill: 1.05 },
      { x: 2.1, y: 9.9, orient: "h", w: 1.8 },
      { x: 5.1, y: 9.9, orient: "h", w: 0.6, sill: 1.6 },
      { x: 8.0, y: 9.9, orient: "h", w: 1.5 },
    ],
  },
  "3BHK": {
    type: "3BHK", width: 12.4, depth: 10.5,
    rooms: [
      { id: "bal", kind: "balcony", label: "Balcony", x: 0, y: 0, w: 6, h: 1.4 },
      { id: "liv", kind: "living", label: "Living", x: 0, y: 1.4, w: 6, h: 4.6 },
      { id: "fyr", kind: "foyer", label: "Foyer", x: 6, y: 1.4, w: 3, h: 3.0 },
      { id: "kit", kind: "kitchen", label: "Kitchen", x: 9, y: 1.4, w: 3.4, h: 3.0 },
      { id: "din", kind: "dining", label: "Dining", x: 6, y: 4.4, w: 3, h: 1.6 },
      { id: "utl", kind: "utility", label: "Utility", x: 9, y: 4.4, w: 2.0, h: 1.6 },
      { id: "pja", kind: "pooja", label: "Pooja", x: 11, y: 4.4, w: 1.4, h: 1.6 },
      { id: "bd1", kind: "bedroom", label: "Master bed", x: 0, y: 6, w: 4.2, h: 4.5 },
      { id: "bt1", kind: "bath", label: "Bath", x: 4.2, y: 6, w: 1.8, h: 2.2 },
      { id: "bt2", kind: "bath", label: "Bath", x: 4.2, y: 8.2, w: 1.8, h: 2.3 },
      { id: "bd2", kind: "bedroom", label: "Bedroom 2", x: 6, y: 6, w: 3.4, h: 4.5 },
      { id: "bd3", kind: "bedroom", label: "Bedroom 3", x: 9.4, y: 6, w: 3, h: 4.5 },
    ],
    doors: [
      { x: 3, y: 1.4, orient: "h", w: 1.8 },
      { x: 6, y: 3.5, orient: "v", w: 1.2 },
      { x: 9, y: 2.9, orient: "v", w: 0.9 },
      { x: 7.5, y: 4.4, orient: "h", w: 1.2 },
      { x: 10, y: 4.4, orient: "h", w: 0.8 },
      { x: 2.4, y: 6, orient: "h", w: 0.9 },
      { x: 5.1, y: 6, orient: "h", w: 0.75 },
      { x: 6, y: 9.3, orient: "v", w: 0.75 },
      { x: 7.6, y: 6, orient: "h", w: 0.9 },
      { x: 10.6, y: 6, orient: "h", w: 0.9 },
      { x: 6, y: 5.2, orient: "v", w: 1.3, arch: true },
      { x: 11.7, y: 4.4, orient: "h", w: 0.9, arch: true },
    ],
    entry: { x: 12.4, y: 3.0, orient: "v", w: 1.0 },
    windows: [
      { x: 0, y: 3.7, orient: "v", w: 1.5 },
      { x: 10.7, y: 1.4, orient: "h", w: 1.2, sill: 1.05 },
      { x: 2.1, y: 10.5, orient: "h", w: 1.8 },
      { x: 5.1, y: 10.5, orient: "h", w: 0.6, sill: 1.6 },
      { x: 7.7, y: 10.5, orient: "h", w: 1.5 },
      { x: 10.9, y: 10.5, orient: "h", w: 1.5 },
    ],
  },
};
