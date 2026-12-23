"use client";

import { useState } from "react";

import { addFilm, searchFilms } from "../actions";
import { weekendOf } from "./week-input";
import { announced, useActionForm } from "../../_components/use-action-form";
import { Poster } from "@/components/poster";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { formatDate } from "@/lib/format";
import type { TmdbFilm } from "@/lib/tmdb";

/** A week a film can still be added to. */
export type OpenWeek = { id: string; number: number; weekendOf: string };

export function FilmSearch({
  weeks,
  onSlate,
}: {
  weeks: OpenWeek[];
  /** The week number of each film already on this season's slate, by TMDB id. */
  onSlate: Record<number, number>;
}) {
  const search = useActionForm(searchFilms);
  const error = search.errorFor("query") ?? search.formError;
  const films = search.result?.ok ? search.result.data : null;

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={search.onSubmit} noValidate role="search">
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="query">Film title</FieldLabel>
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
            <Button type="submit" size="lg" className="h-11" disabled={search.pending}>
              {search.pending && <Spinner />}
              Search
            </Button>
          </div>
          <FieldError id="query-error">{error}</FieldError>
        </Field>
      </form>

      <div aria-live="polite" className="flex flex-col gap-4">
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
              <li key={film.tmdbId} className="flex flex-col gap-3 py-3">
                <div className="flex gap-3">
                  <Poster path={film.posterPath} />
                  <div className="flex min-w-0 flex-col gap-1">
                    <h3 className="font-medium wrap-anywhere">{film.title}</h3>
                    <p className="text-sm text-muted-foreground">
                      {film.releaseDate
                        ? `In theatres ${formatDate(film.releaseDate)}, ${film.releaseDate.slice(0, 4)}`
                        : "No release date yet"}
                    </p>
                  </div>
                </div>
                {onSlate[film.tmdbId] !== undefined ? (
                  <p className="text-sm">On week {onSlate[film.tmdbId]}.</p>
                ) : weeks.length > 0 ? (
                  <AddFilmForm film={film} weeks={weeks} />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function AddFilmForm({ film, weeks }: { film: TmdbFilm; weeks: OpenWeek[] }) {
  const form = useActionForm(announced(addFilm));
  const opening = film.releaseDate && weekendOf(film.releaseDate);
  const [week, setWeek] = useState<string | null>(
    weeks.find(({ weekendOf }) => weekendOf === opening)?.id ?? null
  );
  const error = form.errorFor("week") ?? form.formError;
  const control = `week-${film.tmdbId}`;

  return (
    <form onSubmit={form.onSubmit} noValidate>
      <input type="hidden" name="tmdb_id" value={film.tmdbId} />
      <input type="hidden" name="title" value={film.title} />
      <input type="hidden" name="poster_path" value={film.posterPath ?? ""} />
      <input type="hidden" name="release_date" value={film.releaseDate ?? ""} />
      <Field data-invalid={!!error}>
        <FieldLabel htmlFor={control}>
          Week<span className="sr-only"> for {film.title}</span>
        </FieldLabel>
        <div className="flex gap-2">
          <Select
            name="week"
            value={week}
            onValueChange={setWeek}
            items={weeks.map((option) => ({ value: option.id, label: weekLabel(option) }))}
          >
            <SelectTrigger
              id={control}
              className="min-w-0 flex-1 data-[size=default]:h-11"
              aria-invalid={!!error}
              aria-describedby={error ? `${control}-error` : undefined}
            >
              <SelectValue placeholder="Choose a week" />
            </SelectTrigger>
            <SelectContent>
              {weeks.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {weekLabel(option)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button type="submit" size="lg" className="h-11" disabled={form.pending}>
            {form.pending && <Spinner />}
            Add<span className="sr-only"> {film.title}</span>
          </Button>
        </div>
        <FieldError id={`${control}-error`}>{error}</FieldError>
      </Field>
    </form>
  );
}

const weekLabel = ({ number, weekendOf }: OpenWeek) =>
  `Week ${number}, weekend of ${formatDate(weekendOf)}`;
