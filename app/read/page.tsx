import { Suspense } from "react";
import { ReadPageClient } from "@/components/ReadPageClient";

export default function ReadPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#14151b]" />}>
      <ReadPageClient />
    </Suspense>
  );
}
