/**
 * Global wind for foliage. Leaves sway in the vertex shader; exports, recordings and thumbnails turn it
 * off so frames are deterministic:
 *   setWind(false)                 // from code (exporters, Render HD, video recording)
 *   window.__maplyNoWind = true    // from the console / automation
 */
import { renderState } from "@/lib/scene/materials";

const state = { enabled: true };
/** shared uniform objects: every foliage material points at these (day: 1 by day, 0 at night) */
export const WIND = { time: { value: 0 }, amp: { value: 1 }, day: { value: 1 } };

declare global {
  interface Window { __maplyNoWind?: boolean }
}

export function setWind(on: boolean) {
  state.enabled = on;
  tickWind();
}
export function windOn() {
  return state.enabled && !(typeof window !== "undefined" && window.__maplyNoWind);
}
/** called from foliage meshes' onBeforeRender (cheap; many calls per frame are fine) */
export function tickWind() {
  const on = windOn();
  WIND.amp.value = on ? 1 : 0;
  WIND.time.value = on && typeof performance !== "undefined" ? performance.now() / 1000 : 0;
  WIND.day.value = 1 - renderState().night;
}
