"use client";

import {
  type FormEvent,
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { addFilm } from "../actions";
import { useWeekControls } from "./week-controls";
import { type OpeningFilm, searchProblems } from "./week-input";
import { Poster } from "@/components/poster";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useActionForm } from "@/components/use-action-form";
import { type ActionResult, fail, ok } from "@/lib/action-result";
import { formatDate } from "@/lib/format";
import { GENERIC_FAILURE } from "@/lib/server-action";
import type { TmdbFilm } from "@/lib/tmdb";

/** Takes the sentence that says a film was added, or "" while one is on its way. */
type OnAdded = (sentence: string) => void;

/** A TMDB film, with a button that adds it to the week unless it is on the slate. */
export function FilmOption({
  film,
  onAdded,
}: {
  film: TmdbFilm | OpeningFilm;
  onAdded: OnAdded;
}) {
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
        <AddFilmForm film={film} hadFocus={hadFocus} onAdded={onAdded} />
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

function AddFilmForm({
  film,
  hadFocus,
  onAdded,
}: {
  film: TmdbFilm;
  hadFocus: RefObject<boolean>;
  onAdded: OnAdded;
}) {
  const { week } = useWeekControls();
  // No toast: the row changes, and on a phone a toast covers the next film's "Add".
  const form = useActionForm(async (data: FormData) => {
    const result = await addFilm(data);
    if (result.ok) onAdded(result.notice ?? "");
    return result;
  });
  const error = form.errorFor("week") ?? form.formError;
  const button = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const add = button.current!;
    // Runs just before the button leaves the page, which drops its focus.
    return () => {
      hadFocus.current = add === document.activeElement;
    };
  }, [hadFocus]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    // Emptied first, so a film added, removed and added again is read out again.
    onAdded("");
    form.onSubmit(event);
  }

  return (
    // The button stays on the film's row and a refusal takes a line of its own.
    <form onSubmit={onSubmit} noValidate className="contents">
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

async function searchFilms(form: FormData): Promise<ActionResult<TmdbFilm[]>> {
  const query = String(form.get("query"));
  try {
    const answer = await fetch(`/commissioner/film-search?${new URLSearchParams({ query })}`);
    if (answer.ok) return ok(await answer.json());
  } catch {
    // No connection, or a page to sign in on.
  }
  return fail(GENERIC_FAILURE);
}

/**
 * A search of TMDB by title, for a film the weekend's list does not have. Not
 * `useActionForm`: React shows no save's answer until every pending form action
 * has one, so a slow search would hold up "Save bids" and "Add".
 */
export function FilmSearch({ onAdded }: { onAdded: OnAdded }) {
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string>();
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<ActionResult<TmdbFilm[]> | null>(null);
  const error = problem ?? (result && !result.ok ? result.error : null);
  const films = result?.ok ? result.data : null;

  /** Shows what is wrong with the title, if anything is. */
  function check() {
    const found = searchProblems(new FormData(input.current!.form!)).query;
    setProblem(found);
    return found;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (check()) {
      // An earlier failure must not come back once the title is fixed.
      if (!films) setResult(null);
      input.current!.focus();
      return;
    }
    setPending(true);
    setResult(await searchFilms(form));
    setPending(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={onSubmit} noValidate role="search">
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="query">Search for another film</FieldLabel>
          <div className="flex gap-2">
            <Input
              ref={input}
              id="query"
              name="query"
              type="search"
              autoComplete="off"
              onBlur={(event) => event.target.value && check()}
              onInput={() => problem && check()}
              aria-invalid={!!error}
              aria-describedby={error ? "query-error" : undefined}
            />
            <Button type="submit" variant="outline" disabled={pending}>
              {pending && <Spinner />}
              Search
            </Button>
          </div>
          <FieldError id="query-error">{error}</FieldError>
        </Field>
      </form>

      <div aria-live="polite" className="empty:hidden">
        {films && (
          <p className="text-sm text-muted-foreground">
            {films.length === 0
              ? "TMDB has no film by that title."
              : films.length === 1
                ? "1 film found."
                : `${films.length} films found.`}
          </p>
        )}
      </div>
      {films && films.length > 0 && (
        <ul className="-my-3 divide-y">
          {films.map((film) => (
            <FilmOption key={film.tmdbId} film={film} onAdded={onAdded} />
          ))}
        </ul>
      )}
    </div>
  );
}
