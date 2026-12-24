import "server-only";

import { leagueResults, type LeagueView } from "@/lib/game/league";
import {
  seasonResults,
  seasonSchedule,
  type SeasonSchedule,
  type SeasonView,
} from "@/lib/game/season";
import { getSeasonBids } from "@/lib/season-bids";
import { getPlayers, seasonsInOrder } from "@/lib/standings";
import type { SupabaseClient } from "@/lib/supabase";

export type RunningSeason = { results: SeasonView; schedule: SeasonSchedule };

/**
 * The season being played, then ended seasons, the latest first, and the
 * records set in them. `running` is null between seasons.
 */
export async function getLeagueView({
  supabase,
}: {
  supabase: SupabaseClient;
}): Promise<LeagueView & { running: RunningSeason | null }> {
  const now = new Date();
  const [{ data: seasons, error }, players] = await Promise.all([
    seasonsInOrder(supabase),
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
  const running = data.find(({ season }) => season.ended_at === null);
  return {
    // Ended seasons alone, so an open week can't show in a record.
    ...leagueResults(
      data.filter((one) => one !== running),
      now
    ),
    running: running
      ? { results: seasonResults(running, now), schedule: seasonSchedule(running, now) }
      : null,
  };
}
