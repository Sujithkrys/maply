/**
 * All client-facing studio exports go through here (Render HD stills, quick PNG, camera-path video),
 * so every image and video carries the same compliance footer / end card.
 */
import type { CanvasApi, PathKind } from "./SceneCanvas";

export interface ExportMeta {
  title: string;            // "Sunrise Meadows · Plot 42"
  place: string;            // "Shadnagar, Hyderabad"
  reraLine: string;         // "Project RERA P024… · rera.telangana.gov.in"
  approvalLine: string;     // "Approval: HMDA LP … (declared by developer)"
  agentLine: string;        // "Ravi Kumar · Agent RERA A0…"
  brokerName: string;
  brokerPhone: string;
  agency: string;
  logoText: string;
  brandColor: string;
  aiLabel: string;
  indicativeLabel?: string;
  endTitle: string;         // "Call / WhatsApp"
}

const FONT_D = "Sora, 'Noto Sans Telugu', 'Noto Sans Devanagari', sans-serif";
const FONT_U = "'DM Sans', 'Noto Sans Telugu', 'Noto Sans Devanagari', sans-serif";
const FONT_M = "'JetBrains Mono', monospace";

function wrap(c: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (c.measureText(next).width > maxW && cur) { lines.push(cur); cur = w; } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawLines(c: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, max = 3) {
  const lines = wrap(c, text, maxW).slice(0, max);
  lines.forEach((l, i) => c.fillText(l, x, y + i * lh));
  return y + lines.length * lh;
}

/* ---------------- PNG ---------------- */
function smallLinesOf(m: ExportMeta, width: number) {
  const s = width / 1200;
  const pad = 28 * s;
  const probe = document.createElement("canvas").getContext("2d")!;
  probe.font = `400 ${12.5 * s}px ${FONT_U}`;
  const small = [m.approvalLine, m.aiLabel, m.indicativeLabel].filter(Boolean) as string[];
  return { small, n: small.reduce((n, t) => n + Math.min(2, wrap(probe, t, width - pad * 2).length), 0) };
}

/** height (px) of the compliance footer composePng adds under an image of this width */
export function footerHeight(width: number, m: ExportMeta) {
  const s = width / 1200, pad = 28 * s;
  return Math.round(pad * 1.2 + 26 * s + 22 * s * 2 + smallLinesOf(m, width).n * 18 * s + pad * 0.6);
}

/** 3D image + compliance footer (title, RERA line, agent, approval, AI / indicative labels). */
export function composePng(src: HTMLCanvasElement, m: ExportMeta): HTMLCanvasElement {
  const s = src.width / 1200;
  const pad = 28 * s;
  const maxW = src.width - pad * 2;
  const { small } = smallLinesOf(m, src.width);
  const foot = footerHeight(src.width, m);
  const out = document.createElement("canvas");
  out.width = src.width; out.height = src.height + foot;
  const c = out.getContext("2d")!;
  c.drawImage(src, 0, 0);
  c.fillStyle = "#110F0E";
  c.fillRect(0, src.height, out.width, foot);
  c.fillStyle = m.brandColor;
  c.fillRect(0, src.height, out.width, 4 * s);
  let y = src.height + pad + 18 * s;
  c.fillStyle = "#F3F0EC";
  c.font = `600 ${22 * s}px ${FONT_D}`;
  c.fillText(m.title, pad, y);
  c.textAlign = "right";
  c.font = `600 ${18 * s}px ${FONT_D}`;
  c.fillText(m.logoText || "maply", out.width - pad, y);
  c.textAlign = "left";
  y += 26 * s;
  c.font = `400 ${13.5 * s}px ${FONT_M}`;
  c.fillStyle = "rgba(255,255,255,.72)";
  c.fillText(m.reraLine, pad, y);
  y += 22 * s;
  c.font = `400 ${13.5 * s}px ${FONT_U}`;
  c.fillText(`${m.agentLine} · ${m.brokerPhone} · ${m.place}`, pad, y);
  y += 22 * s;
  c.font = `400 ${12.5 * s}px ${FONT_U}`;
  c.fillStyle = "rgba(255,255,255,.55)";
  for (const t of small) y = drawLines(c, t, pad, y, maxW, 18 * s, 2);
  return out;
}

/* ---------------- Render HD formats ---------------- */
export type StillFormat = "card" | "story" | "landscape";
/** final PNG size (incl. footer) and the WhatsApp-size variant */
export const STILL_SIZE: Record<StillFormat, { w: number; h: number; wa: number }> = {
  card: { w: 2160, h: 2700, wa: 1080 },
  story: { w: 2160, h: 3840, wa: 1080 },
  landscape: { w: 3000, h: 2000, wa: 1600 },
};
/** size of the 3D render so that render + footer is exactly the format (scaled for weaker devices) */
export function stillRenderSize(f: StillFormat, m: ExportMeta, scale = 1) {
  const W = Math.round(STILL_SIZE[f].w * scale), H = Math.round(STILL_SIZE[f].h * scale);
  return { width: W, height: H - footerHeight(W, m) };
}

/** high-quality downscale (halving steps) */
export function downscale(src: HTMLCanvasElement, width: number): HTMLCanvasElement {
  let cur = src;
  while (cur.width / 2 >= width) {
    const n = document.createElement("canvas");
    n.width = Math.round(cur.width / 2); n.height = Math.round(cur.height / 2);
    const c = n.getContext("2d")!;
    c.imageSmoothingQuality = "high";
    c.drawImage(cur, 0, 0, n.width, n.height);
    cur = n;
  }
  if (cur.width === width) return cur;
  const out = document.createElement("canvas");
  out.width = width; out.height = Math.round((cur.height * width) / cur.width);
  const c = out.getContext("2d")!;
  c.imageSmoothingQuality = "high";
  c.drawImage(cur, 0, 0, out.width, out.height);
  return out;
}

const toBlob = (c: HTMLCanvasElement, type: string, q?: number) => new Promise<Blob | null>((res) => c.toBlob(res, type, q));

/** JPEG under `maxBytes` (WhatsApp-friendly), lowering quality step by step */
export async function jpegUnder(src: HTMLCanvasElement, width: number, maxBytes = 400 * 1024): Promise<Blob | null> {
  const c = downscale(src, width);
  let best: Blob | null = null;
  for (const q of [0.9, 0.85, 0.8, 0.74, 0.68, 0.6, 0.52]) {
    best = await toBlob(c, "image/jpeg", q);
    if (best && best.size <= maxBytes) return best;
  }
  return best;
}
export const pngBlob = (c: HTMLCanvasElement) => toBlob(c, "image/png");

export function downloadUrl(url: string, name: string) {
  const a = document.createElement("a");
  a.download = name; a.href = url; a.click();
}

/* ---------------- video ---------------- */
export type VideoAspect = "9:16" | "1:1";
export const VIDEO_SIZE: Record<VideoAspect, [number, number]> = { "9:16": [720, 1280], "1:1": [960, 960] };
export const VIDEO_MOVE_SEC = 11.5, VIDEO_TOTAL_SEC = 14;

export function pickVideoMime(): { mime: string; ext: "webm" | "mp4" } | null {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") return null;
  if (typeof HTMLCanvasElement.prototype.captureStream !== "function") return null;
  for (const mime of ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4;codecs=avc1", "video/mp4"]) {
    if (MediaRecorder.isTypeSupported(mime)) return { mime, ext: mime.startsWith("video/mp4") ? "mp4" : "webm" };
  }
  return null;
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
}

function drawFrame(c: CanvasRenderingContext2D, src: HTMLCanvasElement, W: number, H: number, m: ExportMeta, t: number) {
  // cover-fit the 3D frame
  const k = Math.max(W / src.width, H / src.height);
  const sw = src.width * k, sh = src.height * k;
  c.drawImage(src, (W - sw) / 2, (H - sh) / 2, sw, sh);
  const s = W / 720;
  // brand chip top-left
  c.font = `600 ${20 * s}px ${FONT_U}`;
  const chipW = Math.min(W - 48 * s, c.measureText(m.brokerName).width + 76 * s);
  c.fillStyle = "rgba(17,15,14,.72)";
  roundRect(c, 24 * s, 24 * s, chipW, 52 * s, 26 * s);
  c.fillStyle = m.brandColor;
  c.beginPath(); c.arc(50 * s, 50 * s, 18 * s, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#FFFFFF";
  c.textAlign = "center";
  c.font = `700 ${14 * s}px ${FONT_D}`;
  c.fillText((m.logoText || "M").slice(0, 3), 50 * s, 55 * s);
  c.textAlign = "left";
  c.font = `600 ${18 * s}px ${FONT_U}`;
  c.fillText(m.brokerName, 78 * s, 56 * s, chipW - 66 * s);
  // bottom caption
  const g = c.createLinearGradient(0, H - 190 * s, 0, H);
  g.addColorStop(0, "rgba(17,15,14,0)"); g.addColorStop(1, "rgba(17,15,14,.78)");
  c.fillStyle = g; c.fillRect(0, H - 190 * s, W, 190 * s);
  c.fillStyle = "#FFFFFF";
  c.font = `600 ${26 * s}px ${FONT_D}`;
  c.fillText(m.title, 28 * s, H - 78 * s, W - 56 * s);
  c.font = `400 ${15 * s}px ${FONT_U}`;
  c.fillStyle = "rgba(255,255,255,.78)";
  drawLines(c, m.aiLabel, 28 * s, H - 48 * s, W - 56 * s, 19 * s, 2);

  // end card
  const cardFrom = VIDEO_MOVE_SEC / VIDEO_TOTAL_SEC;
  if (t > cardFrom) {
    const a = Math.min(1, (t - cardFrom) / 0.06);
    c.globalAlpha = a;
    c.fillStyle = "#110F0E"; c.fillRect(0, 0, W, H);
    c.fillStyle = m.brandColor; c.fillRect(0, 0, W, 8 * s);
    const cx = W / 2;
    let y = H * 0.24;
    c.beginPath(); c.arc(cx, y, 52 * s, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#FFFFFF"; c.textAlign = "center";
    c.font = `700 ${34 * s}px ${FONT_D}`;
    c.fillText((m.logoText || "M").slice(0, 3), cx, y + 12 * s);
    y += 110 * s;
    c.font = `600 ${38 * s}px ${FONT_D}`;
    c.fillText(m.brokerName, cx, y, W - 60 * s);
    y += 40 * s;
    c.font = `400 ${20 * s}px ${FONT_U}`; c.fillStyle = "rgba(255,255,255,.7)";
    if (m.agency) { c.fillText(m.agency, cx, y, W - 60 * s); y += 34 * s; }
    c.fillStyle = "#FFFFFF"; c.font = `600 ${30 * s}px ${FONT_M}`;
    c.fillText(m.brokerPhone, cx, y + 16 * s, W - 60 * s);
    y += 64 * s;
    c.font = `500 ${16 * s}px ${FONT_U}`; c.fillStyle = m.brandColor;
    c.fillText(m.endTitle, cx, y, W - 60 * s);
    y += 54 * s;
    c.fillStyle = "rgba(255,255,255,.82)"; c.font = `500 ${19 * s}px ${FONT_U}`;
    y = drawLines(c, m.title, cx, y, W - 80 * s, 26 * s, 2) + 8 * s;
    c.font = `400 ${15 * s}px ${FONT_M}`; c.fillStyle = "rgba(255,255,255,.7)";
    y = drawLines(c, m.reraLine, cx, y, W - 80 * s, 22 * s, 2);
    c.font = `400 ${15 * s}px ${FONT_U}`;
    y = drawLines(c, m.agentLine, cx, y, W - 80 * s, 22 * s, 2);
    c.fillStyle = "rgba(255,255,255,.55)"; c.font = `400 ${13.5 * s}px ${FONT_U}`;
    y = drawLines(c, m.approvalLine, cx, y + 8 * s, W - 80 * s, 19 * s, 2);
    drawLines(c, m.aiLabel, cx, H - 90 * s, W - 80 * s, 19 * s, 3);
    c.textAlign = "left";
    c.globalAlpha = 1;
  }
}

export interface VideoJob { cancel: () => void }
export interface VideoResult { blob: Blob; ext: string; url: string }

/** Drive the canvas along a camera path and record it with MediaRecorder. */
export function recordSceneVideo(api: CanvasApi, o: {
  kind: PathKind; aspect: VideoAspect; meta: ExportMeta;
  preview?: (c: HTMLCanvasElement) => void;
  onProgress: (t: number) => void;
  onDone: (r: VideoResult | null) => void;
}): VideoJob | null {
  const fmt = pickVideoMime();
  if (!fmt) return null;
  const [W, H] = VIDEO_SIZE[o.aspect];
  const out = document.createElement("canvas");
  out.width = W; out.height = H;
  const c = out.getContext("2d")!;
  c.fillStyle = "#110F0E"; c.fillRect(0, 0, W, H);
  o.preview?.(out);
  const stream = out.captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: fmt.mime, videoBitsPerSecond: 2_200_000 });
  const chunks: Blob[] = [];
  let cancelled = false;
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  rec.onstop = () => {
    stream.getTracks().forEach((t) => t.stop());
    if (cancelled || !chunks.length) { o.onDone(null); return; }
    const blob = new Blob(chunks, { type: fmt.mime.split(";")[0] });
    o.onDone({ blob, ext: fmt.ext, url: URL.createObjectURL(blob) });
  };
  rec.start(500);
  let lastP = -1;
  api.record({
    kind: o.kind, width: W, height: H, moveSec: VIDEO_MOVE_SEC, totalSec: VIDEO_TOTAL_SEC,
    onFrame: (src, t) => {
      drawFrame(c, src, W, H, o.meta, t);
      const p = Math.round(t * 100);
      if (p !== lastP) { lastP = p; o.onProgress(t); }
    },
    onDone: () => { setTimeout(() => { if (rec.state !== "inactive") rec.stop(); }, 250); },
  });
  return {
    cancel: () => { cancelled = true; api.cancelRecord(); if (rec.state !== "inactive") rec.stop(); },
  };
}
