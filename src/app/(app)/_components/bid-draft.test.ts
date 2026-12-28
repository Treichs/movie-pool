import { afterEach, expect, test, vi } from "vitest";

import {
  clearDrafts,
  type Draft,
  draftKey,
  parseDraft,
  scoreDraftKey,
  unsavedBids,
  unsent,
} from "./bid-draft";

afterEach(() => vi.unstubAllGlobals());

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

test("clearDrafts removes every draft and nothing else", () => {
  const stored = new Map([
    [draftKey("me", "week-1"), "{}"],
    ["sign-in-pending", "{}"],
    [scoreDraftKey("me", "week-1"), "{}"],
    [draftKey("me", "week-2"), "{}"],
    ["my-scores:", "{}"],
  ]);
  vi.stubGlobal("sessionStorage", {
    get length() {
      return stored.size;
    },
    key: (index: number) => [...stored.keys()][index] ?? null,
    removeItem: (key: string) => stored.delete(key),
  });
  clearDrafts();
  expect([...stored.keys()]).toEqual(["sign-in-pending", "my-scores:"]);
});
