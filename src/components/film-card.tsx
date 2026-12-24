import { Flip } from "@/components/flip";
import { FlipReveal } from "@/components/flip-reveal";
import { PlayerLink } from "@/components/player-link";
import { Poster } from "@/components/poster";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatPoints } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { FilmBid, WeekFilm } from "@/lib/week";

/** The films of one week: a panel on a wide screen, plain rows on a phone. */
export function FilmBoard({ children }: { children: React.ReactNode }) {
  return (
    <ul className="divide-y border-y md:rounded-3xl md:border-y-0 md:bg-card md:px-7">
      {children}
    </ul>
  );
}

/** One film on the board, with everyone's bids on it once the week has closed. */
export function FilmCard({
  film,
  bids,
  myBid,
  playerId,
  reveal,
}: {
  film: WeekFilm;
  bids?: FilmBid[];
  /** Shown only while `bids` is missing, as in a week that was postponed. */
  myBid?: number;
  playerId: string;
  /** Turns the winning amounts over, starting `delay` ms in, once per `key`. */
  reveal?: { key: string; delay: number };
}) {
  const removed = film.removed_at !== null;

  return (
    <li className="grid grid-cols-[auto_1fr] grid-rows-[auto_1fr] gap-x-4 gap-y-3 py-6 md:grid-cols-[auto_13rem_1fr] md:grid-rows-1 md:items-center md:gap-x-7">
      <div className="row-span-2 md:row-span-1">
        <Poster path={film.poster_path} size="row" />
      </div>
      <div className="flex min-w-0 flex-col items-start gap-1.5">
        <h2 className="text-xl leading-tight font-bold tracking-tight wrap-anywhere md:text-[1.375rem]">
          {film.title}
        </h2>
        <p className="text-sm text-muted-foreground">
          {removed ? (
            "Any bid on it is refunded. It scores for no one."
          ) : (
            <FilmFacts film={film} closed={!!bids} />
          )}
        </p>
        {removed ? (
          <Badge variant="outline">Removed</Badge>
        ) : !bids ? (
          myBid !== undefined && (
            <p className="font-medium tabular-nums">Your bid: ${myBid}</p>
          )
        ) : film.score === null ? (
          <Badge variant="outline">Pending</Badge>
        ) : (
          <p className="font-medium tabular-nums">{formatPoints(film.score)} points</p>
        )}
      </div>
      {bids && (
        <div className="col-start-2 min-w-0 md:col-start-3">
          {bids.length === 0 ? (
            <p className="text-muted-foreground">Nobody bid on this film.</p>
          ) : (
            <Bids
              title={film.title}
              bids={bids}
              removed={removed}
              playerId={playerId}
              reveal={reveal}
            />
          )}
        </div>
      )}
    </li>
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

function Bids({
  title,
  bids,
  removed,
  playerId,
  reveal,
}: {
  title: string;
  bids: FilmBid[];
  removed: boolean;
  playerId: string;
  reveal?: { key: string; delay: number };
}) {
  // One group of tiles for each winning amount, highest first; ties share one.
  const tiers = new Map<number, FilmBid[]>();
  for (const bid of bids) {
    if (removed || !bid.won) continue;
    tiers.set(bid.amount, [...(tiers.get(bid.amount) ?? []), bid]);
  }
  const rest = bids.filter((bid) => removed || !bid.won);
  const names = (list: FilmBid[], withAmount: boolean) =>
    list.map((bid, index) => (
      <span key={bid.playerId}>
        {index > 0 && ", "}
        <PlayerLink id={bid.playerId} name={bid.name} you={bid.playerId === playerId} />
        {withAmount && <span className="tabular-nums"> ${bid.amount}</span>}
      </span>
    ));

  return (
    <div className="flex flex-col gap-3 md:gap-4">
      {tiers.size > 0 && (
        <ul
          aria-label={`Winning bids on ${title}`}
          className="flex flex-col gap-2.5 md:flex-row md:flex-wrap md:gap-x-7 md:gap-y-5"
        >
          {[...tiers].map(([amount, winners], index) => {
            const tiles = cn(
              "text-[2.125rem] md:text-6xl",
              winners.some((bid) => bid.playerId === playerId) && "text-you"
            );
            return (
              <li
                key={amount}
                className="flex items-center gap-3 md:block md:min-w-36 md:flex-1"
              >
                {reveal ? (
                  <FlipReveal
                    text={`$${amount}`}
                    revealKey={reveal.key}
                    // The lowest winning amount turns first.
                    delay={reveal.delay + (tiers.size - 1 - index) * 250}
                    className={tiles}
                  />
                ) : (
                  <Flip text={`$${amount}`} className={tiles} />
                )}
                <p className="min-w-0 leading-snug wrap-anywhere md:mt-3">
                  {names(winners, false)}
                </p>
              </li>
            );
          })}
        </ul>
      )}
      {rest.length > 0 && (
        <p className="text-sm leading-relaxed wrap-anywhere text-muted-foreground">
          {removed ? "Refunded: " : "Lost: "}
          {names(rest, true)}
        </p>
      )}
    </div>
  );
}
