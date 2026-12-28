import { refresh } from "next/cache";
import { beforeEach, expect, test, vi } from "vitest";

import { requireCommissioner, requirePlayer } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import * as actions from "./actions";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/lib/session", () => ({ requireCommissioner: vi.fn(), requirePlayer: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

const REFUSED = new Error("Not the commissioner");
const ID = "7f8a2b1c-3d4e-4f5a-8b6c-7d8e9f0a1b2c";

/** Every field an action reads, all of them valid, so only the caller can be refused. */
function form() {
  const data = new FormData();
  data.set("week", ID);
  data.set("film", ID);
  data.set("tmdb_id", "550");
  data.set("title", "Fight Club");
  data.set("closes_at", "2999-01-07T12:00");
  data.set(`gross-${ID}`, "81.4");
  data.set(`meter-${ID}`, "89");
  return data;
}

type Refusal = { code: string; message: string };
const rpc = vi.fn(async (): Promise<{ error: Refusal | null }> => ({ error: null }));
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
});

function asCommissioner() {
  vi.mocked(requireCommissioner).mockResolvedValue({
    supabase: { rpc, from },
  } as unknown as Awaited<ReturnType<typeof requireCommissioner>>);
}

test.each(Object.entries(actions))(
  "%s does nothing for a player who isn't the commissioner",
  async (_name, action) => {
    expect(await action(form())).toMatchObject({ ok: false });
    expect(requireCommissioner).toHaveBeenCalledOnce();
    expect(rpc).not.toHaveBeenCalled();
    expect(from).not.toHaveBeenCalled();
  }
);

test("removing a film never says whether anyone had bid on it", async () => {
  asCommissioner();

  expect(await actions.removeFilm(form())).toMatchObject({ ok: true, notice: "Film removed." });
  expect(rpc).toHaveBeenCalledExactlyOnceWith("remove_film", { film_id: ID });
});

test("a week's scores are saved in one call, blank rows included", async () => {
  asCommissioner();
  const scores = form();
  scores.set("gross-blank", "");
  scores.set("meter-blank", "");

  expect(await actions.saveScores(scores)).toMatchObject({ ok: true, notice: "Scores saved." });
  expect(rpc).toHaveBeenCalledExactlyOnceWith("record_scores", {
    week_id: ID,
    scores: [
      { film_id: ID, gross_m: 81.4, tomatometer: 89 },
      { film_id: "blank", gross_m: null, tomatometer: null },
    ],
  });
  expect(refresh).toHaveBeenCalledOnce();
});

test("one bad row saves no scores", async () => {
  asCommissioner();
  const scores = form();
  scores.set("gross-bad", "");
  scores.set("meter-bad", "50");

  expect(await actions.saveScores(scores)).toMatchObject({ ok: false, field: "gross-bad" });
  expect(rpc).not.toHaveBeenCalled();
});

test("scores the database refuses bring a fresh page with the refusal", async () => {
  asCommissioner();
  const message = "Small Hours was removed, so it can't be scored.";
  rpc.mockResolvedValueOnce({ error: { code: "P0001", message } });

  expect(await actions.saveScores(form())).toEqual({ ok: false, error: message });
  expect(refresh).toHaveBeenCalledOnce();
});
