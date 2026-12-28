import { fromTorontoInput, torontoInput } from "@/lib/toronto-time";
import { fail, type Problems, settle } from "@/lib/action-result";
import { ordinal } from "@/lib/format";
import type { Split } from "@/lib/game/types";
import { mondayEmailAt } from "@/lib/game/week";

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
  close_dow: number;
  close_time: string;
  reminder_hours: number;
  previews_counted: boolean;
  buy_in: number;
  dessert_penalty: number;
  payouts: Split[];
};

/** Payout fields are named `payout-1`, `payout-2` and so on, by place. */
export const payoutField = (place: number) => `payout-${place}`;

/** A whole number as people type one: "$1,000" and "25 %" are fine. NaN when it isn't one. */
export function wholeNumber(text: string) {
  const digits = text.replace(/^\s*\$?\s*|\s*%?\s*$|,/g, "");
  return /^\d+$/.test(digits) ? Number(digits) : NaN;
}

/** What is wrong with the shares' total, or null at 100%. */
export function splitMessage(total: number) {
  if (total === 100) return null;
  return total < 100 ? `${100 - total}% left to split` : `${total - 100}% too much`;
}

const LARGEST = 1_000_000;
const MOST_WEEKS = 52;

/** The date a week closes on, given its release Friday, as create_season counts. */
const closeDate = (friday: Date, dow: number) => {
  const date = new Date(friday);
  date.setUTCDate(date.getUTCDate() - (((11 - dow) % 7) + 1));
  return date.toISOString().slice(0, 10);
};

/** Hours from the Monday email to the usual close, in a week with no clock change. */
const afterMondayEmail = (dow: number, time: string) => {
  const friday = new Date("2027-06-18T12:00:00Z");
  const close = fromTorontoInput(`${closeDate(friday, dow)}T${time}`)!;
  return (Date.parse(close) - mondayEmailAt(close).getTime()) / 3_600_000;
};

/** Reads the season form, refusing it for its first problem. */
export function parseSeason(form: FormData, now?: Date) {
  const season = settle(readSeason(form, now));
  if (!season.ok) return season;
  // Judged only on a save, so not in seasonProblems: while the shares are being
  // changed one by one, a total that isn't 100% is not a mistake yet.
  const total = season.data.payouts.reduce((sum, { percent }) => sum + percent, 0);
  const message = splitMessage(total);
  return message ? fail(message, payoutField(1)) : season;
}

export const seasonProblems = (form: FormData, now?: Date) => readSeason(form, now).problems;

/**
 * Every check the database would make is made here first, so a mistake gets a
 * sentence instead of a generic failure. A bad number reads as NaN, which is
 * never more or less than another, so it can't cause a second problem.
 */
function readSeason(form: FormData, now = new Date()) {
  const problems: Problems = {};
  const refuse = (message: string, field: string) => {
    problems[field] ??= message;
  };
  const text = (field: string) => String(form.get(field) ?? "").trim();

  const whole = (field: string, label: string, least: number, most = LARGEST) => {
    const value = wholeNumber(text(field));
    if (Number.isNaN(value)) refuse(`Enter the ${label} as a whole number.`, field);
    else if (value < least) refuse(`The ${label} must be at least ${least}.`, field);
    else if (value > most) refuse(`The ${label} can be at most ${most.toLocaleString("en-US")}.`, field);
    else return value;
    return NaN;
  };

  const day = (field: string) => {
    const value = Number(text(field));
    if (Number.isInteger(value) && value >= 1 && value <= 7) return value;
    refuse("Choose a day.", field);
    return NaN;
  };

  const time = (field: string, label: string) => {
    const value = text(field);
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
      refuse(`Enter the ${label} time, like 12:00.`, field);
    }
    return value;
  };

  const name = text("name");
  if (!name) refuse("Give the season a name.", "name");
  if (name.length > 100) refuse("Keep the name to 100 characters.", "name");

  const startsOn = text("starts_on");
  const start = new Date(`${startsOn}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startsOn) || Number.isNaN(start.getTime())) {
    refuse("Enter the date of the first release weekend.", "starts_on");
  } else if (start.getUTCDay() !== 5) {
    refuse("The first release weekend starts on a Friday.", "starts_on");
  }

  const week_count = whole("week_count", "number of weeks", 1, MOST_WEEKS);
  const bankroll = whole("bankroll", "bankroll", 1);
  const min_bid = whole("min_bid", "minimum bid", 1);
  if (min_bid > bankroll) {
    refuse("The minimum bid can't be more than the bankroll.", "min_bid");
  }
  const tiers = whole("tiers", "number of winning tiers", 1);

  const close_dow = day("close_dow");
  const close_time = time("close_time", "closing");

  if (!problems.starts_on && !problems.close_dow && !problems.close_time) {
    // The first week's close as Toronto wall-clock text, compared as text.
    if (`${closeDate(start, close_dow)}T${close_time}` <= torontoInput(now)) {
      refuse("Bidding for that weekend has already closed. Choose a later Friday.", "starts_on");
    }
  }
  const reminder_hours = whole("reminder_hours", "reminder", 1);
  // A reminder at or before the Monday email would never be sent.
  if (!problems.close_dow && !problems.close_time) {
    const hours = afterMondayEmail(close_dow, close_time);
    if (reminder_hours >= hours) {
      refuse(
        `The reminder must come after the Monday email: fewer than ${Math.ceil(hours)} hours before the close.`,
        "reminder_hours"
      );
    }
  }

  const buy_in = whole("buy_in", "buy-in", 0);
  const payouts: Split[] = [];
  for (let place = 1; form.has(payoutField(place)); place++) {
    const percent = whole(payoutField(place), `share for ${ordinal(place)} place`, 0, 100);
    payouts.push({ place, percent });
  }

  const data: SeasonInput = {
    name,
    starts_on: startsOn,
    week_count,
    bankroll,
    min_bid,
    tiers,
    close_dow,
    close_time,
    reminder_hours,
    previews_counted: form.has("previews_counted"),
    buy_in,
    dessert_penalty: whole("dessert_penalty", "Dessert penalty", 0),
    payouts,
  };
  return { problems, data };
}

/** The first Friday after today in Toronto, as YYYY-MM-DD. */
export function nextFriday(now: Date) {
  const today = new Date(`${now.toLocaleDateString("en-CA", { timeZone: "America/Toronto" })}T12:00:00Z`);
  const days = ((5 - today.getUTCDay() + 6) % 7) + 1;
  today.setUTCDate(today.getUTCDate() + days);
  return today.toISOString().slice(0, 10);
}
