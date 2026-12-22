import { expect, test } from "vitest";

import { dueEmails, weeklyEmail } from "./weekly-email";

const HOUR = 3_600_000;
const opensAt = new Date("2027-03-08T17:00:00Z"); // Monday 12:00 Toronto
const closesAt = new Date("2027-03-11T17:00:00Z"); // Thursday 12:00 Toronto
const week = {
  id: "w1",
  opens_at: opensAt.toISOString(),
  closes_at: closesAt.toISOString(),
  reminder_hours: 24,
};
const players = [{ id: "p1" }, { id: "p2" }];
const films = new Map([["w1", 2]]);
const at = (base: Date, hours: number) => new Date(base.getTime() + hours * HOUR);

const kinds = (now: Date, log: { week_id: string; kind: string; player_id: string }[] = []) =>
  dueEmails(now, [week], films, log, players);

test("nothing is due before the week opens", () => {
  expect(kinds(at(opensAt, -0.001))).toEqual([]);
});

test("opens is due to every player from the open time", () => {
  expect(kinds(opensAt)).toEqual([
    { weekId: "w1", kind: "opens", playerId: "p1" },
    { weekId: "w1", kind: "opens", playerId: "p2" },
  ]);
});

test("a week with no film on its slate sends nothing", () => {
  for (const counts of [new Map(), new Map([["w1", 0]])]) {
    expect(dueEmails(at(closesAt, -1), [week], counts, [], players)).toEqual([]);
  }
});

test("the reminder is due reminder_hours before close, not a moment sooner", () => {
  const sent = players.map(({ id }) => ({ week_id: "w1", kind: "opens", player_id: id }));
  expect(kinds(at(closesAt, -24.001), sent)).toEqual([]);
  expect(kinds(at(closesAt, -24), sent)).toEqual([
    { weekId: "w1", kind: "reminder", playerId: "p1" },
    { weekId: "w1", kind: "reminder", playerId: "p2" },
  ]);
});

test("an email already in the log is not due again", () => {
  const log = [
    { week_id: "w1", kind: "opens", player_id: "p1" },
    { week_id: "w1", kind: "reminder", player_id: "p2" },
  ];
  expect(kinds(at(closesAt, -1), log)).toEqual([
    { weekId: "w1", kind: "opens", playerId: "p2" },
    { weekId: "w1", kind: "reminder", playerId: "p1" },
  ]);
});

test("nothing is due from the close on, even if it was never sent", () => {
  expect(kinds(closesAt)).toEqual([]);
  expect(kinds(at(closesAt, 1))).toEqual([]);
});

test("no reminder when the window is no longer than the reminder lead", () => {
  const short = { ...week, opens_at: at(closesAt, -24).toISOString() };
  expect(dueEmails(at(closesAt, -1), [short], films, [], [{ id: "p1" }])).toEqual([
    { weekId: "w1", kind: "opens", playerId: "p1" },
  ]);
});

test("the opens email lists the films and the close time, escaped", () => {
  const { subject, html } = weeklyEmail("opens", { number: 3, closes_at: week.closes_at }, [
    "Backrooms",
    "Tom & <Jerry>",
  ], "https://example.test");
  expect(subject).toBe("Bidding is open for week 3");
  expect(html).toContain("Backrooms");
  expect(html).toContain("Tom &amp; &lt;Jerry&gt;");
  expect(html).toContain("Thu, Mar 11, 12:00 PM Toronto time");
  expect(html).not.toContain("<Jerry>");
});

test("the reminder says when bidding closes", () => {
  const { subject, html } = weeklyEmail("reminder", { number: 3, closes_at: week.closes_at }, [
    "Backrooms",
  ], "https://example.test");
  expect(subject).toBe("Bidding for week 3 closes soon");
  expect(html).toContain("Thu, Mar 11, 12:00 PM Toronto time");
});
