"use client";

import { useEffect, useState } from "react";

import { Flip } from "@/components/flip";

const TURNS = 9;
const TURN_MS = 90;
const BLANK = "\u00a0";

// Whether each reveal had been watched when this page loaded.
const watched = new Map<string, boolean>();

function firstSight(key: string) {
  if (!watched.has(key)) {
    let seen = true;
    try {
      seen = localStorage.getItem(key) !== null;
      localStorage.setItem(key, "1");
    } catch {
      // No storage: skip the show rather than repeat it on every visit.
    }
    watched.set(key, seen);
  }
  return !watched.get(key);
}

/**
 * An amount that turns over once, the first time this device shows it. Digits
 * stay blank until then, so the page never flashes the answer first.
 */
export function FlipReveal({
  text,
  revealKey,
  delay,
  className,
}: {
  text: string;
  /** Names the reveal this amount belongs to; one show per key per device. */
  revealKey: string;
  delay: number;
  className?: string;
}) {
  const [shown, setShown] = useState(() => text.replace(/\d/g, BLANK));

  useEffect(() => {
    const still =
      !firstSight(revealKey) || matchMedia("(prefers-reduced-motion: reduce)").matches;
    let turn = 0;
    let ticker: ReturnType<typeof setInterval> | undefined;
    const starter = setTimeout(
      () => {
        if (still) return setShown(text);
        ticker = setInterval(() => {
          turn += 1;
          if (turn >= TURNS) {
            clearInterval(ticker);
            watched.set(revealKey, true);
            return setShown(text);
          }
          setShown(text.replace(/\d/g, (_, at: number) => String((turn * 3 + at) % 10)));
        }, TURN_MS);
      },
      still ? 0 : delay
    );
    return () => {
      clearTimeout(starter);
      clearInterval(ticker);
    };
  }, [text, revealKey, delay]);

  return <Flip text={text} shown={shown} className={className} />;
}
