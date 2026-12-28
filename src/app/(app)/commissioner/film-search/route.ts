import { searchProblems } from "../../(this-week)/_components/week-input";
import { requireCommissioner } from "@/lib/session";
import { searchMovies, type TmdbFilm } from "@/lib/tmdb";

const answer = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "private, no-store" } });

/**
 * TMDB's first page of matches for a title, at most ten. A route handler for the
 * same reasons as `opening-films`.
 */
export async function GET(request: Request) {
  await requireCommissioner();
  const search = new URL(request.url).searchParams;
  const problems = searchProblems(search);
  if (problems.query) return answer(problems, 400);

  let films: TmdbFilm[];
  try {
    films = await searchMovies(search.get("query")!.trim());
  } catch (error) {
    console.error(error);
    return answer(null, 502);
  }
  return answer(films.slice(0, 10));
}
