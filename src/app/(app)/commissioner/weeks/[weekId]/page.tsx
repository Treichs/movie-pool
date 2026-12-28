import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { FilmSearch } from "../_components/film-search";
import { OpeningFilms, OpeningFilmsLoading } from "../_components/opening-films";
import { getSlate } from "../_components/season-slate";
import { WeekBadge } from "../_components/week-badge";
import {
  CloseWeekForm,
  MoveFilmForm,
  RemoveFilmForm,
  WeekCloseForm,
} from "../_components/week-forms";
import { openingDays } from "../../../(this-week)/_components/week-input";
import { Poster } from "@/components/poster";
import { TextLink } from "@/components/text-link";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatDate, formatTorontoTime } from "@/lib/format";
import { requireCommissioner } from "@/lib/session";
import { isUuid } from "@/lib/uuid";

export const metadata: Metadata = { title: "Week | The Movie Pool" };

export default async function WeekPage({ params }: { params: Promise<{ weekId: string }> }) {
  const { supabase } = await requireCommissioner();
  const { weekId } = await params;
  const slate = isUuid(weekId) ? await getSlate(supabase, new Date()) : null;
  // An id from a URL may be in capitals, which the database reads as the same id.
  const week = slate?.weeks.find(({ id }) => id === weekId.toLowerCase());
  if (!slate || !week) notFound();

  const closed = week.state === "closed";
  const open = slate.weeks
    .filter(({ state }) => state === "open")
    .sort((a, b) => Date.parse(a.closes_at) - Date.parse(b.closes_at))
    .map(({ id, number, closes_at }) => ({ id, number, closes_at }));
  const closesNext = open[0]?.id === week.id;
  const otherOpen = open.filter(({ id }) => id !== week.id);
  const onSlate = Object.fromEntries(
    slate.weeks.flatMap(({ number, films }) =>
      films.filter((film) => film.removed_at === null).map((film) => [film.tmdb_id, number])
    )
  );
  const days = openingDays(week.weekend_of);

  return (
    <>
      <header className="flex flex-col gap-1">
        <TextLink
          href="/commissioner/weeks"
          className="self-start text-sm"
        >
          Back to films and weeks
        </TextLink>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="page-title">Week {week.number}</h1>
          <WeekBadge state={week.state} />
        </div>
        <p className="text-sm wrap-anywhere text-muted-foreground">
          {slate.name}, weekend of {formatDate(week.weekend_of)}. All times are Toronto time.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2 id="bidding" tabIndex={-1}>
              Bidding
            </h2>
          </CardTitle>
          <CardDescription>
            {closed
              ? "Bidding has closed, so this time can't change."
              : "The week closes by itself at this time."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {closed ? (
            <p>Closed {formatTorontoTime(week.closes_at)}.</p>
          ) : (
            <WeekCloseForm
              // A fresh form once a save comes back, showing what was stored.
              key={week.closes_at}
              week={week}
            >
              {closesNext && <CloseWeekForm week={{ id: week.id, number: week.number }} />}
            </WeekCloseForm>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2 id="on-this-week" tabIndex={-1}>
              On this week
            </h2>
          </CardTitle>
          {closed && (
            <CardDescription>
              Bidding has closed, so no film can be added. Removing one refunds its winners.
            </CardDescription>
          )}
        </CardHeader>
        <CardContent>
          {week.films.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {closed ? "No films." : "None yet."}
            </p>
          ) : (
            <ul className="-my-3 divide-y">
              {week.films.map((film) => (
                <li key={film.id} className="flex flex-wrap items-center gap-3 py-3">
                  <Poster path={film.poster_path} />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <h3 className="font-medium wrap-anywhere">{film.title}</h3>
                    <p className="text-sm text-muted-foreground">
                      {film.release_date
                        ? `In theatres ${formatDate(film.release_date)}`
                        : "No release date"}
                    </p>
                  </div>
                  {film.removed_at === null ? (
                    <div className="flex flex-wrap items-start gap-2">
                      {!closed && otherOpen.length > 0 && (
                        <MoveFilmForm
                          film={{ id: film.id, title: film.title }}
                          weeks={otherOpen}
                        />
                      )}
                      <RemoveFilmForm film={film} />
                    </div>
                  ) : (
                    <Badge variant="outline">Removed</Badge>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {!closed && (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Also opening that weekend</h2>
            </CardTitle>
            <CardDescription>
              TMDB&apos;s US releases from {formatDate(days.from)} to {formatDate(days.to)}, most
              popular first. Add the ones opening wide.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Suspense fallback={<OpeningFilmsLoading />}>
              <OpeningFilms week={week} onSlate={onSlate} />
            </Suspense>
            <Separator />
            <FilmSearch week={week} onSlate={onSlate} />
          </CardContent>
        </Card>
      )}
    </>
  );
}
