import { describe, expect, test } from "vitest";

import { filmScore } from "./score";
import { competitionPlaces, seasonStandings, weeklyStats } from "./stats";
import type { BidRow, WinRow } from "./types";

const A = { id: "A" };
const B = { id: "B" };
const C = { id: "C" };

const win = (weekNumber: number, filmId: string, playerId: string, amount: number, score: number | null): WinRow => ({
  weekId: `w${weekNumber}`,
  weekNumber,
  filmId,
  playerId,
  amount,
  score,
});
const bid = (weekNumber: number, filmId: string, playerId: string, amount: number): BidRow => ({
  weekNumber,
  filmId,
  playerId,
  amount,
});

test("competition ranking: 1, 1, 3", () => {
  expect(competitionPlaces([5, 5, 2])).toEqual([1, 1, 3]);
});

describe("weeklyStats", () => {
  const backrooms = filmScore(81.4, 89);
  const wins = [
    win(1, "f1", "A", 11, backrooms),
    win(1, "f1", "B", 6, backrooms),
    win(1, "f2", "A", 5, null), // pending
    win(2, "f3", "A", 4, 10),
    win(3, "f4", "B", 9, 99), // week 3 is not closed
  ];
  const bids = [bid(1, "f1", "A", 11), bid(1, "f2", "A", 5), bid(1, "f1", "B", 6), bid(2, "f3", "A", 4)];
  const stats = weeklyStats([A, B, C], [2, 1], wins, bids, 100);
  const row = (playerId: string, weekNumber: number) =>
    stats.find((s) => s.playerId === playerId && s.weekNumber === weekNumber)!;

  test("one row per player per closed week, weeks in order", () => {
    expect(stats.map((s) => `${s.weekNumber}${s.playerId}`)).toEqual(["1A", "1B", "1C", "2A", "2B", "2C"]);
  });

  test("a player with no bids or wins appears with the full bankroll", () => {
    expect(row("C", 1)).toMatchObject({
      points: 0,
      filmsWon: 0,
      bid: 0,
      spent: 0,
      moneyLeft: 100,
      pointsPerDollar: null,
    });
  });

  test("pending films score 0, count as won and spent, but not in efficiency", () => {
    expect(row("A", 1)).toMatchObject({
      points: 72.446,
      filmsWon: 2,
      bid: 16,
      spent: 16,
      scoredSpent: 11,
      moneyLeft: 84,
    });
    expect(row("A", 1).pointsPerDollar).toBeCloseTo(72.446 / 11);
  });

  test("moneyLeft carries across weeks", () => {
    expect(row("A", 2).moneyLeft).toBe(80);
    expect(row("B", 2).moneyLeft).toBe(94);
  });

  test("rank is that week's competition ranking by points", () => {
    expect([row("A", 1).rank, row("B", 1).rank, row("C", 1).rank]).toEqual([1, 1, 3]);
    expect([row("A", 2).rank, row("B", 2).rank, row("C", 2).rank]).toEqual([1, 2, 2]);
  });

  test("wins in a week that is not closed are ignored", () => {
    expect(stats.some((s) => s.weekNumber === 3)).toBe(false);
  });

  test("a spend with no scored film has no efficiency", () => {
    const only = weeklyStats([A], [1], [win(1, "f", "A", 5, null)], [], 100);
    expect(only[0]).toMatchObject({ spent: 5, scoredSpent: 0, pointsPerDollar: null });
  });
});

describe("seasonStandings", () => {
  test("rolls weeks up, ranks 1, 1, 3, and lists a player with no closed weeks", () => {
    const stats = weeklyStats(
      [A, B],
      [1],
      [win(1, "f1", "A", 10, 5), win(1, "f2", "B", 10, 5)],
      [],
      100,
    );
    const standings = seasonStandings([A, B, C], stats);
    expect(standings).toEqual([
      { playerId: "A", points: 5, spent: 10, efficiency: 0.5, place: 1, efficiencyPlace: 1 },
      { playerId: "B", points: 5, spent: 10, efficiency: 0.5, place: 1, efficiencyPlace: 1 },
      { playerId: "C", points: 0, spent: 0, efficiency: null, place: 3, efficiencyPlace: null },
    ]);
  });

  test("a player added mid-season has 0 points and appears", () => {
    expect(seasonStandings([A, C], [])).toEqual([
      { playerId: "A", points: 0, spent: 0, efficiency: null, place: 1, efficiencyPlace: null },
      { playerId: "C", points: 0, spent: 0, efficiency: null, place: 1, efficiencyPlace: null },
    ]);
  });

  test("efficiency ignores pending spend", () => {
    const stats = weeklyStats([A], [1], [win(1, "f1", "A", 10, 5), win(1, "f2", "A", 90, null)], [], 100);
    expect(seasonStandings([A], stats)[0]).toMatchObject({ spent: 100, efficiency: 0.5 });
  });

  test("sums that tie exactly but differ in floating point are a tie", () => {
    expect(0.1 + 0.2 + 0.3).not.toBe(0.3 + 0.2 + 0.1);
    const stats = weeklyStats(
      [A, B],
      [1],
      [
        win(1, "f1", "A", 5, filmScore(0.1, 100)),
        win(1, "f2", "A", 5, filmScore(0.2, 100)),
        win(1, "f3", "A", 5, filmScore(0.3, 100)),
        win(1, "f4", "B", 5, filmScore(0.3, 100)),
        win(1, "f5", "B", 5, filmScore(0.2, 100)),
        win(1, "f6", "B", 5, filmScore(0.1, 100)),
      ],
      [],
      100,
    );
    expect(seasonStandings([A, B], stats).map((s) => [s.points, s.place])).toEqual([
      [0.6, 1],
      [0.6, 1],
    ]);
    expect(stats.map((s) => s.rank)).toEqual([1, 1]);
  });

  test("efficiency ranks on its own: ties by exact ratio, nobody without a scored spend", () => {
    expect(0.6 / 6).not.toBe(0.2 / 2);
    const stats = weeklyStats(
      [A, B, C],
      [1],
      [win(1, "f1", "A", 6, 0.6), win(1, "f2", "B", 2, 0.2), win(1, "f3", "C", 5, null)],
      [],
      100,
    );
    expect(seasonStandings([A, B, C], stats).map((s) => [s.playerId, s.efficiencyPlace])).toEqual([
      ["A", 1],
      ["B", 1],
      ["C", null],
    ]);
  });
});
