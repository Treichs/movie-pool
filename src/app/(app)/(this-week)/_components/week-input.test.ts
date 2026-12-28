import { describe, expect, test } from "vitest";

import {
  inOpeningOrder,
  openingDays,
  parseWeekClose,
  searchProblems,
  stillOffered,
  weekCloseProblems,
  weekendOf,
} from "./week-input";

describe("a week's close", () => {
  const NOW = Date.parse("2027-01-01T12:00:00Z");
  const form = (closes: string) => {
    const data = new FormData();
    data.set("closes_at", closes);
    return data;
  };

  test("is read as Toronto time", () => {
    expect(parseWeekClose(form("2027-01-07T12:00"), NOW)).toMatchObject({
      ok: true,
      data: "2027-01-07T17:00:00.000Z",
    });
    expect(weekCloseProblems(form("2027-01-07T12:00"), NOW)).toEqual({});
  });

  test.each([
    ["", "Enter a date and a time."],
    ["2027-03-14T02:30", "The clocks skip that hour in spring. Choose another time."],
    ["2026-12-31T12:00", "The close must be in the future."],
    // NOW itself, 7 AM in Toronto.
    ["2027-01-01T07:00", "The close must be in the future."],
  ])("%o is refused", (closes, problem) => {
    expect(weekCloseProblems(form(closes), NOW)).toEqual({ closes_at: problem });
    expect(parseWeekClose(form(closes), NOW)).toEqual({
      ok: false,
      error: problem,
      field: "closes_at",
    });
  });
});

test.each([
  ["stays while it is open", "week-5", "week-5"],
  ["is dropped once it closes", "week-4", null],
  ["is null until one is chosen", null, null],
])("the week chosen for a film %s", (_name, chosen, offered) => {
  // Week 4 closed while the question was open, so a refresh left it out.
  expect(stillOffered(chosen, [{ id: "week-5" }, { id: "week-6" }])).toBe(offered);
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

describe("inOpeningOrder", () => {
  const film = (tmdbId: number, releaseDate: string | null = "2026-11-27") => ({
    tmdbId,
    title: `Film ${tmdbId}`,
    releaseDate,
    posterPath: null,
  });
  const ids = (films: { tmdbId: number }[]) => films.map(({ tmdbId }) => tmdbId);

  test("keeps TMDB's order, with the films first released before the weekend last", () => {
    const films = inOpeningOrder(
      [film(5, "2026-11-22"), film(3), film(4, "1999-10-15"), film(1, "2026-11-23"), film(2)],
      "2026-11-23"
    );
    expect(ids(films)).toEqual([3, 1, 2, 5, 4]);
    expect(films.map(({ earlier }) => earlier)).toEqual([false, false, false, true, true]);
  });

  test("a film with no date is not an earlier one", () => {
    expect(inOpeningOrder([film(1, null), film(2)], "2026-11-23")).toEqual([
      { ...film(1, null), earlier: false },
      { ...film(2), earlier: false },
    ]);
  });

  test("stops at 12, and drops the earlier releases first", () => {
    const films = [film(99, "1999-10-15"), ...Array.from({ length: 12 }, (_, i) => film(i + 1))];
    expect(ids(inOpeningOrder(films, "2026-11-23"))).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);
  });
});
