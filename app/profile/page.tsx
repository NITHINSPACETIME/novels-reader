import { Suspense } from "react";
import { ProfilePageClient } from "@/components/ProfilePageClient";

export default function ProfilePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-m3-surface-container" />}>
      <ProfilePageClient />
    </Suspense>
  );
}
