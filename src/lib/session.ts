import "server-only";

import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import type { SupabaseClient, Tables } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/server";

export type Player = Tables<"players">;

/**
 * Who is asking, without turning anyone away. `email` with no `player` is
 * someone signed in who is not on the allowlist. Pages want requirePlayer().
 */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) return { supabase, email: null, player: null };

  const { data: player, error } = await supabase
    .from("players")
    .select("*")
    .eq("user_id", data.claims.sub)
    .maybeSingle();
  if (error) throw error;

  return { supabase, email: data.claims.email ?? null, player };
});

/** The signed-in player. Call it before any read or write. */
export const requirePlayer = cache(
  async (): Promise<{ supabase: SupabaseClient; player: Player }> => {
    const { supabase, player } = await getSession();
    // /sign-in explains itself to someone signed in but not on the list.
    if (!player) redirect("/sign-in");
    return { supabase, player };
  }
);

/** The signed-in commissioner; the page does not exist for anyone else. */
export async function requireCommissioner() {
  const session = await requirePlayer();
  if (!session.player.is_commissioner) notFound();
  return session;
}
