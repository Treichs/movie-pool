import { TextLink } from "@/components/text-link";
import { cn } from "@/lib/utils";

/** A player's name, wherever it shows, opens their page. */
export function PlayerLink({
  id,
  name,
  you,
  inline,
}: {
  id: string;
  name: string;
  you: boolean;
  /** The name is inside a sentence or a list on one line. */
  inline?: boolean;
}) {
  return (
    <span className={cn(you && "text-you")}>
      <TextLink href={`/players/${id}`} inline={inline}>
        {name}
      </TextLink>
      {you && " (you)"}
    </span>
  );
}
