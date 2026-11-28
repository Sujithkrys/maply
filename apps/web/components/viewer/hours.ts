import { projectById, type Unit } from "@/lib/mock";
import { frontLight, goldenHour, morningHour, nightHour } from "@/components/studio/render/light";

export type Mood = "morning" | "golden" | "night";

function site(unit: Unit) {
  const project = projectById(unit.projectId);
  return { lat: project?.lat ?? 17.4, lng: project?.lng ?? 78.4 };
}

/** sun hours for the three moods at this project, this month (Morning = the best-lit morning hour for plots) */
export function moodHours(unit: Unit, month: number): Record<Mood, number> {
  const { lat, lng } = site(unit);
  return { morning: morningHour(unit, lat, lng, month), golden: goldenHour(lat, lng, month), night: nightHour(lat, lng, month) };
}

/**
 * The mood a tour opens in: the one whose sun lights the plot's front best (a west-facing front opens at golden
 * hour, an east- or south-facing one in the morning). Morning wins ties (crisper daylight); flats open in the morning.
 */
export function bestMood(unit: Unit, month: number): Mood {
  if (unit.kind !== "plot") return "morning";
  const { lat, lng } = site(unit);
  const h = moodHours(unit, month);
  const m = frontLight(unit, lat, lng, month, h.morning), g = frontLight(unit, lat, lng, month, h.golden);
  return g > Math.max(0.2, m + 0.15) ? "golden" : "morning";
}
