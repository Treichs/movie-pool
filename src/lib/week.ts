import "server-only";

import { filmScore } from "@/lib/game/score";
import {
  heldElsewhere,
  onSlate,
  pickWeek,
  type WeekState,
  weekState,
} from "@/lib/game/week";
import { getSeasonBids } from "@/lib/season-bids";
import type { Player } from "@/lib/session";
import type { SupabaseClient, Tables } from "@/lib/supabase";
import { isUuid } from "@/lib/uuid";

export type Week = Pick<
  Tables<"weeks">,
  "id" | "number" | "weekend_of" | "opens_at" | "closes_at"
>;

export type WeekFilm = Pick<
  Tables<"films">,
  "id" | "title" | "poster_path" | "release_date" | "removed_at" | "gross_m" | "tomatometer"
> & {
  /** Null while the film is pending. */
  score: number | null;
};

export type FilmBid = { playerId: string; name: string; amount: number; won: boolean };

export type WeekView = {
  season: Pick<Tables<"seasons">, "id" | "name" | "min_bid">;
  week: Week;
  state: WeekState;
  /** Removed films included, once a player could have bid on them. */
  films: WeekFilm[];
  /** This player's bids by film id. No entry is no bid; 0 is a $0 bid. */
  myBids: Record<string, number>;
  /**
   * The most this player may bid on this week: their bankroll less what they
   * have paid, and less their bids in other weeks that have not closed.
   */
  remaining: number;
  /** The week that opens next, when the week was not asked for by id. */
  next: Week | null;
  /** Everyone's bids by film id, highest first. Only once the week has closed. */
  results?: Record<string, FilmBid[]>;
};

/** One week as this player may see it. Null when there is no such week, or none to show. */
export async function getWeekView(
  { supabase, player }: { supabase: SupabaseClient; player: Player },
  weekId?: string
): Promise<WeekView | null> {
  if (weekId !== undefined && !isUuid(weekId)) return null;
  // Taken before any read, so a week called closed here is already closed in
  // the database when its bids are read below.
  const now = new Date();

  let seasonId: string | undefined;
  if (weekId) {
    const { data, error } = await supabase
      .from("weeks")
      .select("season_id")
      .eq("id", weekId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    seasonId = data.season_id;
  }

  const seasons = supabase
    .from("seasons")
    .select(
      "id, name, min_bid, weeks(id, number, weekend_of, opens_at, closes_at, films(id, removed_at))"
    );
  const { data: found, error: seasonError } = await (
    seasonId ? seasons.eq("id", seasonId) : seasons.is("ended_at", null)
  ).maybeSingle();
  if (seasonError) throw seasonError;
  if (!found) return null;

  const { weeks, ...season } = found;
  const asked = weeks.find((week) => week.id === weekId);
  const picked = asked ? { week: asked, next: null } : pickWeek(weeks, now);
  if (!picked) return null;
  const { week, next } = picked;
  const state = weekState(week, now);

  const [films, seasonBids, budget, players] = await Promise.all([
    supabase
      .from("films")
      .select("id, title, poster_path, release_date, removed_at, gross_m, tomatometer")
      .eq("week_id", week.id)
      .order("title")
      .order("id"),
    getSeasonBids(supabase, season.id),
    supabase.rpc("remaining_budget", { season_id: season.id, player_id: player.id }),
    supabase.from("players").select("id, display_name"),
  ]);
  const error = films.error ?? budget.error ?? players.error;
  if (error) throw error;

  const closed = state === "closed";
  // The close can pass between `now` and the read, and then others' bids come too.
  const mine = seasonBids.filter((bid) => bid.player_id === player.id);
  const bids = (closed ? seasonBids : mine).filter((bid) => bid.week_id === week.id);
  const names = new Map(players.data!.map(({ id, display_name }) => [id, display_name]));
  const slate = films.data!.filter((film) => onSlate(film, week, bids));

  return {
    season,
    week,
    state,
    films: slate.map((film) => ({
      ...film,
      score: film.gross_m === null ? null : filmScore(film.gross_m, film.tomatometer),
    })),
    myBids: Object.fromEntries(
      mine
        .filter((bid) => bid.week_id === week.id)
        .map((bid) => [bid.film_id, bid.amount])
    ),
    remaining: budget.data! - heldElsewhere(mine, weeks, week.id, now),
    next,
    results: closed
      ? Object.fromEntries(
          slate.map((film) => [
            film.id,
            bids
              .filter((bid) => bid.film_id === film.id)
              .map((bid) => ({
                playerId: bid.player_id,
                name: names.get(bid.player_id) ?? "",
                amount: bid.amount,
                won: bid.won,
              }))
              .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name)),
          ])
        )
      : undefined,
  };
}
