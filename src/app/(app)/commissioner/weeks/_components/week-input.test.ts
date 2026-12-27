import { describe, expect, test } from "vitest";

import {
  fromTorontoInput,
  isCalendarTime,
  openingDays,
  parseWeekTimes,
  searchProblems,
  weekendOf,
  weekTimeProblems,
} from "./week-input";

describe("fromTorontoInput", () => {
  test.each([
    // Standard time, UTC-5.
    ["2027-01-04T12:00", "2027-01-04T17:00:00.000Z"],
    // The day before and the day the clocks go forward (March 14, 2027).
    ["2027-03-13T12:00", "2027-03-13T17:00:00.000Z"],
    ["2027-03-14T12:00", "2027-03-14T16:00:00.000Z"],
    ["2027-03-14T03:00", "2027-03-14T07:00:00.000Z"],
    // Daylight time, UTC-4, and the day the clocks go back (November 7, 2027).
    ["2027-07-01T12:00", "2027-07-01T16:00:00.000Z"],
    ["2027-11-07T12:00", "2027-11-07T17:00:00.000Z"],
    ["2027-11-06T23:59", "2027-11-07T03:59:00.000Z"],
  ])("%s in Toronto is %s", (value, iso) => {
    expect(fromTorontoInput(value)).toBe(iso);
  });

  test("a time the clocks skip is refused", () => {
    expect(fromTorontoInput("2027-03-14T02:30")).toBeNull();
  });

  test("a time the clocks repeat is one of the two", () => {
    expect(["2027-11-07T05:30:00.000Z", "2027-11-07T06:30:00.000Z"]).toContain(
      fromTorontoInput("2027-11-07T01:30")
    );
  });

  test.each(["", "2027-01-04", "2027-02-30T12:00", "2027-01-04T25:00", "noon"])(
    "%o is not a time",
    (value) => {
      expect(fromTorontoInput(value)).toBeNull();
    }
  );
});

describe("isCalendarTime", () => {
  test("a skipped Toronto hour is still a real date and time", () => {
    expect(isCalendarTime("2027-03-14T02:30")).toBe(true);
  });

  test.each(["2027-02-30T12:00", "2027-01-04T24:00", "2027-01-04 12:00", ""])(
    "%o is not",
    (value) => {
      expect(isCalendarTime(value)).toBe(false);
    }
  );
});

describe("week times", () => {
  const NOW = Date.parse("2027-01-01T12:00:00Z");
  const form = (opens: string, closes: string) => {
    const data = new FormData();
    data.set("opens_at", opens);
    data.set("closes_at", closes);
    return data;
  };

  test("reads both as Toronto time", () => {
    expect(parseWeekTimes(form("2027-01-04T12:00", "2027-01-07T12:00"), NOW)).toMatchObject({
      ok: true,
      data: { opensAt: "2027-01-04T17:00:00.000Z", closesAt: "2027-01-07T17:00:00.000Z" },
    });
  });

  test.each([
    ["", "", { opens_at: "Enter a date and a time.", closes_at: "Enter a date and a time." }],
    [
      "2027-03-14T02:30",
      "2027-03-18T12:00",
      { opens_at: "The clocks skip that hour in spring. Choose another time." },
    ],
    [
      "2027-01-07T12:00",
      "2027-01-07T12:00",
      { closes_at: "Bidding must open before it closes." },
    ],
    [
      "2026-12-28T12:00",
      "2026-12-31T12:00",
      { closes_at: "The close must be in the future." },
    ],
  ])("%o to %o is refused", (opens, closes, problems) => {
    expect(weekTimeProblems(form(opens, closes), NOW)).toEqual(problems);
  });
});

test.each([
  ["  ", { query: "Type a film's title." }],
  ["x".repeat(101), { query: "Keep the search to 100 characters." }],
  ["Alien", {}],
])("a search for %o", (query, problems) => {
  const form = new FormData();
  form.set("query", query);
  expect(searchProblems(form)).toEqual(problems);
});

describe("weekendOf", () => {
  test.each([
    ["2026-11-23", "2026-11-27"], // Monday
    ["2026-11-25", "2026-11-27"], // Wednesday, Thanksgiving
    ["2026-11-27", "2026-11-27"], // Friday
    ["2026-11-28", "2026-11-27"], // Saturday
    ["2026-11-29", "2026-11-27"], // Sunday
    ["2026-12-31", "2027-01-01"], // across a year
  ])("a %s release opens the weekend of %s", (release, friday) => {
    expect(weekendOf(release)).toBe(friday);
  });
});

describe("openingDays", () => {
  test("a weekend's films open from its Monday to its Sunday", () => {
    expect(openingDays("2026-11-27")).toEqual({ from: "2026-11-23", to: "2026-11-29" });
  });

  test("the days cross a year with the weekend", () => {
    expect(openingDays("2027-01-01")).toEqual({ from: "2026-12-28", to: "2027-01-03" });
  });

  test("both ends open on that weekend", () => {
    const { from, to } = openingDays("2027-03-12");
    expect([weekendOf(from), weekendOf(to)]).toEqual(["2027-03-12", "2027-03-12"]);
  });
});
