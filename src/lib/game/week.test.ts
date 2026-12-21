import { describe, expect, test } from "vitest";

import { chooseWeek, heldElsewhere, onSlate, pickWeek, weekState } from "./week";

const at = (iso: string) => new Date(iso);
type Film = { id: string; removed_at: string | null };
const week = (number: number, opens_at: string, closes_at: string, films?: Film[]) => ({
  id: `week-${number}`,
  number,
  opens_at,
  closes_at,
  films: films ?? [{ id: `film-${number}`, removed_at: null }],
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

  test("a closed week with no films does not hide the results before it", () => {
    const empty = { ...two, films: [] };
    expect(pickWeek([one, empty, three], at("2026-12-18T00:00:00Z"))).toEqual({
      week: one,
      next: three,
    });
  });

  test("a week with no films does not open: the last results stay until it has one", () => {
    const during = at("2026-12-22T00:00:00Z");
    expect(pickWeek([one, two, { ...three, films: [] }], during)?.week).toBe(two);
    expect(pickWeek([one, two, three], during)?.week).toBe(three);
  });

  test("a film removed before bidding opened leaves the week with no films", () => {
    const films = [{ id: "a", removed_at: "2026-12-20T00:00:00+00:00" }];
    expect(pickWeek([two, { ...three, films }], at("2026-12-22T00:00:00Z"))?.week).toBe(two);
  });

  test("a film removed during bidding does not: its refund stays on show", () => {
    const removed = { ...three, films: [{ id: "a", removed_at: "2026-12-21T18:00:00+00:00" }] };
    expect(pickWeek([two, removed], at("2026-12-22T00:00:00Z"))?.week).toBe(removed);
  });

  test("with no results to keep, the first week to come, else the empty week", () => {
    const empty = { ...one, films: [] };
    const during = at("2026-12-08T00:00:00Z");
    expect(pickWeek([empty, two], during)).toEqual({ week: two, next: null });
    expect(pickWeek([empty], during)).toEqual({ week: empty, next: null });
  });

  test("a season with no weeks has none to show", () => {
    expect(pickWeek([], at("2026-12-01T00:00:00Z"))).toBeNull();
  });
});

describe("chooseWeek", () => {
  const now = at("2026-12-22T00:00:00Z");
  const weeks = [one, two, three];

  test("the week asked for, whatever the case of its id", () => {
    expect(chooseWeek(weeks, "week-1", now)).toEqual({ week: one, next: null });
    expect(chooseWeek(weeks, "WEEK-1", now)).toEqual({ week: one, next: null });
  });

  test("null for a week that is not there, never another one", () => {
    expect(chooseWeek(weeks, "week-9", now)).toBeNull();
  });

  test("the current week when none was asked for", () => {
    expect(chooseWeek(weeks, undefined, now)?.week).toBe(three);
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

describe("heldElsewhere", () => {
  const now = at("2026-12-22T00:00:00Z");
  const postponed = week(4, "2026-12-28T17:00:00+00:00", "2026-12-31T17:00:00+00:00", [
    { id: "kept", removed_at: null },
    { id: "gone", removed_at: "2026-12-21T00:00:00+00:00" },
  ]);
  const weeks = [two, three, postponed];
  const bids = [
    { week_id: two.id, film_id: "film-2", amount: 1 },
    { week_id: three.id, film_id: "film-3", amount: 10 },
    { week_id: postponed.id, film_id: "kept", amount: 100 },
    { week_id: postponed.id, film_id: "gone", amount: 1000 },
  ];

  test("counts only films still up for bids in other weeks that have not closed", () => {
    expect(heldElsewhere(bids, weeks, three.id, now)).toBe(100);
    expect(heldElsewhere(bids, weeks, postponed.id, now)).toBe(10);
  });

  test("a week stops being held the moment it closes", () => {
    expect(heldElsewhere(bids, weeks, three.id, at("2026-12-31T17:00:00Z"))).toBe(0);
  });
});
