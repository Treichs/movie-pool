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
