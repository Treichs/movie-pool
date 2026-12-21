import { expect, test } from "vitest";

import { belowMinimum, parseBid } from "./bid";

test.each([
  ["", null],
  ["   ", null],
  ["0", 0],
  ["12", 12],
  [" 12 ", 12],
  ["$12", 12],
  ["007", 7],
])("%j is read as %j", (typed, amount) => {
  expect(parseBid(typed)).toEqual({ ok: true, amount });
});

test.each(["1.5", "1.", "-3", "1e3", "1,000", "ten", "$", "0x10", "1 2"])(
  "%j is not a whole number of dollars",
  (typed) => {
    expect(parseBid(typed)).toEqual({ ok: false });
  }
);

test.each([
  [null, false],
  [0, false],
  [2, true],
  [3, false],
])("with a minimum of 3 dollars, %j is below it: %j", (amount, below) => {
  expect(belowMinimum(amount, 3)).toBe(below);
});
