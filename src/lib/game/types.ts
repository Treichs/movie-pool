export type Player = { id: string };

// Callers pass closed weeks only, and leave out removed films.
export type BidRow = { weekNumber: number; filmId: string; playerId: string; amount: number };

export type WinRow = {
  weekId: string;
  weekNumber: number;
  filmId: string;
  playerId: string;
  amount: number;
  score: number | null; // null = pending
};

export type WeekStat = {
  playerId: string;
  weekNumber: number;
  points: number;
  filmsWon: number;
  bid: number;
  spent: number;
  scoredSpent: number; // spent on films that have a score
  moneyLeft: number;
  rank: number;
  pointsPerDollar: number | null;
};

export type Standing = {
  playerId: string;
  points: number;
  spent: number;
  efficiency: number | null;
  place: number;
  efficiencyPlace: number | null; // null without a scored spend
};

export type AwardHit = { playerId: string; filmId: string; ratio: number };

/** A paid place's share of the pot, as a whole percentage. */
export type Split = { place: number; percent: number };

export type PaidPlace = Split & { amount: number };

export type Payout = {
  playerId: string;
  placeMoney: number;
  bestMoney: number;
  dessertMoney: number;
  total: number;
};

export type SeasonResult = {
  seasonId: string;
  name: string;
  minBid: number;
  standings: Standing[];
  wins: WinRow[];
};

export type RecordEntry<H> = { value: number; holders: H[] } | null;

export type LeagueRecords = {
  highestSeasonTotal: RecordEntry<{ playerId: string; seasonId: string }>;
  bestFilmScore: RecordEntry<{ playerId: string; seasonId: string; filmId: string }>;
  bestFilmPointsPerDollar: RecordEntry<{ playerId: string; seasonId: string; filmId: string }>;
  mostFilmsWon: RecordEntry<{ playerId: string; seasonId: string }>;
  mostChampionships: RecordEntry<{ playerId: string }>;
};
