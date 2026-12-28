"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { dbFailure } from "@/lib/db-failure";
import { NOT_WHOLE, parseBid } from "@/lib/game/bid";
import { weekState } from "@/lib/game/week";
import { serverAction } from "@/lib/server-action";
import { requirePlayer } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

/**
 * Replaces this player's bids for the week. Fields are named `bid-<film id>`; a
 * blank one means no bid. Every film on the form is sent, so the database can
 * tell a bid the player cleared from one their page never showed. A refusal
 * marked `week` means the week is no longer open, so the form that sent it is
 * about to disappear.
 */
export const saveBids = serverAction(async (form: FormData): Promise<ActionResult> => {
  const { supabase } = await requirePlayer();
  const weekId = String(form.get("week") ?? "");

  const bids: { film_id: string; amount: number | null }[] = [];
  for (const [name, value] of form) {
    if (!name.startsWith("bid-")) continue;
    const bid = parseBid(String(value));
    if (!bid.ok) return fail(NOT_WHOLE, name);
    bids.push({ film_id: name.slice(4), amount: bid.amount });
  }

  const { error } = await supabase.rpc("place_bids", { week_id: weekId, bids });
  if (!error) {
    refresh();
    return ok(undefined);
  }
  if (error.code !== "P0001") return dbFailure(error);

  // The page the player saw may be out of date: a film moved or removed, or bidding closed.
  refresh();
  const { data: week } = await supabase
    .from("weeks")
    .select("closes_at")
    .eq("id", weekId)
    .maybeSingle();
  const open = week && weekState(week, new Date()) === "open";
  return dbFailure(error, open ? undefined : "week");
});

/**
 * Re-reads the current page. `router.refresh()` would reload the whole page
 * when the connection drops, losing typed bids; a failed action can be caught.
 */
export async function refreshPage() {
  await requirePlayer();
  refresh();
}

/**
 * Signs out this device only. No requirePlayer(): it must also work once the
 * session has expired, and it touches nothing but the caller's own cookies.
 */
export async function signOut() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) {
    // Supabase keeps an expired session's cookies when Auth can't be reached.
    const store = await cookies();
    for (const { name } of store.getAll()) {
      if (name.startsWith("sb-")) store.delete(name);
    }
  }
  redirect("/sign-in");
}
