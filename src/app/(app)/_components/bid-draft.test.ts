import { afterEach, expect, test, vi } from "vitest";

import {
  clearDrafts,
  type Draft,
  draftKey,
  forgetGone,
  isOutdated,
  parseDraft,
  scoreDraftKey,
  typedFor,
  unsavedBids,
  unsent,
} from "./bid-draft";

afterEach(() => vi.unstubAllGlobals());

/** Stands in for the tab's storage, and returns what it holds. */
function stubStorage(entries: [string, string][]) {
  const stored = new Map(entries);
  vi.stubGlobal("sessionStorage", {
    get length() {
      return stored.size;
    },
    key: (index: number) => [...stored.keys()][index] ?? null,
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  });
  return stored;
}

test("a stored draft is read back", () => {
  expect(parseDraft('{"film":"12"}')).toEqual({ film: "12" });
});

test.each([null, "", "{oops", "null", "12", '"text"', "[1]"])("%s is an empty draft", (stored) => {
  expect(parseDraft(stored)).toEqual({});
});

test("values that are not text are dropped", () => {
  expect(parseDraft('{"a":"3","b":{"c":1},"d":null}')).toEqual({ a: "3" });
});

test.each([
  ["nothing typed", {}, {}, false],
  ["a new bid", { film: "12" }, {}, true],
  ["a bid typed as it was saved", { film: "12" }, { film: 12 }, false],
  ["a saved bid cleared", { film: "" }, { film: 12 }, true],
  ["a new $0 bid", { film: "0" }, {}, true],
  ["a $0 bid typed as it was saved", { film: "0" }, { film: 0 }, false],
  ["a saved $0 bid cleared", { film: "" }, { film: 0 }, true],
  ["something that isn't a bid", { film: "abc" }, {}, true],
  ["a bid on a film no longer on the week", { gone: "12" }, {}, false],
] as [string, Draft, Record<string, number>, boolean][])(
  "unsavedBids: %s",
  (_name, draft, saved, unsaved) => {
    expect(unsavedBids(draft, saved, ["film"])).toBe(unsaved);
  }
);

test("unsent keeps only what was typed since the save was sent", () => {
  const sent = new Map([
    ["same", "12"],
    ["changed", "5"],
    ["cleared", ""],
  ]);
  const draft = { same: "12", changed: "55", cleared: "", added: "7" };
  expect(unsent(draft, (field) => sent.get(field))).toEqual({ changed: "55", added: "7" });
});

test.each([
  ["a bid on a film that left", { stays: "7", left: "12" }, { stays: "7" }],
  ["a bid cleared on a film that stays", { stays: "" }, { stays: "" }],
  [
    "scores of a film that left",
    { "gross-stays": "81.4", "meter-stays": "89", "gross-left": "5", "meter-left": "40" },
    { "gross-stays": "81.4", "meter-stays": "89" },
  ],
  ["nothing typed", {}, {}],
] as [string, Draft, Draft][])("typedFor: %s", (_name, draft, kept) => {
  expect(typedFor(draft, ["added", "stays"])).toEqual(kept);
});

test("typedFor: no film is left on the week", () => {
  expect(typedFor({ left: "12" }, [])).toEqual({});
});

test("forgetGone drops what was typed for a film no longer on the week, and nothing else", () => {
  const stored = stubStorage([
    [draftKey("me", "week-5"), '{"left":"12","stays":"7"}'],
    [scoreDraftKey("me", "week-5"), '{"gross-left":"5","gross-stays":"81.4"}'],
    [draftKey("me", "week-6"), '{"elsewhere":"3"}'],
    ["left", '{"left":"12"}'],
  ]);
  forgetGone("week-5", ["stays"], 1);
  expect(Object.fromEntries(stored)).toEqual({
    [draftKey("me", "week-5")]: '{"stays":"7"}',
    [scoreDraftKey("me", "week-5")]: '{"gross-stays":"81.4"}',
    [draftKey("me", "week-6")]: '{"elsewhere":"3"}',
    left: '{"left":"12"}',
  });
});

test("forgetGone removes the draft of a week whose last film left", () => {
  const stored = stubStorage([[draftKey("me", "week-5"), '{"left":"12"}']]);
  forgetGone("week-5", [], 1);
  expect([...stored.keys()]).toEqual([]);
});

test("forgetGone drops what was typed for a film on the week it was on before", () => {
  const stored = stubStorage([
    [draftKey("me", "week-5"), '{"moved":"12"}'],
    [draftKey("me", "week-6"), '{"moved":"9"}'],
  ]);
  forgetGone("week-6", ["moved"], 1);
  expect(Object.fromEntries(stored)).toEqual({ [draftKey("me", "week-6")]: '{"moved":"9"}' });
});

test("forgetGone ignores a page older than the last one, which Back can show", () => {
  const stored = stubStorage([[draftKey("me", "week-6"), '{"moved":"9"}']]);
  forgetGone("week-6", ["moved"], 3);
  forgetGone("week-5", ["moved"], 2);
  forgetGone("week-6", [], 2);
  expect([isOutdated(2), isOutdated(3), isOutdated(4)]).toEqual([true, false, false]);
  expect(Object.fromEntries(stored)).toEqual({ [draftKey("me", "week-6")]: '{"moved":"9"}' });
});

test("clearDrafts removes every draft and nothing else", () => {
  const stored = stubStorage([
    [draftKey("me", "week-1"), "{}"],
    ["sign-in-pending", "{}"],
    [scoreDraftKey("me", "week-1"), "{}"],
    [draftKey("me", "week-2"), "{}"],
    ["my-scores:", "{}"],
  ]);
  clearDrafts();
  expect([...stored.keys()]).toEqual(["sign-in-pending", "my-scores:"]);
});
