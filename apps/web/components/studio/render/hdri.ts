/**
 * Real HDRI image-based light (CC0 Poly Haven via @pmndrs/assets, 512x256 EXR as lazy base64 modules).
 * The HDRI only feeds the environment (diffuse ambient + reflections in glass, metal, polished
 * floors); the visible sky stays the procedural dome and the sun stays our directional light, so
 * shadows remain crisp and warm. Per mood one HDRI is lazy-loaded, decoded once and cached.
 * Stats taken at load: the HDRI's sun azimuth (to rotate it onto our sun) and its mean radiance
 * (to normalise its brightness to the time-of-day look).
 */
import * as THREE from "three";
import { EXRLoader } from "three/examples/jsm/loaders/EXRLoader.js";

export type HdriName = "park" | "sunrise" | "night" | "apartment";

export interface Hdri {
  tex: THREE.DataTexture;
  /** azimuth (radians, atan(z, x) convention) of the brightest pixel = the sun / main light */
  sunAz: number;
  /** mean luminance over the sphere, with the sun clipped */
  mean: number;
}

const LOADERS: Record<HdriName, () => Promise<{ default: string }>> = {
  park: () => import("@pmndrs/assets/hdri/park.exr"),
  sunrise: () => import("@pmndrs/assets/hdri/sunrise.exr"),
  night: () => import("@pmndrs/assets/hdri/night.exr"),
  apartment: () => import("@pmndrs/assets/hdri/apartment.exr"),
};

const cache = new Map<HdriName, Promise<Hdri | null>>();

/** the HDRI for a look: plots outdoors by sun height, flats (dollhouse interiors) an apartment */
export function hdriFor(kind: "plot" | "flat", night: number, glow: number): HdriName {
  if (kind === "flat") return "apartment";
  if (night > 0.6) return "night";
  return glow > 0.7 ? "sunrise" : "park";
}

export function loadHdri(name: HdriName): Promise<Hdri | null> {
  let p = cache.get(name);
  if (!p) {
    p = LOADERS[name]()
      .then((m) => new EXRLoader().setDataType(THREE.HalfFloatType).loadAsync(m.default))
      .then((tex) => {
        const { width: w, height: h, data } = tex.image as { width: number; height: number; data: Uint16Array };
        const ch = data.length / (w * h);
        const f = THREE.DataUtils.fromHalfFloat;
        let max = 0, mx = 0, sum = 0, wsum = 0;
        // every other pixel is plenty for the stats
        for (let y = 0; y < h; y += 2) {
          const wy = Math.cos(((y + 0.5) / h - 0.5) * Math.PI);
          for (let x = 0; x < w; x += 2) {
            const i = (y * w + x) * ch;
            const L = 0.2126 * f(data[i]) + 0.7152 * f(data[i + 1]) + 0.0722 * f(data[i + 2]);
            if (L > max) { max = L; mx = x; }
            sum += Math.min(L, 4) * wy; wsum += wy;
          }
        }
        tex.mapping = THREE.EquirectangularReflectionMapping;
        tex.colorSpace = THREE.LinearSRGBColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        tex.needsUpdate = true;
        // three's equirect convention: u = atan(z, x) / 2pi + 0.5
        const sunAz = ((mx + 0.5) / w - 0.5) * Math.PI * 2;
        return { tex, sunAz, mean: Math.max(1e-3, sum / wsum) } as Hdri;
      })
      .catch(() => null);
    cache.set(name, p);
  }
  return p;
}
