import { redirect } from "next/navigation";
import { beforeEach, expect, test, vi } from "vitest";

import { createClient } from "@/lib/supabase/server";
import { signInWithPassword } from "./actions";

vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

const signIn = vi.fn();

const form = (email: string, password: string) => {
  const data = new FormData();
  data.set("email", email);
  data.set("password", password);
  return data;
};

beforeEach(() => {
  vi.clearAllMocks();
  signIn.mockResolvedValue({ error: null });
  vi.mocked(createClient).mockResolvedValue({
    auth: { signInWithPassword: signIn },
  } as unknown as Awaited<ReturnType<typeof createClient>>);
});

test("signs in with the email tidied and the password untouched", async () => {
  await signInWithPassword(form(" Pat@Example.com ", " open sesame "));
  expect(signIn).toHaveBeenCalledWith({ email: "pat@example.com", password: " open sesame " });
  expect(redirect).toHaveBeenCalledWith("/");
});

test.each([
  ["7b0c2f0e-6d0f-4c43-9b2e-0f1f6f1d2a3b", "/?week=7b0c2f0e-6d0f-4c43-9b2e-0f1f6f1d2a3b"],
  ["//evil.test", "/"],
  ["/\\evil.test", "/"],
  ["https://evil.test", "/"],
  ["%2F%2Fevil.test", "/"],
  ["", "/"],
])("asked for week %j, lands on %s", async (week, home) => {
  const data = form("pat@example.com", "open sesame");
  data.set("week", week);
  await signInWithPassword(data);
  expect(redirect).toHaveBeenCalledWith(home);
});

test.each([
  ["pat", "open sesame", "email"],
  ["pat@example.com", "", "password"],
])("asks for what is missing before calling Auth", async (email, password, field) => {
  expect(await signInWithPassword(form(email, password))).toMatchObject({ ok: false, field });
  expect(signIn).not.toHaveBeenCalled();
});

test("a refusal does not say which of the two was wrong", async () => {
  signIn.mockResolvedValue({ error: { code: "invalid_credentials", status: 400 } });
  expect(await signInWithPassword(form("pat@example.com", "nope"))).toEqual({
    ok: false,
    error: "That email or password is wrong. You can use an emailed code instead.",
    field: "password",
  });
  expect(redirect).not.toHaveBeenCalled();
});
