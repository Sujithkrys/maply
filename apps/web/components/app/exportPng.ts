/**
 * SVG -> PNG export. CSS variables (and color-mix) used in fill/stroke/font attributes don't
 * resolve once an SVG is drawn as an image, so every element's computed paint is inlined first.
 */
const PROPS = ["fill", "stroke", "fill-opacity", "stroke-opacity", "stroke-width", "opacity", "font-family", "font-size", "font-weight", "letter-spacing"] as const;

function inlineStyles(src: Element, dst: Element) {
  const cs = getComputedStyle(src);
  const style = PROPS.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(";");
  dst.setAttribute("style", style);
  for (const a of ["fill", "stroke", "font-family"]) {
    const v = dst.getAttribute(a);
    if (v && v.includes("var(")) dst.removeAttribute(a);
  }
  const s = src.children, d = dst.children;
  for (let i = 0; i < s.length; i++) if (d[i]) inlineStyles(s[i], d[i]);
}

export interface Footer { lines: string[]; note?: string }

export async function svgToPng(svg: SVGSVGElement, filename: string, footer?: Footer, scale = 2) {
  const vb = svg.viewBox.baseVal;
  const w = vb && vb.width ? vb.width : svg.clientWidth;
  const h = vb && vb.height ? vb.height : svg.clientHeight;
  const clone = svg.cloneNode(true) as SVGSVGElement;
  inlineStyles(svg, clone);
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
    const root = getComputedStyle(document.documentElement);
    const bg = getComputedStyle(svg.parentElement ?? document.body).backgroundColor;
    const surface = root.getPropertyValue("--surface").trim() || "#fff";
    const ink = root.getPropertyValue("--text").trim() || "#111";
    const muted = root.getPropertyValue("--text-3").trim() || "#666";
    const lineH = 15;
    const fh = footer ? 24 + footer.lines.length * lineH + (footer.note ? lineH + 4 : 0) : 0;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round((h + fh) * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no 2d context");
    ctx.scale(scale, scale);
    ctx.fillStyle = bg && bg !== "rgba(0, 0, 0, 0)" ? bg : surface;
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    if (footer) {
      ctx.fillStyle = surface;
      ctx.fillRect(0, h, w, fh);
      ctx.fillStyle = muted;
      ctx.fillRect(0, h, w, 0.75);
      let y = h + 20;
      footer.lines.forEach((l, i) => {
        ctx.fillStyle = i === 0 ? ink : muted;
        ctx.font = i === 0 ? "600 11px system-ui, sans-serif" : "400 9.5px ui-monospace, monospace";
        ctx.fillText(l, 16, y, w - 32);
        y += lineH;
      });
      if (footer.note) {
        ctx.fillStyle = muted;
        ctx.font = "italic 400 9px system-ui, sans-serif";
        ctx.fillText(footer.note, 16, y + 2, w - 32);
      }
    }
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
    if (!blob) throw new Error("toBlob failed");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } finally {
    URL.revokeObjectURL(url);
  }
}
