"use client";
import { useParams } from "next/navigation";
import { OnePagerView } from "@/components/onepager/OnePagerView";

export default function OnePagerPage() {
  const params = useParams<{ unit: string }>();
  return <OnePagerView slug={String(params.unit ?? "")} />;
}
