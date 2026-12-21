export type WeekState = "upcoming" | "open" | "closed";

type Times = { opens_at: string; closes_at: string };

/** The close itself is already closed, as it is in `place_bids`. */
export function weekState({ opens_at, closes_at }: Times, now: Date): WeekState {
  if (now.getTime() >= Date.parse(closes_at)) return "closed";
  return now.getTime() >= Date.parse(opens_at) ? "open" : "upcoming";
}

/**
 * The week to show when nobody asked for one: the open week, else the one that
 * closed last, else the first to come. `next` is the week that opens after now.
 */
export function pickWeek<W extends Times>(weeks: W[], now: Date) {
  const inOrder = [...weeks].sort((a, b) => Date.parse(a.opens_at) - Date.parse(b.opens_at));
  const begun = inOrder.filter((week) => weekState(week, now) !== "upcoming");
  const [first, second] = inOrder.slice(begun.length);
  const current = begun.at(-1);
  if (current) return { week: current, next: first ?? null };
  return first ? { week: first, next: second ?? null } : null;
}

/**
 * A removed film stays on show once it could have been bid on. `bids` are the
 * ones this player may see; an open time moved later can postdate the removal.
 */
export const onSlate = (
  film: { id: string; removed_at: string | null },
  week: { opens_at: string },
  bids: { film_id: string }[]
) =>
  film.removed_at === null ||
  Date.parse(film.removed_at) >= Date.parse(week.opens_at) ||
  bids.some((bid) => bid.film_id === film.id);
