import { expect, test } from "vitest";

import { dueEmails, weeklyEmail } from "./weekly-email";

const HOUR = 3_600_000;
const mondayAt = new Date("2027-03-08T17:00:00Z"); // Monday 12:00 Toronto
const closesAt = new Date("2027-03-11T17:00:00Z"); // Thursday 12:00 Toronto
const week = {
  id: "w1",
  closes_at: closesAt.toISOString(),
  reminder_hours: 24,
};
const players = [{ id: "p1" }, { id: "p2" }];
const films = new Map([["w1", 2]]);
const at = (base: Date, hours: number) => new Date(base.getTime() + hours * HOUR);

const kinds = (now: Date, log: { week_id: string; kind: string; player_id: string }[] = []) =>
  dueEmails(now, [week], films, log, players);

test("nothing is due before the Monday noon", () => {
  expect(kinds(at(mondayAt, -0.001))).toEqual([]);
});

test("the Monday email is due to every player from Monday noon", () => {
  expect(kinds(mondayAt)).toEqual([
    { weekId: "w1", kind: "monday", playerId: "p1", logs: ["monday"] },
    { weekId: "w1", kind: "monday", playerId: "p2", logs: ["monday"] },
  ]);
});

test("a week with no film on its slate sends nothing", () => {
  for (const counts of [new Map(), new Map([["w1", 0]])]) {
    expect(dueEmails(at(closesAt, -1), [week], counts, [], players)).toEqual([]);
  }
});

test("the reminder is due reminder_hours before close, not a moment sooner", () => {
  const sent = players.map(({ id }) => ({ week_id: "w1", kind: "monday", player_id: id }));
  expect(kinds(at(closesAt, -24.001), sent)).toEqual([]);
  expect(kinds(at(closesAt, -24), sent)).toEqual([
    { weekId: "w1", kind: "reminder", playerId: "p1", logs: ["reminder"] },
    { weekId: "w1", kind: "reminder", playerId: "p2", logs: ["reminder"] },
  ]);
});

test("an email already in the log is not due again", () => {
  const log = [
    { week_id: "w1", kind: "monday", player_id: "p1" },
    { week_id: "w1", kind: "reminder", player_id: "p2" },
  ];
  expect(kinds(at(closesAt, -1), log)).toEqual([
    { weekId: "w1", kind: "reminder", playerId: "p1", logs: ["reminder"] },
    { weekId: "w1", kind: "monday", playerId: "p2", logs: ["monday"] },
  ]);
});

test("nothing is due from the close on, even if it was never sent", () => {
  expect(kinds(closesAt)).toEqual([]);
  expect(kinds(at(closesAt, 1))).toEqual([]);
});

test("a first film after the reminder time sends one email and records both", () => {
  expect(dueEmails(at(closesAt, -2), [week], films, [], [{ id: "p1" }])).toEqual([
    { weekId: "w1", kind: "monday", playerId: "p1", logs: ["monday", "reminder"] },
  ]);
});

test.each([72, 80])("a reminder %i hours ahead, at or before the Monday noon, is never due", (hours) => {
  const early = { ...week, reminder_hours: hours };
  expect(dueEmails(at(closesAt, -1), [early], films, [], [{ id: "p1" }])).toEqual([
    { weekId: "w1", kind: "monday", playerId: "p1", logs: ["monday"] },
  ]);
});

test("moving the close after the Monday email doesn't send it again", () => {
  const log = [{ week_id: "w1", kind: "monday", player_id: "p1" }];
  const later = { ...week, closes_at: "2027-03-19T16:00:00Z" };
  expect(dueEmails(new Date("2027-03-15T16:00:00Z"), [later], films, log, [{ id: "p1" }])).toEqual([]);
});

test("the Monday email", () => {
  const { subject, html } = weeklyEmail(
    "monday",
    { id: "w1", number: 2, closes_at: "2027-01-07T17:00:00Z" },
    ["Tom & <Jerry>"],
    "https://example.test"
  );
  expect(subject).toBe("Week 2 closes Thu, Jan 7, 12:00 PM");
  expect(html).toContain("Tom &amp; &lt;Jerry&gt;");
  expect(html).not.toContain("<Jerry>");
  expect(html).toContain("Bidding closes Thu, Jan 7, 12:00 PM Toronto time.");
  expect(html).toContain("You can change your bids until it closes. The commissioner can close it early.");
  expect(html).toContain("https://example.test/?week=w1");
});

test("the reminder says when bidding closes and links to the week", () => {
  const { subject, html } = weeklyEmail(
    "reminder",
    { id: "w3", number: 3, closes_at: week.closes_at },
    ["Backrooms"],
    "https://example.test"
  );
  expect(subject).toBe("Bidding for week 3 closes soon");
  expect(html).toContain("Bidding for week 3 closes Thu, Mar 11, 12:00 PM Toronto time.");
  expect(html).toContain("https://example.test/?week=w3");
});
