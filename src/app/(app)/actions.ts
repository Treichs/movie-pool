"use server";

import { refresh } from "next/cache";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { dbFailure } from "@/lib/db-failure";
import { parseBid } from "@/lib/game/bid";
import { weekState } from "@/lib/game/week";
import { requirePlayer } from "@/lib/session";

/**
 * Replaces all of this player's bids for the week. Fields are named
 * `bid-<film id>`; a blank one means no bid. A refusal marked `week` means the
 * week is no longer open, so the form that sent it is about to disappear.
 */
export async function saveBids(form: FormData): Promise<ActionResult> {
  const { supabase } = await requirePlayer();
  const weekId = String(form.get("week") ?? "");

  const bids: { film_id: string; amount: number }[] = [];
  for (const [name, value] of form) {
    if (!name.startsWith("bid-")) continue;
    const bid = parseBid(String(value));
    if (!bid.ok) return fail("Enter whole dollars, like 12.", name);
    if (bid.amount !== null) bids.push({ film_id: name.slice(4), amount: bid.amount });
  }

  const { error } = await supabase.rpc("place_bids", { week_id: weekId, bids });
  if (!error) {
    refresh();
    return ok(undefined);
  }
  if (error.code !== "P0001") return dbFailure(error);

  // The page the player saw may be out of date: a film removed, or bidding closed.
  refresh();
  const { data: week } = await supabase
    .from("weeks")
    .select("opens_at, closes_at")
    .eq("id", weekId)
    .maybeSingle();
  const open = week && weekState(week, new Date()) === "open";
  return dbFailure(error, open ? undefined : "week");
}

/**
 * Re-reads the current page. `router.refresh()` would reload the whole page
 * when the connection drops, losing typed bids; a failed action can be caught.
 */
export async function refreshPage() {
  await requirePlayer();
  refresh();
}
