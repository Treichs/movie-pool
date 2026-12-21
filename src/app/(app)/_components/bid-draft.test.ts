import { afterEach, expect, test, vi } from "vitest";

import { clearDrafts, draftKey, parseDraft } from "./bid-draft";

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

test("clearDrafts removes every draft and nothing else", () => {
  const stored = new Map([
    [draftKey("me", "week-1"), "{}"],
    ["sign-in-pending", "{}"],
    [draftKey("me", "week-2"), "{}"],
  ]);
  vi.stubGlobal("sessionStorage", {
    get length() {
      return stored.size;
    },
    key: (index: number) => [...stored.keys()][index] ?? null,
    removeItem: (key: string) => stored.delete(key),
  });
  clearDrafts();
  expect([...stored.keys()]).toEqual(["sign-in-pending"]);
});
