import { Suspense } from "react";
import { EpubReaderClient } from "@/components/EpubReaderClient";

export default function EpubPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#14151b]" />}>
      <EpubReaderClient />
    </Suspense>
  );
}
