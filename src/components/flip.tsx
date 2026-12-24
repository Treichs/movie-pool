import { cn } from "@/lib/utils";

/**
 * Text on a split-flap board, one tile a character. Screen readers get the
 * whole text, never the tiles.
 */
export function Flip({
  text,
  shown = text,
  className,
}: {
  text: string;
  /** What the tiles show while they turn towards `text`. */
  shown?: string;
  className?: string;
}) {
  return (
    <span role="img" aria-label={text} className={cn("flip", className)}>
      {[...shown].map((character, index) => (
        // Keyed by character: a new one is a new tile, and plays its turn.
        <span key={`${index}${character}`} aria-hidden data-turn>
          {character}
        </span>
      ))}
    </span>
  );
}
