import type { Problems } from "@/lib/action-result";
import { PASSWORD_TOO_SHORT } from "@/lib/auth-message";

export function passwordProblems(form: FormData): Problems {
  const password = String(form.get("password") ?? "");
  if (password.length < 8) return { password: PASSWORD_TOO_SHORT };
  // Auth hashes with bcrypt, which takes at most 72 bytes.
  if (new TextEncoder().encode(password).length > 72) {
    return { password: "Use a shorter password, up to 72 characters." };
  }
  return {};
}
