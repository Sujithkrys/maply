import type { UnitKind } from "@/lib/mock";

/** Credit-priced services. 1 credit ≈ ₹1. Prices are config, not constants in UI code. */
export type ServiceId = "layout" | "facing" | "map" | "studio3d" | "interior3d" | "onepager";

export interface Service {
  id: ServiceId;
  credits: number;
  appliesTo: UnitKind[];
  /** route to open after (or instead of) running, relative to /app; {unit} is replaced */
  href: string;
}

export const SERVICES: Service[] = [
  { id: "layout", credits: 20, appliesTo: ["plot", "flat"], href: "/app/units/{unit}" },
  { id: "facing", credits: 5, appliesTo: ["plot", "flat"], href: "/app/units/{unit}/onepager#facing" },
  { id: "map", credits: 10, appliesTo: ["plot", "flat"], href: "/app/units/{unit}/map" },
  { id: "studio3d", credits: 50, appliesTo: ["plot"], href: "/app/studio/{unit}" },
  { id: "interior3d", credits: 40, appliesTo: ["flat"], href: "/app/studio/{unit}" },
  { id: "onepager", credits: 10, appliesTo: ["plot", "flat"], href: "/app/units/{unit}/onepager" },
];

export const serviceById = (id: ServiceId) => SERVICES.find((s) => s.id === id)!;

export const CREDIT_PACKS = [
  { id: "try", priceInr: 49, credits: 50 },
  { id: "starter", priceInr: 199, credits: 200 },
  { id: "broker", priceInr: 499, credits: 550, featured: true },
  { id: "team", priceInr: 1499, credits: 1800 },
] as const;
export type PackId = (typeof CREDIT_PACKS)[number]["id"];
