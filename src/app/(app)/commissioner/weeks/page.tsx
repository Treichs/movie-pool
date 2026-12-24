import { ChevronRightIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { JumpToWeek } from "./_components/jump-to-week";
import { getSlate, type SlateWeek } from "./_components/season-slate";
import { WeekBadge } from "./_components/week-badge";
import { Poster } from "@/components/poster";
import { Card } from "@/components/ui/card";
import { formatDate, formatTorontoTime } from "@/lib/format";
import { requireCommissioner } from "@/lib/session";

export const metadata: Metadata = { title: "Films and weeks | The Movie Pool" };

/** The most posters a row shows before it counts the rest. */
const POSTERS = 5;

const rowId = (week: { id: string }) => `week-${week.id}`;

export default async function WeeksPage() {
  const { supabase } = await requireCommissioner();
  const slate = await getSlate(supabase, new Date());

  if (!slate) {
    return (
      <>
        <h1 className="page-title">Films and weeks</h1>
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

  // Past weeks stay above; a long season opens on the first one still to close.
  const next = slate.weeks.findIndex(({ state }) => state !== "closed");

  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="page-title">Films and weeks</h1>
        <p className="text-sm text-muted-foreground">
          {slate.name}. Choose a week to set its films and bidding times. All times are Toronto
          time.
        </p>
      </header>

      <Card className="gap-0 py-0">
        <ul className="divide-y">
          {slate.weeks.map((week) => (
            <WeekRow key={week.id} week={week} />
          ))}
        </ul>
      </Card>
      {next > 0 && <JumpToWeek rowId={rowId(slate.weeks[next])} />}
    </>
  );
}

const TIME = {
  upcoming: ["Opens", "opens_at"],
  open: ["Closes", "closes_at"],
  closed: ["Closed", "closes_at"],
} as const;

function WeekRow({ week }: { week: SlateWeek }) {
  const films = week.films.filter((film) => film.removed_at === null);
  const [verb, moment] = TIME[week.state];

  return (
    <li
      id={rowId(week)}
      // Clears the floating menu when the list jumps here.
      className="relative flex scroll-mt-4 items-center gap-3 p-4 transition-colors hover:bg-muted has-focus-visible:bg-muted has-focus-visible:ring-3 has-focus-visible:ring-ring has-focus-visible:ring-inset md:scroll-mt-24"
    >
      <div className="grid min-w-0 flex-1 gap-3 md:grid-cols-[13rem_1fr_auto] md:items-center md:gap-6">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <h2 className="text-lg leading-snug font-semibold tracking-tight">
              {/* The link covers the whole row, so all of it can be tapped. */}
              <Link
                href={`/commissioner/weeks/${week.id}`}
                className="outline-none after:absolute after:inset-0"
              >
                Week {week.number}
              </Link>
            </h2>
            <WeekBadge state={week.state} />
          </div>
          <p className="text-sm text-muted-foreground">
            Weekend of {formatDate(week.weekend_of)}
          </p>
        </div>

        {films.length > 0 && (
          <div className="flex items-center gap-2">
            {films.slice(0, POSTERS).map((film) => (
              <Poster key={film.id} path={film.poster_path} />
            ))}
            {films.length > POSTERS && (
              <span aria-hidden className="text-sm text-muted-foreground tabular-nums">
                +{films.length - POSTERS}
              </span>
            )}
          </div>
        )}

        <p className="text-sm text-muted-foreground md:col-start-3 md:text-right">
          <span className={films.length === 0 ? undefined : "text-foreground"}>
            {films.length === 0
              ? "No films yet"
              : films.length === 1
                ? "1 film"
                : `${films.length} films`}
          </span>
          <span className="md:block">
            <span className="md:hidden">. </span>
            {verb} {formatTorontoTime(week[moment])}
          </span>
        </p>
      </div>
      <ChevronRightIcon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
    </li>
  );
}
