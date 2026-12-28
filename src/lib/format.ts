const torontoTime = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Toronto",
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const torontoDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Toronto",
  month: "short",
  day: "numeric",
});

const calendarDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  month: "short",
  day: "numeric",
});

/** A moment in Toronto. Say "Toronto time" beside it. */
export const formatTorontoTime = (iso: string) => torontoTime.format(new Date(iso));

/** The day a moment falls on in Toronto. */
export const formatTorontoDate = (iso: string) => torontoDate.format(new Date(iso));

/** A `date` column, which has no time or zone. */
export const formatDate = (date: string) => calendarDate.format(new Date(date));

export const formatPoints = (points: number) => points.toFixed(2);

/** Points per dollar; null when nothing was spent on a scored film. */
export const formatRatio = (ratio: number | null) => ratio?.toFixed(2) ?? "None";

export const ordinal = (place: number) =>
  `${place}${["th", "st", "nd", "rd"][place % 100 >= 11 && place % 100 <= 13 ? 0 : place % 10] ?? "th"}`;

export function formatTimeLeft(seconds: number) {
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);
  if (days > 0) return `${days} ${days === 1 ? "day" : "days"} ${hours} h`;
  if (hours > 0) return `${hours} h ${minutes} min`;
  if (minutes > 0) return `${minutes} min ${seconds % 60} s`;
  return `${seconds} s`;
}
