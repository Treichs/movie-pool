import { expect, test, vi } from "vitest";

import { getSeasonBids } from "./season-bids";
import type { SupabaseClient } from "@/lib/supabase";

vi.mock("server-only", () => ({}));

/** A client that answers like the API: at most 1000 rows, whatever is asked for. */
function clientWith(rows: unknown[]) {
  const range = vi.fn(async (from: number, to: number) => ({
    data: rows.slice(from, Math.min(to + 1, from + 1000)),
    error: null,
  }));
  const query = { order: () => query, range };
  return { client: { rpc: () => query } as unknown as SupabaseClient, range };
}

const bids = (count: number) => Array.from({ length: count }, (_, id) => ({ film_id: id }));

test("the 1001st bid comes from a second page", async () => {
  const { client, range } = clientWith(bids(1001));
  expect(await getSeasonBids(client, "season")).toEqual(bids(1001));
  expect(range.mock.calls).toEqual([
    [0, 999],
    [1000, 1999],
  ]);
});

test("a last page that is exactly full is not the end until the next is empty", async () => {
  const { client, range } = clientWith(bids(1000));
  expect(await getSeasonBids(client, "season")).toHaveLength(1000);
  expect(range).toHaveBeenCalledTimes(2);
});
