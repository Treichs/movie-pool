import { describe, expect, test } from "vitest";

import {
  nextFriday,
  parseSeason,
  seasonProblems,
  splitMessage,
  wholeNumber,
} from "./season-input";

// Well before the 2027-05-07 weekend closes, whatever the real date.
const NOW = new Date("2027-01-01T12:00:00Z");

const DEFAULTS: Record<string, string> = {
  name: "Summer 2027",
  starts_on: "2027-05-07",
  week_count: "16",
  bankroll: "100",
  min_bid: "1",
  tiers: "3",
  open_dow: "1",
  open_time: "12:00",
  close_dow: "4",
  close_time: "12:00",
  reminder_hours: "24",
  previews_counted: "on",
  buy_in: "50",
  "payout-1": "55",
  "payout-2": "25",
  "payout-3": "20",
  dessert_penalty: "10",
};

const form = (changes: Record<string, string | null> = {}) => {
  const data = new FormData();
  for (const [name, value] of Object.entries({ ...DEFAULTS, ...changes })) {
    if (value !== null) data.set(name, value);
  }
  return data;
};

describe("parseSeason", () => {
  test("reads every setting and the payouts by place", () => {
    expect(parseSeason(form(), NOW)).toEqual({
      ok: true,
      notice: undefined,
      data: {
        name: "Summer 2027",
        starts_on: "2027-05-07",
        week_count: 16,
        bankroll: 100,
        min_bid: 1,
        tiers: 3,
        open_dow: 1,
        open_time: "12:00",
        close_dow: 4,
        close_time: "12:00",
        reminder_hours: 24,
        previews_counted: true,
        buy_in: 50,
        dessert_penalty: 10,
        payouts: [
          { place: 1, percent: 55 },
          { place: 2, percent: 25 },
          { place: 3, percent: 20 },
        ],
      },
    });
  });

  test("a switched-off toggle sends nothing and reads as no", () => {
    expect(parseSeason(form({ previews_counted: null }), NOW)).toMatchObject({
      ok: true,
      data: { previews_counted: false },
    });
  });

  test("dollar signs and thousands commas are fine", () => {
    expect(parseSeason(form({ bankroll: "$1,000" }), NOW)).toMatchObject({
      ok: true,
      data: { bankroll: 1000 },
    });
  });

  test("a typed % or $ is fine, and so is a season with no buy-in", () => {
    expect(parseSeason(form({ "payout-2": "25%", buy_in: "$35" }), NOW)).toMatchObject({
      ok: true,
      data: { buy_in: 35, payouts: [{ percent: 55 }, { percent: 25 }, { percent: 20 }] },
    });
    expect(parseSeason(form({ buy_in: "0" }), NOW).ok).toBe(true);
  });

  test.each([
    [{ name: "  " }, "name", "Give the season a name."],
    [{ starts_on: "" }, "starts_on", "Enter the date of the first release weekend."],
    [{ starts_on: "2027-05-08" }, "starts_on", "The first release weekend starts on a Friday."],
    [{ week_count: "0" }, "week_count", "The number of weeks must be at least 1."],
    [{ week_count: "53" }, "week_count", "The number of weeks can be at most 52."],
    [{ bankroll: "10.5" }, "bankroll", "Enter the bankroll as a whole number."],
    [{ min_bid: "0" }, "min_bid", "The minimum bid must be at least 1."],
    [{ min_bid: "101" }, "min_bid", "The minimum bid can't be more than the bankroll."],
    [{ open_time: "noon" }, "open_time", "Enter the opening time, like 12:00."],
    [{ close_dow: "8" }, "close_dow", "Choose a day."],
    [{ open_dow: "4", close_dow: "1" }, "close_time", "Bidding must open before it closes."],
    [{ close_time: "12:00", open_dow: "4" }, "close_time", "Bidding must open before it closes."],
    [{ "payout-2": "-5" }, "payout-2", "Enter the share for 2nd place as a whole number."],
    [{ "payout-2": "12.5" }, "payout-2", "Enter the share for 2nd place as a whole number."],
    [{ "payout-2": "" }, "payout-2", "Enter the share for 2nd place as a whole number."],
    [{ "payout-2": "101" }, "payout-2", "The share for 2nd place can be at most 100."],
    [{ "payout-1": "50" }, "payout-1", "5% left to split"],
    [{ "payout-1": "60" }, "payout-1", "5% too much"],
    [{ "payout-1": null, "payout-2": null, "payout-3": null }, "payout-1", "100% left to split"],
    [{ dessert_penalty: "" }, "dessert_penalty", "Enter the Dessert penalty as a whole number."],
  ])("%o is refused on %s", (changes, field, error) => {
    expect(parseSeason(form(changes), NOW)).toEqual({ ok: false, field, error });
  });

  test("a wrong total waits behind every other problem", () => {
    expect(
      parseSeason(form({ "payout-1": "50", dessert_penalty: "" }), NOW)
    ).toMatchObject({ ok: false, field: "dessert_penalty" });
  });

  test.each([
    // Monday 12:00 to Thursday 12:00 is 72 hours.
    [{ reminder_hours: "72" }, "fewer than 72 hours"],
    [{ reminder_hours: "100" }, "fewer than 72 hours"],
    // Thursday 09:00 to 12:00.
    [{ open_dow: "4", open_time: "09:00", reminder_hours: "3" }, "fewer than 3 hours"],
  ])("%o is refused: the reminder would come before bidding opens", (changes, hours) => {
    expect(parseSeason(form(changes), NOW)).toEqual({
      ok: false,
      field: "reminder_hours",
      error: `The reminder must come after bidding opens: ${hours} before the close.`,
    });
  });

  test("a reminder an hour inside the window is fine", () => {
    expect(parseSeason(form({ reminder_hours: "71" }), NOW).ok).toBe(true);
    expect(parseSeason(form({ open_dow: "4", open_time: "09:00", reminder_hours: "2" }), NOW).ok).toBe(
      true
    );
  });

  test("a start whose first week has already closed is refused", () => {
    // The weekend of Friday 2027-05-07 closes Thursday 2027-05-06 at 12:00 in Toronto (16:00 UTC).
    const refused = {
      ok: false,
      field: "starts_on",
      error: "Bidding for that weekend has already closed. Choose a later Friday.",
    };
    expect(parseSeason(form(), new Date("2027-05-06T16:00:00Z"))).toEqual(refused);
    expect(parseSeason(form(), new Date("2027-05-08T12:00:00Z"))).toEqual(refused);
    expect(parseSeason(form(), new Date("2027-05-06T15:59:00Z")).ok).toBe(true);
  });

  test("a Thursday 10:00 open before a Thursday 12:00 close is fine", () => {
    expect(parseSeason(form({ open_dow: "4", open_time: "10:00", reminder_hours: "1" }), NOW).ok).toBe(
      true
    );
  });
});

