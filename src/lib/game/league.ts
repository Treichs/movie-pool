import { champions, leagueRecords } from "./awards";
import { type SeasonData, seasonResults } from "./season";
import type { LeagueRecords, RecordEntry } from "./types";

export type RecordHolder = {
  playerId: string;
  name: string;
  /** Null for a record that spans seasons. */
  season: { id: string; name: string } | null;
  film: string | null;
};

export type LeagueView = {
  /**
   * Every player tied for 1st is a champion; none when nobody scored. `played`
   * is false for a season that ended before any week closed.
   */
  seasons: {
    id: string;
    name: string;
    played: boolean;
    champions: { playerId: string; name: string; points: number }[];
  }[];
  records: Record<keyof LeagueRecords, RecordEntry<RecordHolder>>;
};

/** History and records from the seasons given, listed in that order. */
export function leagueResults(data: SeasonData[], now: Date): LeagueView {
  const views = data.map((one) => seasonResults(one, now));
  const names = new Map(
    data.flatMap(({ players }) => players.map((player) => [player.id, player.display_name]))
  );
  const seasons = new Map(views.map(({ season: { id, name } }) => [id, { id, name }]));
  const films = new Map(
    data.flatMap(({ season }) =>
      season.weeks.flatMap((week) => week.films.map((film) => [film.id, film.title]))
    )
  );

  const named = (
    entry: RecordEntry<{ playerId: string; seasonId?: string; filmId?: string }>
  ): RecordEntry<RecordHolder> =>
    entry && {
      value: entry.value,
      holders: entry.holders
        .map(({ playerId, seasonId, filmId }) => ({
          playerId,
          name: names.get(playerId)!,
          season: seasonId ? seasons.get(seasonId)! : null,
          film: filmId ? films.get(filmId)! : null,
        }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    };
  const records = leagueRecords(
    views.map(({ season, standings, wins }) => ({
      seasonId: season.id,
      name: season.name,
      minBid: season.minBid,
      standings,
      wins,
    }))
  );

  return {
    seasons: views.map(({ season, weeks, standings }) => ({
      id: season.id,
      name: season.name,
      played: weeks.length > 0,
      champions: champions(standings).map(({ playerId, name, points }) => ({
        playerId,
        name,
        points,
      })),
    })),
    records: {
      highestSeasonTotal: named(records.highestSeasonTotal),
      bestFilmScore: named(records.bestFilmScore),
      bestFilmPointsPerDollar: named(records.bestFilmPointsPerDollar),
      mostFilmsWon: named(records.mostFilmsWon),
      mostChampionships: named(records.mostChampionships),
    },
  };
}
