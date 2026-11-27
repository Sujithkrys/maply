"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Map as MlMap, Marker as MlMarker, GeoJSONSource, StyleSpecification, MapMouseEvent } from "maplibre-gl";
import { MOCK_BROKER, projectById, unitFromSlug, unitSlug, type Poi, type Project, type Unit } from "@/lib/mock";
import { useApp, useHydrated } from "@/lib/store";
import { formatNumber, useLocale, useT } from "@/lib/i18n";
import { common } from "@/lib/i18n/dict/common";
import { sheets } from "@/lib/i18n/dict/sheets";
import { serviceById } from "@/lib/services";
import { useRunService } from "@/lib/useRunService";
import { ConfirmSpend } from "@/components/app/ConfirmSpend";
import { estimateDrive, fmtKm, ROAD_FACTOR, areaKind, type DriveEstimate } from "@/lib/drive";
import { INFRA_STATUS_COLOR, infraNear, type InfraItem, type InfraStatus } from "@/lib/infra";
import { sheetTitle } from "@/components/onepager/Sheet";
import { downloadBlob, shareImage } from "@/components/onepager/raster";
import { ComplianceStrip, ReraMissingBanner, useCompliance } from "@/components/compliance/ComplianceStrip";
import { Icon, POI_COLOR, POI_PATHS, PoiIcon } from "./icons";
import styles from "./map.module.css";

const OSM = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

type PoiD = Poi & { d: number; drive: DriveEstimate };
type InfraD = InfraItem & { d: number };
export interface ClientPlace { id: string; name: string; lat: number; lng: number }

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

function linesGeo(project: Project, pts: { name: string; lat: number; lng: number }[]) {
  return {
    type: "FeatureCollection" as const,
    features: pts.map((p) => ({
      type: "Feature" as const, properties: { name: p.name },
      geometry: { type: "LineString" as const, coordinates: [[project.lng, project.lat], [p.lng, p.lat]] },
    })),
  };
}
function infraGeo(items: InfraItem[]) {
  return {
    type: "FeatureCollection" as const,
    features: items.map((i) => ({
      type: "Feature" as const, properties: { id: i.id, status: i.status },
      geometry: i.coords.length > 1
        ? { type: "LineString" as const, coordinates: i.coords }
        : { type: "Point" as const, coordinates: i.coords[0] },
    })),
  };
}
const STATUS_ORDER: InfraStatus[] = ["operational", "construction", "proposed"];
const CLIENT_COLOR = "var(--credit)";

