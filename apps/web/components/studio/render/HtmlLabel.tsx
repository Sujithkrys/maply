"use client";
import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";

/**
 * Tiny replacement for drei <Html> for 2D labels pinned to a 3D point.
 * drei's Html unmounts its React root synchronously inside a commit, which React 19 reports as
 * "Attempted to synchronously unmount a root while React was already rendering" whenever the
 * scene changes (template switch, setbacks toggle). Here the unmount is deferred to a macrotask.
 */
export function HtmlLabel({ position, children, interactive = false, zIndex = 4 }: { position: [number, number, number]; children: ReactNode; interactive?: boolean; zIndex?: number }) {
  const { gl, camera, size } = useThree();
  const group = useRef<THREE.Group>(null);
  const el = useMemo(() => (typeof document !== "undefined" ? document.createElement("div") : null), []);
  const root = useRef<Root | null>(null);
  const v = useMemo(() => new THREE.Vector3(), []);

  useLayoutEffect(() => {
    if (!el) return;
    const parent = gl.domElement.parentNode as HTMLElement | null;
    if (!parent) return;
    el.style.cssText = `position:absolute;top:0;left:0;z-index:${zIndex};pointer-events:${interactive ? "auto" : "none"};will-change:transform;transform:translate3d(-9999px,0,0)`;
    parent.appendChild(el);
    const r = createRoot(el);
    root.current = r;
    return () => {
      root.current = null;
      el.remove();
      setTimeout(() => r.unmount(), 0);
    };
  }, [el, gl, interactive, zIndex]);

  useLayoutEffect(() => { root.current?.render(<div style={{ transform: "translate(-50%,-50%)" }}>{children}</div>); });

  useFrame(() => {
    const g = group.current;
    if (!g || !el) return;
    g.getWorldPosition(v).project(camera);
    if (v.z > 1 || v.z < -1) { el.style.display = "none"; return; }
    el.style.display = "";
    const x = (v.x * 0.5 + 0.5) * size.width, y = (-v.y * 0.5 + 0.5) * size.height;
    el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
  });

  return <group ref={group} position={position} />;
}
