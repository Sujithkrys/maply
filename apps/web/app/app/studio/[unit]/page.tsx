"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { unitFromSlug } from "@/lib/mock";
import { useHydrated } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { studio } from "@/lib/i18n/dict/studio";
import { StudioEditor } from "@/components/studio/StudioEditor";

export default function StudioUnitPage() {
  const params = useParams<{ unit: string }>();
  const hydrated = useHydrated();
  const t = useT(studio);
  const unit = params?.unit ? unitFromSlug(String(params.unit)) : undefined;
  if (!hydrated) return null;
  if (!unit) {
    return (
      <div style={{ padding: 32, display: "grid", gap: 12, justifyItems: "start" }}>
        <p>{t("notfound")}</p>
        <Link href="/app/studio" className="btn btn-outline btn-sm">{t("back")}</Link>
      </div>
    );
  }
  return <StudioEditor key={unit.id} unit={unit} />;
}
