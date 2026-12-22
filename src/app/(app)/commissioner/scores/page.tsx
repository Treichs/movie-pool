import type { Metadata } from "next";
import Link from "next/link";

import { EndSeasonForm, ScoreForm } from "./_components/score-forms";
import { Poster } from "@/components/poster";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDate, formatPoints, formatTorontoTime } from "@/lib/format";
import { filmScore } from "@/lib/game/score";
import { weekState } from "@/lib/game/week";
import { requireCommissioner } from "@/lib/session";

export const metadata: Metadata = { title: "Scores | The Movie Pool" };

const linkClass =
  "underline decoration-muted-foreground/50 underline-offset-4 hover:decoration-foreground";

export default async function ScoresPage() {
  const { supabase } = await requireCommissioner();
  const { data: season, error } = await supabase
    .from("seasons")
    .select(
      `id, name, previews_counted, weeks(id, number, weekend_of, opens_at, closes_at,
      films(id, title, poster_path, removed_at, gross_m, tomatometer))`
    )
    .is("ended_at", null)
    .maybeSingle();
  if (error) throw error;

  if (!season) {
    return (
      <>
        <h1 className="text-2xl font-semibold">Scores</h1>
        <p className="text-muted-foreground">
          No season is running, and an ended season&apos;s scores can&apos;t change.{" "}
          <Link href="/commissioner/season" className={linkClass}>
            Set up the next one
          </Link>
          .
        </p>
      </>
    );
  }

  const now = new Date();
  const weeks = [...season.weeks].sort((a, b) => a.number - b.number);
  // Closed weeks only: an open week's slate says nothing yet about bids, and stays that way.
  const films = weeks
    .filter((week) => weekState(week, now) === "closed")
    .flatMap((week) =>
      week.films
        .filter((film) => film.removed_at === null)
        .map((film) => ({ ...film, week: week.number, weekendOf: week.weekend_of }))
        .sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id))
    );
  const toScore = films.filter((film) => film.tomatometer === null);
  const locked = films.filter((film) => film.tomatometer !== null)
    .sort((a, b) => b.week - a.week);
  const lastClose = weeks.at(-1)?.closes_at;
  const canEnd = weeks.every((week) => weekState(week, now) === "closed");

  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Scores</h1>
        <p className="text-sm text-muted-foreground">
          {season.name}. Films from weeks whose bidding has closed.
        </p>
      </header>

      <p className="rounded-lg border bg-card p-3 text-sm">
        {season.previews_counted
          ? "Previews count this season: include preview showings from Thursday, never earlier ones."
          : "Previews don't count this season: enter the gross without preview showings."}{" "}
        Enter the gross in millions of dollars, as of Monday morning.
      </p>

      <FilmList
        title="To score"
        description="No Tomatometer yet. Leave the Tomatometer empty and the film stays pending: it scores nothing until it has one."
        empty={
          films.length === 0
            ? "No week has closed yet."
            : "Every film has a Tomatometer."
        }
        films={toScore}
      />
      {locked.length > 0 && (
        <FilmList
          title="Locked"
          description="Saving again corrects a score, and the standings follow."
          films={locked}
        />
      )}

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>End the season</h2>
          </CardTitle>
          <CardDescription>
            {canEnd
              ? "After the last week's scores. A film with no Tomatometer by then is refunded."
              : lastClose &&
                `The season can end once its last week closes, ${formatTorontoTime(lastClose)} Toronto time.`}
          </CardDescription>
        </CardHeader>
        {canEnd && (
          <CardContent>
            <EndSeasonForm
              season={{ id: season.id, name: season.name }}
              refunded={toScore.map(({ id, title, week }) => ({ id, title, week }))}
            />
          </CardContent>
        )}
      </Card>
    </>
  );
}

type Film = {
  id: string;
  title: string;
  poster_path: string | null;
  gross_m: number | null;
  tomatometer: number | null;
  week: number;
  weekendOf: string;
};

function FilmList({
  title,
  description,
  empty,
  films,
}: {
  title: string;
  description: string;
  empty?: string;
  films: Film[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {films.length === 0 ? (
          <p className="text-sm text-muted-foreground">{empty}</p>
        ) : (
          <ul className="-my-3 divide-y">
            {films.map((film) => {
              const score =
                film.gross_m === null ? null : filmScore(film.gross_m, film.tomatometer);
              return (
                <li key={film.id} className="flex flex-col gap-3 py-4">
                  <div className="flex items-center gap-3">
                    <Poster path={film.poster_path} />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <h3 className="font-medium wrap-anywhere">{film.title}</h3>
                      <p className="text-sm text-muted-foreground">
                        Week {film.week}, weekend of {formatDate(film.weekendOf)}
                      </p>
                    </div>
                    {score !== null ? (
                      <Badge variant="secondary" className="tabular-nums">
                        {formatPoints(score)} points
                      </Badge>
                    ) : (
                      <Badge variant="outline">
                        {film.gross_m === null ? "Not scored" : "Pending"}
                      </Badge>
                    )}
                  </div>
                  <ScoreForm
                    // A fresh form once a save comes back, showing what was stored.
                    key={`${film.gross_m}\n${film.tomatometer}`}
                    film={film}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
