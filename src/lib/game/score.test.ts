import { describe, expect, test } from "vitest";

import { filmScore, round4 } from "./score";

describe("filmScore", () => {
  test("gross x Tomatometer / 100, exact to 4 decimals", () => {
    expect(filmScore(81.4, 89)).toBe(72.446);
  });

  test("no Tomatometer is pending", () => {
    expect(filmScore(81.4, null)).toBeNull();
  });

  test("a Tomatometer of 0 scores 0 and is not pending", () => {
    expect(filmScore(81.4, 0)).toBe(0);
  });
});

test("round4 removes float noise", () => {
  expect(0.1 + 0.2).not.toBe(0.3);
  expect(round4(0.1 + 0.2)).toBe(0.3);
});
