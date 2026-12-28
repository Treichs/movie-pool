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

/** A button leaves at its end of the row, so the box there takes its keyboard focus. */
function handOver(button: Element | null, item: Element | null) {
  if (button?.matches(":focus")) {
    item?.querySelector("a")?.focus({ preventScroll: true });
  }
}

/** Every week of the season, as a row that scrolls inside itself. */
export function WeekBoxes({
  boxes,
  selectedId,
}: {
  boxes: WeekBox[];
  selectedId: string;
}) {
  const row = useRef<HTMLUListElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(true);

  const fits = atStart && atEnd;

  function measure() {
    const list = row.current!;
    const start = list.scrollLeft <= 1;
    const end = list.scrollLeft + list.clientWidth >= list.scrollWidth - 1;
    if (start) handOver(list.previousElementSibling, list.firstElementChild);
    if (end) handOver(list.nextElementSibling, list.lastElementChild);
    setAtStart(start);
    setAtEnd(end);
  }

  useLayoutEffect(() => {
    measure();
    const observer = new ResizeObserver(measure);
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
  }, [selectedId, fits]);

  const scrollButton = (label: string, Icon: typeof ChevronLeftIcon, by: 1 | -1) => (
    <Button
      type="button"
      variant="secondary"
      size="icon"
      aria-label={label}
      onClick={() => {
        const list = row.current!;
        list.scrollBy({ left: by * list.clientWidth * 0.8 });
      }}
      className={cn(
        "absolute inset-y-0 z-10 my-auto hidden w-12 border-input px-0! md:inline-flex",
        by < 0 ? "left-0 xl:-left-14" : "right-0 xl:-right-14"
      )}
    >
      <Icon className="size-5" />
    </Button>
  );

  return (
    <nav aria-label="Weeks" className="relative">
      {!atStart && scrollButton("Earlier weeks", ChevronLeftIcon, -1)}
      <ul
        ref={row}
        onScroll={measure}
        // The browser leaves a box that is only partly in view where it is.
        onFocus={({ target }) => {
          if (target.matches(":focus-visible")) {
            target.scrollIntoView({ block: "nearest", inline: "nearest" });
          }
        }}
        // The padding leaves room for the focus ring, which the scrolling edge would cut
        // off. The scroll padding keeps a focused box clear of the buttons.
        className="no-scrollbar relative -mx-4 -my-1 flex scroll-px-4 gap-2 overflow-x-auto px-4 py-1 motion-safe:scroll-smooth md:-mx-1 md:scroll-px-15 md:px-1"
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
      {!atEnd && scrollButton("Later weeks", ChevronRightIcon, 1)}
    </nav>
  );
}
