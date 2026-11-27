"use client";
import type { Facing, Poi, Project, Unit } from "@/lib/mock";
import { distanceKm } from "@/lib/mock";
import { VASTU_ZONES, DIR_DEG, bearingKm } from "@/lib/vastu";
import { LayoutSvg } from "@/components/LayoutSvg";
import { POI_COLOR } from "@/components/map/icons";
import styles from "./onepager.module.css";

const pt = (r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return [r * Math.sin(a), -r * Math.cos(a)] as const;
};
function sector(r0: number, r1: number, a0: number, a1: number) {
  const [x0, y0] = pt(r1, a0), [x1, y1] = pt(r1, a1), [x2, y2] = pt(r0, a1), [x3, y3] = pt(r0, a0);
  return `M${x0} ${y0}A${r1} ${r1} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 0 0 ${x3} ${y3}Z`;
}

/** 16-zone Vastu compass rose with the facing arrow, road sides and (flats) main door. */
export function CompassRose({ facing, roads, door, zoneTitle, labels }: {
  facing: Facing; roads: Facing[]; door: Facing | null;
  zoneTitle: (id: string) => string;
  labels: { facing: string; road: string; door: string };
}) {
  const fDeg = DIR_DEG[facing];
  return (
    <svg viewBox="-112 -112 224 224" className={styles.rose} role="img" aria-label={labels.facing}>
      <circle r="104" fill="none" stroke="var(--border)" />
      {VASTU_ZONES.map((z) => {
        const isFacing = z.deg === fDeg;
        const isRoad = roads.some((r) => DIR_DEG[r] === z.deg);
        return (
          <path key={z.id} d={sector(30, 88, z.deg - 11.25, z.deg + 11.25)}
            fill={isFacing ? "var(--accent-soft)" : isRoad ? "var(--surface-sunken)" : "var(--surface)"}
            stroke="var(--border)" strokeWidth="0.8">
            <title>{`${z.id}: ${zoneTitle(z.id)}`}</title>
          </path>
        );
      })}
      {VASTU_ZONES.map((z) => {
        const [x, y] = pt(z.id.length === 1 ? 62 : z.id.length === 2 ? 62 : 64, z.deg);
        return (
          <text key={z.id} x={x} y={y + 2.4} textAnchor="middle" fontFamily="var(--font-mono)"
            fontSize={z.id.length === 1 ? 8.5 : z.id.length === 2 ? 7 : 5.6}
            fontWeight={z.id.length === 1 ? 600 : 400}
            fill={z.id.length === 1 ? "var(--text)" : "var(--text-3)"}>{z.id}</text>
        );
      })}
      {roads.map((r) => {
        const [x, y] = pt(97, DIR_DEG[r]);
        return <rect key={r} x={x - 9} y={y - 3} width="18" height="6" rx="1.5" fill="var(--text-4)" transform={`rotate(${DIR_DEG[r]} ${x} ${y})`} />;
      })}
      <g transform={`rotate(${fDeg})`}>
        <line x1="0" y1="0" x2="0" y2="-74" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M0 -84 L6 -70 L-6 -70Z" fill="var(--accent)" />
      </g>
      {door && (() => {
        const [x, y] = pt(40, DIR_DEG[door]);
        return <rect x={x - 4} y={y - 4} width="8" height="8" rx="1.5" fill="var(--credit)" stroke="var(--surface)" />;
      })()}
      <circle r="12" fill="var(--surface)" stroke="var(--border)" />
      <circle r="2.5" fill="var(--text)" />
    </svg>
  );
}

/** Schematic of nearest POIs around the project by true bearing; radius ~ sqrt(distance). */
export function LocationSchematic({ project, pois }: { project: Project; pois: (Poi & { d: number })[] }) {
  const maxD = Math.max(1, ...pois.map((p) => p.d));
  const R = 74;
  const nice = [1, 2, 5, 10, 20, 30, 50].filter((v) => v < maxD).slice(-2);
  return (
    <svg viewBox="-100 -88 200 176" className={styles.schematic} role="img" aria-label={project.name}>
      {[...nice, maxD].map((v, i) => (
        <g key={i}>
          <circle r={R * Math.sqrt(v / maxD)} fill="none" stroke="var(--border)" strokeDasharray={i === nice.length ? undefined : "2 3"} />
          {i < nice.length && <text x={R * Math.sqrt(v / maxD) * 0.707 + 2} y={-R * Math.sqrt(v / maxD) * 0.707} fontFamily="var(--font-mono)" fontSize="6" fill="var(--text-4)">{v} km</text>}
        </g>
      ))}
      <line x1="0" y1="-84" x2="0" y2="84" stroke="var(--border)" strokeWidth=".6" />
      <line x1="-96" y1="0" x2="96" y2="0" stroke="var(--border)" strokeWidth=".6" />
      <text x="0" y="-78" dy="-2" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="7" fill="var(--text-3)">N</text>
      {pois.map((p, i) => {
        const { deg } = bearingKm(project, p);
        const [x, y] = pt(Math.max(10, R * Math.sqrt(p.d / maxD)), deg);
        return (
          <g key={p.name}>
            <line x1="0" y1="0" x2={x} y2={y} stroke={POI_COLOR[p.kind]} strokeOpacity=".55" strokeDasharray="2.5 2" />
            <circle cx={x} cy={y} r="6.5" fill={POI_COLOR[p.kind]} />
            <text x={x} y={y + 2.4} textAnchor="middle" fontFamily="var(--font-mono)" fontSize="7" fontWeight="600" fill="var(--surface)">{i + 1}</text>
          </g>
        );
      })}
      <rect x="-5" y="-5" width="10" height="10" rx="2" fill="var(--text)" />
    </svg>
  );
}

