import { describe, expect, test } from "vitest";

import { addUp, playerSeason, seasonResults, type SeasonData, type SeasonRow } from "./season";

const NOW = new Date("2026-12-21T12:00:00Z");

const film = (id: string, gross_m: number | null, tomatometer: number | null, removed_at: string | null = null) => ({
  id,
  title: `Title ${id}`,
  gross_m,
  tomatometer,
  removed_at,
});
const week = (number: number, day: string, films: ReturnType<typeof film>[]) => ({
  id: `w${number}`,
  number,
  weekend_of: `2026-12-${day}`,
  opens_at: `2026-12-${day}T00:00:00Z`,
  closes_at: `2026-12-${day}T06:00:00Z`,
  films,
});
const bid = (week_id: string, film_id: string, player_id: string, amount: number, won: boolean) => ({
  week_id,
  film_id,
  player_id,
  amount,
  won,
});
const player = (id: string, added_at = "2026-11-01T00:00:00Z") => ({ id, display_name: `Name ${id}`, added_at });

const season: SeasonRow = {
  id: "s1",
  name: "Season",
  bankroll: 100,
  min_bid: 1,
  best_prize: 11,
  dessert_penalty: 10,
  ended_at: null,
  season_payouts: [{ place: 1, amount: 60 }],
  weeks: [
    week(2, "10", [film("pending", 6.8, null), film("scored", 10, 50)]),
    week(1, "03", [film("backrooms", 81.4, 89), film("gone", 5, 50, "2026-12-03T03:00:00Z")]),
    week(3, "22", [film("soon", null, null)]),
  ],
};
const data: SeasonData = {
  season,
  players: [player("a"), player("b"), player("c")],
  bids: [
    bid("w1", "backrooms", "a", 11, true),
    bid("w1", "backrooms", "b", 11, true),
    bid("w1", "gone", "a", 30, false),
    bid("w2", "pending", "a", 7, true),
    bid("w2", "scored", "b", 5, false),
  ],
};

describe("seasonResults", () => {
  const view = seasonResults(data, NOW);
  const row = (id: string) => view.standings.find((s) => s.playerId === id)!;

  test("closed weeks only, in order, marked with their pending films", () => {
    expect(view.weeks.map((w) => [w.number, w.pending])).toEqual([[1, 0], [2, 1]]);
  });

  test("a pending film is spent but scores nothing, and marks its owner", () => {
    expect(row("a")).toMatchObject({ points: 72.446, spent: 18, moneyLeft: 82, pending: 1 });
    expect(row("b")).toMatchObject({ points: 72.446, spent: 11, moneyLeft: 89, pending: 0 });
  });

  test("tied players share a place and the efficiency rank skips nobody's spend", () => {
    expect(view.standings.map((s) => [s.playerId, s.place, s.efficiencyPlace])).toEqual([
      ["a", 1, 1],
      ["b", 1, 1],
      ["c", 3, null],
    ]);
  });

  test("a bid on a removed film counts for nothing", () => {
    expect(view.stats.find((s) => s.playerId === "a" && s.weekNumber === 1)!.bid).toBe(11);
  });

  test("a bid in a week that has not closed changes nothing", () => {
    const more = { ...data, bids: [...data.bids, bid("w3", "soon", "a", 40, false)] };
    expect(seasonResults(more, NOW)).toEqual(view);
  });

  test("tied award holders split the money, one row each", () => {
    expect(view.best).toEqual([
      { playerId: "a", name: "Name a", films: ["Title backrooms"], ratio: 72.446 / 11, money: 6 },
      { playerId: "b", name: "Name b", films: ["Title backrooms"], ratio: 72.446 / 11, money: 5 },
    ]);
    expect(view.dessert.map((d) => d.money)).toEqual([5, 5]);
  });

  test("a $0 bid costs nothing, wins nothing and changes nothing", () => {
    const zero = { ...data, bids: [...data.bids, bid("w1", "backrooms", "c", 0, false)] };
    expect(seasonResults(zero, NOW)).toEqual(view);
    expect(row("c")).toMatchObject({ points: 0, spent: 0, moneyLeft: 100, efficiency: null });
  });

  test("a week that never had a film did not open, so it is not a week played", () => {
    const empty = { ...season, weeks: [week(1, "03", [])] };
    expect(seasonResults({ ...data, season: empty, bids: [] }, NOW).weeks).toEqual([]);
  });

  test("with no closed week everyone still has the full bankroll", () => {
    const view = seasonResults(data, new Date("2026-12-01T00:00:00Z"));
    expect(view.weeks).toEqual([]);
    expect(view.standings.map((s) => [s.points, s.moneyLeft])).toEqual([[0, 100], [0, 100], [0, 100]]);
  });

  test("a player added after the season ended is not in it, unless they have bids there", () => {
    const late = "2026-12-20T00:00:00Z";
    const ended = { ...season, ended_at: "2026-12-15T00:00:00Z" };
    const players = [player("a", late), player("b"), player("c", late)];
    const view = seasonResults({ ...data, season: ended, players }, NOW);
    expect(view.standings.map((s) => s.playerId)).toEqual(["a", "b"]);
  });
});

describe("playerSeason", () => {
  const view = seasonResults(data, NOW);

  test("season totals and one row per closed week", () => {
    const mine = playerSeason(view, "a")!;
    expect(mine.totals).toEqual({ points: 72.446, filmsWon: 2, bid: 18, spent: 18, scoredSpent: 11, pointsPerDollar: 72.446 / 11 });
    expect(mine.weeks.map((w) => [w.weekId, w.rank, w.moneyLeft, w.pending])).toEqual([
      ["w1", 1, 89, 0],
      ["w2", 1, 82, 1],
    ]);
  });

  test("null for a player who was not in the season", () => {
    expect(playerSeason(view, "z")).toBeNull();
  });
});

describe("addUp", () => {
  test("league totals over two seasons: the ratio is of the sums, not a mean of ratios", () => {
    const past: SeasonData = {
      season: {
        ...season,
        id: "s0",
        ended_at: "2026-11-20T00:00:00Z",
        weeks: [week(1, "01", [film("old", 12.4, 75)])],
      },
      players: data.players,
      bids: [bid("w1", "old", "a", 3, true)],
    };
    const totals = [data, past].map((one) => playerSeason(seasonResults(one, NOW), "a")!.totals);
    // 72.446 + 9.3 on 11 + 3 scored dollars; the 7 on a pending film is only spent.
    expect(addUp(totals)).toEqual({
      points: 81.746,
      filmsWon: 3,
      bid: 21,
      spent: 21,
      scoredSpent: 14,
      pointsPerDollar: 81.746 / 14,
    });
  });

  test("nothing spent has no ratio", () => {
    expect(addUp([]).pointsPerDollar).toBeNull();
  });
});
