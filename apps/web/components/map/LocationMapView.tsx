"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Map as MlMap, Marker as MlMarker, GeoJSONSource, StyleSpecification } from "maplibre-gl";
import { MOCK_BROKER, distanceKm, projectById, unitFromSlug, unitSlug, type Poi, type Project, type Unit } from "@/lib/mock";
import { useApp, useHydrated } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { common } from "@/lib/i18n/dict/common";
import { sheets } from "@/lib/i18n/dict/sheets";
import { serviceById } from "@/lib/services";
import { useRunService } from "@/lib/useRunService";
import { sheetTitle } from "@/components/onepager/Sheet";
import { Icon, POI_COLOR, POI_PATHS, PoiIcon } from "./icons";
import styles from "./map.module.css";

const OSM = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

type PoiD = Poi & { d: number };

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch { return false; }
}
/** resolve any CSS colour (incl. var(--x)) to an rgb() string for canvas/GL use */
function resolveColor(css: string) {
  const el = document.createElement("span");
  el.style.color = css; el.style.display = "none";
  document.body.appendChild(el);
  const c = getComputedStyle(el).color;
  el.remove();
  return c || "#16171A";
}
const cssVar = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

function linesGeo(project: Project, pois: PoiD[]) {
  return {
    type: "FeatureCollection" as const,
    features: pois.map((p) => ({
      type: "Feature" as const, properties: { name: p.name },
      geometry: { type: "LineString" as const, coordinates: [[project.lng, project.lat], [p.lng, p.lat]] },
    })),
  };
}

