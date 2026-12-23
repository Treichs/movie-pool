"use client";

import { unstable_rethrow } from "next/navigation";
import { startTransition, useEffect } from "react";

import { refreshPage } from "../actions";

const EVERY = 60_000;
const RETRY = 5_000;

/**
 * Keeps an open page in step with the clock: re-reads it when `at` passes, and
 * once a minute in case the commissioner changed something. Only while visible.
 */
export function AutoRefresh({ at }: { at: string | null }) {
  useEffect(() => {
    const moment = at ? Date.parse(at) : Infinity;
    let last = Date.now();
    let running = false;

    const timer = setInterval(() => {
      if (running || document.hidden) return;
      const now = Date.now();
      // Past the moment the page should have changed. If this device's clock is
      // fast the server disagrees, so ask again shortly.
      const wait = now < moment ? EVERY : last < moment ? 0 : RETRY;
      if (now - last < wait) return;

      last = now;
      running = true;
      startTransition(async () => {
        try {
          await refreshPage();
        } catch (error) {
          unstable_rethrow(error);
          // No connection. The next turn tries again.
        } finally {
          running = false;
        }
      });
    }, 1_000);
    return () => clearInterval(timer);
  }, [at]);

  return null;
}
