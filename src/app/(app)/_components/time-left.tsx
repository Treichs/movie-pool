"use client";

import { useSyncExternalStore } from "react";

import { Flip } from "@/components/flip";
import { formatTimeLeft } from "@/lib/format";

const everySecond = (tick: () => void) => {
  const timer = setInterval(tick, 1_000);
  return () => clearInterval(timer);
};
const nowInSeconds = () => Math.floor(Date.now() / 1_000);

/** Blank until hydrated: the server's clock reading would not match the browser's. */
export function TimeLeft({ until }: { until: string }) {
  const now = useSyncExternalStore(everySecond, nowInSeconds, () => null);
  if (now === null) return <>&nbsp;</>;
  const seconds = Math.floor(Date.parse(until) / 1_000) - now;
  if (seconds <= 0) return "Closing now";

  const left = `${formatTimeLeft(seconds)} left`;
  return (
    <span role="img" aria-label={left} className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {left.split(" ").map((word, index) =>
        /^\d+$/.test(word) ? (
          <Flip key={index} text={word} className="text-[2.875rem] md:text-[3.25rem]" />
        ) : (
          <span key={index} aria-hidden className="mr-1.5 text-base font-semibold">
            {word}
          </span>
        )
      )}
    </span>
  );
}
