import { beforeEach, expect, test, vi } from "vitest";

import { requireCommissioner, requirePlayer } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { searchMovies } from "@/lib/tmdb";
import * as actions from "./actions";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/lib/session", () => ({ requireCommissioner: vi.fn(), requirePlayer: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/tmdb", () => ({ searchMovies: vi.fn() }));

const REFUSED = new Error("Not the commissioner");
const ID = "7f8a2b1c-3d4e-4f5a-8b6c-7d8e9f0a1b2c";

/** Every field an action reads, all of them valid, so only the caller can be refused. */
function form() {
  const data = new FormData();
  data.set("week", ID);
  data.set("film", ID);
  data.set("query", "Fight Club");
  data.set("tmdb_id", "550");
  data.set("title", "Fight Club");
  data.set("closes_at", "2999-01-07T12:00");
  return data;
}

const rpc = vi.fn(async () => ({ error: null }));
const from = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  // What an action would reach if it let any signed-in player through.
  const supabase = { rpc, from };
  vi.mocked(requireCommissioner).mockRejectedValue(REFUSED);
  vi.mocked(requirePlayer).mockResolvedValue({ supabase } as unknown as Awaited<
    ReturnType<typeof requirePlayer>
  >);
  vi.mocked(createClient).mockResolvedValue(
    supabase as unknown as Awaited<ReturnType<typeof createClient>>
  );
  vi.mocked(searchMovies).mockResolvedValue([]);
});

test.each(Object.entries(actions))(
  "%s does nothing for a player who isn't the commissioner",
  async (_name, action) => {
    expect(await action(form())).toMatchObject({ ok: false });
    expect(requireCommissioner).toHaveBeenCalledOnce();
    expect(rpc).not.toHaveBeenCalled();
    expect(from).not.toHaveBeenCalled();
    expect(searchMovies).not.toHaveBeenCalled();
  }
);

test("removing a film never says whether anyone had bid on it", async () => {
  vi.mocked(requireCommissioner).mockResolvedValue({
    supabase: { rpc, from },
  } as unknown as Awaited<ReturnType<typeof requireCommissioner>>);

  expect(await actions.removeFilm(form())).toMatchObject({ ok: true, notice: "Film removed." });
  expect(rpc).toHaveBeenCalledExactlyOnceWith("remove_film", { film_id: ID });
});
