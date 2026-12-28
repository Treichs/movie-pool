import { expect, test, vi } from "vitest";

import type { Player } from "./session";
import type { SupabaseClient } from "./supabase";
import { getWeekView } from "./week";

vi.mock("server-only", () => ({}));

const SEASON = "5b0c2f0e-6d0f-4c43-9b2e-0f1f6f1d2a3b";
const WEEK = "7b0c2f0e-6d0f-4c43-9b2e-0f1f6f1d2a3b";

// A week long closed, with a film nobody has scored.
const FILM = { id: "film", tmdb_id: 1, removed_at: null, gross_m: null, tomatometer: null };
const weeks = [
  {
    id: WEEK,
    number: 1,
    weekend_of: "2026-01-02",
    closes_at: "2026-01-01T17:00:00+00:00",
    films: [FILM],
  },
];

/** A client that gives each table the same answer, whatever is asked of it. */
function clientWith(ended_at: string | null) {
  const answer = (data: unknown) => {
    const query = {
      select: () => query,
      eq: () => query,
      is: () => query,
      order: () => query,
      range: () => query,
      maybeSingle: () => query,
      then: (done: (result: unknown) => void) => done({ data, error: null }),
    };
    return query;
  };
  const tables: Record<string, unknown> = {
    weeks: { season_id: SEASON },
    seasons: { id: SEASON, ended_at, weeks },
    films: [FILM],
    players: [],
  };
  return {
    from: (table: string) => answer(tables[table]),
    rpc: (name: string) => answer(name === "season_bids" ? [] : 100),
  } as unknown as SupabaseClient;
}

test.each([
  ["the commissioner of a running season", true, null, true],
  ["another player", false, null, false],
  ["the commissioner of an ended season", true, "2026-03-01T17:00:00+00:00", false],
])("week controls for %s", async (_who, is_commissioner, endedAt, given) => {
  const player = { id: "me", is_commissioner } as Player;
  const view = await getWeekView({ supabase: clientWith(endedAt), player }, WEEK);
  expect(view!.controls !== null).toBe(given);
  expect(view!.boxes[0].note === "To score").toBe(given);
});
