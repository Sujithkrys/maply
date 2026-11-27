"use client";
import { useParams } from "next/navigation";
import { LocationMapView } from "@/components/map/LocationMapView";

export default function UnitMapPage() {
  const params = useParams<{ unit: string }>();
  return <LocationMapView slug={String(params.unit ?? "")} />;
}
