import { scoresDueAt, weekState } from "./week";

type Week = {
  id: string;
  number: number;
  weekend_of: string;
  closes_at: string;
  films: { tmdb_id: number; removed_at: string | null; gross_m: number | null }[];
};

export type Controls = {
  /** This is the open week that closes soonest. */
  closesNext: boolean;
  /** The other open weeks, soonest first. */
  otherOpen: { id: string; number: number; closes_at: string }[];
  /** The week number of each film on the season's slate, by TMDB id. Removed films are left out. */
  placed: Record<number, number>;
  /** Scores are due and a film has no gross, so the grid opens by itself. */
  scoresDue: boolean;
};

/** What the commissioner may do from `week`, one of the season's `weeks`. */
export function weekControls(weeks: Week[], week: Week, now: Date): Controls {
  const open = weeks
    .filter((other) => weekState(other, now) === "open")
    .sort((a, b) => Date.parse(a.closes_at) - Date.parse(b.closes_at));

  return {
    closesNext: open[0]?.id === week.id,
    otherOpen: open
      .filter(({ id }) => id !== week.id)
      .map(({ id, number, closes_at }) => ({ id, number, closes_at })),
    placed: Object.fromEntries(
      weeks.flatMap(({ number, films }) =>
        films.filter((film) => film.removed_at === null).map((film) => [film.tmdb_id, number])
      )
    ),
    scoresDue:
      now >= scoresDueAt(week) &&
      week.films.some((film) => film.removed_at === null && film.gross_m === null),
  };
}
