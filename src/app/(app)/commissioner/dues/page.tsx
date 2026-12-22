import type { Metadata } from "next";
import Link from "next/link";

import { PaidSwitch } from "./_components/paid-switch";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { bestPrizePaid, seasonPaidOut, seasonPot } from "@/lib/game/payouts";
import { requireCommissioner } from "@/lib/session";
import { getSeasonView } from "@/lib/standings";

export const metadata: Metadata = { title: "Dues and payouts | The Movie Pool" };

const dollars = (amount: number) => (amount < 0 ? `−$${-amount}` : `$${amount}`);

export default async function DuesPage({
  searchParams,
}: {
  searchParams: Promise<{ season?: string | string[] }>;
}) {
  const { supabase } = await requireCommissioner();
  // The running season and the one that ended last: late payers can still be ticked.
  const { data: latest, error: seasonsError } = await supabase
    .from("seasons")
    .select("id, name, ended_at")
    .order("ended_at", { ascending: false, nullsFirst: true })
    .limit(2);
  if (seasonsError) throw seasonsError;
  const choices = [
    latest.find((season) => season.ended_at === null),
    latest.find((season) => season.ended_at !== null),
  ].filter((season) => season !== undefined);
  const asked = (await searchParams).season;
  const chosen = choices.find(({ id }) => id === asked) ?? choices[0];
  const other = choices.find((season) => season !== chosen);
  const view = chosen ? await getSeasonView({ supabase }, chosen.id) : null;
  if (!view) {
    return (
      <>
        <h1 className="text-2xl font-semibold">Dues and payouts</h1>
        <p className="text-muted-foreground">No season has been set up yet.</p>
      </>
    );
  }

  const { data: season, error } = await supabase
    .from("seasons")
    .select("buy_in, best_prize, dessert_penalty, season_payouts(place, amount), season_dues(player_id, paid)")
    .eq("id", view.season.id)
    .single();
  if (error) throw error;

  const ended = view.season.endedAt !== null;
  // The standings decide who was in the season, so the pot and the dues list agree.
  const players = view.standings;
  const inSeason = new Set(players.map((row) => row.playerId));
  const paid = new Set(
    season.season_dues.filter((due) => due.paid && inSeason.has(due.player_id)).map((due) => due.player_id),
  );
  const pot = seasonPot(season.buy_in, players.length, season.dessert_penalty, view.dessert.length);
  const places = season.season_payouts.reduce((total, { amount }) => total + amount, 0);
  const bestPrize = bestPrizePaid(season.best_prize, view.best.length);
  const paidOut = seasonPaidOut(season.season_payouts, season.best_prize, view.best.length);
  const names = new Map(players.map((row) => [row.playerId, row]));

  return (
    <>
      <header className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold">Dues and payouts</h1>
          {ended && <Badge variant="secondary">Ended</Badge>}
        </div>
        <p className="text-sm wrap-anywhere text-muted-foreground">{view.season.name}</p>
        {other && (
          <Link
            href={`/commissioner/dues?season=${other.id}`}
            className="-my-2 self-start py-2 text-sm wrap-anywhere underline underline-offset-4"
          >
            {other.ended_at ? `Dues for ${other.name}, which has ended` : `Dues for ${other.name}`}
          </Link>
        )}
      </header>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>The pot</h2>
          </CardTitle>
          <CardDescription>
            ${season.buy_in} buy-in × {players.length}{" "}
            {players.length === 1 ? "player" : "players"}
            {view.dessert.length > 0 && `, plus the $${season.dessert_penalty} Dessert penalty`}.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 tabular-nums">
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
            <dt>Pot</dt>
            <dd className="text-right font-medium">${pot}</dd>
            <dt>Paid places</dt>
            <dd className="text-right">${places}</dd>
            <dt>
              Best Efficiency prize
              {view.best.length === 0 && (
                <span className="text-muted-foreground"> (nobody holds it)</span>
              )}
            </dt>
            <dd className="text-right">${bestPrize}</dd>
          </dl>
          {paidOut !== pot && (
            <Alert variant="destructive">
              <AlertTitle>The payouts don&apos;t match the pot</AlertTitle>
              <AlertDescription>
                {`Paid places and the Best Efficiency prize come to $${paidOut}, but the pot is $${pot}: `}
                {paidOut > pot ? `$${paidOut - pot} short.` : `$${pot - paidOut} left over.`}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2 id="dues-heading">Dues</h2>
          </CardTitle>
          <CardDescription>
            {paid.size} of {players.length} paid the ${season.buy_in} buy-in. Ticks stay editable
            after the season ends.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {players.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nobody is in this season.</p>
          ) : (
            <ul aria-labelledby="dues-heading" className="-my-1 divide-y">
              {[...players]
                .sort((a, b) => a.name.localeCompare(b.name) || a.playerId.localeCompare(b.playerId))
                .map((row) => (
                  <li key={row.playerId} className="py-1">
                    <PaidSwitch
                      seasonId={view.season.id}
                      player={{ id: row.playerId, name: row.name, paid: paid.has(row.playerId) }}
                    />
                  </li>
                ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Payouts</h2>
          </CardTitle>
          <CardDescription>
            {ended
              ? "Final. Tied places split their money; the Dessert penalty is paid into the pot."
              : "Provisional: what each player would get if the season ended on today's standings."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {players.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nobody is in this season.</p>
          ) : (
            <Table aria-label="Payouts">
              <TableHeader>
                <TableRow>
                  <TableHead>Place</TableHead>
                  <TableHead>Player</TableHead>
                  <TableHead className="text-right">Place money</TableHead>
                  <TableHead className="text-right">Best Efficiency</TableHead>
                  <TableHead className="text-right">Dessert</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="tabular-nums">
                {view.payouts.map((row) => {
                  const standing = names.get(row.playerId)!;
                  return (
                    <TableRow key={row.playerId}>
                      <TableCell>{standing.place}</TableCell>
                      <TableHead
                        scope="row"
                        className="h-auto min-w-32 p-2 font-normal whitespace-normal wrap-anywhere"
                      >
                        {standing.name}
                      </TableHead>
                      <TableCell className="text-right">{dollars(row.placeMoney)}</TableCell>
                      <TableCell className="text-right">{dollars(row.bestMoney)}</TableCell>
                      <TableCell className="text-right">{dollars(row.dessertMoney)}</TableCell>
                      <TableCell className="text-right font-medium">
                        {dollars(row.total)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
