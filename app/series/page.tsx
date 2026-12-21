import { Suspense } from "react";
import { SeriesPageClient } from "@/components/SeriesPageClient";

export default function SeriesPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#14151b]" />}>
      <SeriesPageClient />
    </Suspense>
  );
}
