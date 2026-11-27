"use client";
import { useCallback, useRef, useState } from "react";
import { useApp } from "@/lib/store";
import { serviceById, type ServiceId } from "@/lib/services";
import type { Output } from "@/lib/store";

/**
 * Mock "run a service": spends credits, streams a fake AI activity log, records an output.
 * In production this calls our API, which places a credit hold, calls Claude, and captures actual usage.
 */
export type RunState = { status: "idle" | "running" | "done" | "error"; log: string[]; output?: Output; error?: string };

const STEPS: Record<ServiceId, string[]> = {
  layout: ["reading layout image", "detecting plot outlines", "reading plot numbers and sizes", "north arrow found", "checking areas against sizes ✓", "rendering branded layout"],
  facing: ["computing road sides from geometry", "facing resolved ✓", "overlaying 16 Vastu zones", "writing explanation"],
  map: ["geocoding project", "finding nearby highways, schools, hospitals, metro", "measuring distances ✓", "styling map"],
  studio3d: ["reading plot size and setbacks", "fitting template to buildable envelope ✓", "placing compound wall, gate and trees", "scene ready"],
  interior3d: ["loading flat floor plan", "fitting interior template ✓", "placing default furniture", "scene ready"],
  onepager: ["collecting unit facts", "adding RERA number, QR and your branding", "composing one-pager ✓"],
};

export function useRunService() {
  const spend = useApp((s) => s.spend);
  const addOutput = useApp((s) => s.addOutput);
  const [state, setState] = useState<RunState>({ status: "idle", log: [] });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const run = useCallback((serviceId: ServiceId, unitId: string): Promise<Output | null> => {
    const svc = serviceById(serviceId);
    if (!spend(svc.credits, `service:${serviceId}`)) {
      setState({ status: "error", log: [], error: "credits" });
      return Promise.resolve(null);
    }
    const steps = STEPS[serviceId];
    setState({ status: "running", log: [] });
    return new Promise((resolve) => {
      let i = 0;
      const tick = () => {
        if (i < steps.length) {
          const line = steps[i++];
          setState((s) => ({ ...s, log: [...s.log, line] }));
          timer.current = setTimeout(tick, 380 + Math.random() * 320);
        } else {
          const out = addOutput({ unitId, service: serviceId, credits: svc.credits });
          setState((s) => ({ ...s, status: "done", output: out }));
          resolve(out);
        }
      };
      tick();
    });
  }, [spend, addOutput]);

  const reset = useCallback(() => { if (timer.current) clearTimeout(timer.current); setState({ status: "idle", log: [] }); }, []);
  return { state, run, reset };
}
