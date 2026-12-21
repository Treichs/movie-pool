import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { EfficiencyNote } from "@/components/efficiency-note";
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
import { formatPoints, formatRatio } from "@/lib/format";
import { requirePlayer } from "@/lib/session";
import { getPlayerView, type PlayerSeason, type Totals } from "@/lib/standings";

export const metadata: Metadata = { title: "Player | The Movie Pool" };

export default async function PlayerPage({
  params,
}: {
  params: Promise<{ playerId: string }>;
}) {
  const session = await requirePlayer();
  const { playerId } = await params;
  const view = await getPlayerView(session, playerId);
  if (!view) notFound();
  const { player, season, current, league } = view;

  return (
    <>
      <h1 className="text-2xl font-semibold wrap-anywhere">
        {player.name}
        {player.id === session.player.id && " (you)"}
      </h1>

      {season && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between gap-4">
              <h2 className="wrap-anywhere">{season.name}</h2>
              {season.endedAt && <Badge variant="secondary">Ended</Badge>}
            </CardTitle>
            <CardDescription>
              {season.endedAt ? "Final season totals" : "Season totals from closed weeks"}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {current?.weeks.length ? (
              <>
                <Stats rows={seasonTotals(current)} />
                {current.standing.pending > 0 && <EfficiencyNote pending />}
                <WeeklyStats weeks={current.weeks} playerId={player.id} />
              </>
            ) : (
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>No results yet</EmptyTitle>
                  <EmptyDescription>
                    {current
                      ? "Results show up here once the first week closes."
                      : "This player was not in this season."}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>League totals</h2>
          </CardTitle>
          <CardDescription>Every season, from closed weeks</CardDescription>
        </CardHeader>
        <CardContent>
          <Stats rows={[["Seasons", league.seasons], ...sharedTotals(league)]} />
        </CardContent>
      </Card>
    </>
  );
}

type Row = [label: string, value: string | number];

const sharedTotals = (totals: Totals): Row[] => [
  ["Points", formatPoints(totals.points)],
  ["Films won", totals.filmsWon],
  ["Bid", `$${totals.bid}`],
  ["Spent", `$${totals.spent}`],
  ["Points per dollar", formatRatio(totals.pointsPerDollar)],
];

const seasonTotals = ({ standing, totals }: PlayerSeason): Row[] => [
  ["Place", standing.place],
  ...sharedTotals(totals),
  ["Efficiency rank", standing.efficiencyPlace ?? "None"],
  ["Money left", `$${standing.moneyLeft}`],
  ...(standing.pending > 0 ? [["Pending films", standing.pending] satisfies Row] : []),
];

function Stats({ rows }: { rows: Row[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="text-base font-medium tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function WeeklyStats({
  weeks,
  playerId,
}: {
  weeks: PlayerSeason["weeks"];
  playerId: string;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-medium">Week by week</h3>
      <Table aria-label="Week by week">
        <TableHeader>
          <TableRow>
            <TableHead>Week</TableHead>
            <TableHead className="text-right">Points</TableHead>
            <TableHead className="text-right">Rank</TableHead>
            <TableHead className="text-right">Won</TableHead>
            <TableHead className="text-right">Spent</TableHead>
            <TableHead className="text-right">Left</TableHead>
            <TableHead className="text-right">Bid</TableHead>
            <TableHead className="text-right">Points per dollar</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="tabular-nums">
          {weeks.map((week) => (
            <TableRow key={week.weekId}>
              <TableHead scope="row" className="h-auto p-2 font-normal">
                <Link
                  href={`/standings/${week.weekId}?from=${playerId}`}
                  className="-my-2 inline-block py-2 underline decoration-muted-foreground/50 underline-offset-4 hover:decoration-foreground"
                >
                  Week {week.weekNumber}
                </Link>
                {week.pending > 0 && (
                  <Badge variant="outline" className="mt-1 flex">
                    {week.pending} pending
                  </Badge>
                )}
              </TableHead>
              <TableCell className="text-right font-medium">
                {formatPoints(week.points)}
              </TableCell>
              <TableCell className="text-right">{week.rank}</TableCell>
              <TableCell className="text-right">{week.filmsWon}</TableCell>
              <TableCell className="text-right">${week.spent}</TableCell>
              <TableCell className="text-right">${week.moneyLeft}</TableCell>
              <TableCell className="text-right">${week.bid}</TableCell>
              <TableCell className="text-right">
                {formatRatio(week.pointsPerDollar)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  );
}
