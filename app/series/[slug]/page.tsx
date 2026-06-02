import { SeriesLandingClient } from "@/components/SeriesLandingClient";

export const dynamic = "force-dynamic";

export default async function SeriesPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <SeriesLandingClient slug={decodeURIComponent(slug)} />;
}
