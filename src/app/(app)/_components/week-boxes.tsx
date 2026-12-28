"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { useLayoutEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { WeekBox } from "@/lib/game/week-row";
import { cn } from "@/lib/utils";

/** The page keeps showing the old week until the new one arrives, so its box says so. */
function OnItsWay() {
  const { pending } = useLinkStatus();
  return pending && <Spinner />;
}

/** Every week of the season, as a row that scrolls inside itself. */
export function WeekBoxes({
  boxes,
  selectedId,
}: {
  boxes: WeekBox[];
  selectedId: string;
}) {
  const nav = useRef<HTMLElement>(null);
  const row = useRef<HTMLUListElement>(null);
  const [overflows, setOverflows] = useState(false);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(true);

  function measure() {
    const list = row.current!;
    const first = list.firstElementChild as HTMLElement;
    const last = list.lastElementChild as HTMLElement;
    // Against the nav, not the list: the buttons make the list narrower.
    const width = last.offsetLeft + last.offsetWidth - first.offsetLeft;
    setOverflows(width > nav.current!.clientWidth);
    setAtStart(list.scrollLeft <= 1);
    setAtEnd(list.scrollLeft + list.clientWidth >= list.scrollWidth - 1);
  }

  useLayoutEffect(() => {
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(nav.current!);
    observer.observe(row.current!);
    return () => observer.disconnect();
  }, []);

  const shown = useRef(selectedId);
  useLayoutEffect(() => {
    const list = row.current!;
    const box = list.querySelector<HTMLElement>("[aria-current]")!;
    // Not scrollIntoView(), which can scroll the page as well.
    list.scrollTo({
      left: box.offsetLeft - (list.clientWidth - box.offsetWidth) / 2,
      behavior: shown.current === selectedId ? "instant" : "auto",
    });
    shown.current = selectedId;
  }, [selectedId, overflows]);

  const scrollButton = (label: string, Icon: typeof ChevronLeftIcon, by: 1 | -1) =>
    overflows && (
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={label}
        disabled={by < 0 ? atStart : atEnd}
        focusableWhenDisabled
        onClick={() => {
          const list = row.current!;
          list.scrollBy({ left: by * list.clientWidth * 0.8 });
        }}
        className="hidden w-12 px-0! aria-disabled:opacity-50 md:inline-flex"
      >
        <Icon className="size-5" />
      </Button>
    );

  return (
    <nav ref={nav} aria-label="Weeks" className="flex items-center gap-2">
      {scrollButton("Earlier weeks", ChevronLeftIcon, -1)}
      <ul
        ref={row}
        onScroll={measure}
        // The browser leaves a box that is only partly in view where it is.
        onFocus={({ target }) => {
          if (target.matches(":focus-visible")) {
            target.scrollIntoView({ block: "nearest", inline: "nearest" });
          }
        }}
        // The padding leaves room for the focus ring, which the scrolling edge would cut off.
        className="no-scrollbar relative -mx-4 -my-1 flex min-w-0 flex-1 scroll-px-4 gap-2 overflow-x-auto px-4 py-1 motion-safe:scroll-smooth md:-mx-1 md:scroll-px-1 md:px-1"
      >
        {boxes.map(({ id, number, day, note }) => {
          const selected = id === selectedId;
          return (
            <li key={id} className="shrink-0">
              <Link
                href={`/?week=${id}`}
                prefetch={false}
                aria-current={selected ? "page" : undefined}
                className={cn(
                  "flex h-full min-h-21 w-26 flex-col justify-center rounded-xl border border-foreground/10 px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
                  selected
                    ? "bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground hover:bg-muted"
                )}
              >
                <span
                  className={cn(
                    "text-base leading-tight font-semibold",
                    !selected && "text-foreground"
                  )}
                >
                  Week {number}
                </span>
                <span className="flex items-center justify-between">
                  {day}
                  <OnItsWay />
                </span>
                <span className="tabular-nums">{note}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      {scrollButton("Later weeks", ChevronRightIcon, 1)}
    </nav>
  );
}
