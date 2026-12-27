import {
  BanknoteIcon,
  CalendarRangeIcon,
  ChevronRightIcon,
  ClapperboardIcon,
  TicketIcon,
  UsersIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Card } from "@/components/ui/card";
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

  // `state` is what is true today; it reads first and brighter than the rest.
  const sections = [
    {
      href: "/commissioner/season",
      icon: CalendarRangeIcon,
      title: "Season setup",
      state: season.data ? `${season.data.name} is running.` : "No season is running.",
      description: season.data ? "" : "Start the next one here.",
    },
    {
      href: "/commissioner/weeks",
      icon: ClapperboardIcon,
      title: "Films and weeks",
      description: "Add films from TMDB, remove one, or move a week's bidding times.",
    },
    {
      href: "/commissioner/scores",
      icon: TicketIcon,
      title: "Scores",
      description: "Enter each closed week's grosses and Tomatometers, and end the season.",
    },
    {
      href: "/commissioner/dues",
      icon: BanknoteIcon,
      title: "Dues and payouts",
      description: "Tick who has paid the buy-in, and see what each player is owed.",
    },
    {
      href: "/commissioner/players",
      icon: UsersIcon,
      title: "Players",
      state: `${players.count} on the list.`,
      description: "Add, rename, or hand over the role.",
    },
  ];

  return (
    <>
      <h1 className="page-title">Commissioner</h1>
      {/* The season leads on a wide screen; the four jobs sit in pairs under it. */}
      <ul className="grid gap-3 md:grid-cols-2 md:gap-4">
        {sections.map(({ href, icon: Icon, title, state, description }) => (
          <li key={href} className="md:first:col-span-2">
            <Card className="relative h-full flex-row items-center gap-4 px-4 transition-colors hover:bg-muted has-focus-visible:ring-3 has-focus-visible:ring-ring">
              <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-secondary">
                <Icon aria-hidden className="size-5" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1 wrap-anywhere">
                <h2 className="text-xl leading-tight font-bold tracking-tight">
                  {/* The link covers the whole panel, so all of it can be tapped. */}
                  <Link href={href} className="outline-none after:absolute after:inset-0">
                    {title}
                  </Link>
                </h2>
                <p className="text-sm text-muted-foreground">
                  {state && <span className="text-foreground">{state}</span>}
                  {state && description && " "}
                  {description}
                </p>
              </div>
              <ChevronRightIcon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
            </Card>
          </li>
        ))}
      </ul>
    </>
  );
}
