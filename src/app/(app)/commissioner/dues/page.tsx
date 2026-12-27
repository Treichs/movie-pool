import type { Metadata } from "next";
import { Fragment } from "react";

import { PaidSwitch } from "./_components/paid-switch";
import { TextLink } from "@/components/text-link";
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
import { ordinal } from "@/lib/format";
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
        <h1 className="page-title">Dues and payouts</h1>
        <p className="text-muted-foreground">No season has been set up yet.</p>
      </>
    );
  }

  const { data: season, error } = await supabase
    .from("seasons")
    .select("buy_in, dessert_penalty, season_dues(player_id, paid)")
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
  const names = new Map(players.map((row) => [row.playerId, row]));

  return (
    <>
      <header className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-4">
          <h1 className="page-title">Dues and payouts</h1>
          {ended && <Badge variant="secondary">Ended</Badge>}
        </div>
        <p className="text-sm wrap-anywhere text-muted-foreground">{view.season.name}</p>
        {other && (
          <TextLink
            href={`/commissioner/dues?season=${other.id}`}
            className="self-start text-sm wrap-anywhere"
          >
            {other.ended_at ? `Dues for ${other.name}, which has ended` : `Dues for ${other.name}`}
          </TextLink>
        )}
      </header>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>The pot</h2>
          </CardTitle>
          <CardDescription>
            ${season.buy_in} buy-in × {players.length}{" "}
            {players.length === 1 ? "player" : "players"}.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 tabular-nums">
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
            {view.places.map(({ place, percent, amount }) => (
              <Fragment key={place}>
                <dt>
                  {ordinal(place)} place ({percent}%)
                </dt>
                <dd className="text-right">${amount}</dd>
              </Fragment>
            ))}
            <dt className="font-medium">Pot</dt>
            <dd className="text-right font-medium">${view.pot}</dd>
          </dl>
          {season.dessert_penalty > 0 && (
            <p className="measure text-sm text-muted-foreground">
              The Dessert Prize holder pays the Best Efficiency holder ${season.dessert_penalty}.
            </p>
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
              ? "Final. Tied places split their money; the Dessert penalty goes to Best Efficiency."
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
