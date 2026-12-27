import type { AwardHit, PaidPlace, Payout, Split, Standing } from "./types";

// Equal whole-dollar shares; leftover dollars go one each in `order`.
function splitDollars(total: number, ids: string[], order: string[]): Map<string, number> {
  const share = Math.floor(total / ids.length);
  const extra = total - share * ids.length;
  const sorted = [...ids].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return new Map(sorted.map((id, i) => [id, share + (i < extra ? 1 : 0)]));
}

const distinct = (hits: AwardHit[]) => [...new Set(hits.map((h) => h.playerId))];

const sum = (amounts: number[]) => amounts.reduce((total, amount) => total + amount, 0);

/**
 * Each place's dollars from its share of the pot. Places below 1st round to the nearest $5 and
 * 1st takes what remains, including the shares of places there are too few players to hold.
 */
export function placeAmounts(pot: number, splits: Split[], players: number): PaidPlace[] {
  const sorted = [...splits].sort((a, b) => a.place - b.place);
  // Multiplies before dividing, so halves are exact.
  const lower = (step: number, round: (n: number) => number) =>
    sorted.slice(1).map(({ percent }, i) => (i + 1 < players ? round((pot * percent) / (100 * step)) * step : 0));
  let below = lower(5, Math.round);
  // $5 steps would leave 1st behind another place, as they can in a very small pot.
  if (pot - sum(below) < Math.max(0, ...below)) below = lower(1, Math.floor);
  const amounts = [pot - sum(below), ...below];
  return sorted.map((split, i) => ({ ...split, amount: amounts[i] }));
}

/** The Dessert penalty joins the pot only when someone holds the Dessert Prize to pay it. */
export const seasonPot = (buyIn: number, players: number, dessertPenalty: number, dessertHolders: number) =>
  buyIn * players + (dessertHolders > 0 ? dessertPenalty : 0);

/** The Best Efficiency prize is paid only when someone holds it. */
export const bestPrizePaid = (bestPrize: number, bestHolders: number) => (bestHolders > 0 ? bestPrize : 0);

/** What the pot pays out: every place, plus the Best Efficiency prize when it is paid. */
export const seasonPaidOut = (places: { amount: number }[], bestPrize: number, bestHolders: number) =>
  places.reduce((total, { amount }) => total + amount, 0) + bestPrizePaid(bestPrize, bestHolders);

export function payouts(
  standings: Standing[],
  places: { place: number; amount: number }[],
  best: AwardHit[],
  bestPrize: number,
  dessert: AwardHit[],
  dessertPenalty: number,
  order: string[],
): Payout[] {
  const placeMoney = new Map<string, number>();
  for (const place of new Set(standings.map((s) => s.place))) {
    const tied = standings.filter((s) => s.place === place).map((s) => s.playerId);
    // Tied players hold as many places as there are of them.
    const pot = places
      .filter((p) => p.place >= place && p.place < place + tied.length)
      .reduce((total, p) => total + p.amount, 0);
    for (const [id, money] of splitDollars(pot, tied, order)) placeMoney.set(id, money);
  }

  const bestMoney = new Map(best.length ? splitDollars(bestPrize, distinct(best), order) : []);
  const dessertMoney = new Map(dessert.length ? splitDollars(dessertPenalty, distinct(dessert), order) : []);

  return standings.map(({ playerId }) => {
    const row = {
      playerId,
      placeMoney: placeMoney.get(playerId) ?? 0,
      bestMoney: bestMoney.get(playerId) ?? 0,
      dessertMoney: 0 - (dessertMoney.get(playerId) ?? 0),
    };
    return { ...row, total: row.placeMoney + row.bestMoney + row.dessertMoney };
  });
}
