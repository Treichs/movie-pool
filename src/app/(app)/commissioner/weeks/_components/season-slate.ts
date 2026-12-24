import "server-only";

import { weekState } from "@/lib/game/week";
import type { SupabaseClient } from "@/lib/supabase";

/**
 * The running season's weeks in order, each with its films by title and its
 * state at `now`. Null when no season is running.
 */
export async function getSlate(supabase: SupabaseClient, now: Date) {
  const { data: season, error } = await supabase
    .from("seasons")
    .select(
      `name, weeks(id, number, weekend_of, opens_at, closes_at,
      films(id, tmdb_id, title, poster_path, release_date, removed_at))`
    )
    .is("ended_at", null)
    .maybeSingle();
  if (error) throw error;
  if (!season) return null;

  const weeks = [...season.weeks]
    .sort((a, b) => a.number - b.number)
    .map((week) => ({
      ...week,
      state: weekState(week, now),
      films: [...week.films].sort(
        (a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id)
      ),
    }));
  return { name: season.name, weeks };
}

export type SlateWeek = NonNullable<Awaited<ReturnType<typeof getSlate>>>["weeks"][number];
