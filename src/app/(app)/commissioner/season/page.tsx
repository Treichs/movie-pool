import type { Metadata } from "next";

import { EndSeasonForm } from "../_components/end-season-form";
import { SeasonForm } from "../_components/season-form";
import { DAYS, nextFriday } from "../_components/season-input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDate, formatTorontoTime, ordinal } from "@/lib/format";
import { weekState } from "@/lib/game/week";
import { requireCommissioner } from "@/lib/session";
import { getPlayers } from "@/lib/standings";

export const metadata: Metadata = { title: "Season setup | The Movie Pool" };

const at = (dow: number, time: string) => `${DAYS[dow - 1]} ${time.slice(0, 5)}`;

export default async function SeasonSetupPage() {
  const { supabase } = await requireCommissioner();
  const { data: season, error } = await supabase
    .from("seasons")
    .select(
      `id, name, starts_on, week_count, bankroll, min_bid, tiers, close_dow, close_time,
      reminder_hours, previews_counted, buy_in, dessert_penalty,
      season_payouts(place, percent),
      weeks(number, closes_at, films(id, title, removed_at, tomatometer))`
    )
    .is("ended_at", null)
    .maybeSingle();
  if (error) throw error;

  if (!season) {
    return (
      <>
        <header className="flex flex-col gap-1">
          <h1 className="page-title">New season</h1>
          <p className="measure text-sm text-muted-foreground">
            Everyone on the player list plays. Settings are fixed once it starts.
          </p>
        </header>
        <SeasonForm
          startsOn={nextFriday(new Date())}
          players={(await getPlayers(supabase)).length}
        />
      </>
    );
  }

  const payouts = [...season.season_payouts].sort((a, b) => a.place - b.place);
  const settings: [string, string][] = [
    ["First release weekend", formatDate(season.starts_on)],
    ["Weeks", String(season.week_count)],
    ["Bankroll", `$${season.bankroll}`],
    ["Minimum bid", `$${season.min_bid}`],
    ["Winning tiers", String(season.tiers)],
    ["Bidding closes", at(season.close_dow, season.close_time)],
    ["Reminder", `${season.reminder_hours} hours before the close`],
    ["Previews count", season.previews_counted ? "Yes" : "No"],
    ["Buy-in", `$${season.buy_in}`],
    ...payouts.map(({ place, percent }): [string, string] => [`${ordinal(place)} place`, `${percent}%`]),
    ["Dessert penalty", `$${season.dessert_penalty}, paid to Best Efficiency`],
  ];

  const now = new Date();
  const weeks = [...season.weeks].sort((a, b) => a.number - b.number);
  // Closed weeks only: an open week's slate says nothing yet about bids, and stays that way.
  const refunded = weeks
    .filter((week) => weekState(week, now) === "closed")
    .flatMap((week) =>
      week.films
        .filter((film) => film.removed_at === null && film.tomatometer === null)
        .sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id))
        .map(({ id, title }) => ({ id, title, week: week.number }))
    );
  const lastClose = weeks.at(-1)?.closes_at;
  const canEnd = weeks.every((week) => weekState(week, now) === "closed");

  return (
    <>
      <h1 className="page-title">Season setup</h1>
      <Alert>
        <AlertTitle className="wrap-anywhere">{season.name} is running</AlertTitle>
        <AlertDescription>
          A new season can be set up once this one ends.
        </AlertDescription>
      </Alert>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Settings</h2>
          </CardTitle>
          <CardDescription>Fixed for the season. Times are Toronto time.</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="-my-2 divide-y">
            {settings.map(([term, value]) => (
              <div key={term} className="flex justify-between gap-4 py-2">
                <dt className="text-muted-foreground">{term}</dt>
                <dd className="text-right tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>End the season</h2>
          </CardTitle>
          <CardDescription>
            {canEnd
              ? "After the last week's scores. A film with no Tomatometer by then is refunded."
              : lastClose &&
                `The season can end once its last week closes, ${formatTorontoTime(lastClose)} Toronto time.`}
          </CardDescription>
        </CardHeader>
        {canEnd && (
          <CardContent>
            <EndSeasonForm
              season={{ id: season.id, name: season.name }}
              refunded={refunded}
            />
          </CardContent>
        )}
      </Card>
    </>
  );
}
