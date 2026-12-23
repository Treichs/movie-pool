import type { Metadata } from "next";
import Link from "next/link";

import { Card, CardContent } from "@/components/ui/card";
import { requireCommissioner } from "@/lib/session";

export const metadata: Metadata = { title: "Commissioner | The Movie Pool" };

export default async function CommissionerPage() {
  const { supabase } = await requireCommissioner();
  const [season, players] = await Promise.all([
    supabase.from("seasons").select("name").is("ended_at", null).maybeSingle(),
    supabase.from("players").select("id", { count: "exact", head: true }),
  ]);
  if (season.error) throw season.error;
  if (players.error) throw players.error;

  const sections = [
    {
      href: "/commissioner/season",
      title: "Season setup",
      description: season.data
        ? `${season.data.name} is running.`
        : "No season is running. Start the next one here.",
    },
    {
      href: "/commissioner/weeks",
      title: "Films and weeks",
      description: "Add films from TMDB, remove one, or move a week's bidding times.",
    },
    {
      href: "/commissioner/scores",
      title: "Scores",
      description: "Enter each closed week's grosses and Tomatometers, and end the season.",
    },
    {
      href: "/commissioner/dues",
      title: "Dues and payouts",
      description: "Tick who has paid the buy-in, and see what each player is owed.",
    },
    {
      href: "/commissioner/players",
      title: "Players",
      description: `${players.count} on the list. Add, rename, or hand over the role.`,
    },
  ];

  return (
    <>
      <h1 className="text-2xl font-semibold">Commissioner</h1>
      <Card>
        <CardContent>
          <ul className="-my-3 divide-y">
            {sections.map(({ href, title, description }) => (
              <li key={href} className="flex flex-col gap-1 py-3 wrap-anywhere">
                <h2 className="font-medium">
                  <Link
                    href={href}
                    className="-my-2 inline-block py-2 underline decoration-muted-foreground/50 underline-offset-4 hover:decoration-foreground"
                  >
                    {title}
                  </Link>
                </h2>
                <p className="text-muted-foreground">{description}</p>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </>
  );
}
