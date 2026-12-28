import { formatTorontoDate } from "../format";
import { onSlate, scoresDueAt, weekState } from "./week";

type Week = {
  id: string;
  number: number;
  weekend_of: string;
  closes_at: string;
  films: {
    id: string;
    removed_at: string | null;
    gross_m: number | null;
    tomatometer: number | null;
  }[];
};
type Bid = { film_id: string; player_id: string; amount: number };

export type WeekBox = { id: string; number: number; day: string; note: string };

const byNumber = (a: Week, b: Week) => a.number - b.number;

/** This player's bids on the week's films, leaving out removed ones. */
const bidsOn = (week: Week, bids: Bid[], playerId: string) =>
  bids.filter(
    (bid) =>
      bid.player_id === playerId &&
      week.films.some((film) => film.id === bid.film_id && film.removed_at === null)
  );

function openNote(week: Week, bids: Bid[], playerId: string) {
  if (week.films.every((film) => film.removed_at !== null)) return "No films yet";
  const mine = bidsOn(week, bids, playerId);
  if (mine.length === 0) return "No bids";
  return `$${mine.reduce((sum, bid) => sum + bid.amount, 0)} bid`;
}

function closedNote(week: Week, bids: Bid[], now: Date, commissioner: boolean) {
  const unscored = week.films.some(
    (film) => film.removed_at === null && (film.gross_m === null || film.tomatometer === null)
  );
  if (commissioner && unscored && now >= scoresDueAt(week)) return "To score";
  return week.films.some((film) => onSlate(film, week, bids)) ? "Results" : "No films";
}

/** The row of weeks. An open week's box depends on nobody's bids but this player's. */
export const weekBoxes = (
  weeks: Week[],
  bids: Bid[],
  playerId: string,
  now: Date,
  commissioner = false
): WeekBox[] =>
  [...weeks].sort(byNumber).map((week) => {
    const { id, number } = week;
    if (weekState(week, now) === "open") {
      const day = formatTorontoDate(week.closes_at);
      return { id, number, day, note: openNote(week, bids, playerId) };
    }
    return { id, number, day: "Closed", note: closedNote(week, bids, now, commissioner) };
  });

/** The numbers of the other open weeks whose bids hold some of this player's money. */
export const heldOn = (
  weeks: Week[],
  bids: Bid[],
  playerId: string,
  weekId: string,
  now: Date
) =>
  weeks
    .filter(
      (week) =>
        week.id !== weekId &&
        weekState(week, now) === "open" &&
        bidsOn(week, bids, playerId).some((bid) => bid.amount > 0)
    )
    .sort(byNumber)
    .map((week) => week.number);

// British English puts no comma before "and".
const list = new Intl.ListFormat("en-GB");

export function onWeeks(numbers: number[]) {
  if (numbers.length > 3) return `on ${numbers.length} other weeks`;
  return `on ${numbers.length === 1 ? "week" : "weeks"} ${list.format(numbers.map(String))}`;
}
