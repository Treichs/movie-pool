"use server";

import { redirect } from "next/navigation";

import { type ActionResult, fail } from "@/lib/action-result";
import { authMessage } from "@/lib/auth-message";
import { createClient } from "@/lib/supabase/server";

export async function confirmLink(tokenHash: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: "email",
  });
  if (error?.code === "otp_expired") redirect("/sign-in?error=link");
  // Anything else leaves the link good, so they can press the button again.
  if (error) return fail(authMessage(error));
  redirect("/");
}
