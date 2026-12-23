import {
  AuthApiError,
  AuthInvalidJwtError,
  AuthRetryableFetchError,
  AuthSessionMissingError,
} from "@supabase/supabase-js";
import { afterEach, expect, test, vi } from "vitest";

import { authFailure, authMessage, authUnavailable, NOT_ON_LIST } from "./auth-message";

afterEach(() => vi.restoreAllMocks());

test.each([
  ["otp_disabled", 422, /^This email isn't on the list\. Ask the commissioner\.$/],
  ["otp_expired", 403, /wrong or has expired/],
  ["email_address_invalid", 400, /Check the address/],
  ["validation_failed", 400, /Check the address/],
  ["invalid_credentials", 400, /email or password is wrong/],
  ["same_password", 422, /already your password/],
  ["weak_password", 422, /at least 8 characters/],
  ["over_email_send_rate_limit", 429, /about a minute/],
  ["over_request_rate_limit", 429, /a few minutes/],
  ["unexpected_failure", 500, /isn't working right now/],
])("%s", (code, status, message) => {
  expect(authMessage(new AuthApiError("raw", status, code))).toMatch(message);
});

test("only an unexpected error is logged, without its message", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  expect(authFailure(new AuthApiError("raw", 422, "otp_disabled"), "email")).toEqual({
    ok: false,
    error: NOT_ON_LIST,
    field: "email",
  });
  expect(log).not.toHaveBeenCalled();

  authFailure(new AuthApiError("mail to pat@example.com failed", 500, "unexpected_failure"));
  expect(log).toHaveBeenCalledOnce();
  expect(JSON.stringify(log.mock.calls)).not.toContain("pat@example.com");
});

test("an outage is not a sign-out", () => {
  expect(authUnavailable(new AuthRetryableFetchError("fetch failed", 0))).toBe(true);
  expect(authUnavailable(new AuthApiError("down", 503, undefined))).toBe(true);
  expect(authUnavailable(new AuthSessionMissingError())).toBe(false);
  expect(authUnavailable(new AuthInvalidJwtError("bad signature"))).toBe(false);
  expect(authUnavailable(new AuthApiError("gone", 400, "refresh_token_not_found"))).toBe(false);
});
