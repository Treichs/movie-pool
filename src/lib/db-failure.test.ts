import { afterEach, expect, test, vi } from "vitest";

import { dbFailure } from "./db-failure";

afterEach(() => vi.restoreAllMocks());

test("a rule refusal reaches the player as written", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  expect(dbFailure({ code: "P0001", message: "Bidding for this week has closed." })).toEqual({
    ok: false,
    error: "Bidding for this week has closed.",
    field: undefined,
  });
  expect(log).not.toHaveBeenCalled();
});

test("anything else is generic, and the log holds the code only", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const result = dbFailure({ code: "23514", message: "row (…, 42) violates bids_check" });
  expect(result).toMatchObject({ ok: false });
  expect(JSON.stringify(result)).not.toContain("42");
  expect(log.mock.calls).toEqual([["Database error", { code: "23514" }]]);
});
