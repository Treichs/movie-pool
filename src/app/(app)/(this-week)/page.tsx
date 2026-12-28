import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { AutoRefresh } from "../_components/auto-refresh";
import { draftKey, scoreDraftKey } from "../_components/bid-draft";
import { BidForm } from "../_components/bid-form";
import { ForgetGone } from "../_components/forget-gone";
import { TimeLeft } from "../_components/time-left";
import { WeekBoxes } from "../_components/week-boxes";
import { FilmMenu } from "./_components/film-menu";
import { WeekPanel } from "./_components/film-panel";
import { WeekControls, WeekLinks } from "./_components/week-controls";
import { FilmBoard, FilmCard } from "@/components/film-card";
import { Badge } from "@/components/ui/badge";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { formatDate, formatTorontoTime } from "@/lib/format";
import { onWeeks } from "@/lib/game/week-row";
import { requirePlayer } from "@/lib/session";
import { getWeekView, type WeekView } from "@/lib/week";

export const metadata: Metadata = { title: "This week | The Movie Pool" };

export default async function ThisWeekPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string | string[] }>;
}) {
  const session = await requirePlayer();
  const { week: asked } = await searchParams;
  const view = Array.isArray(asked) ? null : await getWeekView(session, asked);
  if (asked !== undefined && (!view || view.season.ended_at !== null)) notFound();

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

  const { season, week, state, films, results, budget, controls } = view;
  const held = budget.heldOn.length > 0 ? budget.left - budget.canBid : 0;
  const live = films.filter((film) => film.removed_at === null);
  const liveIds = live.map((film) => film.id);
  const bidding = state === "open" && live.length > 0;
  // The commissioner's empty week has the header it will have with films, so adding
  // the first one doesn't move the panel under it.
  const counting = bidding || (controls !== null && state === "open");
  const money = <MoneyLeft budget={budget} held={held} />;
  // The form already lists the films still up for bids.
  const listed = films.filter((film) => !bidding || film.removed_at !== null);
  const menuFor = ({ id, title, removed_at }: (typeof films)[number]) =>
    controls && removed_at === null && { menu: <FilmMenu film={{ id, title }} /> };

  const content = (
    <>
      <AutoRefresh at={view.refreshAt} />
      <ForgetGone weekId={week.id} filmIds={liveIds} readAt={view.readAt} />
      <WeekBoxes boxes={view.boxes} selectedId={week.id} />
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-8">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <h1 className="page-title" {...(controls && { id: "week-title", tabIndex: -1 })}>
              Week {week.number}
            </h1>
            {state === "open" ? (
              <Badge>Open</Badge>
            ) : (
              <Badge variant="secondary">Closed</Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            {season.name}, weekend of {formatDate(week.weekend_of)}
          </p>
        </div>
        <WeekTimes view={view} counting={counting} money={money} />
      </header>

      {controls && <WeekPanel />}
      {counting && !bidding && <div className="text-sm">{money}</div>}
      {live.length === 0 && !counting && (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No films this week</EmptyTitle>
            {state === "open" && (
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
          weekNumber={week.number}
          minBid={season.min_bid}
          remaining={budget.canBid}
          held={held > 0 ? `$${held} held ${onWeeks(budget.heldOn)}` : null}
          films={live.map((film) => ({
            id: film.id,
            title: film.title,
            posterPath: film.poster_path,
            inTheatres: film.release_date && formatDate(film.release_date),
            ...menuFor(film),
          }))}
          readAt={view.readAt}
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
              playerId={session.player.id}
              {...menuFor(film)}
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
  if (!controls) return content;

  return (
    <WeekControls
      week={{
        id: week.id,
        number: week.number,
        weekend_of: week.weekend_of,
        closes_at: week.closes_at,
        state,
      }}
      controls={controls}
      bids={{
        draftKey: draftKey(session.player.id, week.id),
        saved: view.myBids,
        filmIds: liveIds,
      }}
      scores={{
        draftKey: scoreDraftKey(session.player.id, week.id),
        previewsCounted: season.previews_counted,
        films: live.map(({ id, title, gross_m, tomatometer }) => ({
          id,
          title,
          gross_m,
          tomatometer,
        })),
      }}
    >
      {content}
    </WeekControls>
  );
}

function WeekTimes({
  view: { week, state, controls },
  counting,
  money,
}: {
  view: WeekView;
  /** Shows the time left, and leaves the money to the bids below. */
  counting: boolean;
  money: ReactNode;
}) {
  const closes = `${formatTorontoTime(week.closes_at)}, Toronto time`;

  if (counting) {
    return (
      <div className="flex flex-col gap-2 md:items-end">
        <p className="text-xl font-medium tabular-nums">
          <TimeLeft until={week.closes_at} />
        </p>
        <p className="text-sm">Bidding closes {closes}.</p>
        {controls && <WeekLinks />}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1 text-sm md:text-right">
      <p>
        Bidding {state === "closed" ? "closed" : "closes"} {closes}.
      </p>
      {controls && <WeekLinks />}
      {money}
    </div>
  );
}

function MoneyLeft({ budget, held }: { budget: WeekView["budget"]; held: number }) {
  return (
    <p>
      <span className="font-semibold">You have ${budget.left} left.</span>
      {held > 0 && ` $${held} is held by your bids ${onWeeks(budget.heldOn)}.`}
    </p>
  );
}
