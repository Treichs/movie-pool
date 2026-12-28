"use client";

import { type RefObject, useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";

/**
 * For a form that can go while its save is running. `sayIfGone` takes a failure,
 * in words that make sense without the form, and says it only if the form goes
 * before showing it. Call `shown` in an effect on the save's result.
 */
export function useSayIfGone(form: RefObject<HTMLFormElement | null>) {
  // The failure the form has not shown yet. React holds back a week tapped during
  // a save until the save has its result, so the form can leave in the same step
  // that would have shown it.
  const unseen = useRef<string | null>(null);
  useEffect(
    () => () => {
      if (unseen.current) toast.error(unseen.current);
    },
    []
  );

  return {
    sayIfGone(message: string) {
      if (form.current) unseen.current = message;
      else toast.error(message);
    },
    shown: useCallback(() => {
      unseen.current = null;
    }, []),
  };
}
