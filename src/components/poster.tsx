import { FilmIcon } from "lucide-react";
import Image from "next/image";

/** Decorative: the film's title is always beside it. */
export function Poster({ path }: { path: string | null }) {
  if (!path) {
    return (
      <div className="flex h-18 w-12 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <FilmIcon className="size-5" aria-hidden />
      </div>
    );
  }
  return (
    <Image
      src={`https://image.tmdb.org/t/p/w185${path}`}
      alt=""
      width={48}
      height={72}
      className="h-18 w-12 shrink-0 rounded-md bg-muted object-cover"
    />
  );
}
