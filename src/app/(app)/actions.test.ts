import { expect, test, vi } from "vitest";

import { requirePlayer } from "@/lib/session";
import { saveBids } from "./actions";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/lib/session", () => ({ requirePlayer: vi.fn() }));

test("a blank field is sent as no bid, so a saved bid can be cleared", async () => {
  const rpc = vi.fn(async () => ({ error: null }));
  vi.mocked(requirePlayer).mockResolvedValue({
    supabase: { rpc },
  } as unknown as Awaited<ReturnType<typeof requirePlayer>>);

  const form = new FormData();
  form.set("week", "week-3");
  form.set("bid-cleared", "");
  form.set("bid-zero", "0");
  form.set("bid-raised", "7");

  expect(await saveBids(form)).toMatchObject({ ok: true });
  expect(rpc).toHaveBeenCalledExactlyOnceWith("place_bids", {
    week_id: "week-3",
    bids: [
      { film_id: "cleared", amount: null },
      { film_id: "zero", amount: 0 },
      { film_id: "raised", amount: 7 },
    ],
  });
});