export function LocationMapView({ slug }: { slug: string }) {
  const hydrated = useHydrated();
  const t = useT(sheets);
  const tc = useT(common);
  const theme = useApp((s) => s.theme);
  const user = useApp((s) => s.user);
  const outputs = useApp((s) => s.outputs);
  const { state, run } = useRunService();

  const unit = unitFromSlug(slug);
  const project = unit ? projectById(unit.projectId) : undefined;
  const pois: PoiD[] = useMemo(
    () => (project ? project.pois.map((p) => ({ ...p, d: distanceKm(project, p) })).sort((a, b) => a.d - b.d) : []),
    [project],
  );

  const [mode, setMode] = useState<"street" | "sat">("street");
  const [hidden, setHidden] = useState<string[]>([]);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [tileErr, setTileErr] = useState(false);
  const [ready, setReady] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(true);
  const [dlErr, setDlErr] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const markersRef = useRef<Record<string, MlMarker>>({});

  const visible = useMemo(() => pois.filter((p) => !hidden.includes(p.name)), [pois, hidden]);
  const title = unit ? sheetTitle(unit, t, tc) : "";

  const fit = useCallback(() => {
    const map = mapRef.current;
    if (!map || !project) return;
    const pts = [project, ...visible];
    const lngs = pts.map((p) => p.lng), lats = pts.map((p) => p.lat);
    const mobile = window.innerWidth < 900;
    map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], {
      padding: mobile ? { top: 60, bottom: 200, left: 40, right: 40 } : { top: 80, bottom: 70, left: 400, right: 80 },
      maxZoom: 14, duration: 600,
    });
  }, [project, visible]);

  /* create the map once per project */
  useEffect(() => {
    if (!hydrated || !project || !boxRef.current) return;
    if (!hasWebGL()) { setWebgl(false); return; }
    setWebgl(true);
    let cancelled = false;
    let map: MlMap | null = null;
    (async () => {
      const ml = await import("maplibre-gl");
      // Next/Turbopack cannot bundle MapLibre's module worker; serve it from /public (copied on postinstall).
      ml.setWorkerUrl(`${window.location.origin}/maplibre-gl-worker.mjs`);
      if (cancelled || !boxRef.current) return;
      const style: StyleSpecification = {
        version: 8,
        sources: {
          osm: { type: "raster", tiles: [OSM], tileSize: 256, maxzoom: 19, attribution: "© OpenStreetMap contributors" },
          esri: { type: "raster", tiles: [ESRI], tileSize: 256, maxzoom: 18, attribution: "Imagery © Esri, Maxar, Earthstar Geographics" },
          lines: { type: "geojson", data: linesGeo(project, pois) },
        },
        layers: [
          { id: "bg", type: "background", paint: { "background-color": resolveColor("var(--surface-sunken)") } },
          { id: "osm", type: "raster", source: "osm", paint: { "raster-saturation": -0.35, "raster-contrast": -0.05 } },
          { id: "esri", type: "raster", source: "esri", layout: { visibility: "none" } },
          { id: "lines-halo", type: "line", source: "lines", paint: { "line-color": "#ffffff", "line-width": 3.5, "line-opacity": 0.7 } },
          { id: "lines", type: "line", source: "lines", paint: { "line-color": resolveColor("var(--accent)"), "line-width": 1.6, "line-dasharray": [2, 1.6] } },
        ],
      };
      try {
        map = new ml.Map({
          container: boxRef.current, style, center: [project.lng, project.lat], zoom: 11,
          canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true },
          attributionControl: { compact: true },
        });
      } catch {
        setWebgl(false);
        return;
      }
      mapRef.current = map;
      map.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
      map.on("error", (e) => {
        const ev = e as unknown as { sourceId?: string; tile?: unknown };
        if (ev.sourceId === "osm" || ev.sourceId === "esri" || ev.tile) setTileErr(true);
      });

      // project marker
      const pm = document.createElement("div");
      pm.className = styles.pMarker;
      pm.innerHTML = `<span class="${styles.pPin}"></span><span class="${styles.pLabel}"></span>`;
      (pm.querySelector(`.${styles.pLabel}`) as HTMLElement).textContent = unit ? `${unit.kind === "plot" ? tc("unit.plot") : tc("unit.flat")} ${unit.no}` : project.name;
      markersRef.current.__project = new ml.Marker({ element: pm, anchor: "bottom" }).setLngLat([project.lng, project.lat]).addTo(map);

      // POI markers
      for (const p of pois) {
        const el = document.createElement("div");
        el.className = styles.poiMarker;
        el.style.setProperty("--c", POI_COLOR[p.kind]);
        el.title = `${p.name} · ≈ ${p.d.toFixed(1)} km`;
        el.innerHTML = `<span class="${styles.poiDot}"><svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="${POI_PATHS[p.kind]}" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="${styles.poiLabel}"></span>`;
        (el.querySelector(`.${styles.poiLabel}`) as HTMLElement).textContent = p.name;
        markersRef.current[p.name] = new ml.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(map);
      }
      map.on("load", () => { setReady(true); });
    })();
    return () => {
      cancelled = true;
      Object.values(markersRef.current).forEach((m) => m.remove());
      markersRef.current = {};
      map?.remove();
      mapRef.current = null;
      setReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, project?.id]);

  /* fit once loaded */
  useEffect(() => { if (ready) fit(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [ready]);

  /* basemap toggle */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.setLayoutProperty("osm", "visibility", mode === "street" ? "visible" : "none");
    map.setLayoutProperty("esri", "visibility", mode === "sat" ? "visible" : "none");
  }, [mode, ready]);

  /* theme -> GL colours */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.setPaintProperty("bg", "background-color", resolveColor("var(--surface-sunken)"));
    map.setPaintProperty("lines", "line-color", resolveColor("var(--accent)"));
  }, [theme, ready]);

  /* POI visibility */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !project) return;
    for (const p of pois) {
      const m = markersRef.current[p.name];
      if (m) m.getElement().style.display = hidden.includes(p.name) ? "none" : "";
    }
    if (ready) (map.getSource("lines") as GeoJSONSource | undefined)?.setData(linesGeo(project, visible));
  }, [hidden, ready, pois, project, visible]);

  if (!hydrated) return <div className={styles.wrap}><div className="skeleton" style={{ flex: 1, margin: 16 }} /></div>;
  if (!unit || !project) {
    return (
      <div className={styles.nf}>
        <div className={`panel ${styles.nfCard}`}>
          <h1 className="h3">{t("nf.title")}</h1>
          <p className="muted">{t("nf.body")}</p>
          <Link href="/app/units" className="btn btn-primary">{t("nf.cta")}</Link>
        </div>
      </div>
    );
  }

  const purchased = outputs.some((o) => o.unitId === unit.id && o.service === "map") || state.status === "done";
  const svc = serviceById("map");
  const broker = user ?? MOCK_BROKER;

  const download = () => {
    const map = mapRef.current;
    if (!map) return;
    setDlErr(false);
    try {
      map.triggerRepaint();
      const src = map.getCanvas();
      const W = src.width, H = src.height, dpr = W / src.clientWidth;
      const foot = Math.round(118 * dpr);
      const out = document.createElement("canvas");
      out.width = W; out.height = H + foot;
      const ctx = out.getContext("2d")!;
      ctx.drawImage(src, 0, 0);
      const fUI = cssVar("--font-ui") || "sans-serif", fDisp = cssVar("--font-display") || fUI, fMono = cssVar("--font-mono") || "monospace";
      const ink = resolveColor("var(--ink)"), ink3 = resolveColor("var(--ink-3)"), paper = "#ffffff", accent = resolveColor("var(--accent)");
      // POIs
      for (const p of visible) {
        const pt = map.project([p.lng, p.lat]);
        const x = pt.x * dpr, y = pt.y * dpr;
        ctx.beginPath(); ctx.arc(x, y, 11 * dpr, 0, Math.PI * 2);
        ctx.fillStyle = resolveColor(POI_COLOR[p.kind]); ctx.fill();
        ctx.lineWidth = 2 * dpr; ctx.strokeStyle = paper; ctx.stroke();
        ctx.save(); ctx.translate(x - 6.5 * dpr, y - 6.5 * dpr); ctx.scale(13 / 16 * dpr, 13 / 16 * dpr);
        ctx.strokeStyle = paper; ctx.lineWidth = 1.6; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.stroke(new Path2D(POI_PATHS[p.kind])); ctx.restore();
        const label = `${p.name} · ${p.d.toFixed(1)} km`;
        ctx.font = `500 ${12 * dpr}px ${fUI}`;
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = "rgba(255,255,255,.92)";
        ctx.beginPath(); ctx.roundRect(x + 14 * dpr, y - 10 * dpr, tw + 12 * dpr, 20 * dpr, 5 * dpr); ctx.fill();
        ctx.fillStyle = ink; ctx.textBaseline = "middle"; ctx.fillText(label, x + 20 * dpr, y);
      }
      // project
      {
        const pt = map.project([project.lng, project.lat]);
        const x = pt.x * dpr, y = pt.y * dpr;
        const label = `${unit.kind === "plot" ? tc("unit.plot") : tc("unit.flat")} ${unit.no} · ${project.name}`;
        ctx.font = `600 ${13 * dpr}px ${fUI}`;
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = ink;
        ctx.beginPath(); ctx.roundRect(x - tw / 2 - 10 * dpr, y - 44 * dpr, tw + 20 * dpr, 26 * dpr, 7 * dpr); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x - 6 * dpr, y - 18.5 * dpr); ctx.lineTo(x + 6 * dpr, y - 18.5 * dpr); ctx.lineTo(x, y - 10 * dpr); ctx.fill();
        ctx.beginPath(); ctx.arc(x, y - 4 * dpr, 5 * dpr, 0, Math.PI * 2); ctx.fillStyle = accent; ctx.fill();
        ctx.strokeStyle = paper; ctx.lineWidth = 2 * dpr; ctx.stroke();
        ctx.fillStyle = paper; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(label, x, y - 31 * dpr); ctx.textAlign = "left";
      }
      // branded footer
      ctx.fillStyle = paper; ctx.fillRect(0, H, W, foot);
      ctx.fillStyle = ink; ctx.fillRect(0, H, W, 2 * dpr);
      const P = 24 * dpr;
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = ink; ctx.font = `600 ${20 * dpr}px ${fDisp}`; ctx.fillText(title, P, H + 38 * dpr);
      ctx.fillStyle = ink3; ctx.font = `400 ${13 * dpr}px ${fUI}`;
      ctx.fillText(`${project.name} · ${project.locality}, ${project.city}`, P, H + 60 * dpr);
      ctx.font = `500 ${11 * dpr}px ${fMono}`;
      ctx.fillText(`${tc("unit.rera")} ${project.rera} · ${project.reraSite}`, P, H + 82 * dpr);
      ctx.fillStyle = resolveColor("var(--ink-4)"); ctx.font = `400 ${10 * dpr}px ${fUI}`;
      ctx.fillText(`${t("map.footer")} ${mode === "sat" ? "Imagery © Esri, Maxar, Earthstar Geographics" : "© OpenStreetMap contributors"} · ${t("sheet.prepared")}`, P, H + 104 * dpr);
      ctx.textAlign = "right";
      ctx.fillStyle = ink; ctx.font = `600 ${15 * dpr}px ${fDisp}`; ctx.fillText(broker.agency || broker.name, W - P, H + 38 * dpr);
      ctx.fillStyle = ink3; ctx.font = `400 ${13 * dpr}px ${fUI}`; ctx.fillText(`${broker.name}${broker.phone ? ` · ${broker.phone}` : ""}`, W - P, H + 60 * dpr);
      if (broker.reraAgentNo) { ctx.font = `500 ${11 * dpr}px ${fMono}`; ctx.fillText(`${t("sheet.agent")} ${broker.reraAgentNo}`, W - P, H + 82 * dpr); }
      out.toBlob((b) => {
        if (!b) { setDlErr(true); return; }
        const a = document.createElement("a");
        a.href = URL.createObjectURL(b); a.download = `maply-${unitSlug(unit.id)}-map.png`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }, "image/png");
    } catch {
      setDlErr(true);
    }
  };

  const panel = (
    <PoiPanel project={project} unit={unit} title={title} pois={pois} hidden={hidden}
      onToggle={(n) => setHidden((h) => (h.includes(n) ? h.filter((x) => x !== n) : [...h, n]))} />
  );

  return (
    <div className={styles.wrap}>
      <header className={`${styles.bar} no-print`}>
        <div className={styles.barLeft}>
          <Link href={`/app/units/${unitSlug(unit.id)}`} className="btn btn-ghost btn-sm" aria-label={t("map.back")}><Icon name="back" /> <span className={styles.hideSm}>{t("map.back")}</span></Link>
          <div className={styles.barTitle}>
            <span className="mono-label">{t("map.title")}</span>
            <b>{title}</b>
          </div>
        </div>
        <div className={styles.barRight}>
          <div className="seg" role="group" aria-label={t("map.title")}>
            <button className={mode === "street" ? "on" : ""} onClick={() => setMode("street")}>{t("map.street")}</button>
            <button className={mode === "sat" ? "on" : ""} onClick={() => setMode("sat")}>{t("map.satellite")}</button>
          </div>
          {purchased ? (
            <button className="btn btn-primary btn-sm" onClick={download} disabled={!ready}><Icon name="download" /> {t("map.download")}</button>
          ) : (
            <button className="btn btn-primary btn-sm" disabled={state.status === "running"} onClick={() => run("map", unit.id)}>
              {t("map.create")} <span className="cr">◆ {svc.credits}</span>
            </button>
          )}
        </div>
      </header>

      {(state.status !== "idle" || dlErr) && (
        <div className={styles.status} role="status" aria-live="polite">
          {state.status === "running" && <div className="log"><div className="faint">{t("map.creating")}</div>{state.log.map((l, i) => <div key={i}>› {l}</div>)}</div>}
          {state.status === "done" && <div className={styles.okNote}>{t("map.ready")}</div>}
          {state.status === "error" && <div className={styles.errNote}>{t("err.credits")} <Link href="/app/credits">{t("err.buy")} →</Link></div>}
          {dlErr && <div className={styles.errNote}>{t("map.tileErr")}</div>}
        </div>
      )}

      {webgl === false ? (
        <div className={styles.fallback}>
          <p className={styles.softNote}>{t("map.noWebgl")}</p>
          <div className={`panel ${styles.fallbackPanel}`}>{panel}</div>
        </div>
      ) : (
        <div className={styles.mapArea}>
          <div ref={boxRef} className={styles.map} />
          {!ready && <div className={styles.loading}><span className="mono-label">{t("map.loading")}</span></div>}
          {mode === "sat" && <span className={`tag ${styles.preview}`}>{t("map.preview")}</span>}
          {tileErr && <div className={styles.tileErr} role="status">{t("map.tileErr")}</div>}
          <aside className={`${styles.panel} ${sheetOpen ? styles.open : ""}`}>
            <button className={styles.handle} onClick={() => setSheetOpen((o) => !o)} aria-expanded={sheetOpen}>
              <span /> <b>{t("map.places")}</b> <small>{visible.length}/{pois.length}</small>
            </button>
            <div className={styles.panelBody}>{panel}
              <button className="btn btn-outline btn-sm btn-block" onClick={fit} disabled={!ready}><Icon name="fit" /> {t("map.fit")}</button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

function PoiPanel({ project, unit, title, pois, hidden, onToggle }: {
  project: Project; unit: Unit; title: string; pois: PoiD[]; hidden: string[]; onToggle: (name: string) => void;
}) {
  const t = useT(sheets);
  const tc = useT(common);
  return (
    <div className={styles.pp}>
      <div className={styles.ppHead}>
        <span className="mono-label">{t("map.project")}</span>
        <b className={styles.ppProject}>{project.name}</b>
        <span className={styles.ppSub}>{title} · {project.locality}, {project.city}</span>
        <span className={styles.ppRera}>{tc("unit.rera")} <b>{project.rera}</b></span>
      </div>
      <div className={styles.ppList}>
        <div className={styles.ppListHead}>
          <span className="mono-label">{t("map.places")}</span>
          <span className={styles.ppFaint}>{t("sheet.straight")}</span>
        </div>
        <ul>
          {pois.map((p) => {
            const on = !hidden.includes(p.name);
            return (
              <li key={p.name}>
                <label className={on ? undefined : styles.off}>
                  <input type="checkbox" checked={on} onChange={() => onToggle(p.name)} aria-label={`${t("map.toggle")}: ${p.name}`} />
                  <span className={styles.ppIcon} style={{ ["--c" as string]: POI_COLOR[p.kind] }}><PoiIcon kind={p.kind} size={13} /></span>
                  <span className={styles.ppName}><b>{p.name}</b><small>{t(`poi.${p.kind}`)}</small></span>
                  <span className={styles.ppKm}>{t("sheet.km", { d: p.d.toFixed(1) })}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
