/**
 * Built-in joinery positions per floor-plan type (plan metres along the wall `side` of `room`).
 * Data only: built by lib/scene/interior/rooms.ts, read by the walk stops in lib/scene/fit.ts.
 */
import type { FloorPlan } from "@/lib/floorplans";
import type { Side } from "@/lib/scene/interior/plan";

export type FixtureType = "tv" | "wardrobe" | "headboard" | "study" | "pooja" | "console";
export interface Fixture { type: FixtureType; room: string; side: Side; u0: number; u1: number }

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
