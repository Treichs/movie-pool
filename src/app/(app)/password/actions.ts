"use server";

import { isAuthSessionMissingError } from "@supabase/supabase-js";

import { passwordProblems } from "./_components/password-check";
import { type ActionResult, fail, ok, settle } from "@/lib/action-result";
import { authFailure } from "@/lib/auth-message";
import { serverAction } from "@/lib/server-action";
import { requirePlayer } from "@/lib/session";

/** Sets or replaces the caller's own password. */
export const savePassword = serverAction(async (form: FormData): Promise<ActionResult> => {
  const { supabase } = await requirePlayer();
  const password = settle({
    problems: passwordProblems(form),
    data: String(form.get("password") ?? ""),
  });
  if (!password.ok) return password;

  const { error } = await supabase.auth.updateUser({ password: password.data });
  // Ended elsewhere, while this device's token still had time left on it.
  if (isAuthSessionMissingError(error)) {
    return fail("You were signed out. Sign in again, then set your password.", "password");
  }
  return error ? authFailure(error, "password") : ok(undefined, "Password saved");
});
