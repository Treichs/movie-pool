import type { Metadata } from "next";
import Link from "next/link";

import { SeasonTimeline } from "./_components/season-timeline";
import { PlayerLink } from "@/components/player-link";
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
import { formatPoints, formatRatio } from "@/lib/format";
import type { LeagueView, RecordHolder } from "@/lib/game/league";
import { getLeagueView } from "@/lib/league";
import { requirePlayer } from "@/lib/session";

export const metadata: Metadata = { title: "League | The Movie Pool" };

const count = (value: number, one: string) => `${value} ${one}${value === 1 ? "" : "s"}`;

const RECORDS: {
  key: keyof LeagueView["records"];
  title: string;
  format: (value: number) => string;
}[] = [
  {
    key: "highestSeasonTotal",
    title: "Highest season total",
    format: (value) => `${formatPoints(value)} points`,
  },
  {
    key: "bestFilmScore",
    title: "Best single-film score",
    format: (value) => `${formatPoints(value)} points`,
  },
  {
    key: "bestFilmPointsPerDollar",
    title: "Best single-film points per dollar",
    format: formatRatio,
  },
  {
    key: "mostFilmsWon",
    title: "Most films won in a season",
    format: (value) => count(value, "film"),
  },
  {
    key: "mostChampionships",
    title: "Most championships",
    format: (value) => count(value, "championship"),
  },
];

export default async function LeaguePage() {
  const session = await requirePlayer();
  const { seasons, records, running } = await getLeagueView(session);
  const playerId = session.player.id;

  return (
    <>
      {running ? (
        <SeasonTimeline running={running} playerId={playerId} />
      ) : (
        <h1 className="page-title">League</h1>
      )}
      {seasons.length > 0 ? (
        <>
          <PastSeasons seasons={seasons} playerId={playerId} />
          <Records records={records} playerId={playerId} />
        </>
      ) : (
        !running && (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>No past seasons yet</EmptyTitle>
              <EmptyDescription>
                Champions and records show up here once a season ends.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )
      )}
    </>
  );
}

function PastSeasons({
  seasons,
  playerId,
}: {
  seasons: LeagueView["seasons"];
  playerId: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Past seasons</h2>
        </CardTitle>
        <CardDescription>Open a season to see its standings and weeks.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="-my-3 divide-y">
          {seasons.map(({ id, name, played, champions }) => (
            <li key={id} className="flex flex-col gap-3 py-3 wrap-anywhere">
              <h3 className="font-medium">
                <Link
                  href={`/seasons/${id}`}
                  className="-my-2 inline-block py-2 underline decoration-muted-foreground/50 underline-offset-4 hover:decoration-foreground"
                >
                  {name}
                </Link>
              </h3>
              {champions.length === 0 ? (
                <p className="text-muted-foreground">
                  {played
                    ? "No champion: nobody scored."
                    : "No champion: the season ended before a week closed."}
                </p>
              ) : (
                <>
                  <p className="text-muted-foreground">
                    {champions.length > 1 ? "Champions, tied for 1st" : "Champion"}
                  </p>
                  <ul className="flex flex-col gap-3">
                    {champions.map((champion) => (
                      <li key={champion.playerId} className="tabular-nums">
                        <PlayerLink
                          id={champion.playerId}
                          name={champion.name}
                          you={champion.playerId === playerId}
                        />
                        : {formatPoints(champion.points)} points
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function Records({
  records,
  playerId,
}: {
  records: LeagueView["records"];
  playerId: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Records</h2>
        </CardTitle>
        <CardDescription>
          From the past seasons above. A running season counts once it ends.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="-my-3 divide-y">
          {RECORDS.map(({ key, title, format }) => {
            const record = records[key];
            return (
              <li key={key} className="flex flex-col gap-3 py-3">
                <div>
                  <h3 className="text-muted-foreground">{title}</h3>
                  <p className="text-base font-medium tabular-nums">
                    {record ? format(record.value) : "None"}
                  </p>
                  {key === "bestFilmPointsPerDollar" && (
                    <p className="text-muted-foreground">
                      Bids at the season&apos;s minimum don&apos;t count.
                    </p>
                  )}
                </div>
                {record && (
                  <ul className="flex flex-col gap-3">
                    {record.holders.map((holder, index) => (
                      <li key={index} className="wrap-anywhere">
                        <PlayerLink
                          id={holder.playerId}
                          name={holder.name}
                          you={holder.playerId === playerId}
                        />
                        {where(holder)}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

const where = ({ film, season }: RecordHolder) =>
  [film, season?.name].flatMap((part) => (part ? `, ${part}` : [])).join("");
