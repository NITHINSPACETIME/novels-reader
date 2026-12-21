"use client";

import { useSearchParams } from "next/navigation";
import { SeriesLandingClient } from "@/components/SeriesLandingClient";

export function SeriesPageClient() {
  const params = useSearchParams();
  const id = params?.get("id") || "";
  return <SeriesLandingClient slug={id} />;
}
