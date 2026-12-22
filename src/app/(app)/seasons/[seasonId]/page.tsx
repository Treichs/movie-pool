import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { SeasonResults } from "@/components/season-results";
import { requirePlayer } from "@/lib/session";
import { getSeasonView } from "@/lib/standings";

type Props = { params: Promise<{ seasonId: string }> };

// Read once for the title and once for the page.
const getView = cache(async (seasonId: string) => {
  const session = await requirePlayer();
  return { session, view: await getSeasonView(session, seasonId) };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { view } = await getView((await params).seasonId);
  return { title: `${view?.season.name ?? "Season"} | The Movie Pool` };
}

export default async function SeasonPage({ params }: Props) {
  const { session, view } = await getView((await params).seasonId);
  if (!view) notFound();
  return <SeasonResults view={view} playerId={session.player.id} />;
}
