import { units4 } from "./score";
import type { AwardHit, LeagueRecords, SeasonResult, Standing, WinRow } from "./types";

// Every item that ties the best by `cmp` (positive = a is better than b).
const ties = <T>(items: T[], cmp: (a: T, b: T) => number): T[] => {
  const best = items.reduce<T | null>((top, x) => (top === null || cmp(x, top) > 0 ? x : top), null);
  return best === null ? [] : items.filter((x) => cmp(x, best) === 0);
};

// score/amount compared by cross-multiplying integers, never divided floats.
const ratioCmp = (a: WinRow, b: WinRow) => units4(a.score!) * b.amount - units4(b.score!) * a.amount;

const qualifies = (w: WinRow, minBid: number) => w.amount > minBid && w.score !== null;

const hit = (w: WinRow): AwardHit => ({ playerId: w.playerId, filmId: w.filmId, ratio: w.score! / w.amount });

export function awards(wins: WinRow[], minBid: number): { best: AwardHit[]; dessert: AwardHit[] } {
  const q = wins.filter((w) => qualifies(w, minBid));
  return {
    best: ties(q, ratioCmp).map(hit),
    dessert: ties(q, (a, b) => ratioCmp(b, a)).map(hit),
  };
}

/** Everyone tied for 1st, unless nobody scored. */
export const champions = <S extends Pick<Standing, "place" | "points">>(standings: S[]) =>
  standings.filter((s) => s.place === 1 && s.points > 0);

const withSeason = (seasons: SeasonResult[]) =>
  seasons.flatMap((s) => s.wins.map((w) => ({ w, seasonId: s.seasonId, minBid: s.minBid })));

const record = <T, H>(items: T[], cmp: (a: T, b: T) => number, value: (x: T) => number, holder: (x: T) => H) => {
  const top = ties(items, cmp);
  return top.length === 0 ? null : { value: value(top[0]), holders: top.map(holder) };
};

export function leagueRecords(seasons: SeasonResult[]): LeagueRecords {
  const wins = withSeason(seasons);
  const scored = wins.filter((x) => x.w.score !== null);
  const efficient = wins.filter((x) => qualifies(x.w, x.minBid));

  // Zero points holds no record, so a season nobody scored in has none.
  const totals = seasons.flatMap((s) =>
    s.standings
      .filter((st) => st.points > 0)
      .map((st) => ({ playerId: st.playerId, seasonId: s.seasonId, points: st.points })),
  );

  const filmsWon = seasons.flatMap((s) =>
    [...new Set(s.wins.map((w) => w.playerId))].map((playerId) => ({
      playerId,
      seasonId: s.seasonId,
      count: s.wins.filter((w) => w.playerId === playerId).length,
    })),
  );

  const won = new Map<string, number>();
  for (const { playerId } of seasons.flatMap((s) => champions(s.standings))) {
    won.set(playerId, (won.get(playerId) ?? 0) + 1);
  }
  const titles = [...won].map(([playerId, count]) => ({ playerId, count }));

  return {
    highestSeasonTotal: record(
      totals,
      (a, b) => units4(a.points) - units4(b.points),
      (x) => x.points,
      (x) => ({ playerId: x.playerId, seasonId: x.seasonId }),
    ),
    bestFilmScore: record(
      scored,
      (a, b) => units4(a.w.score!) - units4(b.w.score!),
      (x) => x.w.score!,
      (x) => ({ playerId: x.w.playerId, seasonId: x.seasonId, filmId: x.w.filmId }),
    ),
    bestFilmPointsPerDollar: record(
      efficient,
      (a, b) => ratioCmp(a.w, b.w),
      (x) => x.w.score! / x.w.amount,
      (x) => ({ playerId: x.w.playerId, seasonId: x.seasonId, filmId: x.w.filmId }),
    ),
    mostFilmsWon: record(
      filmsWon,
      (a, b) => a.count - b.count,
      (x) => x.count,
      (x) => ({ playerId: x.playerId, seasonId: x.seasonId }),
    ),
    mostChampionships: record(
      titles,
      (a, b) => a.count - b.count,
      (x) => x.count,
      (x) => ({ playerId: x.playerId }),
    ),
  };
}
