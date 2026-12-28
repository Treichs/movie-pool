import { describe, expect, test } from "vitest";

import { heldOn, onWeeks, weekBoxes } from "./week-row";

const NOW = new Date("2027-01-04T12:00:00Z");
const PAST = "2026-12-31T17:00:00+00:00";
const JAN_7 = "2027-01-07T17:00:00+00:00";

const film = (
  id: string,
  removed_at: string | null = null,
  gross_m: number | null = null,
  tomatometer: number | null = null
) => ({ id, removed_at, gross_m, tomatometer });
const gone = (id: string) => film(id, "2026-12-20T00:00:00+00:00");
const week = (number: number, closes_at: string, films: ReturnType<typeof film>[]) => ({
  id: `week-${number}`,
  number,
  weekend_of: "2027-01-01",
  closes_at,
  films,
});
const bid = (film_id: string, amount: number, player_id = "me") => ({
  film_id,
  player_id,
  amount,
});

test.each([
  [[4], "on week 4"],
  [[4, 7], "on weeks 4 and 7"],
  [[4, 5, 7], "on weeks 4, 5 and 7"],
  [[3, 4, 5, 6, 7], "on 5 other weeks"],
])("%o reads as %s", (numbers, text) => {
  expect(onWeeks(numbers)).toBe(text);
});

describe("weekBoxes", () => {
  test.each([
    ["closed, had a film", week(1, PAST, [film("a")]), [], "Closed", "Results"],
    ["closed, never had one", week(1, PAST, []), [], "Closed", "No films"],
    [
      "open, two bids of mine",
      week(1, JAN_7, [film("a"), film("b")]),
      [bid("a", 15), bid("b", 5)],
      "Jan 7",
      "$20 bid",
    ],
    ["open, my $0 bid", week(1, JAN_7, [film("a")]), [bid("a", 0)], "Jan 7", "$0 bid"],
    ["open, no bid of mine", week(1, JAN_7, [film("a")]), [], "Jan 7", "No bids"],
    [
      "open, my bid on a removed film and another film",
      week(1, JAN_7, [gone("a"), film("b")]),
      [bid("a", 15)],
      "Jan 7",
      "No bids",
    ],
    [
      "open, every film removed",
      week(1, JAN_7, [gone("a")]),
      [bid("a", 15)],
      "Jan 7",
      "No films yet",
    ],
  ])("%s", (_, shown, mine, day, note) => {
    const box = [{ id: "week-1", number: 1, day, note }];
    expect(weekBoxes([shown], mine, "me", NOW)).toEqual(box);
    const rival = shown.films.map(({ id }) => bid(id, 50, "rival"));
    expect(weekBoxes([shown], [...rival, ...mine], "me", NOW)).toEqual(box);
  });

  test("weeks come in number order, each with its own bids", () => {
    const weeks = [week(2, JAN_7, [film("b")]), week(1, JAN_7, [film("a")])];
    expect(weekBoxes(weeks, [bid("b", 9)], "me", NOW)).toEqual([
      { id: "week-1", number: 1, day: "Jan 7", note: "No bids" },
      { id: "week-2", number: 2, day: "Jan 7", note: "$9 bid" },
    ]);
  });
});

describe("the commissioner's closed week", () => {
  // Monday 00:00 in Toronto after the weekend of Jan 1.
  const DUE = new Date("2027-01-04T05:00:00Z");
  const BEFORE = new Date(DUE.getTime() - 1);

  test.each([
    ["before the scores are due", [film("a")], BEFORE, "Results"],
    ["from the moment they are due", [film("a")], DUE, "To score"],
    ["a gross and no Tomatometer", [film("a", null, 12)], DUE, "To score"],
    [
      "every film has both, one a Tomatometer of 0",
      [film("a", null, 12, 0), film("b", null, 3, 80)],
      DUE,
      "Results",
    ],
    [
      "the only film without a score was removed after the close",
      [film("a", null, 12, 50), film("b", "2027-01-02T00:00:00+00:00")],
      DUE,
      "Results",
    ],
  ])("%s", (_, films, now, note) => {
    const weeks = [week(1, PAST, films)];
    expect(weekBoxes(weeks, [], "me", now, true)[0].note).toBe(note);
    expect(weekBoxes(weeks, [], "me", now)[0].note).toBe("Results");
  });
});

test("money is held on the other open weeks with a bid of mine above $0", () => {
  const weeks = [
    week(9, JAN_7, [film("nine")]),
    week(1, PAST, [film("closed")]),
    week(2, JAN_7, [film("on show")]),
    week(3, JAN_7, [film("zero")]),
    week(4, JAN_7, [film("four")]),
    week(5, JAN_7, [gone("removed"), film("five")]),
    week(6, JAN_7, [film("rival's")]),
  ];
  const bids = [
    bid("closed", 5),
    bid("on show", 5),
    bid("zero", 0),
    bid("four", 5),
    bid("removed", 5),
    bid("rival's", 5, "rival"),
    bid("nine", 5),
  ];
  expect(heldOn(weeks, bids, "me", "week-2", NOW)).toEqual([4, 9]);
});
