import { inOpeningOrder, openingDays } from "../../(this-week)/_components/week-input";
import { requireCommissioner } from "@/lib/session";
import { moviesOpening, type TmdbFilm } from "@/lib/tmdb";
import { isUuid } from "@/lib/uuid";

/** Next puts no cache header on a route handler's answer, and this one is for the caller only. */
const answer = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "private, no-store" } });

/**
 * TMDB's films for a week's weekend. Not a server action: those run one at a
 * time, so a slow TMDB would hold up "Save bids". Not under /api either, where
 * the proxy doesn't renew the session.
 */
export async function GET(request: Request) {
  const { supabase } = await requireCommissioner();
  const weekId = new URL(request.url).searchParams.get("week") ?? "";
  if (!isUuid(weekId)) return answer(null, 404);

  const { data: week, error } = await supabase
    .from("weeks")
    .select("weekend_of")
    .eq("id", weekId)
    .maybeSingle();
  if (error) throw error;
  if (!week) return answer(null, 404);

  const { from, to } = openingDays(week.weekend_of);
  let films: TmdbFilm[];
  try {
    films = await moviesOpening(from, to);
  } catch (error) {
    console.error(error);
    return answer(null, 502);
  }
  return answer(inOpeningOrder(films, from));
}
