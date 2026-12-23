"use server";

import { refresh } from "next/cache";

import { readScore } from "./_components/score-input";
import { type ActionResult, fail, ok } from "@/lib/action-result";
import { dbFailure } from "@/lib/db-failure";
import { serverAction } from "@/lib/server-action";
import { requireCommissioner } from "@/lib/session";
import { isUuid } from "@/lib/uuid";

/** Saves a film's gross and Tomatometer; without a Tomatometer it stays pending. */
export const recordScore = serverAction(async (form: FormData): Promise<ActionResult> => {
  const { supabase } = await requireCommissioner();
  const filmId = String(form.get("film") ?? "");
  if (!isUuid(filmId)) return fail("That film does not exist.");
  const score = readScore(String(form.get("gross_m") ?? ""), String(form.get("tomatometer") ?? ""));
  if (!score.ok) return score;

  const { error } = await supabase.rpc("record_score", {
    film_id: filmId,
    gross_m: score.data.grossM,
    // The generated types call every argument required; null leaves it pending.
    tomatometer: score.data.tomatometer as number,
  });
  if (error) return dbFailure(error);

  refresh();
  return ok(
    undefined,
    score.data.tomatometer === null
      ? "Saved. It stays pending until it has a Tomatometer."
      : "Score locked."
  );
});

/** Ends the season: films with no Tomatometer are refunded, and it goes read-only. */
export const endSeason = serverAction(async (form: FormData): Promise<ActionResult> => {
  const { supabase } = await requireCommissioner();
  const seasonId = String(form.get("season") ?? "");
  if (!isUuid(seasonId)) return fail("That season does not exist.");

  const { error } = await supabase.rpc("end_season", { season_id: seasonId });
  if (error) return dbFailure(error);

  refresh();
  return ok(undefined, "The season has ended.");
});
