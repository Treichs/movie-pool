import { notFound, redirect } from "next/navigation";
import { beforeEach, expect, test, vi } from "vitest";

import { requireCommissioner } from "@/lib/session";
import { searchMovies, type TmdbFilm } from "@/lib/tmdb";
import { GET } from "./route";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/session", () => ({ requireCommissioner: vi.fn() }));
vi.mock("@/lib/tmdb", () => ({ searchMovies: vi.fn() }));

const film = (tmdbId: number): TmdbFilm => ({
  tmdbId,
  title: `Film ${tmdbId}`,
  releaseDate: "2027-01-08",
  posterPath: null,
});

const ask = (search: string) =>
  GET(new Request(`http://localhost/commissioner/film-search${search}`));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireCommissioner).mockResolvedValue(
    {} as Awaited<ReturnType<typeof requireCommissioner>>
  );
  vi.mocked(searchMovies).mockResolvedValue([film(1), film(2)]);
});

test("lists TMDB's matches for the title, for this caller only", async () => {
  const response = await ask("?query=%20Fast%20%26%20Furious%20");

  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(await response.json()).toEqual([film(1), film(2)]);
  expect(searchMovies).toHaveBeenCalledExactlyOnceWith("Fast & Furious");
});

test("lists ten films at most", async () => {
  vi.mocked(searchMovies).mockResolvedValue(Array.from({ length: 20 }, (_, i) => film(i + 1)));
  expect(await (await ask("?query=Film")).json()).toHaveLength(10);
});

test.each([
  ["no title", "", "Type a film's title."],
  ["a blank title", "?query=%20", "Type a film's title."],
  ["a long title", `?query=${"x".repeat(101)}`, "Keep the search to 100 characters."],
])("refuses %s without asking TMDB", async (_what, search, error) => {
  const response = await ask(search);

  expect(response.status).toBe(400);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(await response.json()).toEqual({ query: error });
  expect(searchMovies).not.toHaveBeenCalled();
});

test("answers 502 when TMDB fails", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(searchMovies).mockRejectedValue(new Error("TMDB responded 500"));

  const response = await ask("?query=Alien");
  expect(response.status).toBe(502);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(log).toHaveBeenCalledOnce();
  log.mockRestore();
});

test.each([
  ["a player who isn't the commissioner", () => notFound(), "NEXT_HTTP_ERROR_FALLBACK;404"],
  ["someone signed out", () => redirect("/sign-in"), "NEXT_REDIRECT"],
])("%s is turned away before TMDB is asked", async (_who, refuse, digest) => {
  vi.mocked(requireCommissioner).mockImplementation(async () => refuse());

  await expect(ask("?query=Alien")).rejects.toMatchObject({
    digest: expect.stringContaining(digest),
  });
  expect(searchMovies).not.toHaveBeenCalled();
});
