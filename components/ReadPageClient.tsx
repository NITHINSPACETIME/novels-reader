"use client";

import { useSearchParams } from "next/navigation";
import { ReaderClient } from "@/components/ReaderClient";

export function ReadPageClient() {
  const params = useSearchParams();
  const slug = params?.get("id") || "";
  const ch = Math.max(1, Number(params?.get("ch")) || 1);
  return <ReaderClient slug={slug} chapterNumber={ch} />;
}
