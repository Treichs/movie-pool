import "server-only";

import { filmScore } from "@/lib/game/score";
import {
  chooseWeek,
  nextChange,
  onSlate,
  type WeekState,
  weekState,
} from "@/lib/game/week";
import { type Controls, weekControls } from "@/lib/game/week-controls";
import { heldOn, type WeekBox, weekBoxes } from "@/lib/game/week-row";
import { getSeasonBids } from "@/lib/season-bids";
import type { Player } from "@/lib/session";
import type { SupabaseClient, Tables } from "@/lib/supabase";
import { isUuid } from "@/lib/uuid";

export type Week = Pick<
  Tables<"weeks">,
  "id" | "number" | "weekend_of" | "closes_at"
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
  season: Pick<
    Tables<"seasons">,
    "id" | "name" | "min_bid" | "ended_at" | "previews_counted"
  >;
  week: Week;
  state: WeekState;
  /** Removed films included, once a player could have bid on them. */
  films: WeekFilm[];
  /** This player's bids by film id. No entry is no bid; 0 is a $0 bid. */
  myBids: Record<string, number>;
  /** The row of weeks, as this player sees it. */
  boxes: WeekBox[];
  /** Null unless this player is the commissioner and the season is running. */
  controls: Controls | null;
  budget: {
    /** What this player has not spent on closed weeks. */
    left: number;
    /** The most they may bid on this week, as `place_bids` counts it. */
    canBid: number;
    /** The numbers of the weeks whose bids hold the difference. */
    heldOn: number[];
  };
  /** When this was read, in milliseconds. */
  readAt: number;
  /** When the clock next changes which week is open or on show. */
  refreshAt: string | null;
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
      "id, name, min_bid, ended_at, previews_counted, weeks(id, number, weekend_of, closes_at, films(id, tmdb_id, removed_at, gross_m, tomatometer))"
    );
  const { data: found, error: seasonError } = await (
    seasonId ? seasons.eq("id", seasonId) : seasons.is("ended_at", null)
  ).maybeSingle();
  if (seasonError) throw seasonError;
  if (!found) return null;

  const { weeks, ...season } = found;
  // Before the week is picked: a closed week can be played on a bid alone.
  const seasonBids = await getSeasonBids(supabase, season.id);
  const week = chooseWeek(weeks, weekId, seasonBids, now);
  if (!week) return null;
  const state = weekState(week, now);

  const [films, left, canBid, players] = await Promise.all([
    supabase
      .from("films")
      .select("id, title, poster_path, release_date, removed_at, gross_m, tomatometer")
      .eq("week_id", week.id)
      .order("title")
      .order("id"),
    supabase.rpc("remaining_budget", { season_id: season.id, player_id: player.id }),
    supabase.rpc("available_budget", { week_id: week.id }),
    supabase.from("players").select("id, display_name"),
  ]);
  const error = films.error ?? left.error ?? canBid.error ?? players.error;
  if (error) throw error;

  const commissions = player.is_commissioner && season.ended_at === null;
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
    boxes: weekBoxes(weeks, seasonBids, player.id, now, commissions),
    controls: commissions ? weekControls(weeks, week, now) : null,
    budget: {
      left: left.data!,
      canBid: canBid.data!,
      heldOn: heldOn(weeks, seasonBids, player.id, week.id, now),
    },
    readAt: now.getTime(),
    refreshAt: nextChange(weeks, now),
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
