"use server";

import { refresh } from "next/cache";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { dbFailure } from "@/lib/db-failure";
import { serverAction } from "@/lib/server-action";
import { requireCommissioner } from "@/lib/session";
import { getSeasonView } from "@/lib/standings";
import { isUuid } from "@/lib/uuid";

/** Ticks a player's buy-in paid, or not. Allowed after the season ends: people pay late. */
export const setPaid = serverAction(async (form: FormData): Promise<ActionResult> => {
  const { supabase } = await requireCommissioner();
  const seasonId = String(form.get("season") ?? "");
  const playerId = String(form.get("player") ?? "").toLowerCase();
  const paid = form.get("paid") === "true";
  if (!isUuid(seasonId) || !isUuid(playerId)) return fail("That player is not in this season.");

  // The same membership as the standings and the pot.
  const view = await getSeasonView({ supabase }, seasonId);
  const player = view?.standings.find((row) => row.playerId === playerId);
  if (!player) return fail("That player is not in this season.");

  const { error } = await supabase
    .from("season_dues")
    .upsert({ season_id: seasonId, player_id: playerId, paid });
  if (error) return dbFailure(error);

  refresh();
  return ok(undefined, `${player.name} ${paid ? "has paid" : "has not paid"}.`);
});
