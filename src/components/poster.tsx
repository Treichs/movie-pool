import { FilmIcon } from "lucide-react";
import Image from "next/image";

import { cn } from "@/lib/utils";

// TMDB's own widths. Each is about twice the widest the poster is drawn.
const SIZES = {
  sm: { file: "w185", width: 48, box: "w-12 rounded-md" },
  row: { file: "w342", width: 148, box: "w-32 rounded-xl md:w-37" },
  card: { file: "w500", width: 260, box: "w-32 rounded-xl md:w-full" },
};

/** Decorative: the film's title is always beside it. */
export function Poster({
  path,
  size = "sm",
}: {
  path: string | null;
  size?: keyof typeof SIZES;
}) {
  const { file, width, box } = SIZES[size];
  const shape = cn("aspect-2/3 shrink-0 bg-muted", box);

  if (!path) {
    return (
      <div className={cn("flex items-center justify-center text-muted-foreground", shape)}>
        <FilmIcon className={size === "sm" ? "size-5" : "size-8"} aria-hidden />
      </div>
    );
  }
  return (
    <Image
      src={`https://image.tmdb.org/t/p/${file}${path}`}
      alt=""
      width={width}
      height={width * 1.5}
      className={cn("object-cover", shape)}
    />
  );
}
