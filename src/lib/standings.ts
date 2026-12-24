import "server-only";

import {
  addUp,
  type PlayerSeason,
  playerSeason,
  seasonResults,
  type SeasonView,
  type Totals,
} from "@/lib/game/season";
import { getSeasonBids } from "@/lib/season-bids";
import type { SupabaseClient } from "@/lib/supabase";
import { isUuid } from "@/lib/uuid";

export type { AwardHolder, PlayerSeason, SeasonView, Totals } from "@/lib/game/season";

const SEASON = `id, name, bankroll, min_bid, best_prize, dessert_penalty, ended_at,
  season_payouts(place, amount),
  weeks(id, number, weekend_of, opens_at, closes_at,
    films(id, title, poster_path, removed_at, gross_m, tomatometer))` as const;

/** The running season first, then ended ones, the latest first. */
export const seasonsInOrder = (supabase: SupabaseClient) =>
  supabase
    .from("seasons")
    .select(SEASON)
    .order("ended_at", { ascending: false, nullsFirst: true });

export async function getPlayers(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("players")
    .select("id, display_name, added_at")
    .order("display_name")
    .order("id");
  if (error) throw error;
  return data;
}

/**
 * A season's results from its closed weeks. Without an id, the running season,
 * else the one that ended last. Null when there is none.
 */
export async function getSeasonView(
  { supabase }: { supabase: SupabaseClient },
  seasonId?: string
): Promise<SeasonView | null> {
  if (seasonId !== undefined && !isUuid(seasonId)) return null;
  // Taken before any read, so a week called closed here is closed in the database.
  const now = new Date();
  const seasons = seasonsInOrder(supabase);
  const [{ data: season, error }, players] = await Promise.all([
    (seasonId ? seasons.eq("id", seasonId) : seasons).limit(1).maybeSingle(),
    getPlayers(supabase),
  ]);
  if (error) throw error;
  if (!season) return null;
  const bids = await getSeasonBids(supabase, season.id);
  return seasonResults({ season, players, bids }, now);
}

export type PlayerView = {
  player: { id: string; name: string };
  /** The season getSeasonView() would show. */
  season: SeasonView["season"] | null;
  /** This player's part of that season; null when they were not in it. */
  current: PlayerSeason | null;
  /** Every season this player was in, the running one included. */
  league: Totals & { seasons: number };
};

/** One player's results from closed weeks. Null for an id that is nobody's. */
export async function getPlayerView(
  { supabase }: { supabase: SupabaseClient },
  playerId: string
): Promise<PlayerView | null> {
  if (!isUuid(playerId)) return null;
  const now = new Date();
  const [{ data: seasons, error }, players] = await Promise.all([
    seasonsInOrder(supabase),
    getPlayers(supabase),
  ]);
  if (error) throw error;
  const player = players.find(({ id }) => id === playerId.toLowerCase());
  if (!player) return null;

  const views = await Promise.all(
    seasons.map(async (season) =>
      seasonResults(
        { season, players, bids: await getSeasonBids(supabase, season.id) },
        now
      )
    )
  );
  const [latest] = views;
  const played = views.flatMap((view) => playerSeason(view, player.id) ?? []);
  return {
    player: { id: player.id, name: player.display_name },
    season: latest?.season ?? null,
    current: latest ? playerSeason(latest, player.id) : null,
    league: { ...addUp(played.map((season) => season.totals)), seasons: played.length },
  };
}
