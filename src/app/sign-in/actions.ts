"use server";

import { redirect } from "next/navigation";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { authFailure, CHECK_ADDRESS } from "@/lib/auth-message";
import { createClient } from "@/lib/supabase/server";
import { weekQuery } from "@/lib/week-query";

const readEmail = (form: FormData) =>
  String(form.get("email") ?? "").trim().toLowerCase();

const looksLikeEmail = (email: string) => /^\S+@\S+\.\S+$/.test(email);

export async function signInWithPassword(form: FormData): Promise<ActionResult<never>> {
  const email = readEmail(form);
  if (!looksLikeEmail(email)) return fail(CHECK_ADDRESS, "email");
  // Never trimmed: a space can be part of a password.
  const password = String(form.get("password") ?? "");
  if (!password) return fail("Enter your password, or use an emailed code.", "password");

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return authFailure(error, "password");
  redirect(`/${weekQuery(form.get("week"))}`);
}

/** Emails a link and a code. Returns the address they went to. */
export async function requestCode(form: FormData): Promise<ActionResult<string>> {
  const email = readEmail(form);
  if (!looksLikeEmail(email)) {
    return fail(CHECK_ADDRESS, "email");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false },
  });
  return error ? authFailure(error, "email") : ok(email);
}

export async function verifyCode(form: FormData): Promise<ActionResult> {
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
  return error ? authFailure(error, "code") : ok(undefined);
}
