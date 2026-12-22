import "server-only";

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.moviepool.app";

const FROM = process.env.EMAIL_FROM ?? "The Movie Pool <pool@moviepool.app>";

export type SendResult = { ok: boolean; error?: string };

// Callers get a result, never an exception: a bounced email must not fail the
// action that triggered it, and a sweep logs the failure and retries.
//
// Pass an idempotencyKey wherever the same email could be requested twice
// (Resend returns the first response for a repeated key, for 24 hours). Omit it
// where a second request genuinely is a second email.
export async function sendEmail(
  to: string,
  subject: string,
  html: string,
  idempotencyKey?: string
): Promise<SendResult> {
  if (!process.env.RESEND_KEY) {
    return { ok: false, error: "RESEND_KEY is not set" };
  }

  // Resend's documented ceiling is 256 characters; a longer key is rejected.
  if (idempotencyKey && idempotencyKey.length > 256) {
    return { ok: false, error: "Idempotency key exceeds 256 characters" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_KEY}`,
        "Content-Type": "application/json",
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      },
      body: JSON.stringify({ from: FROM, to: [to], subject, html }),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return { ok: true };
    return { ok: false, error: `${res.status} ${await res.text()}` };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.name : "Network error" };
  }
}
