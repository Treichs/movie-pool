import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { FilmCard } from "@/components/film-card";
import { formatDate } from "@/lib/format";
import { requirePlayer } from "@/lib/session";
import { getWeekView } from "@/lib/week";

export const metadata: Metadata = { title: "Week results | The Movie Pool" };

export default async function WeekResultsPage({
  params,
}: {
  params: Promise<{ weekId: string }>;
}) {
  const session = await requirePlayer();
  const { weekId } = await params;
  const view = await getWeekView(session, weekId);
  // One answer for every week without results, so an open one says nothing.
  if (!view?.results || view.films.length === 0) notFound();
  const { season, week, films, results } = view;

  return (
    <>
      <header className="flex flex-col gap-1">
        <Link
          href="/standings"
          className="-my-2 self-start py-2 text-sm underline underline-offset-4"
        >
          Back to standings
        </Link>
        <h1 className="text-2xl font-semibold">Week {week.number} results</h1>
        <p className="text-sm wrap-anywhere text-muted-foreground">
          {season.name}, weekend of {formatDate(week.weekend_of)}
        </p>
      </header>
      {films.map((film) => (
        <FilmCard
          key={film.id}
          film={film}
          bids={results[film.id]}
          playerId={session.player.id}
        />
      ))}
    </>
  );
}
