/** Small stroke icons (24 grid, 1.7 stroke). No emoji anywhere on the landing page. */
const PATHS = {
  arrow: "M5 12h14M13 6l6 6-6 6",
  chevron: "M6 9l6 6 6-6",
  clip: "M20 11.5l-8.1 8.1a5 5 0 0 1-7-7l8.4-8.4a3.3 3.3 0 0 1 4.7 4.7l-8.3 8.3a1.7 1.7 0 0 1-2.4-2.4l7.6-7.6",
  check: "M5 12.5l4.2 4.2L19 7",
  plus: "M12 5v14M5 12h14",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6L6 18",
  layout: "M3 3h18v18H3zM3 9h18M9 9v12M15 9v12",
  compass: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z",
  pin: "M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  cube: "M12 2.5l8.5 4.8v9.4L12 21.5l-8.5-4.8V7.3zM12 12l8.5-4.7M12 12v9.5M12 12L3.5 7.3",
  sofa: "M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M2.5 12.5a1.5 1.5 0 0 1 3 0V15h13v-2.5a1.5 1.5 0 0 1 3 0V18h-19zM5 18v2M19 18v2",
  page: "M6 2.5h8.5L19 7v14.5H6zM14 2.5V7h5M9 12h7M9 16h5",
  file: "M6 2.5h8.5L19 7v14.5H6zM14 2.5V7h5",
  image: "M3.5 4.5h17v15h-17zM3.5 15.5l5-5 4 4 2.5-2.5 5.5 5.5M15.5 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
  plan: "M3.5 3.5h17v17h-17zM3.5 11h7v9.5M10.5 3.5V8M14 11h6.5M14 11v4",
  share: "M8.6 13.5l6.8 4M15.4 6.5l-6.8 4M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  sun: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.3-1.4M17.7 6.3l1.4-1.4",
  moon: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z",
  spark: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z",
  tree: "M12 22v-6M12 16a5 5 0 0 0 5-5 5 5 0 0 0-2-4 3 3 0 0 0-6 0 5 5 0 0 0-2 4 5 5 0 0 0 5 5z",
  car: "M3.5 16.5v-4l2-5h13l2 5v4zM3.5 16.5V19M20.5 16.5V19M7 13.5h.01M17 13.5h.01M5.5 12.5h13",
  gate: "M3 21V6M21 21V6M3 9h18M3 21h18M7.5 9v12M12 9v12M16.5 9v12",
  wall: "M3 6h18v13H3zM3 10.3h18M3 14.7h18M9 6v4.3M15 6v4.3M6 10.3v4.4M12 10.3v4.4M18 10.3v4.4M9 14.7V19M15 14.7V19",
  bed: "M3 19V6M3 13h18v6M21 13v-2a3 3 0 0 0-3-3h-7v5M6.5 11a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z",
  wardrobe: "M5 2.5h14v17H5zM12 2.5v17M10 10v2M14 10v2M6.5 19.5v2M17.5 19.5v2",
  pooja: "M12 3c1.5 2 1.5 3.5 0 5-1.5-1.5-1.5-3 0-5zM7 21v-8a5 5 0 0 1 10 0v8M4 21h16M10 21v-4a2 2 0 0 1 4 0v4",
  phone: "M5 3.5h3.5l1.7 4.3-2.2 1.4a11 11 0 0 0 6.8 6.8l1.4-2.2 4.3 1.7V19a2 2 0 0 1-2 2A17 17 0 0 1 3 5.5a2 2 0 0 1 2-2z",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 2.5 15.5 0 18M12 3c-2.5 2.5-2.5 15.5 0 18",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 16, className, strokeWidth = 1.7 }: { name: IconName; size?: number; className?: string; strokeWidth?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={PATHS[name]} />
    </svg>
  );
}
