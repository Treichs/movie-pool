import { describe, expect, test } from "vitest";

import { torontoInput } from "./toronto-time";

describe("torontoInput", () => {
  test.each([
    ["2027-01-04T17:00:00Z", "2027-01-04T12:00"],
    ["2027-07-01T16:00:00Z", "2027-07-01T12:00"],
    // Late evening in Toronto is already the next day in UTC.
    ["2027-01-05T03:30:00Z", "2027-01-04T22:30"],
  ])("%s shows as %s", (iso, value) => {
    expect(torontoInput(iso)).toBe(value);
  });
});
