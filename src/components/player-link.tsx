import Link from "next/link";

/** A player's name, wherever it shows, opens their page. */
export function PlayerLink({ id, name, you }: { id: string; name: string; you: boolean }) {
  return (
    <>
      <Link
        href={`/players/${id}`}
        className="-my-2 inline-block py-2 underline decoration-muted-foreground/50 underline-offset-4 hover:decoration-foreground"
      >
        {name}
      </Link>
      {you && " (you)"}
    </>
  );
}
