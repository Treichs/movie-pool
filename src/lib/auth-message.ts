export const NOT_ON_LIST = "This email isn't on the list. Ask the commissioner.";

/** What to tell the player when Supabase Auth refuses. */
export function authMessage({ code, status }: { code?: string; status?: number }) {
  switch (code) {
    // Auth's answers to an unknown email while sign-ups are off.
    case "otp_disabled":
    case "signup_disabled":
    case "user_not_found":
      return NOT_ON_LIST;
    // Auth uses this one code for wrong, used and expired alike.
    case "otp_expired":
      return "That code is wrong or has expired. Check it, or send a new one.";
    case "email_address_invalid":
      return "Enter a full email address, like name@example.com.";
  }
  if (status === 429) return "Too many tries. Wait a few minutes, then try again.";
  return "Sign-in isn't working right now. Try again in a few minutes.";
}
