import Link from "next/link";

import { cn } from "@/lib/utils";

/** A player's name, wherever it shows, opens their page. */
export function PlayerLink({ id, name, you }: { id: string; name: string; you: boolean }) {
  return (
    <span className={cn(you && "text-you")}>
      <Link
        href={`/players/${id}`}
        className="-my-2 inline-block py-2 underline decoration-current/40 underline-offset-4 hover:decoration-current"
      >
        {name}
      </Link>
      {you && " (you)"}
    </span>
  );
}
