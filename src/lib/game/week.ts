import { fromTorontoInput, torontoInput } from "../toronto-time";

export type WeekState = "open" | "closed";

type Film = { id: string; removed_at: string | null };
type Bids = { film_id: string }[];
type SlateWeek = { id: string; closes_at: string; films: Film[] };

/** The close itself is already closed, as it is in `place_bids`. */
export function weekState({ closes_at }: { closes_at: string }, now: Date): WeekState {
  return now.getTime() >= Date.parse(closes_at) ? "closed" : "open";
}

/** 24 elapsed hours, not a calendar day, when the clocks change. */
const DAY = 24 * 60 * 60 * 1000;

/** Noon in Toronto on the Monday of `moment`'s week, or `weeks` weeks from it. */
function mondayNoon(moment: number, weeks = 0) {
  const day = new Date(`${torontoInput(moment).slice(0, 10)}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7) + 7 * weeks);
  // Noon is never an hour the clocks skip.
  return Date.parse(fromTorontoInput(`${day.toISOString().slice(0, 10)}T12:00`)!);
}

/** A week's results stay until the first Monday noon at least 24 hours after its close. */
export function resultsUntil(closesAt: string) {
  const earliest = Date.parse(closesAt) + DAY;
  const noon = mondayNoon(earliest);
  return new Date(noon >= earliest ? noon : mondayNoon(earliest, 1));
}

/** The last Monday noon at least 24 hours before the close. */
export function mondayEmailAt(closesAt: string) {
  const latest = Date.parse(closesAt) - DAY;
  const noon = mondayNoon(latest);
  return new Date(noon <= latest ? noon : mondayNoon(latest, -1));
}

/** 00:00 on the Monday after the weekend, but never within 24 hours of the close. */
export function scoresDueAt({ weekend_of, closes_at }: { weekend_of: string; closes_at: string }) {
  // `weekend_of` is a Friday, and midnight is never an hour the clocks skip.
  const monday = new Date(Date.parse(weekend_of) + 3 * DAY).toISOString().slice(0, 10);
  const midnight = Date.parse(fromTorontoInput(`${monday}T00:00`)!);
  return new Date(Math.max(midnight, Date.parse(closes_at) + DAY));
}

/**
 * The week to show when nobody asked for one: the last results until their
 * Monday noon, then the next week to close that has a film. `bids` are the ones
 * this player may see, and count only once a week has closed, so that a sealed
 * bid never changes the answer.
 */
export function pickWeek<W extends SlateWeek>(weeks: W[], bids: Bids, now: Date): W | null {
  const inOrder = [...weeks].sort((a, b) => Date.parse(a.closes_at) - Date.parse(b.closes_at));
  const closed = inOrder.filter((week) => weekState(week, now) === "closed");
  const open = inOrder.slice(closed.length);

  const last = closed.findLast((week) => week.films.some((film) => onSlate(film, week, bids)));
  if (last && now < resultsUntil(last.closes_at)) return last;
  const next = open.find((week) => week.films.some((film) => film.removed_at === null));
  return next ?? last ?? open[0] ?? inOrder[0] ?? null;
}

/** The week asked for by id, or null; with no id, the one `pickWeek` picks. */
export function chooseWeek<W extends SlateWeek>(
  weeks: W[],
  weekId: string | undefined,
  bids: Bids,
  now: Date
): W | null {
  if (weekId === undefined) return pickWeek(weeks, bids, now);
  // An id from a URL may be in capitals, which the database reads as the same id.
  return weeks.find(({ id }) => id === weekId.toLowerCase()) ?? null;
}

/**
 * A removed film stays on show if it was removed after the close, or if it has a
 * bid this player may see.
 */
export const onSlate = (film: Film, week: { closes_at: string }, bids: Bids) =>
  film.removed_at === null ||
  Date.parse(film.removed_at) >= Date.parse(week.closes_at) ||
  bids.some((bid) => bid.film_id === film.id);

/** The next moment a close or `resultsUntil` can change what a page shows. */
export function nextChange(weeks: { closes_at: string }[], now: Date): string | null {
  const ahead = weeks
    .flatMap(({ closes_at }) => [Date.parse(closes_at), resultsUntil(closes_at).getTime()])
    .filter((moment) => moment > now.getTime());
  return ahead.length > 0 ? new Date(Math.min(...ahead)).toISOString() : null;
}
