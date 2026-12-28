import { describe, expect, test } from "vitest";

import {
  chooseWeek,
  mondayEmailAt,
  nextChange,
  onSlate,
  pickWeek,
  resultsUntil,
  scoresDueAt,
  weekState,
} from "./week";

const at = (iso: string) => new Date(iso);
type Film = { id: string; removed_at: string | null };
const week = (number: number, closes_at: string, films?: Film[]) => ({
  id: `week-${number}`,
  number,
  closes_at,
  films: films ?? [{ id: `film-${number}`, removed_at: null }],
});

const one = week(1, "2026-12-10T17:00:00+00:00");
const two = week(2, "2026-12-17T17:00:00+00:00");
const three = week(3, "2026-12-24T17:00:00+00:00");
const bare = <W extends typeof one>(full: W) => ({ ...full, films: [] });
/** Its only film was removed on Dec 2, before any of these weeks closed. */
const gutted = <W extends typeof one>(full: W) => ({
  ...full,
  films: [{ id: "a", removed_at: "2026-12-02T00:00:00+00:00" }],
});

describe("weekState", () => {
  test.each([
    ["2026-01-01T00:00:00.000Z", "open"],
    ["2026-12-17T16:59:59.999Z", "open"],
    ["2026-12-17T17:00:00.000Z", "closed"],
  ])("at %s the week is %s", (now, state) => {
    expect(weekState(two, at(now))).toBe(state);
  });
});

test.each([
  ["Thursday noon", "2027-01-07T17:00:00Z", "2027-01-04T17:00:00Z", "2027-01-11T17:00:00Z"],
  ["the clocks go forward after it", "2027-03-11T17:00:00Z", "2027-03-08T17:00:00Z", "2027-03-15T16:00:00Z"],
  ["the clocks go forward before it", "2027-03-18T16:00:00Z", "2027-03-15T16:00:00Z", "2027-03-22T16:00:00Z"],
  ["the clocks go back after it", "2027-11-04T16:00:00Z", "2027-11-01T16:00:00Z", "2027-11-08T17:00:00Z"],
  ["Monday 11:50", "2027-01-04T16:50:00Z", "2026-12-28T17:00:00Z", "2027-01-11T17:00:00Z"],
  ["Sunday noon, exactly 24 hours", "2027-01-10T17:00:00Z", "2027-01-04T17:00:00Z", "2027-01-11T17:00:00Z"],
  ["Tuesday noon, exactly 24 hours", "2027-01-05T17:00:00Z", "2027-01-04T17:00:00Z", "2027-01-11T17:00:00Z"],
])("Mondays around a close: %s", (_, close, email, results) => {
  expect(mondayEmailAt(close)).toEqual(new Date(email));
  expect(resultsUntil(close)).toEqual(new Date(results));
});

test.each([
  ["a Thursday noon close", "2027-01-08", "2027-01-07T17:00:00Z", "2027-01-11T05:00:00Z"],
  ["the clocks go forward", "2027-03-12", "2027-03-11T17:00:00Z", "2027-03-15T04:00:00Z"],
  ["the clocks go back", "2027-11-05", "2027-11-04T16:00:00Z", "2027-11-08T05:00:00Z"],
  ["a Sunday close", "2027-01-08", "2027-01-10T20:00:00Z", "2027-01-11T20:00:00Z"],
  ["a close after that Monday", "2027-01-08", "2027-01-12T17:00:00Z", "2027-01-13T17:00:00Z"],
])("scores are due: %s", (_, weekend_of, closes_at, due) => {
  expect(scoresDueAt({ weekend_of, closes_at })).toEqual(new Date(due));
});

