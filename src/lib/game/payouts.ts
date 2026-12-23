import type { AwardHit, Payout, Standing } from "./types";

// Equal whole-dollar shares; leftover dollars go one each in `order`.
function splitDollars(total: number, ids: string[], order: string[]): Map<string, number> {
  const share = Math.floor(total / ids.length);
  const extra = total - share * ids.length;
  const sorted = [...ids].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return new Map(sorted.map((id, i) => [id, share + (i < extra ? 1 : 0)]));
}

const distinct = (hits: AwardHit[]) => [...new Set(hits.map((h) => h.playerId))];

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
