import { ReaderClient } from "@/components/ReaderClient";

export const dynamic = "force-dynamic";

export default async function ReadPage({
  params,
}: {
  params: Promise<{ slug: string; chapter: string }>;
}) {
  const { slug, chapter } = await params;
  const num = Math.max(1, Number(chapter) || 1);
  return <ReaderClient slug={decodeURIComponent(slug)} chapterNumber={num} />;
}
