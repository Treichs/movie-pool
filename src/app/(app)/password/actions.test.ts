import { AuthSessionMissingError } from "@supabase/supabase-js";
import { beforeEach, expect, test, vi } from "vitest";

import { requirePlayer } from "@/lib/session";
import { savePassword } from "./actions";

vi.mock("@/lib/session", () => ({ requirePlayer: vi.fn() }));

const updateUser = vi.fn();

const form = (password: string) => {
  const data = new FormData();
  data.set("password", password);
  return data;
};

beforeEach(() => {
  vi.clearAllMocks();
  updateUser.mockResolvedValue({ error: null });
  vi.mocked(requirePlayer).mockResolvedValue({
    supabase: { auth: { updateUser } },
  } as unknown as Awaited<ReturnType<typeof requirePlayer>>);
});

test("saves the password exactly as typed", async () => {
  expect(await savePassword(form(" open sesame "))).toMatchObject({ ok: true });
  expect(updateUser).toHaveBeenCalledWith({ password: " open sesame " });
});

test.each([
  ["too short", "1234567", /at least 8/],
  ["over bcrypt's 72 bytes", "é".repeat(37), /shorter/],
])("refuses one that is %s", async (_why, password, message) => {
  const result = await savePassword(form(password));
  expect(result).toMatchObject({ ok: false, field: "password" });
  expect(!result.ok && result.error).toMatch(message);
  expect(updateUser).not.toHaveBeenCalled();
});

test("a session ended on another device says to sign in again", async () => {
  updateUser.mockResolvedValue({ error: new AuthSessionMissingError() });
  expect(await savePassword(form("open sesame"))).toMatchObject({
    ok: false,
    error: expect.stringMatching(/Sign in again/),
  });
});

test("nobody signed out can save one", async () => {
  vi.mocked(requirePlayer).mockRejectedValue(new Error("signed out"));
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect(await savePassword(form("open sesame"))).toMatchObject({ ok: false });
  expect(updateUser).not.toHaveBeenCalled();
});
