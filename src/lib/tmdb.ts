import "server-only";

const API = "https://api.themoviedb.org/3";

export type TmdbFilm = {
  tmdbId: number;
  title: string;
  releaseDate: string | null;
  posterPath: string | null;
};

// TMDB dates are "YYYY-MM-DD"; an unreleased film can carry "".
function toFilm(raw: unknown): TmdbFilm | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== "number" || typeof r.title !== "string") return null;
  return {
    tmdbId: r.id,
    title: r.title,
    releaseDate:
      typeof r.release_date === "string" && r.release_date !== ""
        ? r.release_date
        : null,
    posterPath: typeof r.poster_path === "string" ? r.poster_path : null,
  };
}

// The v4 read token goes in a header, which keeps it out of URLs and logs.
async function tmdbGet(path: string): Promise<unknown> {
  const token = process.env.TMDB_READ_TOKEN?.trim();
  if (!token) throw new Error("TMDB_READ_TOKEN is not set");
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}`, accept: "application/json" },
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`TMDB responded ${res.status}`);
  return res.json();
}

export async function searchMovies(query: string): Promise<TmdbFilm[]> {
  const q = query.trim();
  if (!q) return [];
  const json = (await tmdbGet(
    `/search/movie?query=${encodeURIComponent(q)}&include_adult=false&language=en-US&region=US`
  )) as { results?: unknown[] };
  return (json.results ?? []).flatMap((r) => toFilm(r) ?? []);
}

/**
 * Films in US theatres, limited or wide, for the first time between two dates:
 * TMDB's first page, most popular first. Which are wide is the commissioner's call.
 */
export async function moviesOpening(from: string, to: string): Promise<TmdbFilm[]> {
  const query = new URLSearchParams({
    include_adult: "false",
    language: "en-US",
    region: "US",
    "release_date.gte": from,
    "release_date.lte": to,
    with_release_type: "2|3",
    sort_by: "popularity.desc",
  });
  const json = (await tmdbGet(`/discover/movie?${query}`)) as { results?: unknown[] };
  return (json.results ?? []).flatMap((r) => toFilm(r) ?? []);
}
