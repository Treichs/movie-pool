"use client";

import { useSyncExternalStore } from "react";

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
  return seconds > 0 ? `${formatTimeLeft(seconds)} left` : "Closing now";
}
