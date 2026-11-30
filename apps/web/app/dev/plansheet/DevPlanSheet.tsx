"use client";
import { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { projectById, unitFromSlug } from "@/lib/mock";
import { PlanSheet } from "@/components/plansheet/PlanSheet";

export default function DevPlanSheet() {
  const [q, setQ] = useState<{ unit: string; lang: Locale; w: number; compact: boolean } | null>(null);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setQ({ unit: p.get("unit") ?? "kokapet-heights~1201", lang: (p.get("lang") as Locale) ?? "en", w: Number(p.get("w") ?? 1240), compact: p.get("compact") === "1" });
  }, []);
  if (!q) return null;
  const unit = unitFromSlug(q.unit);
  const project = unit ? projectById(unit.projectId) : undefined;
  if (!unit || !project) return <p style={{ padding: 24 }}>Unknown unit</p>;
  return (
    <main style={{ padding: "32px 16px", minHeight: "100dvh", background: "var(--bg)" }}>
      <div style={{ maxWidth: q.w, margin: "0 auto" }}>
        <PlanSheet unit={unit} project={project} locale={q.lang} clientName="Anitha & family" preparedBy="Ravi Kumar · Ravi Realty" compact={q.compact} />
      </div>
    </main>
  );
}
