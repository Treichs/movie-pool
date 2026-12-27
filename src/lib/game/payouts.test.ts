import { describe, expect, test } from "vitest";

import { payouts, placeAmounts, seasonPaidOut, seasonPot } from "./payouts";
import { competitionPlaces } from "./stats";
import type { AwardHit, Standing } from "./types";

const standings = (...rows: [string, number][]): Standing[] => {
  const places = competitionPlaces(rows.map(([, points]) => points));
  return rows.map(([playerId, points], i) => ({ playerId, points, spent: 0, efficiency: null, efficiencyPlace: null, place: places[i] }));
};
const hit = (playerId: string, filmId = "f"): AwardHit => ({ playerId, filmId, ratio: 1 });
const placeMoney = (rows: ReturnType<typeof payouts>) => rows.map((r) => r.placeMoney);

const places = [
  { place: 1, amount: 60 },
  { place: 2, amount: 30 },
  { place: 3, amount: 10 },
];

describe("placed money", () => {
  test("no ties: each place pays its own money", () => {
    const rows = payouts(standings(["A", 9], ["B", 5], ["C", 1], ["D", 0]), places, [], 0, [], 0, []);
    expect(placeMoney(rows)).toEqual([60, 30, 10, 0]);
  });

  test("two tied for 1st split 1st and 2nd; the next player is 3rd", () => {
    const rows = payouts(standings(["A", 9], ["B", 9], ["C", 1]), places, [], 0, [], 0, ["A", "B", "C"]);
    expect(placeMoney(rows)).toEqual([45, 45, 10]);
  });

  test("three tied for 1st take all three places' money, nobody else is paid", () => {
    const rows = payouts(standings(["A", 9], ["B", 9], ["C", 9], ["D", 1]), places, [], 0, [], 0, ["A", "B", "C", "D"]);
    expect(placeMoney(rows)).toEqual([34, 33, 33, 0]);
  });

  test("a tie at the last paid place splits only that place's money", () => {
    const rows = payouts(standings(["A", 9], ["B", 5], ["C", 5], ["D", 5]), places.slice(0, 2), [], 0, [], 0, []);
    // B, C, D tied for 2nd hold 2nd, 3rd, 4th; only 2nd has money
    expect(placeMoney(rows)).toEqual([60, 10, 10, 10]);
    const two = payouts(standings(["A", 9], ["B", 5], ["C", 5]), places.slice(0, 2), [], 0, [], 0, []);
    expect(placeMoney(two)).toEqual([60, 15, 15]);
  });

  test("leftover dollars go one each in `order`", () => {
    const tied = standings(["A", 9], ["B", 9]);
    const two = [
      { place: 1, amount: 61 },
      { place: 2, amount: 30 },
    ];
    expect(placeMoney(payouts(tied, two, [], 0, [], 0, ["A", "B"]))).toEqual([46, 45]);
    expect(placeMoney(payouts(tied, two, [], 0, [], 0, ["B", "A"]))).toEqual([45, 46]);
  });

  test("rows follow standings order", () => {
    const rows = payouts(standings(["B", 9], ["A", 1]), places, [], 0, [], 0, []);
    expect(rows.map((r) => r.playerId)).toEqual(["B", "A"]);
  });
});

describe("awards money", () => {
  const rows = (best: AwardHit[], dessert: AwardHit[], order: string[]) =>
    payouts(standings(["A", 3], ["B", 2], ["C", 1]), [], best, 10, dessert, 5, order);

  test("a $10 best prize split by two is $5 each; a $5 dessert penalty is -$5", () => {
    const [a, b, c] = rows([hit("A"), hit("B")], [hit("C")], ["A", "B", "C"]);
    expect([a.bestMoney, b.bestMoney, c.bestMoney]).toEqual([5, 5, 0]);
    expect([a.dessertMoney, b.dessertMoney, c.dessertMoney]).toEqual([0, 0, -5]);
    expect(c.total).toBe(-5);
  });

  test("a $5 penalty over three tied players: the extra dollars of penalty go in order", () => {
    const [a, b, c] = rows([], [hit("A"), hit("B"), hit("C")], ["A", "B", "C"]);
    expect([a.dessertMoney, b.dessertMoney, c.dessertMoney]).toEqual([-2, -2, -1]);
  });

  test("a player holding two tied films gets the prize once, and counts once in the split", () => {
    const [a, b] = rows([hit("A", "f1"), hit("A", "f2")], [], ["A", "B", "C"]);
    expect(a.bestMoney).toBe(10);
    expect(b.bestMoney).toBe(0);
    const split = rows([hit("A", "f1"), hit("A", "f2"), hit("B", "f3")], [], ["A", "B", "C"]);
    expect([split[0].bestMoney, split[1].bestMoney]).toEqual([5, 5]);
  });

  test("no awards: no prize and no penalty are paid", () => {
    expect(rows([], [], []).map((r) => r.total)).toEqual([0, 0, 0]);
  });
});

