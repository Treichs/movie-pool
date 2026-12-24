import Link from "next/link";

import { PlayerLink } from "@/components/player-link";
import { Poster } from "@/components/poster";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { formatDate, formatPoints, formatTorontoTime } from "@/lib/format";
import { champions } from "@/lib/game/awards";
import type { ScheduleWeek, SeasonView } from "@/lib/game/season";
import type { RunningSeason } from "@/lib/league";

const LINK =
  "-my-2 inline-block py-2 underline decoration-muted-foreground/50 underline-offset-4 hover:decoration-foreground";

/** The season being played: where it stands, this week, what is coming and what closed. */
export function SeasonTimeline({
  running: { results, schedule },
  playerId,
}: {
  running: RunningSeason;
  playerId: string;
}) {
  const { current, upcoming, closed } = schedule;

  return (
    <>
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-8">
        <div className="flex flex-col gap-2">
          <h1 className="page-title">League</h1>
          <p className="text-sm wrap-anywhere text-muted-foreground">
            {results.season.name}
            {current && `, week ${current.number}`}
          </p>
        </div>
        <SeasonFacts results={results} playerId={playerId} />
      </header>

      {current ? (
        <>
          <CurrentWeek week={current} />
          {upcoming.length > 0 && <ComingUp weeks={upcoming} />}
          {closed.length > 0 && (
            <Results weeks={closed} results={results} playerId={playerId} />
          )}
        </>
      ) : (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No weeks yet</EmptyTitle>
            <EmptyDescription>
              The season&apos;s weeks show up here once the commissioner adds them.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </>
  );
}

function SeasonFacts({ results, playerId }: { results: SeasonView; playerId: string }) {
  const { standings, weeks } = results;
  const leaders = champions(standings);
  const me = standings.find((row) => row.playerId === playerId);

  return (
    <div className="flex flex-col gap-1 text-sm tabular-nums md:items-end md:text-right">
      {leaders.length > 0 && (
        <p className="wrap-anywhere">
          {leaders.length > 1 ? "Tied for 1st: " : "In 1st: "}
          {leaders.map((leader, index) => (
            <span key={leader.playerId}>
              {index > 0 && ", "}
              <PlayerLink
                id={leader.playerId}
                name={leader.name}
                you={leader.playerId === playerId}
              />
            </span>
          ))}
          , {formatPoints(leaders[0].points)} points
        </p>
      )}
      {me && weeks.length > 0 && !leaders.includes(me) && (
        <p>
          Your place: {me.place} of {standings.length}, {formatPoints(me.points)} points
        </p>
      )}
      {me && <p className="font-semibold">You have ${me.moneyLeft} left.</p>}
      {weeks.length > 0 && (
        <Link href="/standings" className={LINK}>
          Full standings
        </Link>
      )}
    </div>
  );
}

function CurrentWeek({ week }: { week: ScheduleWeek }) {
  // The rulebook: a week with no films does not open.
  const bidding = week.state === "open" && week.films.some((film) => !film.removed);
  const closes = `${formatTorontoTime(week.closesAt)}, Toronto time`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2 className="flex items-center gap-3">
            Week {week.number}
            {bidding ? (
              <Badge>Open</Badge>
            ) : week.state === "closed" ? (
              <Badge variant="secondary">Closed</Badge>
            ) : (
              <Badge variant="outline">Not open</Badge>
            )}
          </h2>
        </CardTitle>
        <CardDescription>
          Weekend of {formatDate(week.weekendOf)}.{" "}
          {week.state === "upcoming"
            ? `Bidding opens ${formatTorontoTime(week.opensAt)}, Toronto time.`
            : `Bidding ${week.state === "closed" ? "closed" : "closes"} ${closes}.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {week.films.length === 0 ? (
          <p className="text-muted-foreground">No films yet.</p>
        ) : (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-x-3 gap-y-4 md:grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] md:gap-x-4">
            {week.films.map((film) => (
              <li key={film.id} className="flex flex-col items-start gap-2">
                <Poster path={film.posterPath} size="tile" />
                <p className="leading-snug font-medium wrap-anywhere">{film.title}</p>
                {film.removed && <Badge variant="outline">Removed</Badge>}
              </li>
            ))}
          </ul>
        )}
        <p>
          <Link href="/" className={LINK}>
            {bidding
              ? "Bid on these films"
              : week.state === "closed"
                ? "See every bid on these films"
                : "Go to this week"}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

function ComingUp({ weeks }: { weeks: ScheduleWeek[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Coming up</h2>
        </CardTitle>
        <CardDescription>
          The commissioner can add films to a week until its bidding closes.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="-my-4 divide-y">
          {weeks.map((week) => (
            <li key={week.id} className="flex flex-col gap-3 py-4">
              <div>
                <h3 className="font-medium">Week {week.number}</h3>
                <p className="text-muted-foreground">
                  Weekend of {formatDate(week.weekendOf)}. Bidding opens{" "}
                  {formatTorontoTime(week.opensAt)}, Toronto time.
                </p>
              </div>
              {week.films.length === 0 ? (
                <p className="text-muted-foreground">No films yet.</p>
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {week.films.map((film) => (
                    <li key={film.id} className="flex items-center gap-3">
                      <Poster path={film.posterPath} />
                      <p className="min-w-0 font-medium wrap-anywhere">{film.title}</p>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function Results({
  weeks,
  results,
  playerId,
}: {
  weeks: ScheduleWeek[];
  results: SeasonView;
  playerId: string;
}) {
  const names = new Map(results.standings.map((row) => [row.playerId, row.name]));

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Results so far</h2>
        </CardTitle>
        <CardDescription>Open a week to see every bid on it.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="-my-4 divide-y">
          {weeks.map((week) => (
            <li key={week.id} className="flex flex-col gap-3 py-4">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <h3 className="font-medium">
                  <Link href={`/standings/${week.id}?from=league`} className={LINK}>
                    Week {week.number}
                  </Link>
                </h3>
                <p className="text-muted-foreground">
                  Weekend of {formatDate(week.weekendOf)}
                </p>
              </div>
              <ul className="grid gap-x-6 gap-y-3 md:grid-cols-2">
                {week.films.map((film) => {
                  const owners = results.wins
                    .filter((win) => win.filmId === film.id)
                    .sort((a, b) => b.amount - a.amount);
                  return (
                    <li key={film.id} className="flex items-start gap-3">
                      <Poster path={film.posterPath} />
                      <div className="flex min-w-0 flex-col items-start gap-1">
                        <p className="font-medium wrap-anywhere">{film.title}</p>
                        {film.removed ? (
                          <Badge variant="outline">Removed</Badge>
                        ) : owners.length === 0 ? (
                          <p className="text-muted-foreground">Nobody bid on this film.</p>
                        ) : (
                          <>
                            {owners[0].score === null ? (
                              <Badge variant="outline">Pending</Badge>
                            ) : (
                              <p className="tabular-nums">
                                {formatPoints(owners[0].score)} points
                              </p>
                            )}
                            <p className="wrap-anywhere tabular-nums">
                              <span className="text-muted-foreground">Won by </span>
                              {owners.map((win, index) => (
                                <span key={win.playerId}>
                                  {index > 0 && ", "}
                                  <PlayerLink
                                    id={win.playerId}
                                    name={names.get(win.playerId) ?? ""}
                                    you={win.playerId === playerId}
                                  />{" "}
                                  ${win.amount}
                                </span>
                              ))}
                            </p>
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
