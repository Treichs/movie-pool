"use server";

import { redirect } from "next/navigation";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { authMessage } from "@/lib/auth-message";
import { createClient } from "@/lib/supabase/server";

const readEmail = (form: FormData) =>
  String(form.get("email") ?? "").trim().toLowerCase();

/** Emails a link and a code. Returns the address they went to. */
export async function requestCode(form: FormData): Promise<ActionResult<string>> {
  const email = readEmail(form);
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    return fail(authMessage({ code: "email_address_invalid" }), "email");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false },
  });
  return error ? fail(authMessage(error), "email") : ok(email);
}

export async function verifyCode(
  _previous: ActionResult | null,
  form: FormData
): Promise<ActionResult> {
  const token = String(form.get("code") ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(token)) {
    return fail("Enter the 6-digit code from the email.", "code");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({
    email: readEmail(form),
    token,
    type: "email",
  });
  if (error) return fail(authMessage(error), "code");
  redirect("/");
}
