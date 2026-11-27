import { projectById, type Unit } from "@/lib/mock";
import { goldenHour, heroHour, nightHour } from "@/components/studio/render/light";

export type Mood = "morning" | "golden" | "night";

/** sun hours for the three moods at this project, this month */
export function moodHours(unit: Unit, month: number): Record<Mood, number> {
  const project = projectById(unit.projectId);
  const lat = project?.lat ?? 17.4, lng = project?.lng ?? 78.4;
  const h = heroHour(unit, lat, lng, month);
  return { morning: h < 12 ? h : 9.5, golden: goldenHour(lat, lng, month), night: nightHour(lat, lng, month) };
}

