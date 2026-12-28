import { type Problems, settle } from "@/lib/action-result";
import type { TmdbFilm } from "@/lib/tmdb";
import { fromTorontoInput, isCalendarTime } from "@/lib/toronto-time";

function readWeekClose(form: FormData, now = Date.now()) {
  const problems: Problems = {};
  const value = String(form.get("closes_at") ?? "");
  const closesAt = fromTorontoInput(value) ?? "";
  if (!closesAt) {
    problems.closes_at = isCalendarTime(value)
      ? "The clocks skip that hour in spring. Choose another time."
      : "Enter a date and a time.";
  } else if (Date.parse(closesAt) <= now) {
    problems.closes_at = "The close must be in the future.";
  }
  return { problems, data: closesAt };
}

/** A week's close as an ISO moment, or the refusal for a bad one. */
export const parseWeekClose = (form: FormData, now?: number) => settle(readWeekClose(form, now));

export const weekCloseProblems = (form: FormData, now?: number) =>
  readWeekClose(form, now).problems;

/** The week chosen for a film, or null once a refreshed page no longer offers it. */
export const stillOffered = (chosen: string | null, weeks: { id: string }[]) =>
  weeks.find(({ id }) => id === chosen)?.id ?? null;

/** What is wrong with a film search, from its form or its address. */
export function searchProblems(form: Pick<FormData, "get">): Problems {
  const query = String(form.get("query") ?? "").trim();
  if (!query) return { query: "Type a film's title." };
  if (query.length > 100) return { query: "Keep the search to 100 characters." };
  return {};
}

/**
 * The Friday of the weekend a film opens on: the Friday of its Monday-to-Sunday
 * week. A Wednesday release opens that Friday; a Saturday one, the day before.
 */
export function weekendOf(releaseDate: string) {
  const day = new Date(`${releaseDate}T12:00:00Z`);
  const isoDay = day.getUTCDay() || 7;
  day.setUTCDate(day.getUTCDate() + 5 - isoDay);
  return day.toISOString().slice(0, 10);
}

/** The Monday and Sunday around a weekend's Friday: every release date `weekendOf` sends to it. */
export function openingDays(friday: string) {
  const shifted = (days: number) => {
    const day = new Date(`${friday}T12:00:00Z`);
    day.setUTCDate(day.getUTCDate() + days);
    return day.toISOString().slice(0, 10);
  };
  return { from: shifted(-4), to: shifted(2) };
}

export type OpeningFilm = TmdbFilm & {
  /** Its first release was before this weekend, so it is back or opened elsewhere first. */
  earlier: boolean;
};

/** The most films the list offers; the search finds the rest. */
export const MOST_OPENING = 12;

/** TMDB's films for a weekend whose Monday is `from`, with the earlier releases last. */
export function inOpeningOrder(films: TmdbFilm[], from: string): OpeningFilm[] {
  return films
    .map((film) => ({
      ...film,
      earlier: film.releaseDate !== null && film.releaseDate < from,
    }))
    .sort((a, b) => Number(a.earlier) - Number(b.earlier))
    .slice(0, MOST_OPENING);
}
