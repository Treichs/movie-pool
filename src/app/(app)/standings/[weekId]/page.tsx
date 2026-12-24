import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { FilmBoard, FilmCard } from "@/components/film-card";
import { formatDate } from "@/lib/format";
import { requirePlayer } from "@/lib/session";
import { isUuid } from "@/lib/uuid";
import { getWeekView } from "@/lib/week";

export const metadata: Metadata = { title: "Week results | The Movie Pool" };

/** `from` is "standings", "league" or a player's id. Anything else goes to the week's season. */
function backTo(from: string | string[] | undefined, seasonId: string) {
  if (from === "standings") return { href: "/standings", label: "Back to standings" };
  if (from === "league") return { href: "/league", label: "Back to league" };
  if (typeof from === "string" && isUuid(from)) {
    return { href: `/players/${from}`, label: "Back to player" };
  }
  return { href: `/seasons/${seasonId}`, label: "Back to season" };
}

export default async function WeekResultsPage({
  params,
  searchParams,
}: {
  params: Promise<{ weekId: string }>;
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  const session = await requirePlayer();
  const { weekId } = await params;
  const view = await getWeekView(session, weekId);
  // One answer for every week without results, so an open one says nothing.
  if (!view?.results || view.films.length === 0) notFound();
  const { season, week, films, results } = view;
  const back = backTo((await searchParams).from, season.id);

  return (
    <>
      <header className="flex flex-col gap-1">
        <Link
          href={back.href}
          className="-my-2 self-start py-2 text-sm underline underline-offset-4"
        >
          {back.label}
        </Link>
        <h1 className="page-title">Week {week.number} results</h1>
        <p className="text-sm wrap-anywhere text-muted-foreground">
          {season.name}, weekend of {formatDate(week.weekend_of)}
        </p>
      </header>
      <FilmBoard>
        {films.map((film) => (
          <FilmCard
            key={film.id}
            film={film}
            bids={results[film.id]}
            playerId={session.player.id}
          />
        ))}
      </FilmBoard>
    </>
  );
}
