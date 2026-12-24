"use client";

import { addFilm, searchFilms } from "../actions";
import { Poster } from "@/components/poster";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { announced, useActionForm } from "@/components/use-action-form";
import { formatDate } from "@/lib/format";
import type { TmdbFilm } from "@/lib/tmdb";

/** The week a film is being added to. */
type Week = { id: string; number: number };

/** The week number of each film on this season's slate, by TMDB id. */
type OnSlate = Record<number, number>;

/** A TMDB film, with a button that adds it to the week unless it is on the slate. */
export function FilmOption({
  film,
  week,
  onSlate,
  earlier = false,
}: {
  film: TmdbFilm;
  week: Week;
  onSlate: OnSlate;
  /** Its first release was before this weekend, so it is back or opened elsewhere first. */
  earlier?: boolean;
}) {
  const placed = onSlate[film.tmdbId];

  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <Poster path={film.posterPath} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h3 className="font-medium wrap-anywhere">{film.title}</h3>
        <p className="text-sm text-muted-foreground">
          {film.releaseDate
            ? [
                earlier ? "First released" : "In theatres",
                `${formatDate(film.releaseDate)},`,
                film.releaseDate.slice(0, 4),
              ].join(" ")
            : "No release date yet"}
        </p>
      </div>
      {placed === undefined ? (
        <AddFilmForm film={film} week={week} />
      ) : (
        <p className="text-sm text-muted-foreground">
          {placed === week.number ? "On this week" : `On week ${placed}`}
        </p>
      )}
    </li>
  );
}

function AddFilmForm({ film, week }: { film: TmdbFilm; week: Week }) {
  const form = useActionForm(announced(addFilm));
  const error = form.errorFor("week") ?? form.formError;

  return (
    // The button stays on the film's row and a refusal takes a line of its own.
    <form onSubmit={form.onSubmit} noValidate className="contents">
      <input type="hidden" name="week" value={week.id} />
      <input type="hidden" name="tmdb_id" value={film.tmdbId} />
      <input type="hidden" name="title" value={film.title} />
      <input type="hidden" name="poster_path" value={film.posterPath ?? ""} />
      <input type="hidden" name="release_date" value={film.releaseDate ?? ""} />
      <Button type="submit" size="lg" className="h-11" disabled={form.pending}>
        {form.pending && <Spinner />}
        Add<span className="sr-only"> {film.title}</span>
      </Button>
      <FieldError className="basis-full">{error}</FieldError>
    </form>
  );
}

/** A search of TMDB by title, for a film the weekend's list does not have. */
export function FilmSearch({ week, onSlate }: { week: Week; onSlate: OnSlate }) {
  const search = useActionForm(searchFilms);
  const error = search.errorFor("query") ?? search.formError;
  const films = search.result?.ok ? search.result.data : null;

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={search.onSubmit} noValidate role="search">
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="query">Search for another film</FieldLabel>
          <div className="flex gap-2">
            <Input
              id="query"
              name="query"
              type="search"
              autoComplete="off"
              aria-invalid={!!error}
              aria-describedby={error ? "query-error" : undefined}
              className="h-11"
            />
            <Button
              type="submit"
              variant="outline"
              size="lg"
              className="h-11"
              disabled={search.pending}
            >
              {search.pending && <Spinner />}
              Search
            </Button>
          </div>
          <FieldError id="query-error">{error}</FieldError>
        </Field>
      </form>

      <div aria-live="polite" className="flex flex-col gap-4 empty:hidden">
        {films && (
          <p className="text-sm text-muted-foreground">
            {films.length === 0
              ? "TMDB has no film by that title."
              : films.length === 1
                ? "1 film found."
                : `${films.length} films found.`}
          </p>
        )}
        {films && films.length > 0 && (
          <ul className="-my-3 divide-y">
            {films.map((film) => (
              <FilmOption key={film.tmdbId} film={film} week={week} onSlate={onSlate} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
