import type { LibIcon } from "@/lib/scene/library";

/** Stroke glyphs on a 24-unit grid (1.6 stroke) for the object library and studio toolbar. */
const LIB: Record<LibIcon, string> = {
  sofa: "M4 11V8.5A1.5 1.5 0 0 1 5.5 7h13A1.5 1.5 0 0 1 20 8.5V11M2.5 11.5h3v3h13v-3h3V17h-19zM4 17v2M20 17v2",
  chair: "M7 4h10v8H7zM6 12h12v3H6zM7 15v5M17 15v5",
  table: "M3 9h18v2.5H3zM5 11.5V19M19 11.5V19M9 11.5v3h6v-3",
  tv: "M3 4h18v11H3zM8 20h8M12 15v5",
  rug: "M4 6h16v12H4zM7 9h10v6H7zM4 8H2.5M4 12H2.5M4 16H2.5M20 8h1.5M20 12h1.5M20 16h1.5",
  lamp: "M8 4h8l2 6H6zM12 10v9M8.5 20h7",
  shelf: "M5 3v18M19 3v18M5 8h14M5 13h14M5 18h14M8 5v3M10 5.5V8M13 10v3M15 10.5V13",
  bed: "M3 18V6M3 13h18v5M21 18v-6a2 2 0 0 0-2-2H10v3M5 10.5h3",
  wardrobe: "M5 3h14v18H5zM12 3v18M10 11v2M14 11v2",
  desk: "M3 8h18v2H3zM5 10v10M19 10v10M14 10v5h5M9 4h5v4",
  counter: "M3 10h18v10H3zM3 13h18M8 6h5v4M15 16h2M7 16h2",
  fridge: "M6 3h12v18H6zM6 10h12M9 6v2M9 13v3",
  pooja: "M6 21V10l6-6 6 6v11zM9 21v-5a3 3 0 0 1 6 0v5M12 8.5v1",
  plant: "M8 14h8l-1 7H9zM12 14V9M12 9c0-3 2-5 5-5 0 3-2 5-5 5zM12 11c0-2.5-1.8-4-4.5-4 0 2.5 1.8 4 4.5 4z",
  frame: "M4 5h16v14H4zM7 15l3.5-4 2.5 3 2-2 2 3",
  curtain: "M3 4h18M5 4v16c1.5 0 2.5-6 2.5-16M19 4v16c-1.5 0-2.5-6-2.5-16M10 4v8M14 4v8",
  tree: "M12 21v-6M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 15l-3-3M12 13l3-3",
  palm: "M12 21c.5-5 0-9-1-12M11 9c-2-2-5-2-7 0M11 9c2-2 5-2.5 8-.5M11 9c-.5-2.5-2.5-4.5-5-5M11 9c1-2.5 3.5-4 6-4",
  car: "M3 16v-3l2-5h14l2 5v3zM3 16h18M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 12h12",
  bike: "M5.5 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18.5 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM5.5 15l4-6h5l4 6M14 9l-1.5-3H10",
  swing: "M4 21L8 3h8l4 18M8 3h8M10 3v11M14 3v11M9 14h6v2H9z",
  post: "M12 21V5M12 5h5v2M16 7h3v2h-3zM9 21h6",
  tank: "M5 7c0-1.7 3-3 7-3s7 1.3 7 3v10c0 1.7-3 3-7 3s-7-1.3-7-3zM5 7c0 1.7 3 3 7 3s7-1.3 7-3M5 12c0 1.7 3 3 7 3s7-1.3 7-3",
  solar: "M4 15l3-9h13l-3 9zM10 6l-3 9M15 6l-3 9M5.5 10.5h13M10 15v5M7 20h6",
  gate: "M3 4v17M21 4v17M3 7h18M3 18h18M7 7v11M11 7v11M15 7v11M19 7v11",
  wall: "M2 8h20v12H2zM2 12h20M2 16h20M8 8v4M15 8v4M5 12v4M12 12v4M18 12v4M9 16v4M16 16v4",
  pergola: "M4 21V8M20 21V8M2 8h20M3 5h18M6 5v3M10 5v3M14 5v3M18 5v3",
  scooter: "M6 19a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM18 19a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM8.5 16.5h6.5l2.5-7M16 5h3M17.5 5l.5 4.5M4 13.5h6.5l1-2.5H5",
  bollard: "M9 21V8a3 3 0 0 1 6 0v13M9 11h6M9 13h6M7.5 21h9",
  hedge: "M3 20h18M4 20v-7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v7M8 10V8.5M12 10V8M16 10V8.5M8 14h.01M12 15h.01M16 14h.01",
  mirror: "M12 3a4.5 5.5 0 1 0 0 11 4.5 5.5 0 0 0 0-11zM4 21v-4h16v4M6 17v-2h12v2",
  person: "M12 7.5a2.25 2.25 0 1 0 0-4.5 2.25 2.25 0 0 0 0 4.5zM8 21l1.2-6.5H8.5V11a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3.5h-.7L16 21M12 14.5V21",
  bunk: "M4 3v18M20 3v18M4 9.5h16M4 17h16M4 7.5h5M4 15h5M16.5 9.5V17",
};

