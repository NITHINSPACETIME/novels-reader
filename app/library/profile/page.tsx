import { Suspense } from "react";
import { LocalProfileClient } from "@/components/LocalProfileClient";

export default function LocalProfilePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-m3-surface-container" />}>
      <LocalProfileClient />
    </Suspense>
  );
}
