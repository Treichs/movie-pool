"use server";

import { isAuthSessionMissingError } from "@supabase/supabase-js";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { authFailure, PASSWORD_TOO_SHORT } from "@/lib/auth-message";
import { serverAction } from "@/lib/server-action";
import { requirePlayer } from "@/lib/session";

/** Sets or replaces the caller's own password. */
export const savePassword = serverAction(async (form: FormData): Promise<ActionResult> => {
  const { supabase } = await requirePlayer();
  const password = String(form.get("password") ?? "");
  if (password.length < 8) return fail(PASSWORD_TOO_SHORT, "password");
  // Auth hashes with bcrypt, which takes at most 72 bytes.
  if (new TextEncoder().encode(password).length > 72) {
    return fail("Use a shorter password, up to 72 characters.", "password");
  }

  const { error } = await supabase.auth.updateUser({ password });
  // Ended elsewhere, while this device's token still had time left on it.
  if (isAuthSessionMissingError(error)) {
    return fail("You were signed out. Sign in again, then set your password.", "password");
  }
  return error ? authFailure(error, "password") : ok(undefined, "Password saved");
});
