"use client";

import { type ReactNode, type RefObject, useLayoutEffect, useRef } from "react";

import { addFilm, searchFilms } from "../actions";
import { useWeekControls } from "./week-controls";
import { type OpeningFilm, searchProblems } from "./week-input";
import { Poster } from "@/components/poster";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { announced, useActionForm } from "@/components/use-action-form";
import { formatDate } from "@/lib/format";
import type { TmdbFilm } from "@/lib/tmdb";

/** A TMDB film, with a button that adds it to the week unless it is on the slate. */
export function FilmOption({ film }: { film: TmdbFilm | OpeningFilm }) {
  const { week, controls } = useWeekControls();
  const placed = controls.placed[film.tmdbId];
  const earlier = "earlier" in film && film.earlier;
  // Whether "Add" had the focus as it left, for the text that takes its place.
  const hadFocus = useRef(false);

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
        <AddFilmForm film={film} hadFocus={hadFocus} />
      ) : (
        <Placed hadFocus={hadFocus}>
          {placed === week.number ? "On this week" : `On week ${placed}`}
        </Placed>
      )}
    </li>
  );
}

function Placed({ hadFocus, children }: { hadFocus: RefObject<boolean>; children: ReactNode }) {
  const text = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    if (hadFocus.current) text.current!.focus({ preventScroll: true });
  }, [hadFocus]);

  return (
    <p ref={text} tabIndex={-1} className="w-22 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}

function AddFilmForm({ film, hadFocus }: { film: TmdbFilm; hadFocus: RefObject<boolean> }) {
  const { week } = useWeekControls();
  const form = useActionForm(announced(addFilm));
  const error = form.errorFor("week") ?? form.formError;
  const button = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const add = button.current!;
    // Runs just before the button leaves the page, which drops its focus.
    return () => {
      hadFocus.current = add === document.activeElement;
    };
  }, [hadFocus]);

  return (
    // The button stays on the film's row and a refusal takes a line of its own.
    <form onSubmit={form.onSubmit} noValidate className="contents">
      <input type="hidden" name="week" value={week.id} />
      <input type="hidden" name="tmdb_id" value={film.tmdbId} />
      <input type="hidden" name="title" value={film.title} />
      <input type="hidden" name="poster_path" value={film.posterPath ?? ""} />
      <input type="hidden" name="release_date" value={film.releaseDate ?? ""} />
      <Button
        ref={button}
        type="submit"
        variant="outline"
        disabled={form.pending}
        focusableWhenDisabled
        // As wide as the text that takes its place and with room for the loader, so
        // the title beside it never wraps anew and moves the rows below.
        className="w-22 px-4!"
      >
        {form.pending && <Spinner />}
        Add<span className="sr-only"> {film.title}</span>
      </Button>
      <FieldError className="basis-full">{error}</FieldError>
    </form>
  );
}

/** A search of TMDB by title, for a film the weekend's list does not have. */
export function FilmSearch() {
  const search = useActionForm(searchFilms, searchProblems);
  const error = search.errorFor("query") ?? search.formError;
  const films = search.result?.ok ? search.result.data : null;

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={search.onSubmit} {...search.checks} noValidate role="search">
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
            />
            <Button type="submit" variant="outline" disabled={search.pending}>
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
              <FilmOption key={film.tmdbId} film={film} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
