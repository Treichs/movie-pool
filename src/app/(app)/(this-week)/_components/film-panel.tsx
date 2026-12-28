"use client";

import { PlusIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";

import { FilmOption, FilmSearch } from "./film-search";
import { ScoreGrid } from "./score-grid";
import { useWeekControls } from "./week-controls";
import { MOST_OPENING, type OpeningFilm, openingDays } from "./week-input";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/format";

/** The one spot under the week's title for what the commissioner is working on. */
export function WeekPanel() {
  const { week, scores, panelOpen, setPanelOpen } = useWeekControls();

  /** The pressed button leaves, so the control named by `focusId` takes the focus. */
  function show(open: boolean, focusId: string) {
    flushSync(() => setPanelOpen(open));
    document.getElementById(focusId)?.focus({ preventScroll: true });
  }

  if (week.state === "closed") {
    if (!panelOpen || scores.films.length === 0) return null;
    return <ScoreGrid key={scores.draftKey} onHide={() => show(false, "score-link")} />;
  }
  if (panelOpen) return <FilmPanel key={week.id} onDone={() => show(false, "add-a-film")} />;
  return (
    <Button
      id="add-a-film"
      type="button"
      variant="ghost"
      onClick={() => show(true, "add-films")}
      className="-mx-px h-auto justify-start gap-4 rounded-xl! px-0!"
    >
      <span className="grid size-12 place-items-center rounded-md bg-secondary">
        <PlusIcon aria-hidden className="size-5" />
      </span>
      Add a film
    </Button>
  );
}

/** That weekend's films from TMDB, asked for once each time the panel opens, and a search. */
function FilmPanel({ onDone }: { onDone: () => void }) {
  const { week } = useWeekControls();
  const days = openingDays(week.weekend_of);
  const [films, setFilms] = useState<OpeningFilm[] | "failed" | null>(null);
  const [added, setAdded] = useState("");

  useEffect(() => {
    const asked = new AbortController();
    async function ask() {
      let next: OpeningFilm[] | "failed" = "failed";
      try {
        const answer = await fetch(`/commissioner/opening-films?week=${week.id}`, {
          signal: asked.signal,
        });
        if (answer.ok) next = await answer.json();
      } catch {
        // No connection, or a page to sign in on. The search still works.
      }
      if (!asked.signal.aborted) setFilms(next);
    }
    void ask();
    return () => asked.abort();
  }, [week.id]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2 id="add-films" tabIndex={-1}>
            Add films to week {week.number}
          </h2>
        </CardTitle>
        <CardDescription>
          TMDB&apos;s US releases from {formatDate(days.from)} to {formatDate(days.to)}, most
          popular first. Add the ones opening wide.
        </CardDescription>
        <CardAction>
          <Button type="button" variant="outline" onClick={onDone}>
            Done
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {films === null ? (
          <OpeningFilmsLoading />
        ) : films === "failed" ? (
          <p className="measure text-sm text-muted-foreground">
            TMDB did not answer, so there is no list. Search for a film by its title.
          </p>
        ) : films.length === 0 ? (
          <p className="measure text-sm text-muted-foreground">
            TMDB lists no films for that weekend. Search for a film by its title.
          </p>
        ) : (
          <ul className="-my-3 divide-y">
            {films.map((film) => (
              <FilmOption key={film.tmdbId} film={film} onAdded={setAdded} />
            ))}
          </ul>
        )}
        <Separator />
        <FilmSearch onAdded={setAdded} />
        <p role="status" className="sr-only">
          {added}
        </p>
      </CardContent>
    </Card>
  );
}

/** A full list's worth of rows, so the search under it stays put when the films arrive. */
function OpeningFilmsLoading() {
  return (
    <div role="status" className="flex flex-col gap-6">
      <span className="sr-only">Loading films from TMDB</span>
      {Array.from({ length: MOST_OPENING }, (_, row) => (
        <div key={row} aria-hidden className="flex items-center gap-3">
          <Skeleton className="aspect-2/3 w-12" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-28" />
          </div>
        </div>
      ))}
    </div>
  );
}
