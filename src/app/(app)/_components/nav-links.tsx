"use client";

import {
  CalendarDaysIcon,
  ChartNoAxesColumnIcon,
  ClipboardListIcon,
  TrophyIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/", label: "This week", icon: CalendarDaysIcon },
  { href: "/standings", label: "Standings", icon: ChartNoAxesColumnIcon },
  { href: "/league", label: "League", icon: TrophyIcon },
  {
    href: "/commissioner",
    label: "Commissioner",
    icon: ClipboardListIcon,
    commissionerOnly: true,
  },
];

/** The one menu: it floats at the bottom of a phone and the top of a wide screen. */
export function NavLinks({ isCommissioner }: { isCommissioner: boolean }) {
  const pathname = usePathname();

  return (
    <>
      {/* Keeps the page from showing through between the bar and the screen edge. */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-28 bg-linear-to-b from-transparent to-background to-45% md:hidden"
      />
      <nav
        aria-label="Main"
        className="fixed inset-x-4 bottom-4 z-40 flex gap-0.5 rounded-full bg-bar p-1.5 md:inset-x-auto md:top-4 md:bottom-auto md:left-1/2 md:-translate-x-1/2"
      >
        {ITEMS.filter((item) => isCommissioner || !item.commissionerOnly).map(
          ({ href, label, icon: Icon }) => {
            const current = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex min-h-12 flex-auto flex-col items-center justify-center gap-0.5 rounded-full px-2 text-xs font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring md:min-h-11 md:flex-none md:flex-row md:gap-2 md:px-4.5 md:text-[0.9375rem]",
                  current
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground/85 hover:bg-foreground/10 hover:text-foreground"
                )}
              >
                <Icon aria-hidden className="size-5 shrink-0 md:size-4.5" />
                <span>{label}</span>
              </Link>
            );
          }
        )}
      </nav>
    </>
  );
}
