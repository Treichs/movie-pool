import { type ActionResult, fail } from "@/lib/action-result";

type AuthFailure = { code?: string; status?: number };

export const NOT_ON_LIST = "This email isn't on the list. Ask the commissioner.";
export const CHECK_ADDRESS =
  "Check the address. It should look like name@example.com.";
export const PASSWORD_TOO_SHORT = "Use at least 8 characters.";
const UNEXPECTED = "Sign-in isn't working right now. Try again in a few minutes.";

/** What to tell the player when Supabase Auth refuses. */
export function authMessage({ code, status }: AuthFailure) {
  switch (code) {
    // Auth's answers to an unknown email while sign-ups are off.
    case "otp_disabled":
    case "signup_disabled":
    case "user_not_found":
      return NOT_ON_LIST;
    // Auth uses this one code for wrong, used and expired alike.
    case "otp_expired":
      return "That code is wrong or has expired. Check it, or send a new one.";
    // Auth gives the same answer for an unknown email and a wrong password.
    case "invalid_credentials":
      return "That email or password is wrong. You can use an emailed code instead.";
    case "weak_password":
      return PASSWORD_TOO_SHORT;
    case "same_password":
      return "That is already your password.";
    case "email_address_invalid":
    case "validation_failed":
      return CHECK_ADDRESS;
    // Auth sends each person one email a minute.
    case "over_email_send_rate_limit":
      return "Wait about a minute before asking for another email.";
  }
  if (status === 429) return "Too many tries. Wait a few minutes, then try again.";
  return UNEXPECTED;
}

/** A refused server action. Logs what we didn't expect, never who it was. */
export function authFailure(error: AuthFailure, field?: string): ActionResult<never> {
  const message = authMessage(error);
  if (message === UNEXPECTED) {
    console.error("Supabase Auth error", { code: error.code, status: error.status });
  }
  return fail(message, field);
}

/** Auth didn't answer properly, as opposed to answering "not signed in" (a 4xx). */
export const authUnavailable = ({ status }: AuthFailure) =>
  !status || status === 429 || status >= 500;