export function LibGlyph({ icon, size = 22 }: { icon: LibIcon; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={LIB[icon]} />
    </svg>
  );
}

const UI = {
  undo: "M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11",
  redo: "M15 14l5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13",
  move: "M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3",
  rotate: "M20 12a8 8 0 1 1-2.3-5.7M20 4v4.5h-4.5",
  grid: "M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16",
  compass: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 6.5l2.5 5.5h-5zM12 17.5l-2.5-5.5h5z",
  dollhouse: "M3 11l9-7 9 7M5 9.5V20h14V9.5M5 14h14",
  save: "M5 3h11l3 3v15H5zM8 3v5h7V3M8 21v-7h8v7",
  image: "M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M15.5 9.5a1.5 1.5 0 1 0 0-.01",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6",
  copy: "M8 8h12v12H8zM4 16V4h12",
  lock: "M6 11h12v10H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11",
  unlock: "M6 11h12v10H6zM8.5 11V7.5a3.5 3.5 0 0 1 6.8-1.2",
  spark: "M12 3l1.8 5.4L19 10l-5.2 1.6L12 17l-1.8-5.4L5 10l5.2-1.6zM19 16l.8 2.2 2.2.8-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4",
  back: "M15 5l-7 7 7 7",
  check: "M5 12.5l4.5 4.5L19 7",
  cube: "M12 2.5l8.5 4.75v9.5L12 21.5l-8.5-4.75v-9.5zM12 12l8.5-4.75M12 12v9.5M12 12L3.5 7.25",
  chev: "M6 9l6 6 6-6",
  layers: "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5",
  palette: "M12 3a9 9 0 1 0 0 18c1 0 1.5-.7 1.5-1.5 0-1.2-1-1.5-1-2.5s.8-1.5 1.8-1.5H17a4 4 0 0 0 4-4c0-4.7-4-8.5-9-8.5zM7.5 11.5h.01M10 7.5h.01M14.5 7.5h.01",
  sliders: "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4",
  video: "M3 6.5h12v11H3zM15 10.5l6-3.5v10l-6-3.5",
  mic: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6",
  bolt: "M13 2.5L5 13.5h6l-1 8 8-11h-6z",
  walk: "M13 4.5a1.5 1.5 0 1 0 0-.01M10 21l2-6 2.5 2.5V21M8 12l2.5-4.5 3 1.5 2 3.5M10.5 7.5L9 13l3 2",
  envelope: "M4 20V9l8-5 8 5v11zM4 20h16M8 20v-6h8v6M2 20h2M20 20h2",
  warn: "M12 3.5l9.5 16.5h-19zM12 10v4.5M12 17.5h.01",
  close: "M6 6l12 12M18 6L6 18",
  download: "M12 4v11M7 10.5l5 5 5-5M5 20h14",
};
export type UiIconName = keyof typeof UI;
export function UiIcon({ name, size = 16 }: { name: UiIconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={UI[name]} />
    </svg>
  );
}
