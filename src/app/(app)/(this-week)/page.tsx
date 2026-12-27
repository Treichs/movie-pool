import type { Metadata } from "next";

import { AutoRefresh } from "../_components/auto-refresh";
import { draftKey } from "../_components/bid-draft";
import { BidForm } from "../_components/bid-form";
import { TimeLeft } from "../_components/time-left";
import { FilmBoard, FilmCard } from "@/components/film-card";
import { Badge } from "@/components/ui/badge";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { formatDate, formatTorontoTime } from "@/lib/format";
import { requirePlayer } from "@/lib/session";
import { getWeekView, type WeekView } from "@/lib/week";

export const metadata: Metadata = { title: "This week | The Movie Pool" };

export default async function ThisWeekPage() {
  const session = await requirePlayer();
  const view = await getWeekView(session);

  if (!view) {
    return (
      <>
        <AutoRefresh at={null} />
        <h1 className="page-title">This week</h1>
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No season is running</EmptyTitle>
            <EmptyDescription>
              Films to bid on show up here once the commissioner starts one.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </>
    );
  }

  const { season, week, state, films, results } = view;
  const live = films.filter((film) => film.removed_at === null);
  // The rulebook: a week with no films does not open.
  const bidding = state === "open" && live.length > 0;
  // The form already lists the films still up for bids.
  const listed = films.filter((film) => !bidding || film.removed_at !== null);
  const nextMoment = {
    upcoming: week.opens_at,
    open: week.closes_at,
    closed: view.next?.opens_at ?? null,
  }[state];

  return (
    <>
      <AutoRefresh at={nextMoment} />
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-8">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <h1 className="page-title">
              Week {week.number}
            </h1>
            {bidding ? (
              <Badge>Open</Badge>
            ) : state === "closed" ? (
              <Badge variant="secondary">Closed</Badge>
            ) : (
              <Badge variant="outline">Not open</Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            {season.name}, weekend of {formatDate(week.weekend_of)}
          </p>
        </div>
        <WeekTimes view={view} bidding={bidding} />
      </header>

      {live.length === 0 && (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No films this week</EmptyTitle>
            {state !== "closed" && (
              <EmptyDescription>
                If the commissioner adds one, you can bid on it here until bidding closes.
              </EmptyDescription>
            )}
          </EmptyHeader>
        </Empty>
      )}
      {bidding && (
        <BidForm
          key={draftKey(session.player.id, week.id)}
          weekId={week.id}
          minBid={season.min_bid}
          remaining={view.remaining}
          films={live.map((film) => ({
            id: film.id,
            title: film.title,
            posterPath: film.poster_path,
            inTheatres: film.release_date && formatDate(film.release_date),
          }))}
          myBids={view.myBids}
          draftKey={draftKey(session.player.id, week.id)}
        />
      )}
      {listed.length > 0 && (
        <FilmBoard>
          {listed.map((film, index) => (
            <FilmCard
              key={film.id}
              film={film}
              bids={results?.[film.id]}
              myBid={view.myBids[film.id]}
              playerId={session.player.id}
              // The whole board has turned within five seconds, however long it is.
              reveal={{
                key: `reveal-${week.id}`,
                delay: 400 + index * Math.min(800, 3_000 / listed.length),
              }}
            />
          ))}
        </FilmBoard>
      )}
    </>
  );
}

function WeekTimes({
  view: { week, state, remaining, next },
  bidding,
}: {
  view: WeekView;
  bidding: boolean;
}) {
  const closes = `${formatTorontoTime(week.closes_at)}, Toronto time`;

  if (bidding) {
    return (
      <div className="flex flex-col gap-2 md:items-end">
        <p className="text-xl font-medium tabular-nums">
          <TimeLeft until={week.closes_at} />
        </p>
        <p className="text-sm">Bidding closes {closes}.</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1 text-sm md:text-right">
      {state === "upcoming" && (
        <p>Bidding opens {formatTorontoTime(week.opens_at)}, Toronto time.</p>
      )}
      <p>
        Bidding {state === "closed" ? "closed" : "closes"} {closes}.
      </p>
      {state === "closed" && next && (
        <p>
          Week {next.number} opens {formatTorontoTime(next.opens_at)}, Toronto time.
        </p>
      )}
      <p className="font-semibold">You have ${remaining} left to bid.</p>
    </div>
  );
}
