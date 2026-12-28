import { describe, expect, test } from "vitest";

import { readScores, scoreProblems, typedPoints, unsavedScores } from "./score-input";

const NO_GROSS = "Enter the opening weekend gross.";
const BAD_METER = "Enter the Tomatometer as a whole number from 0 to 100.";

/** A form with one row for each film, [gross, Tomatometer] by film id. */
function form(rows: Record<string, [string, string]>) {
  const data = new FormData();
  data.set("week", "week-4");
  for (const [id, [gross, meter]] of Object.entries(rows)) {
    data.set(`gross-${id}`, gross);
    data.set(`meter-${id}`, meter);
  }
  return data;
}

describe("a row", () => {
  test.each([
    ["the rulebook's Backrooms example", "81.4", "89", false, {}, 72.446],
    ["a Tomatometer of 0 is a score", "81.4", "0", false, {}, 0],
    ["no Tomatometer is pending", "12.0", "", false, {}, "pending"],
    ["nothing typed", "", "", false, {}, null],
    ["a Tomatometer alone", "", "89", false, { "gross-film": NO_GROSS }, null],
    ["a saved gross cleared", "", "", true, { "gross-film": NO_GROSS }, null],
    [
      "two bad numbers",
      "lots",
      "101",
      false,
      {
        "gross-film": "Enter the gross in millions, like 81.4, with at most 2 decimals.",
        "meter-film": BAD_METER,
      },
      null,
    ],
  ])("%s: gross %j, Tomatometer %j", (_name, gross, meter, saved, problems, points) => {
    const found = scoreProblems(form({ film: [gross, meter] }), new Set(saved ? ["film"] : []));
    expect(found).toEqual(problems);
    expect(Object.keys(found)).toEqual(Object.keys(problems));
    expect(typedPoints(gross, meter)).toBe(points);
  });

  test("a bad Tomatometer doesn't read as pending", () => {
    expect(typedPoints("81.4", "101")).toBeNull();
  });
});

describe("scoreProblems", () => {
  test("problems come in the order of the rows", () => {
    const rows = form({ first: ["10", "x"], second: ["", ""], third: ["", "50"] });
    expect(Object.keys(scoreProblems(rows, new Set(["second"])))).toEqual([
      "meter-first",
      "gross-second",
      "gross-third",
    ]);
  });
});

describe("readScores", () => {
  const one = (gross: string, meter: string) => readScores(form({ film: [gross, meter] }));

  test("every row, a blank one as two nulls", () => {
    expect(
      readScores(form({ scored: [" 81.40 ", "89"], pending: ["12", " "], blank: ["", ""] }))
    ).toMatchObject({
      ok: true,
      data: [
        { film_id: "scored", gross_m: 81.4, tomatometer: 89 },
        { film_id: "pending", gross_m: 12, tomatometer: null },
        { film_id: "blank", gross_m: null, tomatometer: null },
      ],
    });
  });

  test("a dollar sign and a percent sign are fine", () => {
    expect(one("$3", "0%")).toMatchObject({ data: [{ gross_m: 3, tomatometer: 0 }] });
  });

  test("one bad row refuses them all", () => {
    expect(readScores(form({ good: ["10", "50"], bad: ["", "50"] }))).toEqual({
      ok: false,
      error: NO_GROSS,
      field: "gross-bad",
    });
  });

  test.each(["abc", "1.234", "-1", "1e3", ".5"])("gross %j is refused", (gross) => {
    expect(one(gross, "50")).toMatchObject({ ok: false, field: "gross-film" });
  });

  test("a gross the column can't hold is refused", () => {
    expect(one("1000000", "50")).toMatchObject({
      ok: false,
      field: "gross-film",
      error: "That gross is too large.",
    });
  });

  test.each(["101", "-1", "89.5", "x"])("Tomatometer %j is refused", (meter) => {
    expect(one("10", meter)).toMatchObject({ ok: false, field: "meter-film", error: BAD_METER });
  });
});

describe("unsavedScores", () => {
  const films = [{ id: "film", gross_m: 81.4, tomatometer: null }];

  test.each([
    ["nothing typed", {}, false],
    ["the saved gross typed another way", { "gross-film": "81.4" }, false],
    ["another gross", { "gross-film": "81.5" }, true],
    ["a gross cleared", { "gross-film": "" }, true],
    ["something that isn't a gross", { "gross-film": "lots" }, true],
    ["a new Tomatometer", { "meter-film": "0" }, true],
    ["an empty Tomatometer where none is saved", { "meter-film": "" }, false],
    ["something that isn't a Tomatometer", { "meter-film": "x" }, true],
    ["a score for a film no longer on the week", { "gross-gone": "5" }, false],
  ] as [string, Record<string, string>, boolean][])("%s", (_name, draft, unsaved) => {
    expect(unsavedScores(draft, films)).toBe(unsaved);
  });
});
