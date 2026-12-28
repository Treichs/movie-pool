import { expect, test } from "vitest";

import {
  formatDate,
  formatPoints,
  formatTimeLeft,
  formatTorontoDate,
  formatTorontoTime,
  ordinal,
} from "./format";

test("times are shown in Toronto, whatever the machine's zone", () => {
  // Noon in winter (EST) and in summer (EDT).
  expect(formatTorontoTime("2026-12-24T17:00:00+00:00")).toBe("Thu, Dec 24, 12:00 PM");
  expect(formatTorontoTime("2026-07-09T16:00:00+00:00")).toBe("Thu, Jul 9, 12:00 PM");
});

test("a moment's date is Toronto's, not the machine's or UTC's", () => {
  expect(formatTorontoDate("2027-01-07T17:00:00+00:00")).toBe("Jan 7");
  expect(formatTorontoDate("2027-01-08T04:30:00+00:00")).toBe("Jan 7");
});

test("a date with no time keeps its day", () => {
  expect(formatDate("2026-12-25")).toBe("Dec 25");
});

test("points show two decimals", () => {
  expect(formatPoints(72.446)).toBe("72.45");
  expect(formatPoints(0)).toBe("0.00");
});

test.each([
  [2 * 86_400 + 3 * 3_600 + 59, "2 days 3 h"],
  [86_400, "1 day 0 h"],
  [3 * 3_600 + 12 * 60 + 5, "3 h 12 min"],
  [12 * 60 + 5, "12 min 5 s"],
  [5, "5 s"],
])("%d seconds left reads %s", (seconds, text) => {
  expect(formatTimeLeft(seconds)).toBe(text);
});

test("places read as ordinals, the teens included", () => {
  expect([1, 2, 3, 4, 11, 12, 13, 21].map(ordinal)).toEqual([
    "1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st",
  ]);
});