test("total paid always equals the places, plus the prize, minus the penalty", () => {
  let seed = 12345;
  const next = (n: number) => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    return seed % n;
  };
  for (let i = 0; i < 300; i++) {
    const n = 1 + next(7);
    const ids = Array.from({ length: n }, (_, k) => `P${k}`);
    const table = standings(...ids.map((id): [string, number] => [id, next(4)]));
    const prizes = Array.from({ length: 1 + next(4) }, (_, k) => ({ place: k + 1, amount: next(120) }));
    const pick = () => Array.from({ length: next(4) }, () => hit(ids[next(n)]));
    const best = pick();
    const dessert = pick();
    const bestPrize = next(50);
    const penalty = next(20);

    const rows = payouts(table, prizes, best, bestPrize, dessert, penalty, ids);

    // tied players occupy places 1..n between them
    const placed = prizes.filter((p) => p.place <= n).reduce((t, p) => t + p.amount, 0);
    const expected = placed + (best.length ? bestPrize : 0) - (dessert.length ? penalty : 0);
    expect(rows.reduce((t, r) => t + r.total, 0)).toBe(expected);
    expect(rows.every((r) => Number.isInteger(r.total))).toBe(true);
  }
});

describe("seasonPot", () => {
  test("adds the Dessert penalty when someone holds the prize", () => {
    expect(seasonPot(20, 5, 10, 1)).toBe(110);
  });
  test("leaves it out when nobody holds the prize", () => {
    expect(seasonPot(20, 5, 10, 0)).toBe(100);
  });
});

describe("seasonPaidOut", () => {
  test("adds the Best Efficiency prize when someone holds it", () => {
    expect(seasonPaidOut(places, 10, 2)).toBe(110);
  });
  test("leaves it out when nobody holds it", () => {
    expect(seasonPaidOut(places, 10, 0)).toBe(100);
  });
});

const split = (...percents: number[]) => percents.map((percent, i) => ({ place: i + 1, percent }));
const amounts = (pot: number, percents: number[], players: number) =>
  placeAmounts(pot, split(...percents), players).map((row) => row.amount);

describe("placeAmounts", () => {
  test.each([
    [210, [55, 25, 20], 6, [115, 55, 40]],
    [245, [55, 25, 20], 7, [135, 60, 50]],
    [250, [55, 25, 20], 5, [135, 65, 50]],
    [210, [54, 27, 19], 6, [115, 55, 40]],
  ])("$%i split %j between %i players pays %j", (pot, percents, players, paid) => {
    expect(amounts(pot, percents, players)).toEqual(paid);
  });

  test("a pot too small for $5 steps rounds the lower places down to whole dollars", () => {
    expect(amounts(9, [40, 30, 30], 3)).toEqual([5, 2, 2]);
  });

  test("an even split falls back to whole dollars too, so 1st is never behind", () => {
    expect(amounts(215, [50, 50], 5)).toEqual([108, 107]);
  });

  test("a place nobody can hold goes to 1st", () => {
    expect(amounts(100, [55, 25, 20], 2)).toEqual([75, 25, 0]);
  });

  test("no buy-in pays nothing, and no places pay nobody", () => {
    expect(amounts(0, [55, 25, 20], 6)).toEqual([0, 0, 0]);
    expect(placeAmounts(100, [], 2)).toEqual([]);
  });

  test("rows come back in place order with their percentages", () => {
    expect(placeAmounts(100, split(75, 25).reverse(), 2)).toEqual([
      { place: 1, percent: 75, amount: 75 },
      { place: 2, percent: 25, amount: 25 },
    ]);
  });

  test("always whole dollars, never negative, always the whole pot", () => {
    // Collected and checked once: an expect per case runs past the test timeout.
    const wrong: unknown[] = [];
    for (let players = 1; players <= 10; players++) {
      for (let buyIn = 0; buyIn <= 60; buyIn++) {
        for (let second = 0; second <= 100; second += 5) {
          for (let third = 0; second + third <= 100; third += 7) {
            const paid = amounts(buyIn * players, [100 - second - third, second, third], players);
            const whole = paid.every((n) => Number.isInteger(n) && n >= 0);
            if (!whole || paid.reduce((a, b) => a + b, 0) !== buyIn * players) {
              wrong.push({ players, buyIn, second, third, paid });
            }
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });
});
