import "server-only";

import { leagueResults, type LeagueView } from "@/lib/game/league";
import { getSeasonBids } from "@/lib/season-bids";
import { getPlayers, seasonsInOrder } from "@/lib/standings";
import type { SupabaseClient } from "@/lib/supabase";

/** Ended seasons, the latest first, and the records set in them. */
export async function getLeagueView({
  supabase,
}: {
  supabase: SupabaseClient;
}): Promise<LeagueView> {
  const now = new Date();
  const [{ data: seasons, error }, players] = await Promise.all([
    // The running season is never read, so an open week can't show in a record.
    seasonsInOrder(supabase).not("ended_at", "is", null),
    getPlayers(supabase),
  ]);
  if (error) throw error;
  const data = await Promise.all(
    seasons.map(async (season) => ({
      season,
      players,
      bids: await getSeasonBids(supabase, season.id),
    }))
  );
  return leagueResults(data, now);
}