describe("seasonProblems", () => {
  test("a good form has none", () => {
    expect(seasonProblems(form(), NOW)).toEqual({});
  });

  test("one bad field doesn't hide another", () => {
    expect(
      seasonProblems(form({ name: "", bankroll: "ten", close_time: "", buy_in: "-1" }), NOW)
    ).toEqual({
      name: "Give the season a name.",
      bankroll: "Enter the bankroll as a whole number.",
      close_time: "Enter the closing time, like 12:00.",
      buy_in: "Enter the buy-in as a whole number.",
    });
  });

  test("a split that isn't 100% yet is no mistake until it is saved", () => {
    const short = form({ "payout-1": "50" });
    expect(seasonProblems(short, NOW)).toEqual({});
    expect(parseSeason(short, NOW).ok).toBe(false);
  });

  test("a share that can't be read is the only problem, not the total too", () => {
    const unread = form({ "payout-1": "", "payout-2": "abc" });
    const share = (place: string) => `Enter the share for ${place} place as a whole number.`;
    expect(seasonProblems(unread, NOW)).toEqual({
      "payout-1": share("1st"),
      "payout-2": share("2nd"),
    });
    expect(parseSeason(unread, NOW)).toMatchObject({ field: "payout-1", error: share("1st") });
  });

  test("a close before the open isn't blamed on the reminder too", () => {
    expect(seasonProblems(form({ open_dow: "4", close_dow: "1" }), NOW)).toEqual({
      close_time: "Bidding must open before it closes.",
    });
  });
});

test("wholeNumber reads a number with its symbols, and nothing else", () => {
  expect(["$1,000", " 25 % ", "12.5", "-5", ""].map(wholeNumber)).toEqual([1000, 25, NaN, NaN, NaN]);
});

test("splitMessage says what is left, what is too much, and nothing at 100", () => {
  expect([95, 105, 100].map(splitMessage)).toEqual(["5% left to split", "5% too much", null]);
});

describe("nextFriday", () => {
  test.each([
    // Wednesday evening in Toronto is already Thursday in UTC.
    ["2026-12-24T03:00:00Z", "2026-12-25"],
    ["2026-12-25T17:00:00Z", "2027-01-01"],
    ["2026-12-26T17:00:00Z", "2027-01-01"],
  ])("%s gives %s", (now, friday) => {
    expect(nextFriday(new Date(now))).toBe(friday);
  });
});
