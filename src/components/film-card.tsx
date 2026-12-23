import { PlayerLink } from "@/components/player-link";
import { Poster } from "@/components/poster";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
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
import { formatDate, formatPoints } from "@/lib/format";
import type { FilmBid, WeekFilm } from "@/lib/week";

/** One film, with everyone's bids on it once the week has closed. */
export function FilmCard({
  film,
  bids,
  myBid,
  playerId,
}: {
  film: WeekFilm;
  bids?: FilmBid[];
  /** Shown only while `bids` is missing, as in a week that was postponed. */
  myBid?: number;
  playerId: string;
}) {
  const removed = film.removed_at !== null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex gap-3">
          <Poster path={film.poster_path} />
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="wrap-anywhere">{film.title}</h2>
            <CardDescription className="font-normal">
              {removed ? (
                "Any bid on it is refunded. It scores for no one."
              ) : (
                <FilmFacts film={film} closed={!!bids} />
              )}
            </CardDescription>
          </div>
        </CardTitle>
        {(removed || bids || myBid !== undefined) && (
          <CardAction>
            {removed ? (
              <Badge variant="outline">Removed</Badge>
            ) : !bids ? (
              <span className="font-medium tabular-nums">Your bid: ${myBid}</span>
            ) : film.score === null ? (
              <Badge variant="outline">Pending</Badge>
            ) : (
              <span className="font-medium tabular-nums">
                {formatPoints(film.score)} points
              </span>
            )}
          </CardAction>
        )}
      </CardHeader>
      {bids && (
        <CardContent>
          {bids.length ? (
            <BidTable title={film.title} bids={bids} removed={removed} playerId={playerId} />
          ) : (
            <p className="text-muted-foreground">Nobody bid on this film.</p>
          )}
        </CardContent>
      )}
    </Card>
  );
}

function FilmFacts({ film, closed }: { film: WeekFilm; closed: boolean }) {
  if (film.gross_m !== null) {
    return `$${film.gross_m}M opening, ${
      film.tomatometer === null
        ? "no Tomatometer yet"
        : `${film.tomatometer}% on the Tomatometer`
    }`;
  }
  if (closed) return "No score yet";
  return film.release_date && `In theatres ${formatDate(film.release_date)}`;
}

function BidTable({
  title,
  bids,
  removed,
  playerId,
}: {
  title: string;
  bids: FilmBid[];
  removed: boolean;
  playerId: string;
}) {
  return (
    <Table aria-label={`Bids on ${title}`}>
      <TableHeader>
        <TableRow>
          <TableHead>Player</TableHead>
          <TableHead className="text-right">Bid</TableHead>
          <TableHead className="w-24 text-right">Result</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {bids.map((bid) => (
          <TableRow key={bid.playerId}>
            <TableHead
              scope="row"
              className="h-auto p-2 font-normal whitespace-normal wrap-anywhere"
            >
              <PlayerLink
                id={bid.playerId}
                name={bid.name}
                you={bid.playerId === playerId}
              />
            </TableHead>
            <TableCell className="text-right tabular-nums">${bid.amount}</TableCell>
            <TableCell className="text-right">
              {removed ? "Refunded" : bid.won ? <Badge>Won</Badge> : "Lost"}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
