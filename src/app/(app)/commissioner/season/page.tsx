import type { Metadata } from "next";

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
import { formatDate, ordinal } from "@/lib/format";
import { requireCommissioner } from "@/lib/session";
import { getPlayers } from "@/lib/standings";

export const metadata: Metadata = { title: "Season setup | The Movie Pool" };

const at = (dow: number, time: string) => `${DAYS[dow - 1]} ${time.slice(0, 5)}`;

export default async function SeasonSetupPage() {
  const { supabase } = await requireCommissioner();
  const { data: season, error } = await supabase
    .from("seasons")
    .select(
      `name, starts_on, week_count, bankroll, min_bid, tiers, open_dow, open_time,
      close_dow, close_time, reminder_hours, previews_counted, buy_in,
      dessert_penalty, season_payouts(place, percent)`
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
    ["Bidding opens", at(season.open_dow, season.open_time)],
    ["Bidding closes", at(season.close_dow, season.close_time)],
    ["Reminder", `${season.reminder_hours} hours before the close`],
    ["Previews count", season.previews_counted ? "Yes" : "No"],
    ["Buy-in", `$${season.buy_in}`],
    ...payouts.map(({ place, percent }): [string, string] => [`${ordinal(place)} place`, `${percent}%`]),
    ["Dessert penalty", `$${season.dessert_penalty}, paid to Best Efficiency`],
  ];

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
    </>
  );
}
