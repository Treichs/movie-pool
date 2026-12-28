"use client";

import { startTransition, useEffect, useMemo, useState, useSyncExternalStore } from "react";

import {
  type Draft,
  isOutdated,
  parseDraft,
  readDraft,
  saveDraft,
  typedFor,
  unsent,
} from "./bid-draft";

const neverChanges = () => () => {};

/**
 * What is typed but not saved in one form, kept in this tab under `key`. Give the
 * form that same key in React, or one week's typing is saved under another's.
 * `filmIds` are the films on the form: what was typed for one that leaves is dropped.
 * `readAt` is when they were read, which only matters while a film can still join them.
 */
export function useDraft(key: string, filmIds: string[], readAt = Infinity) {
  // Null while hydrating, so the first render matches the server's.
  const stored = useSyncExternalStore(neverChanges, () => readDraft(key), () => null);
  const restored = useMemo(() => parseDraft(stored), [stored]);
  // Only what has been typed, so a refresh never overwrites it. Null until
  // something is typed here; until then a draft from before the page reloaded counts.
  const [edits, setEdits] = useState<Draft | null>(null);
  useEffect(() => {
    if (edits) saveDraft(key, edits);
  }, [key, edits]);

  const draft = edits ?? restored;
  const kept = typedFor(draft, filmIds);
  // Dropped rather than left out, so it can't come back with its film.
  if (Object.keys(kept).length < Object.keys(draft).length && !isOutdated(readAt)) {
    setEdits(kept);
  }

  return {
    draft,
    edit(field: string, value: string) {
      setEdits((now) => ({ ...(now ?? restored), [field]: value }));
    },
    /**
     * Call it in the action once a save has gone through, with what was sent for
     * each field. Saved values come from the server from then on. Anything typed
     * while the save was running stays.
     */
    settle(sent: (field: string) => unknown) {
      startTransition(() => setEdits((now) => unsent(now ?? restored, sent)));
      // Also at once, in case the page that comes back fails to load.
      saveDraft(key, unsent(parseDraft(readDraft(key)), sent));
    },
  };
}
