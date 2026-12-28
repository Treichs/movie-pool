import { parseBid } from "@/lib/game/bid";

// Bids typed but not saved, by film id. They survive the form disappearing: a
// page that fails to load, or the phone dropping the tab. sessionStorage can
// throw when the browser blocks it; typing then works without surviving that.
export type Draft = Record<string, string>;

const PREFIX = "bids:";

export const draftKey = (playerId: string, weekId: string) =>
  `${PREFIX}${playerId}:${weekId}`;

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

/** Every player's and week's drafts in this tab. */
export function clearDrafts() {
  try {
    Array.from({ length: sessionStorage.length }, (_, index) => sessionStorage.key(index))
      .filter((key) => key?.startsWith(PREFIX))
      .forEach((key) => sessionStorage.removeItem(key!));
  } catch {}
}
