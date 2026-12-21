import { describe, expect, test } from "vitest";

import { onSlate, pickWeek, weekState } from "./week";

const at = (iso: string) => new Date(iso);
const week = (number: number, opens_at: string, closes_at: string) => ({
  number,
  opens_at,
  closes_at,
});

const one = week(1, "2026-12-07T17:00:00+00:00", "2026-12-10T17:00:00+00:00");
const two = week(2, "2026-12-14T17:00:00+00:00", "2026-12-17T17:00:00+00:00");
const three = week(3, "2026-12-21T17:00:00+00:00", "2026-12-24T17:00:00+00:00");

describe("weekState", () => {
  test.each([
    ["2026-12-14T16:59:59.999Z", "upcoming"],
    ["2026-12-14T17:00:00.000Z", "open"],
    ["2026-12-17T16:59:59.999Z", "open"],
    ["2026-12-17T17:00:00.000Z", "closed"],
  ])("at %s the week is %s", (now, state) => {
    expect(weekState(two, at(now))).toBe(state);
  });
});

describe("pickWeek", () => {
  const weeks = [three, one, two];

  test("before the first week, the first upcoming one", () => {
    expect(pickWeek(weeks, at("2026-12-01T00:00:00Z"))).toEqual({ week: one, next: two });
  });

  test("the open week, from the moment it opens", () => {
    expect(pickWeek(weeks, at("2026-12-14T17:00:00Z"))).toEqual({ week: two, next: three });
  });

  test("between weeks, the one that closed last", () => {
    expect(pickWeek(weeks, at("2026-12-17T17:00:00Z"))).toEqual({ week: two, next: three });
  });

  test("after the last week, that week and nothing next", () => {
    expect(pickWeek(weeks, at("2027-02-01T00:00:00Z"))).toEqual({ week: three, next: null });
  });

  test("a season with no weeks has none to show", () => {
    expect(pickWeek([], at("2026-12-01T00:00:00Z"))).toBeNull();
  });
});

describe("onSlate", () => {
  const film = (removed_at: string | null) => ({ id: "a", removed_at });

  test("a film nobody removed", () => {
    expect(onSlate(film(null), two, [])).toBe(true);
  });

  test("a film removed before anyone could bid is left out", () => {
    expect(onSlate(film("2026-12-13T00:00:00+00:00"), two, [])).toBe(false);
  });

  test("a film removed once bidding had opened stays", () => {
    expect(onSlate(film("2026-12-14T17:00:00+00:00"), two, [])).toBe(true);
  });

  test("a film with a visible bid stays, even if the open time moved later", () => {
    expect(onSlate(film("2026-12-13T00:00:00+00:00"), two, [{ film_id: "a" }])).toBe(true);
  });
});
