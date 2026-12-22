import { describe, expect, test } from "vitest";

import { awards, leagueRecords } from "./awards";
import type { SeasonResult, Standing, WinRow } from "./types";

const win = (playerId: string, filmId: string, amount: number, score: number | null): WinRow => ({
  weekId: "w1",
  weekNumber: 1,
  filmId,
  playerId,
  amount,
  score,
});

describe("awards", () => {
  test("no qualifying win: both lists are empty", () => {
    expect(awards([], 1)).toEqual({ best: [], dessert: [] });
    expect(awards([win("A", "f1", 1, 50), win("B", "f2", 5, null)], 1)).toEqual({ best: [], dessert: [] });
  });

  test("a single qualifying win is both best and dessert", () => {
    const hit = { playerId: "A", filmId: "f1", ratio: 5 };
    expect(awards([win("A", "f1", 2, 10), win("B", "f1", 1, 50)], 1)).toEqual({ best: [hit], dessert: [hit] });
  });

  test("bids at the minimum and pending films are ignored", () => {
    const result = awards([win("A", "f1", 1, 99), win("B", "f2", 4, 20), win("C", "f3", 2, 1), win("D", "f4", 9, null)], 1);
    expect(result.best.map((h) => h.playerId)).toEqual(["B"]);
    expect(result.dessert.map((h) => h.playerId)).toEqual(["C"]);
  });

  test("ties return every tied owner", () => {
    const result = awards([win("A", "f1", 2, 10), win("B", "f1", 4, 20), win("C", "f2", 2, 3)], 1);
    expect(result.best.map((h) => h.playerId)).toEqual(["A", "B"]);
    expect(result.dessert.map((h) => h.playerId)).toEqual(["C"]);
  });

  test("a score of 0 is the worst ratio, not ignored", () => {
    const result = awards([win("A", "f1", 3, 0), win("B", "f2", 3, 9)], 1);
    expect(result.dessert.map((h) => h.playerId)).toEqual(["A"]);
  });

  test("ratios equal by cross-multiplying tie even when the floats differ", () => {
    expect(0.6 / 6).not.toBe(0.2 / 2);
    const result = awards([win("A", "f1", 6, 0.6), win("B", "f2", 2, 0.2)], 1);
    expect(result.best.map((h) => h.playerId)).toEqual(["A", "B"]);
    expect(result.dessert.map((h) => h.playerId)).toEqual(["A", "B"]);
  });
});

const standing = (playerId: string, points: number, place: number): Standing => ({
  playerId,
  points,
  spent: 0,
  efficiency: null,
  efficiencyPlace: null,
  place,
});
const season = (seasonId: string, standings: Standing[], wins: WinRow[], minBid = 1): SeasonResult => ({
  seasonId,
  name: seasonId,
  minBid,
  standings,
  wins,
});

describe("leagueRecords", () => {
  test("no seasons: every record is null", () => {
    expect(leagueRecords([])).toEqual({
      highestSeasonTotal: null,
      bestFilmScore: null,
      bestFilmPointsPerDollar: null,
      mostFilmsWon: null,
      mostChampionships: null,
    });
  });

  test("a season with no wins has no film records", () => {
    const records = leagueRecords([season("s1", [standing("A", 0, 1)], [])]);
    expect(records.bestFilmScore).toBeNull();
    expect(records.bestFilmPointsPerDollar).toBeNull();
    expect(records.mostFilmsWon).toBeNull();
    expect(records.mostChampionships).toBeNull();
  });

  test("a season where nobody scored holds no highest season total", () => {
    const records = leagueRecords([season("s1", [standing("A", 0, 1), standing("B", 0, 1)], [])]);
    expect(records.highestSeasonTotal).toBeNull();
  });

  const s1 = season(
    "s1",
    [standing("A", 100, 1), standing("B", 80, 2)],
    [win("A", "f1", 2, 60), win("B", "f1", 5, 60), win("A", "f2", 1, 40), win("B", "f3", 4, 10)],
  );
  const s2 = season(
    "s2",
    [standing("A", 100, 1), standing("B", 100, 1), standing("C", 0, 3)],
    [win("A", "g1", 10, 100), win("B", "g1", 10, 100), win("C", "g2", 3, null)],
  );

  test("highest season total lists every tied holder", () => {
    expect(leagueRecords([s1, s2]).highestSeasonTotal).toEqual({
      value: 100,
      holders: [
        { playerId: "A", seasonId: "s1" },
        { playerId: "A", seasonId: "s2" },
        { playerId: "B", seasonId: "s2" },
      ],
    });
  });

  test("best film score lists every owner of every tied film", () => {
    expect(leagueRecords([s1, s2]).bestFilmScore).toEqual({
      value: 100,
      holders: [
        { playerId: "A", seasonId: "s2", filmId: "g1" },
        { playerId: "B", seasonId: "s2", filmId: "g1" },
      ],
    });
  });

  test("best points per dollar uses each season's own minimum and skips minimum bids and pending", () => {
    // s1: A paid 2 for 60 = 30; A's 40 at the $1 minimum does not qualify. s2: 100 / 10 = 10.
    expect(leagueRecords([s1, s2]).bestFilmPointsPerDollar).toEqual({
      value: 30,
      holders: [{ playerId: "A", seasonId: "s1", filmId: "f1" }],
    });
  });

  test("ratios tied across seasons by cross-multiplying are both holders", () => {
    const x = season("x", [], [win("A", "f", 6, 0.6)]);
    const y = season("y", [], [win("B", "f", 2, 0.2)]);
    expect(leagueRecords([x, y]).bestFilmPointsPerDollar?.holders).toEqual([
      { playerId: "A", seasonId: "x", filmId: "f" },
      { playerId: "B", seasonId: "y", filmId: "f" },
    ]);
  });

  test("most films won is per player per season", () => {
    expect(leagueRecords([s1, s2]).mostFilmsWon).toEqual({
      value: 2,
      holders: [
        { playerId: "A", seasonId: "s1" },
        { playerId: "B", seasonId: "s1" },
      ],
    });
  });

  test("each player tied for 1st is credited; a season nobody scored has no champion", () => {
    const empty = season("s3", [standing("A", 0, 1), standing("B", 0, 1)], []);
    expect(leagueRecords([s1, s2, empty]).mostChampionships).toEqual({
      value: 2,
      holders: [{ playerId: "A" }],
    });
    expect(leagueRecords([s2, empty]).mostChampionships).toEqual({
      value: 1,
      holders: [{ playerId: "A" }, { playerId: "B" }],
    });
  });
});
