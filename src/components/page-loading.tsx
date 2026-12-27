import { FilmBoard } from "@/components/film-card";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Grey text: as tall as a line of the type it is given, and as wide as `className` says. */
export function LineLoading({ className }: { className: string }) {
  return <Skeleton className={cn("max-w-full", className)}>&nbsp;</Skeleton>;
}

/**
 * A page's outline while it loads. It is built before anyone asks for the page,
 * so it is the same for every player and every week and can't hint at a bid.
 */
export function PageLoading({
  title,
  aside,
  children,
}: {
  /** Left out when the title is not known until the page has loaded. */
  title?: string;
  /** What the header holds beside the title, or under it on a phone. */
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      <p role="status" className="sr-only">
        Loading
      </p>
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-8">
        <div className="flex flex-col gap-2">
          {title ? (
            <h1 className="page-title">{title}</h1>
          ) : (
            <LineLoading className="page-title w-44" />
          )}
          <LineLoading className="w-60 text-sm" />
        </div>
        {aside && (
          <div aria-hidden className="flex flex-col gap-2 md:items-end">
            {aside}
          </div>
        )}
      </header>
      {children}
    </>
  );
}

/** The films of a closed week. */
export function FilmBoardLoading() {
  return (
    <FilmBoard>
      {[0, 1, 2].map((film) => (
        <li key={film} aria-hidden className="flex gap-4 py-6 lg:items-center lg:gap-7">
          <Skeleton className="aspect-2/3 w-32 shrink-0 rounded-xl md:w-37" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <LineLoading className="w-44 text-xl leading-tight" />
            <LineLoading className="w-60 text-sm" />
          </div>
        </li>
      ))}
    </FilmBoard>
  );
}

/** A panel with a title, a line about it and whatever it holds. */
export function CardLoading({ children }: { children: React.ReactNode }) {
  return (
    <Card aria-hidden>
      <CardHeader>
        <LineLoading className="w-40 text-xl leading-tight" />
        <LineLoading className="w-72 text-sm" />
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
