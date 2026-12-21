import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { expect, test } from "vitest";

import { authMessage, NOT_ON_LIST } from "./auth-message";

test("an unknown email is told to ask the commissioner", () => {
  expect(NOT_ON_LIST).toBe("This email isn't on the list. Ask the commissioner.");
  expect(
    authMessage(new AuthApiError("Signups not allowed for otp", 422, "otp_disabled"))
  ).toBe(NOT_ON_LIST);
});

test("a wrong or expired code says so", () => {
  expect(authMessage(new AuthApiError("Token has expired", 403, "otp_expired"))).toMatch(
    /wrong or has expired/
  );
});

test.each(["over_email_send_rate_limit", "over_request_rate_limit"])(
  "%s says to wait",
  (code) => {
    expect(authMessage(new AuthApiError("slow down", 429, code))).toMatch(/Too many tries/);
  }
);

test("an unreachable service never blames the email or the code", () => {
  expect(authMessage(new AuthRetryableFetchError("fetch failed", 0))).toMatch(
    /isn't working right now/
  );
});
