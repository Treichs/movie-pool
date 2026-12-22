import { torontoInput } from "../weeks/_components/week-input";
import { type ActionResult, fail, ok } from "@/lib/action-result";

/** ISO weekdays: Monday is 1. */
export const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

/** What create_season reads. Every setting is sent, so none falls to a column default. */
export type SeasonInput = {
  name: string;
  starts_on: string;
  week_count: number;
  bankroll: number;
  min_bid: number;
  tiers: number;
  open_dow: number;
  open_time: string;
  close_dow: number;
  close_time: string;
  reminder_hours: number;
  previews_counted: boolean;
  buy_in: number;
  best_prize: number;
  dessert_penalty: number;
  payouts: { place: number; amount: number }[];
};

/** Payout fields are named `payout-1`, `payout-2` and so on, by place. */
export const payoutField = (place: number) => `payout-${place}`;

const LARGEST = 1_000_000;
const MOST_WEEKS = 52;

class Refusal extends Error {
  constructor(
    message: string,
    readonly field: string
  ) {
    super(message);
  }
}

/** Minutes from a weekday's time to the Friday after it, as create_season counts. */
const beforeFriday = (dow: number, time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  return (((11 - dow) % 7) + 1) * 24 * 60 - hours * 60 - minutes;
};

/**
 * Reads the season form. Every check the database would make is made here
 * first, so a mistake gets a sentence instead of a generic failure.
 */
export function parseSeason(form: FormData, now = new Date()): ActionResult<SeasonInput> {
  const text = (field: string) => String(form.get(field) ?? "").trim();

  const whole = (field: string, label: string, least: number, most = LARGEST) => {
    const digits = text(field).replace(/^\$/, "").replace(/,/g, "");
    const value = /^\d+$/.test(digits) ? Number(digits) : NaN;
    if (Number.isNaN(value)) throw new Refusal(`Enter the ${label} as a whole number.`, field);
    if (value < least) throw new Refusal(`The ${label} must be at least ${least}.`, field);
    if (value > most) throw new Refusal(`The ${label} can be at most ${most.toLocaleString("en-US")}.`, field);
    return value;
  };

  const day = (field: string) => {
    const value = Number(text(field));
    if (!Number.isInteger(value) || value < 1 || value > 7) {
      throw new Refusal("Choose a day.", field);
    }
    return value;
  };

  const time = (field: string, label: string) => {
    const value = text(field);
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
      throw new Refusal(`Enter the ${label} time, like 12:00.`, field);
    }
    return value;
  };

  try {
    const name = text("name");
    if (!name) throw new Refusal("Give the season a name.", "name");
    if (name.length > 100) throw new Refusal("Keep the name to 100 characters.", "name");

    const startsOn = text("starts_on");
    const start = new Date(`${startsOn}T12:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startsOn) || Number.isNaN(start.getTime())) {
      throw new Refusal("Enter the date of the first release weekend.", "starts_on");
    }
    if (start.getUTCDay() !== 5) {
      throw new Refusal("The first release weekend starts on a Friday.", "starts_on");
    }

    const week_count = whole("week_count", "number of weeks", 1, MOST_WEEKS);
    const bankroll = whole("bankroll", "bankroll", 1);
    const min_bid = whole("min_bid", "minimum bid", 1);
    if (min_bid > bankroll) {
      throw new Refusal("The minimum bid can't be more than the bankroll.", "min_bid");
    }
    const tiers = whole("tiers", "number of winning tiers", 1);

    const open_dow = day("open_dow");
    const open_time = time("open_time", "opening");
    const close_dow = day("close_dow");
    const close_time = time("close_time", "closing");
    const windowMinutes = beforeFriday(open_dow, open_time) - beforeFriday(close_dow, close_time);
    if (windowMinutes <= 0) {
      throw new Refusal("Bidding must open before it closes.", "close_time");
    }
    // The first week's close as Toronto wall-clock text, compared as text.
    const firstClose = new Date(start);
    firstClose.setUTCDate(firstClose.getUTCDate() - (((11 - close_dow) % 7) + 1));
    if (`${firstClose.toISOString().slice(0, 10)}T${close_time}` <= torontoInput(now)) {
      throw new Refusal(
        "Bidding for that weekend has already closed. Choose a later Friday.",
        "starts_on"
      );
    }
    const reminder_hours = whole("reminder_hours", "reminder", 1);
    // A reminder at or before the open would go out before anyone can bid.
    if (reminder_hours * 60 >= windowMinutes) {
      throw new Refusal(
        `The reminder must come after bidding opens: fewer than ${Math.ceil(windowMinutes / 60)} hours before the close.`,
        "reminder_hours"
      );
    }

    const buy_in = whole("buy_in", "buy-in", 0);
    const payouts = [];
    for (let place = 1; form.has(payoutField(place)); place++) {
      payouts.push({ place, amount: whole(payoutField(place), `payout for place ${place}`, 0) });
    }

    return ok({
      name,
      starts_on: startsOn,
      week_count,
      bankroll,
      min_bid,
      tiers,
      open_dow,
      open_time,
      close_dow,
      close_time,
      reminder_hours,
      previews_counted: form.has("previews_counted"),
      buy_in,
      best_prize: whole("best_prize", "Best Efficiency prize", 0),
      dessert_penalty: whole("dessert_penalty", "Dessert penalty", 0),
      payouts,
    });
  } catch (error) {
    if (error instanceof Refusal) return fail(error.message, error.field);
    throw error;
  }
}

/** The first Friday after today in Toronto, as YYYY-MM-DD. */
export function nextFriday(now: Date) {
  const today = new Date(`${now.toLocaleDateString("en-CA", { timeZone: "America/Toronto" })}T12:00:00Z`);
  const days = ((5 - today.getUTCDay() + 6) % 7) + 1;
  today.setUTCDate(today.getUTCDate() + days);
  return today.toISOString().slice(0, 10);
}
