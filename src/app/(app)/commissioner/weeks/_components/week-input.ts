import { type Problems, settle } from "@/lib/action-result";
import { fromTorontoInput, isCalendarTime } from "@/lib/toronto-time";

function readWeekTimes(form: FormData, now = Date.now()) {
  const problems: Problems = {};
  const read = (field: "opens_at" | "closes_at") => {
    const value = String(form.get(field) ?? "");
    const moment = fromTorontoInput(value);
    if (moment) return moment;
    problems[field] = isCalendarTime(value)
      ? "The clocks skip that hour in spring. Choose another time."
      : "Enter a date and a time.";
    return "";
  };
  const opensAt = read("opens_at");
  const closesAt = read("closes_at");
  if (Date.parse(closesAt) <= Date.parse(opensAt)) {
    problems.closes_at = "Bidding must open before it closes.";
  } else if (Date.parse(closesAt) <= now) {
    problems.closes_at = "The close must be in the future.";
  }
  return { problems, data: { opensAt, closesAt } };
}

/** A week's open and close as ISO moments, or the refusal for the first bad one. */
export const parseWeekTimes = (form: FormData, now?: number) => settle(readWeekTimes(form, now));

export const weekTimeProblems = (form: FormData, now?: number) =>
  readWeekTimes(form, now).problems;

/** What is wrong with a film search. */
export function searchProblems(form: FormData): Problems {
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
