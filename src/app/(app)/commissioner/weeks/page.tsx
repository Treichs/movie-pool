import type { Metadata } from "next";
import Link from "next/link";

import { FilmSearch } from "./_components/film-search";
import { RemoveFilmForm, WeekTimesForm } from "./_components/week-forms";
import { Poster } from "@/components/poster";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDate, formatTorontoTime } from "@/lib/format";
import { weekState } from "@/lib/game/week";
import { requireCommissioner } from "@/lib/session";

export const metadata: Metadata = { title: "Films and weeks | The Movie Pool" };

const STATE_LABEL = { upcoming: "Upcoming", open: "Open", closed: "Closed" } as const;

export default async function WeeksPage() {
  const { supabase } = await requireCommissioner();
  const { data: season, error } = await supabase
    .from("seasons")
    .select(
      `name, weeks(id, number, weekend_of, opens_at, closes_at,
      films(id, tmdb_id, title, poster_path, release_date, removed_at))`
    )
    .is("ended_at", null)
    .maybeSingle();
  if (error) throw error;

  if (!season) {
    return (
      <>
        <h1 className="text-2xl font-semibold">Films and weeks</h1>
        <p className="text-muted-foreground">
          No season is running.{" "}
          <Link
            href="/commissioner/season"
            className="underline decoration-muted-foreground/50 underline-offset-4 hover:decoration-foreground"
          >
            Set one up
          </Link>{" "}
          to add films.
        </p>
      </>
    );
  }

  const now = new Date();
  const weeks = [...season.weeks]
    .sort((a, b) => a.number - b.number)
    .map((week) => ({
      ...week,
      state: weekState(week, now),
      films: [...week.films].sort(
        (a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id)
      ),
    }));
  const onSlate = Object.fromEntries(
    weeks.flatMap(({ number, films }) =>
      films.filter((film) => film.removed_at === null).map((film) => [film.tmdb_id, number])
    )
  );
  const addable = weeks
    .filter(({ state }) => state !== "closed")
    .map(({ id, number, weekend_of }) => ({ id, number, weekendOf: weekend_of }));

  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Films and weeks</h1>
        <p className="text-sm text-muted-foreground">
          {season.name}. All times are Toronto time.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Add a film</h2>
          </CardTitle>
          <CardDescription>
            {addable.length > 0
              ? "Search TMDB. A film goes to the week of its opening weekend unless you choose another."
              : "Every week has closed, so no more films can be added."}
          </CardDescription>
        </CardHeader>
        {addable.length > 0 && (
          <CardContent>
            <FilmSearch weeks={addable} onSlate={onSlate} />
          </CardContent>
        )}
      </Card>

      {weeks.map((week) => (
        <Card key={week.id}>
          <CardHeader>
            <CardTitle>
              <h2>Week {week.number}</h2>
            </CardTitle>
            <CardDescription>Weekend of {formatDate(week.weekend_of)}</CardDescription>
            <CardAction>
              <Badge variant={week.state === "open" ? "default" : "outline"}>
                {STATE_LABEL[week.state]}
              </Badge>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {week.state === "closed" ? (
              <p className="text-sm">
                Opened {formatTorontoTime(week.opens_at)}. Closed{" "}
                {formatTorontoTime(week.closes_at)}.
              </p>
            ) : (
              <WeekTimesForm
                // A fresh form once a save comes back, showing what was stored.
                key={`${week.opens_at}\n${week.closes_at}`}
                week={week}
              />
            )}

            <section aria-labelledby={`${week.id}-films`} className="flex flex-col gap-2">
              <h3 id={`${week.id}-films`} className="font-medium">
                Films
              </h3>
              {week.films.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  None yet. A week with no films does not open.
                </p>
              ) : (
                <ul className="divide-y">
                  {week.films.map((film) => (
                    <li key={film.id} className="flex flex-wrap items-center gap-3 py-3">
                      <Poster path={film.poster_path} />
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <p className="font-medium wrap-anywhere">{film.title}</p>
                        <p className="text-sm text-muted-foreground">
                          {film.release_date
                            ? `In theatres ${formatDate(film.release_date)}`
                            : "No release date"}
                        </p>
                      </div>
                      {film.removed_at === null ? (
                        <RemoveFilmForm film={film} />
                      ) : (
                        <Badge variant="outline">Removed</Badge>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </CardContent>
        </Card>
      ))}
    </>
  );
}
