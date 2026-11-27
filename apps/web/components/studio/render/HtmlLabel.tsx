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
  // a fresh element + root per mount: never re-use a container whose old root is still unmounting
  const host = useRef<{ el: HTMLDivElement; root: Root } | null>(null);
  const v = useMemo(() => new THREE.Vector3(), []);
  const kids = useRef(children);
  kids.current = children;

  useLayoutEffect(() => {
    const parent = gl.domElement.parentNode as HTMLElement | null;
    if (!parent) return;
    const el = document.createElement("div");
    el.style.cssText = `position:absolute;top:0;left:0;z-index:${zIndex};pointer-events:${interactive ? "auto" : "none"};will-change:transform;transform:translate3d(-9999px,0,0)`;
    parent.appendChild(el);
    const root = createRoot(el);
    host.current = { el, root };
    root.render(<div style={{ transform: "translate(-50%,-50%)" }}>{kids.current}</div>);
    return () => {
      if (host.current?.root === root) host.current = null;
      // unmount outside React's commit, then detach (guarded: the canvas parent may be gone already)
      setTimeout(() => { root.unmount(); if (el.parentNode) el.parentNode.removeChild(el); }, 0);
      el.style.display = "none";
    };
  }, [gl, interactive, zIndex]);

  useLayoutEffect(() => { host.current?.root.render(<div style={{ transform: "translate(-50%,-50%)" }}>{children}</div>); });

  useFrame(() => {
    const g = group.current, el = host.current?.el;
    if (!g || !el) return;
    g.getWorldPosition(v).project(camera);
    if (v.z > 1 || v.z < -1) { el.style.display = "none"; return; }
    el.style.display = "";
    const x = (v.x * 0.5 + 0.5) * size.width, y = (-v.y * 0.5 + 0.5) * size.height;
    el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
  });

  return <group ref={group} position={position} />;
}
