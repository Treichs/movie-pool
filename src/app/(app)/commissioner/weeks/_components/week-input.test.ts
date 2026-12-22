import { describe, expect, test } from "vitest";

import { fromTorontoInput, isCalendarTime, torontoInput, weekendOf } from "./week-input";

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

describe("torontoInput", () => {
  test.each([
    ["2027-01-04T17:00:00Z", "2027-01-04T12:00"],
    ["2027-07-01T16:00:00Z", "2027-07-01T12:00"],
    // Late evening in Toronto is already the next day in UTC.
    ["2027-01-05T03:30:00Z", "2027-01-04T22:30"],
  ])("%s shows as %s", (iso, value) => {
    expect(torontoInput(iso)).toBe(value);
  });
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
