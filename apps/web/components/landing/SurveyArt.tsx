/**
 * maply's own illustration motif: survey / cadastral linework (contours, parcels,
 * a traverse with bearings, dimension lines and a ruler). Decorative only.
 * Colours come from `currentColor` (set by the container) and design tokens.
 */
export function SurveyArt({ className }: { className?: string }) {
  const ticks = Array.from({ length: 46 }, (_, i) => 14 + i * 8);
  const hticks = Array.from({ length: 44 }, (_, i) => 40 + i * 8);
  return (
    <svg className={className} viewBox="0 0 400 380" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {/* contours */}
      <g fill="none" stroke="currentColor" strokeWidth=".7" opacity=".35">
        <path d="M-10 52 C70 20 140 44 210 60 S340 30 420 46" />
        <path d="M-10 74 C70 42 140 70 214 84 S340 56 420 70" />
        <path d="M-10 98 C76 66 146 96 220 108 S340 82 420 96" />
        <path d="M-10 318 C60 290 130 300 200 322 S330 300 420 286" />
        <path d="M-10 342 C60 314 130 326 204 346 S330 326 420 312" />
        <path d="M-10 366 C60 338 134 352 208 370 S330 352 420 338" />
      </g>
      {/* parcels (irregular survey fields) */}
      <g fill="none" stroke="currentColor" strokeWidth="1" opacity=".55" strokeLinejoin="round">
        <path d="M46 150 L150 134 L172 232 L62 254 Z" />
        <path d="M150 134 L262 140 L272 226 L172 232" />
        <path d="M262 140 L364 120 L384 214 L272 226" />
        <path d="M62 254 L172 232 L182 302 L82 322 Z" />
        <path d="M172 232 L272 226 L286 296 L182 302" />
      </g>
      {/* hatched sub-division inside one parcel */}
      <g stroke="currentColor" strokeWidth=".6" opacity=".35">
        <path d="M176 160 L264 164" /><path d="M178 178 L266 182" /><path d="M180 196 L268 200" /><path d="M182 214 L270 216" />
        <path d="M200 140 L208 230" /><path d="M226 141 L232 229" /><path d="M248 142 L254 228" />
      </g>
      {/* traverse with stations */}
      <g fill="none" stroke="currentColor" strokeWidth=".9" strokeDasharray="5 4" opacity=".7">
        <path d="M70 118 L210 104 L330 96 L352 260 L226 276 L96 286 Z" />
      </g>
      <g fill="var(--surface)" stroke="currentColor" strokeWidth="1">
        {[[70, 118], [210, 104], [330, 96], [352, 260], [226, 276], [96, 286]].map(([x, y], i) => (
          <g key={i}><circle cx={x} cy={y} r="3.4" /><path d={`M${x - 6} ${y}h12M${x} ${y - 6}v12`} strokeWidth=".6" /></g>
        ))}
      </g>
      {/* bearing arc */}
      <g fill="none" stroke="currentColor" strokeWidth=".8" opacity=".8">
        <path d="M210 104 L210 64" />
        <path d="M210 80 A24 24 0 0 1 233 98" />
      </g>
      {/* dimension line */}
      <g stroke="currentColor" strokeWidth=".8" opacity=".8">
        <path d="M62 266 L172 244" />
        <path d="M60 260 L64 272M170 238 L174 250" />
      </g>
      <g fill="currentColor" fontFamily="var(--font-mono)" fontSize="8.5" letterSpacing=".6" opacity=".85">
        <text x="214" y="74">N 4°12′ E</text>
        <text x="96" y="248" transform="rotate(-11 96 248)">30′-0″</text>
        <text x="84" y="196">112/A</text>
        <text x="296" y="182">112/B</text>
        <text x="104" y="294">113</text>
        <text x="58" y="112">S1</text><text x="336" y="90">S3</text><text x="358" y="270">S4</text>
      </g>
      {/* benchmark */}
      <g stroke="currentColor" fill="none" strokeWidth="1">
        <circle cx="318" cy="318" r="9" />
        <path d="M318 304v28M304 318h28" strokeWidth=".7" />
        <path d="M318 309 L326 323 L310 323 Z" fill="currentColor" fillOpacity=".15" />
      </g>
      {/* rulers */}
      <g stroke="currentColor" strokeWidth=".8" opacity=".7">
        <line x1="14" y1="10" x2="14" y2="372" />
        {ticks.map((y, i) => <line key={y} x1="14" y1={y} x2={i % 5 === 0 ? 30 : 21} y2={y} />)}
        <line x1="36" y1="366" x2="400" y2="366" />
        {hticks.map((x, i) => <line key={x} x1={x} y1="366" x2={x} y2={i % 5 === 0 ? 352 : 359} />)}
      </g>
    </svg>
  );
}

/** A deterministic QR-like mark (decorative; the real one-pager encodes the RERA site link). */
export function QrMark({ size = 40, seed = "rera" }: { size?: number; seed?: string }) {
  const N = 21;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  const cells: [number, number][] = [];
  const finder = (x: number, y: number) => x < 8 && y < 8 || x > N - 9 && y < 8 || x < 8 && y > N - 9;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (finder(x, y)) continue;
    h ^= x * 374761393 + y * 668265263; h = Math.imul(h ^ (h >>> 13), 1274126177);
    if (((h >>> 0) & 7) < 4) cells.push([x, y]);
  }
  const eye = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x + 0.5} y={y + 0.5} width="6" height="6" fill="none" stroke="var(--text)" strokeWidth="1" />
      <rect x={x + 2} y={y + 2} width="3" height="3" fill="var(--text)" />
    </g>
  );
  return (
    <svg width={size} height={size} viewBox={`-1 -1 ${N + 2} ${N + 2}`} aria-hidden="true" style={{ flex: "none", background: "var(--surface)", borderRadius: 3 }}>
      {eye(0, 0)}{eye(N - 7, 0)}{eye(0, N - 7)}
      {cells.map(([x, y]) => <rect key={`${x}.${y}`} x={x} y={y} width="1" height="1" fill="var(--text)" />)}
    </svg>
  );
}
