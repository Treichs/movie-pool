"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { buttonVariants } from "@/components/ui/button";

const ITEMS: { href: string; label: string; commissionerOnly?: boolean }[] = [
  { href: "/", label: "This week" },
  { href: "/standings", label: "Standings" },
];

export function NavLinks({ isCommissioner }: { isCommissioner: boolean }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="-mx-2.5 flex sm:mx-0">
      {ITEMS.filter((item) => isCommissioner || !item.commissionerOnly).map(
        ({ href, label }) => {
          const current = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={current ? "page" : undefined}
              className={buttonVariants({
                variant: current ? "secondary" : "ghost",
                size: "lg",
              })}
            >
              {label}
            </Link>
          );
        }
      )}
    </nav>
  );
}
