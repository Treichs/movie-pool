import { describe, expect, test } from "vitest";

import { weekControls } from "./week-controls";

const NOW = new Date("2027-01-04T12:00:00Z");
const PAST = "2026-12-31T17:00:00+00:00";
const JAN_7 = "2027-01-07T17:00:00+00:00";
const JAN_14 = "2027-01-14T17:00:00+00:00";

const film = (tmdb_id: number, gross_m: number | null = null, removed_at: string | null = null) => ({
  tmdb_id,
  gross_m,
  removed_at,
});
const week = (number: number, closes_at: string, films: ReturnType<typeof film>[] = []) => ({
  id: `week-${number}`,
  number,
  weekend_of: "2027-01-01",
  closes_at,
  films,
});

test("only the open week that closes soonest closes next, whatever its number", () => {
  const weeks = [week(1, PAST), week(2, JAN_14), week(3, JAN_7)];
  expect(weeks.map((shown) => weekControls(weeks, shown, NOW).closesNext)).toEqual([
    false,
    false,
    true,
  ]);
});

test("the other open weeks come soonest first, without this one or closed ones", () => {
  const weeks = [week(1, PAST), week(2, JAN_14), week(3, JAN_7), week(4, JAN_14)];
  expect(weekControls(weeks, weeks[3], NOW).otherOpen).toEqual([
    { id: "week-3", number: 3, closes_at: JAN_7 },
    { id: "week-2", number: 2, closes_at: JAN_14 },
  ]);
});

test("each film is placed on its week, leaving out removed ones", () => {
  const weeks = [
    week(1, PAST, [film(10)]),
    week(2, JAN_7, [film(20), film(30, null, PAST)]),
  ];
  expect(weekControls(weeks, weeks[1], NOW).placed).toEqual({ 10: 1, 20: 2 });
});

describe("scoresDue", () => {
  // Monday 00:00 in Toronto after the weekend of Jan 1.
  const DUE = new Date("2027-01-04T05:00:00Z");
  const BEFORE = new Date(DUE.getTime() - 1);

  test.each([
    ["before the moment", [film(1)], BEFORE, false],
    ["from the moment, a gross missing", [film(1, 12), film(2)], DUE, true],
    ["only a Tomatometer missing", [film(1, 12)], DUE, false],
    ["every film removed", [film(1, null, PAST)], DUE, false],
  ])("%s", (_, films, now, due) => {
    const shown = week(1, PAST, films);
    expect(weekControls([shown], shown, now).scoresDue).toBe(due);
  });
});
