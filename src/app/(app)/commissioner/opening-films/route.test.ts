import { notFound, redirect } from "next/navigation";
import { beforeEach, expect, test, vi } from "vitest";

import { requireCommissioner } from "@/lib/session";
import { moviesOpening, type TmdbFilm } from "@/lib/tmdb";
import { GET } from "./route";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/session", () => ({ requireCommissioner: vi.fn() }));
vi.mock("@/lib/tmdb", () => ({ moviesOpening: vi.fn() }));

const ID = "7f8a2b1c-3d4e-4f5a-8b6c-7d8e9f0a1b2c";

const film = (tmdbId: number): TmdbFilm => ({
  tmdbId,
  title: `Film ${tmdbId}`,
  releaseDate: "2027-01-08",
  posterPath: null,
});

const maybeSingle = vi.fn();
const eq = vi.fn(() => ({ maybeSingle }));
const from = vi.fn(() => ({ select: () => ({ eq }) }));

const ask = (week: string) =>
  GET(new Request(`http://localhost/commissioner/opening-films${week}`));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireCommissioner).mockResolvedValue({
    supabase: { from },
  } as unknown as Awaited<ReturnType<typeof requireCommissioner>>);
  maybeSingle.mockResolvedValue({ data: { weekend_of: "2027-01-08" }, error: null });
  vi.mocked(moviesOpening).mockResolvedValue([film(1), film(2)]);
});

test("lists the films of the week's Monday to Sunday, for this caller only", async () => {
  const response = await ask(`?week=${ID}`);

  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(await response.json()).toEqual([
    { ...film(1), earlier: false },
    { ...film(2), earlier: false },
  ]);
  expect(eq).toHaveBeenCalledExactlyOnceWith("id", ID);
  expect(moviesOpening).toHaveBeenCalledExactlyOnceWith("2027-01-04", "2027-01-10");
});

test("lists 12 films at most", async () => {
  vi.mocked(moviesOpening).mockResolvedValue(Array.from({ length: 20 }, (_, i) => film(i + 1)));
  expect(await (await ask(`?week=${ID}`)).json()).toHaveLength(12);
});

test.each(["", "?week=", "?week=7"])("%o is not found, without a read", async (week) => {
  expect((await ask(week)).status).toBe(404);
  expect(from).not.toHaveBeenCalled();
  expect(moviesOpening).not.toHaveBeenCalled();
});

test("a week that doesn't exist is not found", async () => {
  maybeSingle.mockResolvedValue({ data: null, error: null });
  expect((await ask(`?week=${ID}`)).status).toBe(404);
  expect(moviesOpening).not.toHaveBeenCalled();
});

test("a failed read is not blamed on TMDB", async () => {
  const error = new Error("No connection");
  maybeSingle.mockResolvedValue({ data: null, error });
  await expect(ask(`?week=${ID}`)).rejects.toBe(error);
  expect(moviesOpening).not.toHaveBeenCalled();
});

test("answers 502 when TMDB fails", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(moviesOpening).mockRejectedValue(new Error("TMDB responded 500"));

  const response = await ask(`?week=${ID}`);
  expect(response.status).toBe(502);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(log).toHaveBeenCalledOnce();
  log.mockRestore();
});

test.each([
  ["a player who isn't the commissioner", () => notFound(), "NEXT_HTTP_ERROR_FALLBACK;404"],
  ["someone signed out", () => redirect("/sign-in"), "NEXT_REDIRECT"],
])("%s is turned away before any read", async (_who, refuse, digest) => {
  vi.mocked(requireCommissioner).mockImplementation(async () => refuse());

  await expect(ask(`?week=${ID}`)).rejects.toMatchObject({
    digest: expect.stringContaining(digest),
  });
  expect(from).not.toHaveBeenCalled();
  expect(moviesOpening).not.toHaveBeenCalled();
});