export function nearestPois(project: Project, n = 5) {
  return project.pois.map((p) => ({ ...p, d: distanceKm(project, p) })).sort((a, b) => a.d - b.d).slice(0, n);
}

/** Deterministic QR-looking pattern (NOT a real code). */
export function QrMock({ seed, size = 72 }: { seed: string; size?: number }) {
  const N = 25;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  const cells: string[] = [];
  const inFinder = (x: number, y: number) => (x < 8 && y < 8) || (x >= N - 8 && y < 8) || (x < 8 && y >= N - 8);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (inFinder(x, y)) continue;
    h ^= x * 374761393 + y * 668265263; h = Math.imul(h ^ (h >>> 13), 1274126177);
    if (((h >>> 0) & 7) < 3) cells.push(`M${x} ${y}h1v1h-1z`);
  }
  const finder = (x: number, y: number) => `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`;
  return (
    <svg width={size} height={size} viewBox={`-1 -1 ${N + 2} ${N + 2}`} aria-hidden="true">
      <rect x="-1" y="-1" width={N + 2} height={N + 2} fill="var(--surface)" />
      <path d={cells.join("") + finder(0, 0) + finder(N - 7, 0) + finder(0, N - 7)} fill="var(--text)" fillRule="evenodd" />
    </svg>
  );
}

/** Layout cropped/zoomed around the unit, with a key-plan inset. */
export function LayoutZoom({ project, unit, keyLabel }: { project: Project; unit: Unit; keyLabel: string }) {
  const L = project.layout, r = unit.rect;
  if (!L || !r) return null;
  const pad = 14, sw = L.width + pad * 2, sh = L.height + pad * 2;
  const A = 10 / 16;
  const z = Math.min(3, Math.max(1.6, sw / (r.w * 7)));
  const cx = r.x + r.w / 2 + pad, cy = r.y + r.h / 2 + pad;
  const left = Math.min(0, Math.max(100 - z * 100, 50 - (z * 100 * cx) / sw));
  const topW = Math.min(0, Math.max(A - (z * sh) / sw, A / 2 - (z * cy) / sw));
  return (
    <div className={styles.zoom}>
      <div style={{ position: "absolute", width: `${z * 100}%`, left: `${left}%`, top: `${(topW / A) * 100}%` }}>
        <LayoutSvg project={project} selectedId={unit.id} style={{ display: "block", width: "100%", height: "auto" }} />
      </div>
      <div className={styles.keyplan}>
        <span className="mono-label">{keyLabel}</span>
        <LayoutSvg project={project} selectedId={unit.id} showLabels={false} style={{ display: "block", width: "100%", height: "auto" }} />
      </div>
    </div>
  );
}

/** Tower elevation with the flat's floor and position highlighted. */
export function TowerMini({ project, unit }: { project: Project; unit: Unit }) {
  const T = project.tower;
  if (!T || !unit.floor) return null;
  const W = 64, H = 150, rowH = H / T.floors, cw = W / T.flatsPerFloor;
  const idx = project.units.filter((u) => u.floor === unit.floor).findIndex((u) => u.id === unit.id);
  return (
    <svg viewBox={`-4 -10 ${W + 8} ${H + 16}`} className={styles.tower} aria-hidden="true">
      <path d={`M${W * 0.3} -6h${W * 0.4}v6h-${W * 0.4}z`} fill="var(--border)" />
      <rect x="0" y="0" width={W} height={H} fill="var(--surface-sunken)" stroke="var(--border)" />
      {Array.from({ length: T.floors - 1 }, (_, i) => <line key={i} x1="0" x2={W} y1={(i + 1) * rowH} y2={(i + 1) * rowH} stroke="var(--border)" strokeWidth=".5" />)}
      <rect x="0" y={(T.floors - unit.floor) * rowH} width={W} height={rowH} fill="var(--accent-soft)" />
      <rect x={idx * cw + 0.8} y={(T.floors - unit.floor) * rowH + 0.6} width={cw - 1.6} height={rowH - 1.2} fill="var(--accent)" rx="1" />
    </svg>
  );
}
