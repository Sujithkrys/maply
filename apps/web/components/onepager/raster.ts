/**
 * SVG -> PNG for the WhatsApp card/story, plus the WhatsApp file share used by the one-pager and map.
 * CSS variables don't resolve once an SVG is drawn as an image, so every element's computed paint
 * is inlined first. Fonts: the card uses a system font stack (see CARD_FONT) so measurement,
 * preview and the rasterised image match without embedding web fonts.
 */
export const CARD_FONT = `"Noto Sans", "Noto Sans Telugu", "Noto Sans Devanagari", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
export const CARD_MONO = `ui-monospace, "SF Mono", Menlo, Consolas, monospace`;

const PROPS = ["fill", "stroke", "fill-opacity", "stroke-opacity", "stroke-width", "opacity", "font-family", "font-size", "font-weight", "letter-spacing"] as const;

function inlineStyles(src: Element, dst: Element) {
  const cs = getComputedStyle(src);
  dst.setAttribute("style", PROPS.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(";"));
  for (const a of ["fill", "stroke", "font-family"]) {
    const v = dst.getAttribute(a);
    if (v && v.includes("var(")) dst.removeAttribute(a);
  }
  const s = src.children, d = dst.children;
  for (let i = 0; i < s.length; i++) if (d[i]) inlineStyles(s[i], d[i]);
}

export async function svgToBlob(svg: SVGSVGElement, w: number, h: number, maxBytes = 400 * 1024): Promise<Blob> {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  inlineStyles(svg, clone);
  clone.removeAttribute("class");
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(w));
  clone.setAttribute("height", String(h));
  const xml = new XMLSerializer().serializeToString(clone);
  const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no 2d context");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const png = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
    if (png && png.size <= maxBytes) return png;
    // over the WhatsApp-friendly budget: fall back to a high-quality JPEG
    const jpg = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.9));
    if (!jpg && !png) throw new Error("toBlob failed");
    return (jpg && (!png || jpg.size < png.size) ? jpg : png)!;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function extFor(blob: Blob) { return blob.type === "image/jpeg" ? "jpg" : "png"; }

export function downloadBlob(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/**
 * Primary WhatsApp action: share the image file itself (Android/iOS share sheet → WhatsApp) when the
 * browser can share files; otherwise download the image and open wa.me with the text.
 */
export async function shareImage(blob: Blob, filename: string, text: string): Promise<"shared" | "fallback" | "cancelled"> {
  const file = new File([blob], filename, { type: blob.type });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], text });
      return "shared";
    } catch (e) {
      if ((e as DOMException)?.name === "AbortError") return "cancelled";
    }
  }
  downloadBlob(blob, filename);
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  return "fallback";
}

/** text measurement + wrapping with the card font (canvas) */
let mctx: CanvasRenderingContext2D | null = null;
export function measure(text: string, size: number, weight = 400, family = CARD_FONT) {
  if (typeof document === "undefined") return text.length * size * 0.55;
  if (!mctx) mctx = document.createElement("canvas").getContext("2d");
  if (!mctx) return text.length * size * 0.55;
  mctx.font = `${weight} ${size}px ${family}`;
  return mctx.measureText(text).width;
}

export function wrap(text: string, size: number, maxW: number, maxLines = 3, weight = 400, family = CARD_FONT): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (measure(next, size, weight, family) <= maxW || !cur) cur = next;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length <= maxLines) return lines;
  const out = lines.slice(0, maxLines);
  let last = out[maxLines - 1];
  while (last.length > 1 && measure(`${last}…`, size, weight, family) > maxW) last = last.slice(0, -1);
  out[maxLines - 1] = `${last.trimEnd()}…`;
  return out;
}

export function fit(text: string, size: number, maxW: number, weight = 400, family = CARD_FONT) {
  return wrap(text, size, maxW, 1, weight, family)[0] ?? "";
}
