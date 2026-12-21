export type WeekState = "upcoming" | "open" | "closed";

type Times = { opens_at: string; closes_at: string };
type Film = { id: string; removed_at: string | null };
type SlateWeek = Times & { id: string; films: Film[] };

/** The close itself is already closed, as it is in `place_bids`. */
export function weekState({ opens_at, closes_at }: Times, now: Date): WeekState {
  if (now.getTime() >= Date.parse(closes_at)) return "closed";
  return now.getTime() >= Date.parse(opens_at) ? "open" : "upcoming";
}

/**
 * The week to show when nobody asked for one: the open week, else the one that
 * closed last, else the first to come. A week with no films does not open, so it
 * never replaces an earlier week's results. `next` is the week that opens after.
 */
export function pickWeek<W extends SlateWeek>(weeks: W[], now: Date) {
  const inOrder = [...weeks].sort((a, b) => Date.parse(a.opens_at) - Date.parse(b.opens_at));
  const begun = inOrder.filter((week) => weekState(week, now) !== "upcoming");
  const [first = null, second = null] = inOrder.slice(begun.length);
  const played = begun.findLast((week) => week.films.some((film) => onSlate(film, week, [])));
  if (played) return { week: played, next: first };
  if (first) return { week: first, next: second };
  const empty = begun.at(-1);
  return empty ? { week: empty, next: null } : null;
}

/** The week asked for by id, or null; with no id, the one `pickWeek` picks. */
export function chooseWeek<W extends SlateWeek>(
  weeks: W[],
  weekId: string | undefined,
  now: Date
) {
  if (weekId === undefined) return pickWeek(weeks, now);
  // An id from a URL may be in capitals, which the database reads as the same id.
  const week = weeks.find(({ id }) => id === weekId.toLowerCase());
  return week ? { week, next: null } : null;
}

/**
 * What `place_bids` holds back from a player's budget besides what they have
 * paid: their own `bids` in other weeks that have not closed. One exists when a
 * week was bid on and then postponed.
 */
export function heldElsewhere(
  bids: { week_id: string; film_id: string; amount: number }[],
  weeks: SlateWeek[],
  weekId: string,
  now: Date
) {
  const held = new Set(
    weeks
      .filter((week) => week.id !== weekId && weekState(week, now) !== "closed")
      .flatMap((week) => week.films)
      .filter((film) => film.removed_at === null)
      .map((film) => film.id)
  );
  return bids.reduce((sum, bid) => (held.has(bid.film_id) ? sum + bid.amount : sum), 0);
}

/**
 * A removed film stays on show once it could have been bid on. `bids` are the
 * ones this player may see; an open time moved later can postdate the removal.
 */
export const onSlate = (
  film: Film,
  week: { opens_at: string },
  bids: { film_id: string }[]
) =>
  film.removed_at === null ||
  Date.parse(film.removed_at) >= Date.parse(week.opens_at) ||
  bids.some((bid) => bid.film_id === film.id);
