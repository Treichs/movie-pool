import { awards } from "./awards";
import { payouts, placeAmounts } from "./payouts";
import { filmScore, pointsPerDollar, round4 } from "./score";
import { seasonStandings, weeklyStats } from "./stats";
import type { AwardHit, PaidPlace, Payout, Split, Standing, WeekStat, WinRow } from "./types";
import { onSlate, pickWeek, type WeekState, weekState } from "./week";

type Film = {
  id: string;
  title: string;
  poster_path: string | null;
  removed_at: string | null;
  gross_m: number | null;
  tomatometer: number | null;
};

export type SeasonRow = {
  id: string;
  name: string;
  bankroll: number;
  min_bid: number;
  buy_in: number;
  dessert_penalty: number;
  ended_at: string | null;
  season_payouts: Split[];
  weeks: {
    id: string;
    number: number;
    weekend_of: string;
    closes_at: string;
    films: Film[];
  }[];
};

export type SeasonData = {
  season: SeasonRow;
  /** In the order tied players should be listed. */
  players: { id: string; display_name: string; added_at: string }[];
  /** As the reader may see them, so their own bids in an open week can be here. */
  bids: { week_id: string; film_id: string; player_id: string; amount: number; won: boolean }[];
};

/** One player's share of an award; `films` has several if they tied themselves. */
export type AwardHolder = {
  playerId: string;
  name: string;
  films: string[];
  ratio: number;
  money: number;
};

export type SeasonStanding = Standing & {
  name: string;
  moneyLeft: number;
  /** Films this player won that have no score yet. */
  pending: number;
};

export type SeasonView = {
  season: { id: string; name: string; minBid: number; endedAt: string | null };
  /** Weeks that were played and have closed, in order. */
  weeks: { id: string; number: number; weekendOf: string; pending: number }[];
  standings: SeasonStanding[];
  stats: WeekStat[];
  wins: WinRow[];
  best: AwardHolder[];
  dessert: AwardHolder[];
  /** The buy-in of every player in the season. */
  pot: number;
  places: PaidPlace[];
  /** What each player would be paid if the season ended on these results. */
  payouts: Payout[];
};

/**
 * Everyone plays every season, but a player added after a season ended was not
 * in it. Bids count too, for a season entered after it was played.
 */
const inSeason = ({ season, players, bids }: SeasonData) =>
  players.filter(
    ({ id, added_at }) =>
      season.ended_at === null ||
      Date.parse(added_at) <= Date.parse(season.ended_at) ||
      bids.some((bid) => bid.player_id === id)
  );

/** A season from its closed weeks alone, so a bid in an open week changes nothing. */
export function seasonResults(data: SeasonData, now: Date): SeasonView {
  const { season } = data;
  const players = inSeason(data);
  const weeks = season.weeks
    .filter(
      (week) =>
        weekState(week, now) === "closed" &&
        week.films.some((film) => onSlate(film, week, data.bids))
    )
    .sort((a, b) => a.number - b.number);

  const films = new Map(
    weeks.flatMap((week) =>
      week.films
        .filter((film) => film.removed_at === null)
        .map((film) => [
          film.id,
          {
            weekId: week.id,
            weekNumber: week.number,
            title: film.title,
            score: film.gross_m === null ? null : filmScore(film.gross_m, film.tomatometer),
          },
        ])
    )
  );
  const bids = data.bids.flatMap(({ film_id, player_id, amount, won }) => {
    const film = films.get(film_id);
    if (!film) return [];
    const { weekId, weekNumber, score } = film;
    return [{ weekId, weekNumber, filmId: film_id, playerId: player_id, amount, score, won }];
  });
  const wins: WinRow[] = bids.filter((bid) => bid.won);

  const stats = weeklyStats(
    players,
    weeks.map((week) => week.number),
    wins,
    bids,
    season.bankroll
  );
  const standings = seasonStandings(players, stats);
  const { best, dessert } = awards(wins, season.min_bid);
  const pot = season.buy_in * players.length;
  const places = placeAmounts(pot, season.season_payouts, players.length);
  const paid = payouts(
    standings,
    places,
    best,
    dessert,
    season.dessert_penalty,
    // Who gets a leftover dollar: arbitrary, but never by name (rulebook OQ-4).
    players.map((player) => player.id).sort()
  );

  const names = new Map(players.map((player) => [player.id, player.display_name]));
  const holders = (hits: AwardHit[], money: "bestMoney" | "dessertMoney"): AwardHolder[] =>
    [...new Set(hits.map((hit) => hit.playerId))].map((playerId) => {
      const mine = hits.filter((hit) => hit.playerId === playerId);
      return {
        playerId,
        name: names.get(playerId)!,
        films: mine.map((hit) => films.get(hit.filmId)!.title),
        ratio: mine[0].ratio,
        money: Math.abs(paid.find((row) => row.playerId === playerId)![money]),
      };
    });

  return {
    season: {
      id: season.id,
      name: season.name,
      minBid: season.min_bid,
      endedAt: season.ended_at,
    },
    weeks: weeks.map((week) => ({
      id: week.id,
      number: week.number,
      weekendOf: week.weekend_of,
      pending: [...films.values()].filter(
        (film) => film.weekId === week.id && film.score === null
      ).length,
    })),
    standings: standings.map((standing) => ({
      ...standing,
      name: names.get(standing.playerId)!,
      // As it stood after the last closed week.
      moneyLeft:
        stats.findLast((stat) => stat.playerId === standing.playerId)?.moneyLeft ??
        season.bankroll,
      pending: wins.filter((win) => win.playerId === standing.playerId && win.score === null)
        .length,
    })),
    stats,
    wins,
    best: holders(best, "bestMoney"),
    dessert: holders(dessert, "dessertMoney"),
    pot,
    places,
    payouts: paid,
  };
}

