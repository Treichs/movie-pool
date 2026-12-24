"use client";

import { useEffect, useState } from "react";

import { Flip } from "@/components/flip";
import { cn } from "@/lib/utils";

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
 * Turns `text` over once, the first time this device shows it. Its digits stay
 * blank until then, so the page never flashes the answer first.
 */
function useReveal(text: string, revealKey: string, delay: number) {
  const [shown, setShown] = useState(() => text.replace(/\d/g, BLANK));
  const [landed, setLanded] = useState(false);

  useEffect(() => {
    const still =
      !firstSight(revealKey) || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const last = text.length - 1;
    let turn = 0;
    let ticker: ReturnType<typeof setInterval> | undefined;
    const land = () => {
      clearInterval(ticker);
      watched.set(revealKey, true);
      setShown(text);
      setLanded(true);
    };
    const starter = setTimeout(
      () => {
        if (still) return land();
        ticker = setInterval(() => {
          turn += 1;
          if (turn >= TURNS) return land();
          // Digits settle from the left, like a board catching up.
          setShown(
            text.replace(/\d/g, (digit, at: number) =>
              turn >= TURNS - 2 * (last - at) ? digit : String((turn * 3 + at) % 10)
            )
          );
        }, TURN_MS);
      },
      still ? 0 : delay
    );
    return () => {
      clearTimeout(starter);
      clearInterval(ticker);
    };
  }, [text, revealKey, delay]);

  return { shown, landed };
}

/** One winning amount and who bid it. The names wait for the tiles to land. */
export function RevealTier({
  text,
  revealKey,
  delay,
  mine,
  tileClassName,
  className,
  children,
}: {
  text: string;
  /** Names the reveal this amount belongs to; one show per key per device. */
  revealKey: string;
  delay: number;
  /** The signed-in player bid this amount. */
  mine: boolean;
  tileClassName?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const { shown, landed } = useReveal(text, revealKey, delay);
  return (
    <li className={className}>
      <Flip
        text={text}
        shown={shown}
        className={cn(tileClassName, mine && landed && "text-you")}
      />
      <div className={cn("min-w-0", !landed && "invisible")}>{children}</div>
    </li>
  );
}

/** Whatever follows a film's last amount, held back until it has landed. */
export function RevealAfter({
  revealKey,
  delay,
  children,
}: {
  revealKey: string;
  delay: number;
  children: React.ReactNode;
}) {
  const { landed } = useReveal("", revealKey, delay + TURNS * TURN_MS);
  return <div className={cn(!landed && "invisible")}>{children}</div>;
}
