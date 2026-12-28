"use client";

import { useEffect } from "react";

import { forgetGone } from "./bid-draft";

/**
 * Forgets a number typed for a film that has left the week, so it can't come back
 * with the film. A form does this for itself while it is on the page, but it leaves
 * along with its last film.
 */
export function ForgetGone({
  weekId,
  filmIds,
  readAt,
}: {
  weekId: string;
  filmIds: string[];
  readAt: number;
}) {
  useEffect(() => forgetGone(weekId, filmIds, readAt), [weekId, filmIds, readAt]);
  return null;
}