export function LocationMapView({ slug }: { slug: string }) {
  const hydrated = useHydrated();
  const t = useT(sheets);
  const tc = useT(common);
  const locale = useLocale();
  const theme = useApp((s) => s.theme);
  const user = useApp((s) => s.user);
  const branding = useApp((s) => s.branding);
  const outputs = useApp((s) => s.outputs);
  const { state, run } = useRunService();
  const [confirm, setConfirm] = useState(false);

  const unit = unitFromSlug(slug);
  const project = unit ? projectById(unit.projectId) : undefined;
  const compliance = useCompliance(project);
  const pois: PoiD[] = useMemo(
    () => (project ? project.pois.map((p) => { const drive = estimateDrive(project, p); return { ...p, d: drive.straightKm, drive }; }).sort((a, b) => a.d - b.d) : []),
    [project],
  );
  const infra: InfraD[] = useMemo(() => (project ? infraNear(project, 45) : []), [project]);

  const [mode, setMode] = useState<"street" | "sat">("street");
  const [hidden, setHidden] = useState<string[]>([]);
  const [showInfra, setShowInfra] = useState(true);
  const [places, setPlaces] = useState<ClientPlace[]>([]);
  const [draft, setDraft] = useState("");
  const [picking, setPicking] = useState<string | null>(null);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [tileErr, setTileErr] = useState(false);
  const [ready, setReady] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(true);
  const [dlErr, setDlErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const mlRef = useRef<typeof import("maplibre-gl") | null>(null);
  const markersRef = useRef<Record<string, MlMarker>>({});
  const pickRef = useRef<string | null>(null);
  pickRef.current = picking;

  const visible = useMemo(() => pois.filter((p) => !hidden.includes(p.name)), [pois, hidden]);
  const title = unit ? sheetTitle(unit, t, tc) : "";

  const fit = useCallback(() => {
    const map = mapRef.current;
    if (!map || !project) return;
    const pts = [project, ...visible, ...places];
    const lngs = pts.map((p) => p.lng), lats = pts.map((p) => p.lat);
    const mobile = window.innerWidth < 900;
    map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], {
      padding: mobile ? { top: 60, bottom: 220, left: 40, right: 40 } : { top: 80, bottom: 70, left: 400, right: 80 },
      maxZoom: 14, duration: 600,
    });
  }, [project, visible, places]);

  /* create the map once per project */
  useEffect(() => {
    if (!hydrated || !project || !boxRef.current) return;
    if (!hasWebGL()) { setWebgl(false); return; }
    setWebgl(true);
    let cancelled = false;
    let map: MlMap | null = null;
    (async () => {
      const ml = await import("maplibre-gl");
      mlRef.current = ml;
      // Next/Turbopack cannot bundle MapLibre's module worker; serve it from /public (copied on postinstall).
      ml.setWorkerUrl(`${window.location.origin}/maplibre-gl-worker.mjs`);
      if (cancelled || !boxRef.current) return;
      const op = resolveColor(INFRA_STATUS_COLOR.operational), uc = resolveColor(INFRA_STATUS_COLOR.construction), pr = resolveColor(INFRA_STATUS_COLOR.proposed);
      const style: StyleSpecification = {
        version: 8,
        sources: {
          osm: { type: "raster", tiles: [OSM], tileSize: 256, maxzoom: 19, attribution: "© OpenStreetMap contributors" },
          esri: { type: "raster", tiles: [ESRI], tileSize: 256, maxzoom: 18, attribution: "Imagery © Esri, Maxar, Earthstar Geographics" },
          lines: { type: "geojson", data: linesGeo(project, pois) },
          infra: { type: "geojson", data: infraGeo(infra) },
        },
        layers: [
          { id: "bg", type: "background", paint: { "background-color": resolveColor("var(--surface-sunken)") } },
          { id: "osm", type: "raster", source: "osm", paint: { "raster-saturation": -0.35, "raster-contrast": -0.05 } },
          { id: "esri", type: "raster", source: "esri", layout: { visibility: "none" } },
          { id: "infra-halo", type: "line", source: "infra", filter: ["==", ["geometry-type"], "LineString"], paint: { "line-color": "#ffffff", "line-width": 6, "line-opacity": 0.6 } },
          { id: "infra-op", type: "line", source: "infra", filter: ["all", ["==", ["geometry-type"], "LineString"], ["==", ["get", "status"], "operational"]], paint: { "line-color": op, "line-width": 3.2 } },
          { id: "infra-uc", type: "line", source: "infra", filter: ["all", ["==", ["geometry-type"], "LineString"], ["==", ["get", "status"], "construction"]], paint: { "line-color": uc, "line-width": 3.2, "line-dasharray": [2.4, 1.4] } },
          { id: "infra-pr", type: "line", source: "infra", filter: ["all", ["==", ["geometry-type"], "LineString"], ["==", ["get", "status"], "proposed"]], paint: { "line-color": pr, "line-width": 2.6, "line-dasharray": [0.6, 1.6] } },
          { id: "infra-pt", type: "circle", source: "infra", filter: ["==", ["geometry-type"], "Point"], paint: {
            "circle-radius": 7, "circle-stroke-width": 2.5, "circle-stroke-color": "#ffffff",
            "circle-color": ["match", ["get", "status"], "operational", op, "construction", uc, pr],
          } },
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
      map.on("click", (e: MapMouseEvent) => {
        const name = pickRef.current;
        if (!name) return;
        setPlaces((ps) => [...ps, { id: Math.random().toString(36).slice(2, 8), name, lat: e.lngLat.lat, lng: e.lngLat.lng }]);
        setPicking(null);
        setDraft("");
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
        el.title = `${p.name} · ${fmtKm(p.drive.roadKm)} km · ${p.drive.offPeakMin} min`;
        el.innerHTML = `<span class="${styles.poiDot}"><svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="${POI_PATHS[p.kind]}" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="${styles.poiLabel}"></span>`;
        (el.querySelector(`.${styles.poiLabel}`) as HTMLElement).textContent = `${p.name} · ${p.drive.offPeakMin} min`;
        markersRef.current[p.name] = new ml.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(map);
      }
      // infrastructure labels
      for (const i of infra) {
        const el = document.createElement("div");
        el.className = styles.infraMarker;
        el.style.setProperty("--c", INFRA_STATUS_COLOR[i.status]);
        el.textContent = i.name;
        markersRef.current[`infra:${i.id}`] = new ml.Marker({ element: el, anchor: i.coords.length > 1 ? "center" : "left", offset: i.coords.length > 1 ? [0, -14] : [12, 0] }).setLngLat(i.labelAt).addTo(map);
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

  /* infra layer toggle */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    for (const id of ["infra-halo", "infra-op", "infra-uc", "infra-pr", "infra-pt"]) map.setLayoutProperty(id, "visibility", showInfra ? "visible" : "none");
    for (const i of infra) { const m = markersRef.current[`infra:${i.id}`]; if (m) m.getElement().style.display = showInfra ? "" : "none"; }
  }, [showInfra, ready, infra]);

  /* POI visibility + client places (markers and lines) */
  useEffect(() => {
    const map = mapRef.current, ml = mlRef.current;
    if (!map || !project) return;
    for (const p of pois) {
      const m = markersRef.current[p.name];
      if (m) m.getElement().style.display = hidden.includes(p.name) ? "none" : "";
    }
    if (ml) {
      for (const k of Object.keys(markersRef.current)) {
        if (k.startsWith("client:") && !places.some((c) => `client:${c.id}` === k)) { markersRef.current[k].remove(); delete markersRef.current[k]; }
      }
      for (const c of places) {
        if (markersRef.current[`client:${c.id}`]) continue;
        const el = document.createElement("div");
        el.className = styles.clientMarker;
        el.innerHTML = `<span class="${styles.clientDot}"></span><span class="${styles.poiLabel}"></span>`;
        (el.querySelector(`.${styles.poiLabel}`) as HTMLElement).textContent = c.name;
        markersRef.current[`client:${c.id}`] = new ml.Marker({ element: el }).setLngLat([c.lng, c.lat]).addTo(map);
      }
    }
    if (ready) (map.getSource("lines") as GeoJSONSource | undefined)?.setData(linesGeo(project, [...visible, ...places]));
  }, [hidden, ready, pois, project, visible, places]);

  /* crosshair while picking */
  useEffect(() => {
    const c = mapRef.current?.getCanvas();
    if (c) c.style.cursor = picking ? "crosshair" : "";
  }, [picking]);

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
  const canExport = purchased && compliance.ok;
  const svc = serviceById("map");
  const broker = { ...(user ?? MOCK_BROKER), phone: branding.whatsapp || user?.phone || MOCK_BROKER.phone };
  const fileName = `maply-${unitSlug(unit.id)}-map.png`;

  /** compose the branded PNG from the GL canvas + drawn markers + footer */
  const renderPng = (): Promise<Blob> => new Promise((resolve, reject) => {
    const map = mapRef.current;
    if (!map) { reject(new Error("no map")); return; }
    try {
      map.triggerRepaint();
      const src = map.getCanvas();
      const W = src.width, H = src.height, dpr = W / src.clientWidth;
      const foot = Math.round(150 * dpr);
      const out = document.createElement("canvas");
      out.width = W; out.height = H + foot;
      const ctx = out.getContext("2d")!;
      ctx.drawImage(src, 0, 0);
      const fUI = cssVar("--font-ui") || "sans-serif", fDisp = cssVar("--font-display") || fUI, fMono = cssVar("--font-mono") || "monospace";
      const ink = resolveColor("var(--ink)"), ink3 = resolveColor("var(--ink-3)"), paper = "#ffffff", accent = resolveColor("var(--accent)");
      const pill = (x: number, y: number, label: string, weight = 500) => {
        ctx.font = `${weight} ${12 * dpr}px ${fUI}`;
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = "rgba(255,255,255,.92)";
        ctx.beginPath(); ctx.roundRect(x + 14 * dpr, y - 10 * dpr, tw + 12 * dpr, 20 * dpr, 5 * dpr); ctx.fill();
        ctx.fillStyle = ink; ctx.textBaseline = "middle"; ctx.fillText(label, x + 20 * dpr, y);
      };
      if (showInfra) {
        for (const i of infra) {
          const pt = map.project(i.labelAt);
          pill(pt.x * dpr - 14 * dpr, pt.y * dpr - (i.coords.length > 1 ? 14 * dpr : 0), `${i.name} · ${t(`infra.${i.status}`)}`, 600);
        }
      }
      for (const p of visible) {
        const pt = map.project([p.lng, p.lat]);
        const x = pt.x * dpr, y = pt.y * dpr;
        ctx.beginPath(); ctx.arc(x, y, 11 * dpr, 0, Math.PI * 2);
        ctx.fillStyle = resolveColor(POI_COLOR[p.kind]); ctx.fill();
        ctx.lineWidth = 2 * dpr; ctx.strokeStyle = paper; ctx.stroke();
        ctx.save(); ctx.translate(x - 6.5 * dpr, y - 6.5 * dpr); ctx.scale(13 / 16 * dpr, 13 / 16 * dpr);
        ctx.strokeStyle = paper; ctx.lineWidth = 1.6; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.stroke(new Path2D(POI_PATHS[p.kind])); ctx.restore();
        pill(x, y, `${p.name} · ${t("map.drive", { km: fmtKm(p.drive.roadKm), min: p.drive.offPeakMin })}`);
      }
      for (const c of places) {
        const pt = map.project([c.lng, c.lat]);
        const x = pt.x * dpr, y = pt.y * dpr, d = estimateDrive(project, c);
        ctx.beginPath(); ctx.arc(x, y, 9 * dpr, 0, Math.PI * 2); ctx.fillStyle = resolveColor(CLIENT_COLOR); ctx.fill();
        ctx.lineWidth = 2.5 * dpr; ctx.strokeStyle = paper; ctx.stroke();
        pill(x, y, `${c.name} · ${t("map.drive", { km: fmtKm(d.roadKm), min: d.offPeakMin })}`, 600);
      }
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
      // branded footer with the compliance lines
      ctx.fillStyle = paper; ctx.fillRect(0, H, W, foot);
      ctx.fillStyle = ink; ctx.fillRect(0, H, W, 2 * dpr);
      const P = 24 * dpr;
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = ink; ctx.font = `600 ${20 * dpr}px ${fDisp}`; ctx.fillText(title, P, H + 36 * dpr);
      ctx.fillStyle = ink3; ctx.font = `400 ${13 * dpr}px ${fUI}`;
      ctx.fillText(`${project.name} · ${project.locality}, ${project.city}`, P, H + 58 * dpr);
      ctx.fillStyle = ink; ctx.font = `600 ${13 * dpr}px ${fMono}`;
      ctx.fillText(`${tc("unit.rera")} ${project.rera} · ${project.reraSite}`, P, H + 80 * dpr);
      ctx.fillStyle = ink3; ctx.font = `400 ${11 * dpr}px ${fUI}`;
      ctx.fillText(t("fam.l.approval", { approval: project.approval }), P, H + 100 * dpr, W - 2 * P);
      ctx.fillStyle = resolveColor("var(--ink-4)"); ctx.font = `400 ${10 * dpr}px ${fUI}`;
      ctx.fillText(`${t("map.driveNote", { f: ROAD_FACTOR[areaKind(project)] })} ${showInfra ? t("infra.note") : ""}`, P, H + 120 * dpr, W - 2 * P);
      ctx.fillText(`${mode === "sat" ? "Imagery © Esri, Maxar, Earthstar Geographics" : "© OpenStreetMap contributors"} · ${t("sheet.prepared")}`, P, H + 138 * dpr, W - 2 * P);
      ctx.textAlign = "right";
      ctx.fillStyle = ink; ctx.font = `600 ${15 * dpr}px ${fDisp}`; ctx.fillText(broker.agency || broker.name, W - P, H + 36 * dpr);
      ctx.fillStyle = ink3; ctx.font = `400 ${13 * dpr}px ${fUI}`; ctx.fillText(`${broker.name}${broker.phone ? ` · ${broker.phone}` : ""}`, W - P, H + 58 * dpr);
      ctx.fillStyle = ink; ctx.font = `600 ${13 * dpr}px ${fMono}`; ctx.fillText(`${t("sheet.agent")} ${broker.reraAgentNo || "—"}`, W - P, H + 80 * dpr);
      out.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/png");
    } catch (e) { reject(e); }
  });

  const download = async () => {
    if (!canExport) return;
    setDlErr(false);
    try { downloadBlob(await renderPng(), fileName); } catch { setDlErr(true); }
  };
  const share = async () => {
    if (!canExport) return;
    setDlErr(false); setBusy(true);
    try {
      const text = t("map.waText", { title, project: project.name, locality: project.locality, rera: project.rera, name: broker.name, phone: broker.phone ?? "" });
      await shareImage(await renderPng(), fileName, text);
    } catch { setDlErr(true); }
    setBusy(false);
  };

  const panel = (
    <PoiPanel project={project} title={title} pois={pois} hidden={hidden} infra={infra} showInfra={showInfra}
      onToggle={(n) => setHidden((h) => (h.includes(n) ? h.filter((x) => x !== n) : [...h, n]))}
      onInfra={setShowInfra}
      client={{
        places, draft, picking, canPick: webgl === true && ready,
        setDraft, startPick: () => { if (draft.trim()) { setPicking(draft.trim()); if (window.innerWidth < 900) setSheetOpen(false); } },
        cancelPick: () => setPicking(null), remove: (id) => setPlaces((ps) => ps.filter((p) => p.id !== id)),
      }}
      fmt={(n) => formatNumber(n, locale)} unit={unit} />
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
            <div className={styles.actions}>
              <button className={`btn btn-sm ${styles.waBtn}`} onClick={share} disabled={!ready || !canExport || busy}><Icon name="whatsapp" /> {t("map.share")}</button>
              <button className="btn btn-outline btn-sm" onClick={download} disabled={!ready || !canExport} aria-label={t("map.download")}><Icon name="download" /> <span className={styles.hideSm}>{t("map.download")}</span></button>
            </div>
          ) : (
            <button className="btn btn-primary btn-sm" disabled={state.status === "running"} onClick={() => setConfirm(true)}>
              {t("map.create")} <span className="cr">◆ {svc.credits} ≈ ₹{svc.credits}</span>
            </button>
          )}
        </div>
      </header>

      {(state.status !== "idle" || dlErr || !compliance.ok) && (
        <div className={styles.status} role="status" aria-live="polite">
          {!compliance.ok && <ReraMissingBanner compact />}
          {state.status === "running" && <div className="log"><div className="faint">{t("map.creating")}</div>{state.log.map((l, i) => <div key={i}>› {l}</div>)}</div>}
          {state.status === "done" && <div className={styles.okNote}>{t("map.ready")}</div>}
          {state.status === "error" && <div className={styles.errNote}>{t("err.credits")} <Link href="/app/credits">{t("err.buy")} →</Link></div>}
          {dlErr && <div className={styles.errNote}>{t("map.tileErr")}</div>}
        </div>
      )}

      {confirm && (
        <ConfirmSpend title={tc("service.map")} detail={tc("service.map.desc")} amount={svc.credits}
          onCancel={() => setConfirm(false)} onConfirm={() => { setConfirm(false); run("map", unit.id); }} />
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
          {mode === "sat" && !picking && <span className={`tag ${styles.preview}`}>{t("map.preview")}</span>}
          {picking && (
            <div className={styles.pickBar} role="status">
              <Icon name="pin" /> <span>{t("map.clientPick", { name: picking })}</span>
              <button className="btn btn-ghost btn-sm" onClick={() => setPicking(null)}>{t("map.cancel")}</button>
            </div>
          )}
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

interface ClientCtl {
  places: ClientPlace[]; draft: string; picking: string | null; canPick: boolean;
  setDraft: (s: string) => void; startPick: () => void; cancelPick: () => void; remove: (id: string) => void;
}

function PoiPanel({ project, unit, title, pois, hidden, onToggle, infra, showInfra, onInfra, client, fmt }: {
  project: Project; unit: Unit; title: string; pois: PoiD[]; hidden: string[]; onToggle: (name: string) => void;
  infra: InfraD[]; showInfra: boolean; onInfra: (v: boolean) => void; client: ClientCtl; fmt: (n: number) => string;
}) {
  const t = useT(sheets);
  const tc = useT(common);
  const locale = useLocale();
  const area = areaKind(project);
  const asOf = (iso: string) => new Date(iso).toLocaleDateString(["en", "hi", "te"].includes(locale) ? `${locale}-IN` : locale, { month: "short", year: "numeric" });
  return (
    <div className={styles.pp}>
      <div className={styles.ppHead}>
        <span className="mono-label">{t("map.project")}</span>
        <b className={styles.ppProject}>{project.name}</b>
        <span className={styles.ppSub}>{title} · {project.locality}, {project.city}</span>
        <span className={styles.ppRera}>{tc("unit.rera")} <b>{project.rera || "—"}</b></span>
      </div>

      <div className={styles.ppList}>
        <div className={styles.ppListHead}>
          <span className="mono-label">{t("map.places")}</span>
          <span className={styles.ppFaint}>{t("sheet.drive")}</span>
        </div>
        <ul>
          {pois.map((p) => {
            const on = !hidden.includes(p.name);
            return (
              <li key={p.name}>
                <label className={on ? undefined : styles.off}>
                  <input type="checkbox" checked={on} onChange={() => onToggle(p.name)} aria-label={`${t("map.toggle")}: ${p.name}`} />
                  <span className={styles.ppIcon} style={{ ["--c" as string]: POI_COLOR[p.kind] }}><PoiIcon kind={p.kind} size={13} /></span>
                  <span className={styles.ppName}><b>{p.name}</b><small>{t(`poi.${p.kind}`)} · {t("map.straightSm", { d: fmtKm(p.d) })}</small></span>
                  <span className={styles.ppDrive}>
                    <b>{t("map.drive", { km: fmtKm(p.drive.roadKm), min: p.drive.offPeakMin })}</b>
                    <small>{t("map.peak", { min: p.drive.peakMin })}</small>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </div>

      <div className={styles.ppList}>
        <div className={styles.ppListHead}><span className="mono-label">{t("map.client")}</span></div>
        {client.places.length === 0 && <p className={styles.ppFaint}>{t("map.clientEmpty")}</p>}
        <ul>
          {client.places.map((c) => {
            const d = estimateDrive(project, c, area);
            return (
              <li key={c.id} className={styles.clientRow}>
                <span className={styles.ppIcon} style={{ ["--c" as string]: CLIENT_COLOR }}><Icon name="pin" size={13} /></span>
                <span className={styles.ppName}><b>{c.name}</b><small>{t("map.straightSm", { d: fmtKm(d.straightKm) })}</small></span>
                <span className={styles.ppDrive}>
                  <b>{t("map.drive", { km: fmtKm(d.roadKm), min: d.offPeakMin })}</b>
                  <small>{t("map.peak", { min: d.peakMin })}</small>
                </span>
                <button className={`btn btn-ghost btn-sm ${styles.rm}`} onClick={() => client.remove(c.id)} aria-label={`${t("map.remove")}: ${c.name}`}>×</button>
              </li>
            );
          })}
        </ul>
        <form className={styles.addPlace} onSubmit={(e) => { e.preventDefault(); client.startPick(); }}>
          <label className="sr-only" htmlFor="client-place">{t("map.clientAdd")}</label>
          <input id="client-place" className="input" value={client.draft} maxLength={40} placeholder={t("map.clientName")}
            onChange={(e) => client.setDraft(e.target.value)} disabled={!client.canPick || !!client.picking} />
          {client.picking
            ? <button type="button" className="btn btn-outline btn-sm" onClick={client.cancelPick}>{t("map.cancel")}</button>
            : <button type="submit" className="btn btn-outline btn-sm" disabled={!client.canPick || !client.draft.trim()}><Icon name="pin" /> {t("map.clientPickBtn")}</button>}
        </form>
        {!client.canPick && <p className={styles.ppFaint}>{t("map.clientNoMap")}</p>}
      </div>

      <div className={styles.ppList}>
        <div className={styles.ppListHead}>
          <span className="mono-label">{t("map.infra")}</span>
          <label className={styles.switch}>
            <input type="checkbox" checked={showInfra} onChange={(e) => onInfra(e.target.checked)} />
            <span>{t("map.infraLayer")}</span>
          </label>
        </div>
        <ul className={showInfra ? undefined : styles.off}>
          {infra.map((i) => (
            <li key={i.id} className={styles.infraRow}>
              <span className={styles.infraKey} data-status={i.status} style={{ ["--c" as string]: INFRA_STATUS_COLOR[i.status] }} aria-hidden="true" />
              <span className={styles.ppName}>
                <b>{i.name}</b>
                <small>{t(`infra.${i.kind}`)} · {t("infra.away", { d: fmtKm(i.d) })} · {t("infra.src", { src: i.source, date: asOf(i.asOf) })}</small>
              </span>
              <span className={styles.chip} data-status={i.status}>{t(`infra.${i.status}`)}</span>
            </li>
          ))}
        </ul>
        <div className={styles.legendRow}>
          {STATUS_ORDER.map((s) => <span key={s}><i className={styles.infraKey} data-status={s} style={{ ["--c" as string]: INFRA_STATUS_COLOR[s] }} />{t(`infra.${s}`)}</span>)}
        </div>
        <p className={styles.ppFaint}>{t("infra.note")}</p>
      </div>

      <p className={styles.ppFaint}>{t("map.driveNote", { f: fmt(ROAD_FACTOR[area]) })}</p>
      <ComplianceStrip project={project} unit={unit} compact indicative={false} />
    </div>
  );
}
