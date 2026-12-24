"use client";

import { CalendarDaysIcon, ChartNoAxesColumnIcon, TrophyIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/", label: "This week", icon: CalendarDaysIcon },
  { href: "/standings", label: "Standings", icon: ChartNoAxesColumnIcon },
  { href: "/league", label: "League", icon: TrophyIcon },
];

/** The one menu: it floats at the bottom of a phone and the top of a wide screen. */
export function NavLinks() {
  const pathname = usePathname();

  return (
    <>
      {/* Keeps the page from showing through between the bar and the screen edge. */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-24 bg-linear-to-b from-transparent to-background to-45% md:hidden"
      />
      <nav
        aria-label="Main"
        className="fixed inset-x-4 bottom-2 z-40 flex gap-0.5 rounded-full bg-bar p-1 md:inset-x-auto md:top-3 md:bottom-auto md:left-1/2 md:-translate-x-1/2 md:p-1.5"
      >
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const current = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={current ? "page" : undefined}
              className={cn(
                "flex min-h-11 flex-auto items-center justify-center gap-1 rounded-full px-1 text-[0.8125rem] font-semibold whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring md:flex-none md:gap-2 md:px-3.5 md:text-[0.9375rem] lg:px-4.5",
                current
                  ? "bg-primary text-primary-foreground"
                  : "text-foreground/85 hover:bg-foreground/10 hover:text-foreground"
              )}
            >
              <Icon aria-hidden className="size-4 shrink-0 md:size-4.5" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
