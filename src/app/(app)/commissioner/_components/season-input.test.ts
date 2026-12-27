import { describe, expect, test } from "vitest";

import { nextFriday, parseSeason, seasonProblems } from "./season-input";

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
  "payout-1": "150",
  "payout-2": "60",
  "payout-3": "50",
  best_prize: "10",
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
        best_prize: 10,
        dessert_penalty: 10,
        payouts: [
          { place: 1, amount: 150 },
          { place: 2, amount: 60 },
          { place: 3, amount: 50 },
        ],
      },
    });
  });

  test("a switched-off toggle sends nothing and reads as no; no payout fields is no places", () => {
    const parsed = parseSeason(
      form({ previews_counted: null, "payout-1": null, "payout-2": null, "payout-3": null }),
      NOW
    );
    expect(parsed).toMatchObject({ ok: true, data: { previews_counted: false, payouts: [] } });
  });

  test("dollar signs and thousands commas are fine", () => {
    expect(parseSeason(form({ bankroll: "$1,000" }), NOW)).toMatchObject({
      ok: true,
      data: { bankroll: 1000 },
    });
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
    [{ "payout-2": "-5" }, "payout-2", "Enter the payout for place 2 as a whole number."],
    [{ dessert_penalty: "" }, "dessert_penalty", "Enter the Dessert penalty as a whole number."],
  ])("%o is refused on %s", (changes, field, error) => {
    expect(parseSeason(form(changes), NOW)).toEqual({ ok: false, field, error });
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

  test("a close before the open isn't blamed on the reminder too", () => {
    expect(seasonProblems(form({ open_dow: "4", close_dow: "1" }), NOW)).toEqual({
      close_time: "Bidding must open before it closes.",
    });
  });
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
