import { describe, expect, test } from "vitest";

import { leagueResults } from "./league";
import type { SeasonData } from "./season";

const NOW = new Date("2026-12-21T12:00:00Z");

/** One closed week. `films` are [id, gross, Tomatometer]; bids are [film, player, amount]. */
const ended = (
  id: string,
  films: [string, number, number | null][],
  bids: [string, string, number][]
): SeasonData => ({
  season: {
    id,
    name: `Season ${id}`,
    bankroll: 100,
    min_bid: 1,
    best_prize: 10,
    dessert_penalty: 10,
    ended_at: "2026-12-10T00:00:00Z",
    season_payouts: [],
    weeks: [
      {
        id: `${id}-w1`,
        number: 1,
        weekend_of: "2026-12-04",
        opens_at: "2026-12-01T00:00:00Z",
        closes_at: "2026-12-03T00:00:00Z",
        films: films.map(([film, gross_m, tomatometer]) => ({
          id: film,
          title: `Title ${film}`,
          poster_path: null,
          gross_m,
          tomatometer,
          removed_at: null,
        })),
      },
    ],
  },
  players: ["a", "b"].map((player) => ({
    id: player,
    display_name: `Name ${player}`,
    added_at: "2026-11-01T00:00:00Z",
  })),
  bids: bids.map(([film_id, player_id, amount]) => ({
    week_id: `${id}-w1`,
    film_id,
    player_id,
    amount,
    won: true,
  })),
});

const tied = ended("s2", [["f2", 20, 50]], [["f2", "b", 5], ["f2", "a", 5]]);
const solo = ended("s1", [["f1", 30, 90]], [["f1", "a", 1]]);
const a = { playerId: "a", name: "Name a" };
const b = { playerId: "b", name: "Name b" };

describe("leagueResults", () => {
  const league = leagueResults([tied, solo], NOW);

  test("seasons in the order given, each with every champion", () => {
    expect(league.seasons).toEqual([
      {
        id: "s2",
        name: "Season s2",
        played: true,
        champions: [{ ...a, points: 10 }, { ...b, points: 10 }],
      },
      { id: "s1", name: "Season s1", played: true, champions: [{ ...a, points: 27 }] },
    ]);
  });

  test("a season nobody scored in has no champion", () => {
    const pending = ended("s3", [["f3", 20, null]], [["f3", "a", 5]]);
    expect(leagueResults([pending], NOW).seasons[0].champions).toEqual([]);
  });

  test("a season that ended before any week closed was not played", () => {
    const early = ended("s4", [["f4", 20, 50]], [["f4", "a", 5]]);
    early.season.weeks[0].closes_at = "2027-01-01T00:00:00Z";
    expect(leagueResults([early], NOW).seasons[0]).toMatchObject({
      played: false,
      champions: [],
    });
  });

  test("record holders carry their name, season and film", () => {
    const season = { id: "s1", name: "Season s1" };
    expect(league.records.highestSeasonTotal).toEqual({
      value: 27,
      holders: [{ ...a, season, film: null }],
    });
    expect(league.records.bestFilmScore).toEqual({
      value: 27,
      holders: [{ ...a, season, film: "Title f1" }],
    });
    expect(league.records.mostChampionships).toEqual({
      value: 2,
      holders: [{ ...a, season: null, film: null }],
    });
  });

  test("a minimum bid can't hold points per dollar, and tied holders are listed by name", () => {
    const season = { id: "s2", name: "Season s2" };
    expect(league.records.bestFilmPointsPerDollar).toEqual({
      value: 2,
      holders: [
        { ...a, season, film: "Title f2" },
        { ...b, season, film: "Title f2" },
      ],
    });
  });

  test("no seasons, no records", () => {
    const { seasons, records } = leagueResults([], NOW);
    expect(seasons).toEqual([]);
    expect(Object.values(records)).toEqual([null, null, null, null, null]);
  });
});
