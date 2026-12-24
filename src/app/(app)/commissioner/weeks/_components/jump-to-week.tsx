"use client";

import { useEffect } from "react";

/**
 * On arrival, brings a week's row to the top of a long list. It leaves the page
 * alone once it has been scrolled, so coming back to the list keeps its place.
 */
export function JumpToWeek({ rowId }: { rowId: string }) {
  useEffect(() => {
    if (window.scrollY === 0) document.getElementById(rowId)?.scrollIntoView();
  }, [rowId]);
  return null;
}
