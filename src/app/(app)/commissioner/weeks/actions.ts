"use server";

import { refresh } from "next/cache";

import { parseWeekTimes, searchProblems } from "./_components/week-input";
import { type ActionResult, fail, ok, settle } from "@/lib/action-result";
import { dbFailure } from "@/lib/db-failure";
import { serverAction } from "@/lib/server-action";
import { requireCommissioner } from "@/lib/session";
import { searchMovies, type TmdbFilm } from "@/lib/tmdb";
import { isUuid } from "@/lib/uuid";

/** TMDB's first page of matches for a title, at most ten. */
export const searchFilms = serverAction(
  async (form: FormData): Promise<ActionResult<TmdbFilm[]>> => {
    await requireCommissioner();
    const query = settle({
      problems: searchProblems(form),
      data: String(form.get("query") ?? "").trim(),
    });
    if (!query.ok) return query;
    return ok((await searchMovies(query.data)).slice(0, 10));
  }
);

/**
 * Puts a film on a week's slate as the search showed it. The date is TMDB's
 * primary release date, which can differ from the US one.
 */
export const addFilm = serverAction(async (form: FormData): Promise<ActionResult> => {
  const { supabase } = await requireCommissioner();
  const text = (field: string) => String(form.get(field) ?? "").trim();
  const weekId = text("week");
  const tmdbId = Number(text("tmdb_id"));
  const title = text("title");
  const posterPath = text("poster_path");
  const releaseDate = text("release_date");
  if (!isUuid(weekId)) return fail("Choose a week.", "week");
  if (
    !Number.isInteger(tmdbId) ||
    tmdbId <= 0 ||
    !title ||
    title.length > 300 ||
    (posterPath && !/^\/[\w.-]+$/.test(posterPath)) ||
    (releaseDate && !/^\d{4}-\d{2}-\d{2}$/.test(releaseDate))
  ) {
    return fail("Search for the film again.");
  }

  const { error } = await supabase.rpc("add_film", {
    week_id: weekId,
    tmdb_id: tmdbId,
    title,
    // The generated types call every argument required; add_film takes null
    // for a film TMDB has no poster or date for.
    poster_path: (posterPath || null) as string,
    release_date: (releaseDate || null) as string,
  });
  if (error) return dbFailure(error);

  refresh();
  return ok(undefined, `${title} is on the slate.`);
});

/** Flags a film removed, which drops it from every calculation: the refund. */
export const removeFilm = serverAction(async (form: FormData): Promise<ActionResult> => {
  const { supabase } = await requireCommissioner();
  const filmId = String(form.get("film") ?? "");
  if (!isUuid(filmId)) return fail("That film does not exist.");

  const { error } = await supabase.rpc("remove_film", { film_id: filmId });
  if (error) return dbFailure(error);

  refresh();
  return ok(undefined, "Removed. Every winner is refunded.");
});

/** Moves a week's open, close, or both. Times arrive as Toronto wall-clock time. */
export const setWeekTimes = serverAction(async (form: FormData): Promise<ActionResult> => {
  const { supabase } = await requireCommissioner();
  const weekId = String(form.get("week") ?? "");
  if (!isUuid(weekId)) return fail("That week does not exist.");

  const times = parseWeekTimes(form);
  if (!times.ok) return times;

  const { error } = await supabase.rpc("set_week_times", {
    week_id: weekId,
    opens_at: times.data.opensAt,
    closes_at: times.data.closesAt,
  });
  if (error) return dbFailure(error);

  refresh();
  return ok(undefined, "Times saved.");
});
