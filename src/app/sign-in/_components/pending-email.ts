// Remembers that a code was sent, so the code step survives the phone dropping
// the tab while the player reads their mail. sessionStorage can throw when the
// browser blocks it; sign-in then works without surviving a reload.
const KEY = "sign-in-pending";
// The code's lifetime: "Email OTP expiration" in Supabase, one hour.
const LIFETIME_MS = 60 * 60 * 1000;

export function savePendingEmail(email: string) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ email, sentAt: Date.now() }));
  } catch {}
}

export function clearPendingEmail() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}

export function readPendingEmail(): string | null {
  try {
    const { email, sentAt } = JSON.parse(sessionStorage.getItem(KEY) ?? "{}");
    return typeof email === "string" && Date.now() - sentAt < LIFETIME_MS ? email : null;
  } catch {
    return null;
  }
}