describe("pickWeek", () => {
  test.each([
    ["2026-12-01T00:00:00Z", one], // nothing has closed
    ["2026-12-10T17:00:00Z", one], // the reveal
    ["2026-12-13T20:00:00Z", one], // Sunday
    ["2026-12-14T16:59:59Z", one],
    ["2026-12-14T17:00:00Z", two], // Monday noon
    ["2026-12-17T17:00:00Z", two],
    ["2027-02-01T00:00:00Z", three], // the last results stay
  ])("at %s the home page shows the right week", (now, week) => {
    expect(pickWeek([three, one, two], [], at(now))).toBe(week);
  });

  test("a next week with no films is skipped, even one with a bid on a removed film", () => {
    const monday = at("2026-12-14T17:00:00Z");
    expect(pickWeek([one, bare(two), three], [], monday)).toBe(three);
    expect(pickWeek([one, gutted(two), three], [{ film_id: "a" }], monday)).toBe(three);
  });

  test("with no later week holding a film, the last results stay", () => {
    const weeks = [one, bare(two), bare(three)];
    expect(pickWeek(weeks, [], at("2026-12-15T00:00:00Z"))).toBe(one);
  });

  test("a week that closed with no films never replaces the results before it", () => {
    const early = bare(week(2, "2026-12-11T17:00:00+00:00"));
    expect(pickWeek([one, early, three], [], at("2026-12-12T00:00:00Z"))).toBe(one);
  });

  test("a film removed before the close counts as played only with a bid on it", () => {
    const removed = gutted(one);
    const reveal = at("2026-12-10T18:00:00Z");
    expect(pickWeek([removed, two], [{ film_id: "a" }], reveal)).toBe(removed);
    expect(pickWeek([removed, two], [], reveal)).toBe(two);
  });

  test("a week closed early on a Monday still shows that evening", () => {
    const early = week(2, "2026-12-14T16:50:00+00:00");
    expect(pickWeek([one, early, three], [], at("2026-12-14T23:00:00Z"))).toBe(early);
  });

  test("with no films anywhere, the soonest open week, else week 1", () => {
    const weeks = [bare(three), bare(one), bare(two)];
    const shown = (now: string) => pickWeek(weeks, [], at(now))?.number;
    expect(shown("2026-12-01T00:00:00Z")).toBe(1);
    expect(shown("2026-12-11T00:00:00Z")).toBe(2);
    expect(shown("2027-02-01T00:00:00Z")).toBe(1);
  });

  test("a season with no weeks has none to show", () => {
    expect(pickWeek([], [], at("2026-12-01T00:00:00Z"))).toBeNull();
  });
});

describe("chooseWeek", () => {
  const now = at("2026-12-22T00:00:00Z");
  const weeks = [one, two, three];

  test("the week asked for, whatever the case of its id", () => {
    expect(chooseWeek(weeks, "week-1", [], now)).toBe(one);
    expect(chooseWeek(weeks, "WEEK-1", [], now)).toBe(one);
  });

  test("null for a week that is not there, never another one", () => {
    expect(chooseWeek(weeks, "week-9", [], now)).toBeNull();
  });

  test("the current week when none was asked for", () => {
    expect(chooseWeek(weeks, undefined, [], now)).toBe(three);
  });
});

describe("onSlate", () => {
  const film = (removed_at: string | null) => ({ id: "a", removed_at });

  test("a film nobody removed", () => {
    expect(onSlate(film(null), two, [])).toBe(true);
  });

  test("a film removed before the close is left out", () => {
    expect(onSlate(film("2026-12-17T16:59:59+00:00"), two, [])).toBe(false);
  });

  test("a film removed at or after the close stays", () => {
    expect(onSlate(film("2026-12-17T17:00:00+00:00"), two, [])).toBe(true);
  });

  test("a film with a visible bid stays", () => {
    expect(onSlate(film("2026-12-13T00:00:00+00:00"), two, [{ film_id: "a" }])).toBe(true);
  });
});

test.each([
  ["2026-12-11T00:00:00Z", "2026-12-14T17:00:00.000Z"], // the results give way
  ["2026-12-15T00:00:00Z", "2026-12-17T17:00:00.000Z"], // week 2 closes
  ["2027-02-01T00:00:00Z", null],
])("after %s the next change is %s", (now, moment) => {
  expect(nextChange([three, one, two], at(now))).toBe(moment);
});
