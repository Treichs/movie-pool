import { round4, units4 } from "./score";
import type { BidRow, Player, Standing, WeekStat, WinRow } from "./types";

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

// Competition ranking: 1, 1, 3. Values must already be rounded.
export const competitionPlaces = (values: number[]) =>
  values.map((v) => 1 + values.filter((o) => o > v).length);

export function weeklyStats(
  players: Player[],
  closedWeeks: number[],
  wins: WinRow[],
  bids: BidRow[],
  bankroll: number,
): WeekStat[] {
  const spentSoFar = new Map(players.map((p) => [p.id, 0]));
  const out: WeekStat[] = [];
  for (const weekNumber of [...closedWeeks].sort((a, b) => a - b)) {
    const rows = players.map((p) => {
      const won = wins.filter((w) => w.weekNumber === weekNumber && w.playerId === p.id);
      const spent = sum(won.map((w) => w.amount));
      const scoredSpent = sum(won.filter((w) => w.score !== null).map((w) => w.amount));
      const points = round4(sum(won.map((w) => w.score ?? 0)));
      const total = spentSoFar.get(p.id)! + spent;
      spentSoFar.set(p.id, total);
      return {
        playerId: p.id,
        weekNumber,
        points,
        filmsWon: won.length,
        bid: sum(
          bids.filter((b) => b.weekNumber === weekNumber && b.playerId === p.id).map((b) => b.amount),
        ),
        spent,
        scoredSpent,
        moneyLeft: bankroll - total,
        pointsPerDollar: scoredSpent > 0 ? points / scoredSpent : null,
      };
    });
    const places = competitionPlaces(rows.map((r) => r.points));
    rows.forEach((r, i) => out.push({ ...r, rank: places[i] }));
  }
  return out;
}

export function seasonStandings(players: Player[], stats: WeekStat[]): Standing[] {
  const rows = players.map((p) => {
    const mine = stats.filter((s) => s.playerId === p.id);
    const points = round4(sum(mine.map((s) => s.points)));
    const scoredSpent = sum(mine.map((s) => s.scoredSpent));
    return {
      playerId: p.id,
      points,
      spent: sum(mine.map((s) => s.spent)),
      efficiency: scoredSpent > 0 ? points / scoredSpent : null,
      // Dividing whole numbers, so equal ratios are equal floats. -1 is below any ratio.
      ratio: scoredSpent > 0 ? units4(points) / scoredSpent : -1,
    };
  });
  const places = competitionPlaces(rows.map((r) => r.points));
  const efficiencyPlaces = competitionPlaces(rows.map((r) => r.ratio));
  return rows
    .map(({ ratio, ...row }, i) => ({
      ...row,
      place: places[i],
      efficiencyPlace: ratio < 0 ? null : efficiencyPlaces[i],
    }))
    .sort((a, b) => a.place - b.place);
}
