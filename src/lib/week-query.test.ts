import { expect, test } from "vitest";

import { weekQuery } from "./week-query";

const WEEK = "7b0c2f0e-6d0f-4c43-9b2e-0f1f6f1d2a3b";

test("carries a week's id", () => {
  expect(weekQuery(WEEK)).toBe(`?week=${WEEK}`);
});

const OUTSIDE = [
  "//evil.com",
  "/\\evil.com",
  "\\\\evil.com",
  "https://evil.com",
  "https:evil.com",
  "javascript:alert(1)",
  "/standings",
  `${WEEK}@evil.com`,
  `//evil.com/${WEEK}`,
  `${WEEK}&next=//evil.com`,
  `${WEEK}\n`,
];

test.each([
  ...OUTSIDE,
  ...OUTSIDE.map(encodeURIComponent),
  ...OUTSIDE.map((text) => encodeURIComponent(encodeURIComponent(text))),
])("drops %j", (text) => {
  expect(weekQuery(text)).toBe("");
});

test.each([[undefined], [null], [""], [[WEEK, WEEK]], [new Blob()]])(
  "drops what is not one id: %s",
  (value) => {
    expect(weekQuery(value)).toBe("");
  }
);
