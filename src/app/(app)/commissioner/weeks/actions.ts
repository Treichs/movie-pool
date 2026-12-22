"use server";

import { refresh } from "next/cache";

import { fromTorontoInput, isCalendarTime } from "./_components/week-input";
import { type ActionResult, fail, ok } from "@/lib/action-result";
import { dbFailure } from "@/lib/db-failure";
import { serverAction } from "@/lib/server-action";
import { requireCommissioner } from "@/lib/session";
import { searchMovies, type TmdbFilm } from "@/lib/tmdb";
import { isUuid } from "@/lib/uuid";

/** TMDB's first page of matches for a title, at most ten. */
export const searchFilms = serverAction(
  async (form: FormData): Promise<ActionResult<TmdbFilm[]>> => {
    await requireCommissioner();
    const query = String(form.get("query") ?? "").trim();
    if (!query) return fail("Type a film's title.", "query");
    if (query.length > 100) return fail("Keep the search to 100 characters.", "query");
    return ok((await searchMovies(query)).slice(0, 10));
  }
);

/**
 * Puts a film on a week's slate as the search showed it. The search asks TMDB
 * for the US release date, which a film's own record does not hold.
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

  const read = (field: "opens_at" | "closes_at") => {
    const value = String(form.get(field) ?? "");
    const moment = fromTorontoInput(value);
    if (moment) return ok(moment);
    if (isCalendarTime(value)) {
      return fail("The clocks skip that hour in spring. Choose another time.", field);
    }
    return fail("Enter a date and a time.", field);
  };
  const opensAt = read("opens_at");
  if (!opensAt.ok) return opensAt;
  const closesAt = read("closes_at");
  if (!closesAt.ok) return closesAt;
  if (Date.parse(closesAt.data) <= Date.parse(opensAt.data)) {
    return fail("Bidding must open before it closes.", "closes_at");
  }
  if (Date.parse(closesAt.data) <= Date.now()) {
    return fail("The close must be in the future.", "closes_at");
  }

  const { error } = await supabase.rpc("set_week_times", {
    week_id: weekId,
    opens_at: opensAt.data,
    closes_at: closesAt.data,
  });
  if (error) return dbFailure(error);

  refresh();
  return ok(undefined, "Times saved.");
});
