import { unstable_rethrow } from "next/navigation";

import { FilmOption } from "./film-search";
import { openingDays } from "../../../(this-week)/_components/week-input";
import { Skeleton } from "@/components/ui/skeleton";
import { moviesOpening, type TmdbFilm } from "@/lib/tmdb";

/** The most films the list offers; the search finds the rest. */
const MOST = 12;

/** TMDB's films for a week's weekend, less the ones already on that week. */
export async function OpeningFilms({
  week,
  onSlate,
}: {
  week: { id: string; number: number; weekend_of: string };
  onSlate: Record<number, number>;
}) {
  const { from, to } = openingDays(week.weekend_of);
  let films: TmdbFilm[] | null = null;
  try {
    films = await moviesOpening(from, to);
  } catch (error) {
    unstable_rethrow(error);
    // The page still works without the list, so say so and carry on.
    console.error(error);
  }

  if (!films) {
    return (
      <p className="measure text-sm text-muted-foreground">
        TMDB did not answer, so there is no list. Search for a film by its title.
      </p>
    );
  }
  // TMDB's date is a film's first release anywhere. One before this weekend is
  // back in theatres or opened abroad first, so it goes under the new films.
  const earlier = (film: TmdbFilm) => film.releaseDate !== null && film.releaseDate < from;
  const others = films
    .filter((film) => onSlate[film.tmdbId] !== week.number)
    .sort((a, b) => Number(earlier(a)) - Number(earlier(b)))
    .slice(0, MOST);
  if (others.length === 0) {
    return (
      <p className="measure text-sm text-muted-foreground">
        TMDB lists no other films for that weekend. Search for a film by its title.
      </p>
    );
  }
  return (
    <ul className="-my-3 divide-y">
      {others.map((film) => (
        <FilmOption
          key={film.tmdbId}
          film={film}
          week={week}
          onSlate={onSlate}
          earlier={earlier(film)}
        />
      ))}
    </ul>
  );
}

export function OpeningFilmsLoading() {
  return (
    <div role="status" className="flex flex-col gap-6">
      <span className="sr-only">Loading films from TMDB</span>
      {[0, 1, 2].map((row) => (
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
