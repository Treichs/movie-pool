import { describe, expect, test } from "vitest";

import { readScore, scoreProblems } from "./score-input";

describe("readScore", () => {
  test("the rulebook's Backrooms example", () => {
    expect(readScore("81.4", "89")).toEqual({
      ok: true,
      data: { grossM: 81.4, tomatometer: 89 },
      notice: undefined,
    });
  });

  test("no Tomatometer is pending", () => {
    expect(readScore(" 12.25 ", " ")).toMatchObject({
      ok: true,
      data: { grossM: 12.25, tomatometer: null },
    });
  });

  test("a dollar sign and a percent sign are fine", () => {
    expect(readScore("$3", "0%")).toMatchObject({ data: { grossM: 3, tomatometer: 0 } });
  });

  test.each(["", "abc", "1.234", "-1", "1e3", ".5"])("gross %j is refused", (gross) => {
    expect(readScore(gross, "50")).toMatchObject({ ok: false, field: "gross_m" });
  });

  test("a gross the column can't hold is refused", () => {
    expect(readScore("1000000", "50")).toMatchObject({ ok: false, field: "gross_m" });
  });

  test.each(["101", "-1", "89.5", "x"])("Tomatometer %j is refused", (meter) => {
    expect(readScore("10", meter)).toMatchObject({ ok: false, field: "tomatometer" });
  });

  test("a bad gross doesn't hide a bad Tomatometer", () => {
    const form = new FormData();
    form.set("gross_m", "lots");
    form.set("tomatometer", "101");
    expect(Object.keys(scoreProblems(form))).toEqual(["gross_m", "tomatometer"]);
  });
});
