import type { Poi } from "@/lib/mock";

/** Small 16px line icons for POI kinds (stroke = currentColor). */
const PATHS: Record<Poi["kind"], string> = {
  school: "M2 6.5 8 3.5l6 3-6 3-6-3Zm2.5 1.3V11c1 .9 2.2 1.4 3.5 1.4s2.5-.5 3.5-1.4V7.8M14 6.5v3.5",
  hospital: "M3 3.5h10v9H3zM8 5.5v5M5.5 8h5",
  metro: "M4.5 3h7a1.5 1.5 0 0 1 1.5 1.5V10a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 3 10V4.5A1.5 1.5 0 0 1 4.5 3ZM3 7.5h10M5 11.5 3.5 13.5M11 11.5l1.5 2",
  highway: "M6 2.5 4 13.5M10 2.5l2 11M8 3v1.6M8 7v1.6M8 11v1.8",
  airport: "M8 2.2c.6 0 1 .6 1 1.3v3l4.5 2.6v1.3L9 9.1v2.6l1.6 1.2v1L8 13.3l-2.6.6v-1l1.6-1.2V9.1l-4.5 1.3V9.1L7 6.5v-3c0-.7.4-1.3 1-1.3Z",
  mall: "M3.5 5.5h9l-.8 8h-7.4zM6 5.5V4.5a2 2 0 0 1 4 0v1",
  it: "M2.5 4h11v7h-11zM6 13.5h4M8 11v2.5",
};

export function PoiIcon({ kind, size = 14 }: { kind: Poi["kind"]; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d={PATHS[kind]} stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** raw path data for drawing onto a 2D canvas (Path2D) */
export const POI_PATHS = PATHS;

export const POI_COLOR: Record<Poi["kind"], string> = {
  school: "var(--plot-booked)",
  hospital: "var(--plot-sold)",
  metro: "var(--accent)",
  highway: "var(--text-2)",
  airport: "var(--plot-hold)",
  mall: "var(--credit)",
  it: "var(--plot-available)",
};

export function Icon({ name, size = 15 }: { name: "back" | "download" | "spark" | "whatsapp" | "print" | "lock" | "layers" | "fit" | "pin"; size?: number }) {
  const d: Record<typeof name, string> = {
    back: "M9.5 3.5 5 8l4.5 4.5",
    download: "M8 2.5v7.5M4.8 7 8 10.2 11.2 7M3 13h10",
    spark: "M8 2v3M8 11v3M2 8h3M11 8h3M4 4l1.8 1.8M10.2 10.2 12 12M12 4l-1.8 1.8M5.8 10.2 4 12",
    whatsapp: "M3 13l.8-2.6A5.5 5.5 0 1 1 6 12.5L3 13Zm3.3-7.7c-.2.6 0 1.6.9 2.6s2 1.5 2.6 1.3l.6-.8-1.1-.7-.5.4c-.4-.1-1.2-.8-1.4-1.3l.4-.5-.6-1.1-.9.1Z",
    print: "M4.5 6V2.5h7V6M4.5 11.5H3V6h10v5.5h-1.5M4.5 9.5h7v4h-7z",
    lock: "M4.5 7V5.2a3.5 3.5 0 0 1 7 0V7M3.5 7h9v6.5h-9zM8 9.5v1.6",
    layers: "M8 2.5 14 5.5 8 8.5 2 5.5ZM2 8.5l6 3 6-3M2 11l6 3 6-3",
    fit: "M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10",
    pin: "M8 14s4.5-4.2 4.5-7.5a4.5 4.5 0 0 0-9 0C3.5 9.8 8 14 8 14Zm0-6a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z",
  };
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d={d[name]} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
