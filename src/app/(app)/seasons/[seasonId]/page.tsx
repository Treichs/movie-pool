import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SeasonResults } from "@/components/season-results";
import { requirePlayer } from "@/lib/session";
import { getSeasonView } from "@/lib/standings";

export const metadata: Metadata = { title: "Season | The Movie Pool" };

export default async function SeasonPage({
  params,
}: {
  params: Promise<{ seasonId: string }>;
}) {
  const session = await requirePlayer();
  const { seasonId } = await params;
  const view = await getSeasonView(session, seasonId);
  if (!view) notFound();
  return <SeasonResults view={view} playerId={session.player.id} />;
}
