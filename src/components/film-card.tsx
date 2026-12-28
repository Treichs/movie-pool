import { Flip } from "@/components/flip";
import { RevealAfter, RevealTier } from "@/components/flip-reveal";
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
  playerId,
  reveal,
  menu,
}: {
  film: WeekFilm;
  bids?: FilmBid[];
  playerId: string;
  /** Turns the winning amounts over, starting `delay` ms in, once per `key`. */
  reveal?: { key: string; delay: number };
  /** Sits at the end of the title's line. */
  menu?: React.ReactNode;
}) {
  const removed = film.removed_at !== null;
  const title = (
    <h2 className="text-xl leading-tight font-bold tracking-tight wrap-anywhere">
      {film.title}
    </h2>
  );

  return (
    <li className="grid grid-cols-[auto_1fr] grid-rows-[auto_1fr] gap-x-4 gap-y-3 py-6 lg:grid-cols-[auto_13rem_1fr] lg:grid-rows-1 lg:items-center lg:gap-x-7">
      <div className="row-span-2 lg:row-span-1">
        <Poster path={film.poster_path} size="row" title={film.title} />
      </div>
      <div className="flex min-w-0 flex-col items-start gap-2">
        {menu ? (
          <div className="flex w-full items-start justify-between gap-2">
            {title}
            {menu}
          </div>
        ) : (
          title
        )}
        <p className="text-sm text-muted-foreground">
          {removed ? (
            "Any bid on it is refunded. It scores for no one."
          ) : (
            <FilmFacts film={film} closed={!!bids} />
          )}
        </p>
        {removed ? (
          <Badge variant="outline">Removed</Badge>
        ) : !bids ? null : film.score === null ? (
          <Badge variant="outline">Pending</Badge>
        ) : (
          <p className="font-medium tabular-nums">{formatPoints(film.score)} points</p>
        )}
      </div>
      {bids && (
        <div className="col-start-2 min-w-0 lg:col-start-3">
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
        <PlayerLink inline id={bid.playerId} name={bid.name} you={bid.playerId === playerId} />
        {withAmount && <span className="tabular-nums"> ${bid.amount}</span>}
      </span>
    ));

  const lost = rest.length > 0 && (
    <p className="text-sm leading-relaxed wrap-anywhere text-muted-foreground">
      {removed ? "Refunded: " : "Lost: "}
      {names(rest, true)}
    </p>
  );

  return (
    <div className="flex flex-col gap-3 lg:gap-4">
      {tiers.size > 0 && (
        <ul
          aria-label={`Winning bids on ${title}`}
          // Three fixed columns, so amounts line up from film to film.
          className="flex flex-col gap-3 lg:grid lg:grid-cols-3 lg:gap-x-7 lg:gap-y-5"
        >
          {[...tiers].map(([amount, winners], index) => {
            const mine = winners.some((bid) => bid.playerId === playerId);
            const tiles = "text-[2.125rem] lg:text-5xl xl:text-6xl";
            const tier = "flex items-center gap-3 lg:block";
            const who = (
              <p className="leading-snug wrap-anywhere lg:mt-3">{names(winners, false)}</p>
            );
            return reveal ? (
              <RevealTier
                key={amount}
                text={`$${amount}`}
                revealKey={reveal.key}
                // The lowest winning amount turns first.
                delay={reveal.delay + (tiers.size - 1 - index) * 250}
                mine={mine}
                tileClassName={tiles}
                className={tier}
              >
                {who}
              </RevealTier>
            ) : (
              <li key={amount} className={tier}>
                <Flip text={`$${amount}`} className={cn(tiles, mine && "text-you")} />
                <div className="min-w-0">{who}</div>
              </li>
            );
          })}
        </ul>
      )}
      {lost && reveal && tiers.size > 0 ? (
        <RevealAfter revealKey={reveal.key} delay={reveal.delay + (tiers.size - 1) * 250}>
          {lost}
        </RevealAfter>
      ) : (
        lost
      )}
    </div>
  );
}
