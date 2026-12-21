import "server-only";

import type { Database, SupabaseClient } from "@/lib/supabase";

export type SeasonBid =
  Database["public"]["Functions"]["season_bids"]["Returns"][number];

const PAGE = 1000;

/**
 * Every bid of a season this player may see: their own, and everyone's once a
 * week has closed. Read in pages, because the API cuts a longer answer off at
 * 1000 rows without saying so.
 */
export async function getSeasonBids(supabase: SupabaseClient, seasonId: string) {
  const bids: SeasonBid[] = [];
  for (;;) {
    const { data, error } = await supabase
      .rpc("season_bids", { p_season_id: seasonId })
      .order("film_id")
      .order("player_id")
      .range(bids.length, bids.length + PAGE - 1);
    if (error) throw error;
    bids.push(...data);
    if (data.length < PAGE) return bids;
  }
}
