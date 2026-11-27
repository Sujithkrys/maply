"use client";
import { useParams } from "next/navigation";
import { UnitRoom } from "@/components/share/UnitRoom";

/** Public client link ("Unit Room"). No AppShell, no login. */
export default function SharePage() {
  const params = useParams<{ token: string }>();
  return <UnitRoom token={String(params.token)} />;
}
