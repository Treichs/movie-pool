"use server";

import { refresh } from "next/cache";

import { readScores } from "./_components/score-input";
import { parseWeekClose } from "./_components/week-input";
import { type ActionResult, fail, ok } from "@/lib/action-result";
import { dbFailure } from "@/lib/db-failure";
import { serverAction } from "@/lib/server-action";
import { requireCommissioner } from "@/lib/session";
import { isUuid } from "@/lib/uuid";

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
  return ok(undefined, "Film removed.");
});

/** Moves a week's close, which arrives as Toronto wall-clock time. */
export const setWeekClose = serverAction(async (form: FormData): Promise<ActionResult> => {
  const { supabase } = await requireCommissioner();
  const weekId = String(form.get("week") ?? "");
  if (!isUuid(weekId)) return fail("That week does not exist.");

  const closesAt = parseWeekClose(form);
  if (!closesAt.ok) return closesAt;

  const { error } = await supabase.rpc("set_week_close", {
    week_id: weekId,
    closes_at: closesAt.data,
  });
  if (error) return dbFailure(error);

  refresh();
  return ok(undefined, "Time saved.");
});

/** Closes the week that closes next, which reveals its bids. */
export const closeWeek = serverAction(async (form: FormData): Promise<ActionResult> => {
  const { supabase } = await requireCommissioner();
  const weekId = String(form.get("week") ?? "");
  if (!isUuid(weekId)) return fail("That week does not exist.");

  const week = await supabase.from("weeks").select("number").eq("id", weekId).maybeSingle();
  if (week.error) return dbFailure(week.error);
  if (!week.data) return fail("That week does not exist.");

  const { error } = await supabase.rpc("close_week", { week_id: weekId });
  if (error) return dbFailure(error);

  refresh();
  return ok(undefined, `Week ${week.data.number} is closed.`);
});

/** Moves a film to another open week, and its bids with it. */
export const moveFilm = serverAction(async (form: FormData): Promise<ActionResult> => {
  const { supabase } = await requireCommissioner();
  const filmId = String(form.get("film") ?? "");
  const weekId = String(form.get("week") ?? "");
  if (!isUuid(filmId)) return fail("That film does not exist.");
  if (!isUuid(weekId)) return fail("Choose a week.");

  const [film, week] = await Promise.all([
    supabase.from("films").select("title").eq("id", filmId).maybeSingle(),
    supabase.from("weeks").select("number").eq("id", weekId).maybeSingle(),
  ]);
  if (film.error) return dbFailure(film.error);
  if (week.error) return dbFailure(week.error);
  if (!film.data) return fail("That film does not exist.");
  if (!week.data) return fail("That week does not exist.");

  const { error } = await supabase.rpc("move_film", { film_id: filmId, week_id: weekId });
  if (error) return dbFailure(error);

  refresh();
  return ok(undefined, `${film.data.title} is on week ${week.data.number} now.`);
});

/** Saves the scores of a closed week's films, all of them or none. */
export const saveScores = serverAction(async (form: FormData): Promise<ActionResult> => {
  const { supabase } = await requireCommissioner();
  const weekId = String(form.get("week") ?? "");
  if (!isUuid(weekId)) return fail("That week does not exist.");

  const scores = readScores(form);
  if (!scores.ok) return scores;

  const { error } = await supabase.rpc("record_scores", {
    week_id: weekId,
    scores: scores.data,
  });
  // After a refusal too: a film removed since the page was read leaves the grid.
  refresh();
  if (error) return dbFailure(error);
  return ok(undefined, "Scores saved.");
});
