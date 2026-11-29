"use client";
import { useEffect, useMemo, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { unitFromSlug } from "@/lib/mock";
import { isFinishPack } from "@/lib/scene/materials";
import { TEMPLATES, defaultDoc, type TemplateId } from "@/lib/scene/templates";
import { useApp } from "@/lib/store";
import { TourViewer, type Mood, type TourCam } from "@/components/viewer/TourViewer";

const templateIds = new Set<string>(TEMPLATES.map((t) => t.id));
const CAMS: Record<string, TourCam> = { hero: "iso", iso: "iso", front: "front", top: "top", walk: "walk" };

export default function DevViewer() {
  const [q, setQ] = useState<URLSearchParams | null>(null);
  useEffect(() => { setQ(new URLSearchParams(window.location.search)); }, []);
  const saved = useApp((s) => s.scenes);
  const branding = useApp((s) => s.branding);
  const user = useApp((s) => s.user);
  const unit = useMemo(() => (q ? unitFromSlug(q.get("unit") ?? "sunrise-meadows~42") : undefined), [q]);
  const doc = useMemo(() => {
    if (!unit) return null;
    // tpl=<template id> previews a fresh default document for that template (e.g. tpl=empty-plot)
    const tpl = q?.get("tpl");
    const base = tpl && templateIds.has(tpl) ? defaultDoc(unit, tpl as TemplateId) : (saved[unit.id] ?? defaultDoc(unit));
    const pack = q?.get("pack");
    return isFinishPack(pack) ? { ...base, finish: pack } : base;
  }, [unit, saved, q]);
  if (!q) return null;
  if (!unit || !doc) return <p style={{ padding: 24 }}>Unknown unit. Use ?unit=sunrise-meadows~42</p>;
  const time = q.get("time");
  // no time= opens in the tour's own best-lit mood, no labels= in its own default (phones: plot + facing pins)
  const mood: Mood | undefined = time === "golden" || time === "night" || time === "morning" ? time : undefined;
  const labels = q.get("labels");
  const lang = q.get("lang");
  const L: Locale = lang === "hi" || lang === "te" ? lang : "en";
  return (
    <TourViewer
      unit={unit} doc={doc} L={L}
      broker={{ name: user?.name ?? "Ravi Kumar", agency: user?.agency ?? "Ravi Realty", color: branding.color, mark: branding.photo?.trim() || branding.logoText || "RR", phone: branding.whatsapp || user?.phone || "+91 98480 12345" }}
      initial={{ mood, cam: CAMS[q.get("cam") ?? "hero"] ?? "iso", lite: q.get("lite") === "1" ? true : q.get("lite") === "0" ? false : undefined, intro: q.get("intro") !== "0", labels: labels === "1" ? true : labels === "0" ? false : undefined }}
      dev
    />
  );
}
