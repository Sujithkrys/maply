import type { ServiceId } from "@/lib/services";

/** Small stroke icons (24-unit grid, 1.7 stroke) used across the platform core. */
const PATHS = {
  layout: "M3.5 3.5h17v17h-17zM3.5 9.5h17M9.5 9.5v11M15 9.5v11",
  facing: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM15.5 8.5l-2 5-5 2 2-5z",
  map: "M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11zM12 12.5a2.5 2.5 0 1 0 0-5a2.5 2.5 0 1 0 0 5z",
  studio3d: "M3 11l9-7 9 7M5.5 9.3V20h13V9.3M10 20v-5.5h4V20",
  interior3d: "M5 11V8.5A2.5 2.5 0 0 1 7.5 6h9A2.5 2.5 0 0 1 19 8.5V11M3 11h3.5v4h11v-4H21v6.5H3zM5 17.5V20M19 17.5V20",
  onepager: "M6 3h9l4 4v14H6zM14.5 3v4.5H19M9 12h7M9 15.5h7M9 19h4",
  search: "M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14zM20 20l-4-4",
  download: "M12 4v11M7 10l5 5 5-5M5 20h14",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  chat: "M4.5 19.5l1.2-3.6A8 8 0 1 1 8.4 18.4zM9 10.5h6M9 13.5h4",
  arrowRight: "M5 12h14M13 6l6 6-6 6",
  arrowLeft: "M19 12H5M11 6l-6 6 6 6",
  plus: "M12 5v14M5 12h14",
  chevronDown: "M6 9l6 6 6-6",
  minus: "M5 12h14",
  check: "M5 12.5l4.5 4.5L19 7",
  close: "M6 6l12 12M18 6L6 18",
  cube: "M12 2.5l8.5 4.75v9.5L12 21.5l-8.5-4.75v-9.5zM12 12l8.5-4.75M12 12v9.5M12 12L3.5 7.25",
  building: "M5 21V4h10v17M15 9h4v12M8 8h2M8 12h2M8 16h2M3 21h18",
  pin: "M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11z",
  shield: "M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6zM9 12l2 2 4-4",
  wallet: "M3.5 7.5h15a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-15zM3.5 7.5V6a1.5 1.5 0 0 1 1.5-1.5h11V7.5M16 13.5h1.5",
  card: "M3 6h18v12H3zM3 10h18M7 15h4",
  qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5v2.5H14zM17.5 17.5H20V20h-2.5zM14 19h2M19 14v2",
  clock: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 7.5V12l3 2",
  spark: "M12 3v5M12 16v5M3 12h5M16 12h5",
  info: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 11v5.5M12 7.6v.1",
  star: "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L3.5 9.7l5.9-.9z",
} as const;

export type IconName = keyof typeof PATHS | "diamond";

export function Icon({ name, size = 16, className, strokeWidth = 1.7 }: { name: IconName; size?: number; className?: string; strokeWidth?: number }) {
  if (name === "diamond") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M12 2.5l8.5 9.5-8.5 9.5L3.5 12z" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

export const SERVICE_ICON: Record<ServiceId, IconName> = {
  layout: "layout", facing: "facing", map: "map", studio3d: "studio3d", interior3d: "interior3d", onepager: "onepager",
};

/** Credit price pill: ◆ 20 */
export function Cr({ n, className }: { n: number | string; className?: string }) {
  return <span className={`cr ${className ?? ""}`}><Icon name="diamond" size={9} /> {n}</span>;
}
