const TORONTO = "America/Toronto";

const wallClock = new Intl.DateTimeFormat("en-CA", {
  timeZone: TORONTO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** A moment as a `datetime-local` value, `YYYY-MM-DDTHH:mm`, in Toronto. */
export function torontoInput(moment: string | number | Date) {
  const parts = Object.fromEntries(
    wallClock.formatToParts(new Date(moment)).map(({ type, value }) => [type, value])
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

/** Toronto's offset from UTC at a moment, in milliseconds (negative: behind). */
const offsetAt = (time: number) =>
  Date.parse(`${torontoInput(time)}:00Z`) - Math.floor(time / 60_000) * 60_000;

/** A `YYYY-MM-DDTHH:mm` value naming a real date and time, wherever it is. */
export function isCalendarTime(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}:00Z`);
  // Date.parse rolls February 30 over to March 2.
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

/**
 * A `datetime-local` value read as Toronto wall-clock time, as an ISO moment.
 * Null when it is not a time, or is one the clocks skip in spring.
 */
export function fromTorontoInput(value: string): string | null {
  if (!isCalendarTime(value)) return null;
  const asUtc = Date.parse(`${value}:00Z`);
  // The offset on either side of a clock change can differ, so check it twice.
  let time = asUtc - offsetAt(asUtc);
  time = asUtc - offsetAt(time);
  return torontoInput(time) === value ? new Date(time).toISOString() : null;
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
