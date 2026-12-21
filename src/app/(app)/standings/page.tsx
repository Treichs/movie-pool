import type { Metadata } from "next";

import { SeasonResults } from "./_components/season-results";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { requirePlayer } from "@/lib/session";
import { getSeasonView } from "@/lib/standings";

export const metadata: Metadata = { title: "Standings | The Movie Pool" };

export default async function StandingsPage() {
  const session = await requirePlayer();
  const view = await getSeasonView(session);

  if (!view) {
    return (
      <>
        <h1 className="text-2xl font-semibold">Standings</h1>
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No season yet</EmptyTitle>
            <EmptyDescription>
              Standings show up here once a season&apos;s first week closes.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </>
    );
  }
  return <SeasonResults title="Standings" view={view} playerId={session.player.id} />;
}
