import { parseBid } from "@/lib/game/bid";

// Numbers typed but not saved: bids by film id, and the commissioner's scores by
// field name. They survive the form disappearing: a page that fails to load, or
// the phone dropping the tab. sessionStorage can throw when the browser blocks
// it; typing then works without surviving that.
export type Draft = Record<string, string>;

const BIDS = "bids:";
const SCORES = "scores:";

export const draftKey = (playerId: string, weekId: string) => `${BIDS}${playerId}:${weekId}`;

export const scoreDraftKey = (playerId: string, weekId: string) =>
  `${SCORES}${playerId}:${weekId}`;

export function saveDraft(key: string, draft: Draft) {
  try {
    if (Object.keys(draft).length) sessionStorage.setItem(key, JSON.stringify(draft));
    else sessionStorage.removeItem(key);
  } catch {}
}

/** The stored text, not the parsed draft: React needs an unchanged value to be equal. */
export function readDraft(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Anything that is not a draft reads as an empty one, so it can't break the form. */
export function parseDraft(stored: string | null): Draft {
  try {
    const draft: unknown = JSON.parse(stored ?? "");
    if (typeof draft !== "object" || draft === null || Array.isArray(draft)) return {};
    return Object.fromEntries(
      Object.entries(draft).filter(([, value]) => typeof value === "string")
    );
  } catch {
    return {};
  }
}

/** What is left of a draft after a save: anything typed while the save was running. */
export const unsent = (draft: Draft, sent: (field: string) => unknown): Draft =>
  Object.fromEntries(Object.entries(draft).filter(([field, value]) => value !== sent(field)));

const isFor = (field: string, filmIds: string[]) => filmIds.some((id) => field.endsWith(id));

/** What was typed for these films. A field is a film's id, or ends in it. */
export const typedFor = (draft: Draft, filmIds: string[]): Draft =>
  Object.fromEntries(Object.entries(draft).filter(([field]) => isFor(field, filmIds)));

/** Whether a bid typed on one of these films differs from the saved one. */
export const unsavedBids = (
  draft: Draft,
  saved: Record<string, number>,
  filmIds: string[]
) =>
  filmIds.some((id) => {
    if (!(id in draft)) return false;
    const bid = parseBid(draft[id]);
    return !bid.ok || bid.amount !== (saved[id] ?? null);
  });

/** The key of every player's and week's drafts in this tab. */
const draftKeys = () =>
  Array.from({ length: sessionStorage.length }, (_, index) => sessionStorage.key(index)!).filter(
    (key) => key.startsWith(BIDS) || key.startsWith(SCORES)
  );

export function clearDrafts() {
  try {
    draftKeys().forEach((key) => sessionStorage.removeItem(key));
  } catch {}
}

/** When the newest page shown in this tab was read. */
let newest = 0;

/** Whether a page is from before that one. The Back button can show such a page. */
export const isOutdated = (readAt: number) => readAt < newest;

/**
 * Drops what was typed for a film on a week it has left, given a week and the films
 * on it. A film is on one week at a time, so one listed here has left every other.
 * An outdated page is ignored: it can be from before a film moved.
 */
export function forgetGone(weekId: string, filmIds: string[], readAt: number) {
  if (isOutdated(readAt)) return;
  newest = readAt;
  try {
    for (const key of draftKeys()) {
      const thisWeek = key.endsWith(weekId);
      const kept = Object.entries(parseDraft(readDraft(key))).filter(
        ([field]) => isFor(field, filmIds) === thisWeek
      );
      saveDraft(key, Object.fromEntries(kept));
    }
  } catch {}
}