export type ScheduleWeek = {
  id: string;
  number: number;
  weekendOf: string;
  closesAt: string;
  state: WeekState;
  /** The films on its slate, by title. */
  films: { id: string; title: string; posterPath: string | null; removed: boolean }[];
};

export type SeasonSchedule = {
  /** The week This week shows. */
  current: ScheduleWeek | null;
  /** The open weeks that close after it, the soonest first. */
  upcoming: ScheduleWeek[];
  /** The weeks played before it, the latest first. */
  closed: ScheduleWeek[];
};

/** Every week of a season and its films. Nothing here comes from a bid's amount. */
export function seasonSchedule({ season, bids }: SeasonData, now: Date): SeasonSchedule {
  const slate = (week: SeasonRow["weeks"][number]) =>
    week.films.filter((film) => onSlate(film, week, bids));
  const shape = (week: SeasonRow["weeks"][number]): ScheduleWeek => ({
    id: week.id,
    number: week.number,
    weekendOf: week.weekend_of,
    closesAt: week.closes_at,
    state: weekState(week, now),
    films: slate(week)
      .sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id))
      .map((film) => ({
        id: film.id,
        title: film.title,
        posterPath: film.poster_path,
        removed: film.removed_at !== null,
      })),
  });

  const current = pickWeek(season.weeks, bids, now);
  const others = season.weeks.filter((week) => week !== current);
  return {
    current: current ? shape(current) : null,
    upcoming: others
      .filter(
        (week) =>
          current !== null &&
          weekState(week, now) === "open" &&
          Date.parse(week.closes_at) > Date.parse(current.closes_at)
      )
      .sort((a, b) => Date.parse(a.closes_at) - Date.parse(b.closes_at))
      .map(shape),
    closed: others
      .filter((week) => weekState(week, now) === "closed" && slate(week).length > 0)
      .sort((a, b) => b.number - a.number)
      .map(shape),
  };
}

export type Totals = Pick<
  WeekStat,
  "points" | "filmsWon" | "bid" | "spent" | "scoredSpent" | "pointsPerDollar"
>;

export function addUp(rows: Totals[]): Totals {
  const sum = (key: Exclude<keyof Totals, "pointsPerDollar">) =>
    rows.reduce((total, row) => total + row[key], 0);
  const points = round4(sum("points"));
  const scoredSpent = sum("scoredSpent");
  return {
    points,
    filmsWon: sum("filmsWon"),
    bid: sum("bid"),
    spent: sum("spent"),
    scoredSpent,
    pointsPerDollar: pointsPerDollar(points, scoredSpent),
  };
}

export type PlayerSeason = {
  standing: SeasonStanding;
  totals: Totals;
  /** `pending`: films this player won that week that have no score yet. */
  weeks: (WeekStat & { weekId: string; pending: number })[];
};

/** One player's part of a season. Null when they were not in it. */
export function playerSeason(view: SeasonView, playerId: string): PlayerSeason | null {
  const standing = view.standings.find((row) => row.playerId === playerId);
  if (!standing) return null;
  const weekIds = new Map(view.weeks.map((week) => [week.number, week.id]));
  const weeks = view.stats
    .filter((stat) => stat.playerId === playerId)
    .map((stat) => ({
      ...stat,
      weekId: weekIds.get(stat.weekNumber)!,
      pending: view.wins.filter(
        (win) =>
          win.playerId === playerId &&
          win.weekNumber === stat.weekNumber &&
          win.score === null
      ).length,
    }));
  return { standing, totals: addUp(weeks), weeks };
}
