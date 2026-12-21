// Bids typed but not saved, by film id. They survive the form disappearing: a
// page that fails to load, or the phone dropping the tab. sessionStorage can
// throw when the browser blocks it; typing then works without surviving that.
export type Draft = Record<string, string>;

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

export const parseDraft = (stored: string | null): Draft =>
  stored ? JSON.parse(stored) : {};
