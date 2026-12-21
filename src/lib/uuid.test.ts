import { expect, test } from "vitest";

import { isUuid } from "./uuid";

test.each([
  ["7b0c2f0e-6d0f-4c43-9b2e-0f1f6f1d2a3b", true],
  ["7B0C2F0E-6D0F-4C43-9B2E-0F1F6F1D2A3B", true],
  ["7b0c2f0e-6d0f-4c43-9b2e-0f1f6f1d2a3", false],
  ["x7b0c2f0e-6d0f-4c43-9b2e-0f1f6f1d2a3b", false],
  ["1", false],
  ["", false],
])("%s: %s", (text, expected) => {
  expect(isUuid(text)).toBe(expected);
});
