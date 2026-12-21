import Link from "next/link";

import { PlayerLink } from "@/components/player-link";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate, formatPoints, formatRatio } from "@/lib/format";
import type { AwardHolder, SeasonView } from "@/lib/standings";

/** A season's standings, awards and weeks. `playerId` is who is looking. */
export function SeasonResults({
  title,
  view,
  playerId,
}: {
  title: string;
  view: SeasonView;
  playerId: string;
}) {
  const { season, weeks } = view;
  const ended = season.endedAt !== null;

  return (
    <>
      <header className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold">{title}</h1>
          {ended && <Badge variant="secondary">Ended</Badge>}
        </div>
        <p className="text-sm wrap-anywhere text-muted-foreground">
          {season.name}
          {ended
            ? ", final results"
            : weeks.length > 0 && `, after week ${weeks.at(-1)!.number}`}
        </p>
      </header>

      {weeks.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No results yet</EmptyTitle>
            <EmptyDescription>
              Standings show up here once the first week closes.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <StandingsTable view={view} playerId={playerId} />
          <Award
            title="Best Efficiency"
            description="The most points per dollar on one film."
            verb="wins"
            holders={view.best}
            ended={ended}
            playerId={playerId}
          />
          <Award
            title="Dessert Prize"
            description="The fewest points per dollar on one film."
            verb="pays"
            holders={view.dessert}
            ended={ended}
            playerId={playerId}
          />
          <Weeks weeks={weeks} />
        </>
      )}
    </>
  );
}

function StandingsTable({ view, playerId }: { view: SeasonView; playerId: string }) {
  return (
    <section className="flex flex-col gap-2">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Place</TableHead>
            <TableHead>Player</TableHead>
            <TableHead className="text-right">Points</TableHead>
            <TableHead className="text-right">Left</TableHead>
            <TableHead className="text-right">Spent</TableHead>
            <TableHead className="text-right">Efficiency</TableHead>
            <TableHead className="text-right">Efficiency rank</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="tabular-nums">
          {view.standings.map((row) => (
            <TableRow key={row.playerId}>
              <TableCell>{row.place}</TableCell>
              <TableCell className="min-w-32 whitespace-normal wrap-anywhere">
                <PlayerLink
                  id={row.playerId}
                  name={row.name}
                  you={row.playerId === playerId}
                />
                {row.pending > 0 && (
                  <Badge variant="outline" className="mt-1 flex">
                    {row.pending} pending
                  </Badge>
                )}
              </TableCell>
              <TableCell className="text-right font-medium">
                {formatPoints(row.points)}
              </TableCell>
              <TableCell className="text-right">${row.moneyLeft}</TableCell>
              <TableCell className="text-right">${row.spent}</TableCell>
              <TableCell className="text-right">{formatRatio(row.efficiency)}</TableCell>
              <TableCell className="text-right">{row.efficiencyPlace ?? "None"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="text-sm text-muted-foreground">
        Efficiency is points per dollar spent on films that have a score.
        {view.standings.some((row) => row.pending > 0) &&
          " A pending film has no score yet: its cost is spent, and its points come later."}
      </p>
    </section>
  );
}

function Award({
  title,
  description,
  verb,
  holders,
  ended,
  playerId,
}: {
  title: string;
  description: string;
  verb: "wins" | "pays";
  holders: AwardHolder[];
  ended: boolean;
  playerId: string;
}) {
  const several = holders.length > 1;
  const money = holders.some((holder) => holder.money > 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
        <CardDescription>
          {description} Bids at the minimum don&apos;t count.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {holders.length === 0 ? (
          <p>{ended ? "Nobody qualified." : "Nobody qualifies yet."}</p>
        ) : (
          <>
            <h3 className="font-medium">
              {ended
                ? several ? "Winners" : "Winner"
                : several ? "Current leaders" : "Current leader"}
            </h3>
            <ul className="flex flex-col gap-2">
              {holders.map((holder) => (
                <li key={holder.playerId} className="wrap-anywhere tabular-nums">
                  <PlayerLink
                    id={holder.playerId}
                    name={holder.name}
                    you={holder.playerId === playerId}
                  />
                  : {formatRatio(holder.ratio)} on {holder.films.join(" and ")}
                  {holder.money > 0 && `, ${verb} $${holder.money}`}
                </li>
              ))}
            </ul>
            {money && !ended && (
              <p className="text-muted-foreground">
                The money is provisional until the season ends.
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Weeks({ weeks }: { weeks: SeasonView["weeks"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Week by week</h2>
        </CardTitle>
        <CardDescription>Open a week to see every bid and score.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="-my-2 divide-y">
          {weeks.toReversed().map((week) => (
            <li key={week.id}>
              <Link
                href={`/standings/${week.id}`}
                className="-mx-2 flex min-h-11 items-center gap-2 rounded-md px-2 hover:bg-muted"
              >
                <span className="font-medium underline decoration-muted-foreground/50 underline-offset-4">
                  Week {week.number}
                </span>
                <span className="text-muted-foreground">
                  Weekend of {formatDate(week.weekendOf)}
                </span>
                {week.pending > 0 && (
                  <Badge variant="outline" className="ml-auto">
                    {week.pending} pending
                  </Badge>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
