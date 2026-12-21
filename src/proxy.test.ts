import { getRedirectUrl, unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest, NextResponse } from "next/server";
import { beforeEach, expect, test, vi } from "vitest";

import { updateSession } from "@/lib/supabase/proxy";
import { config, proxy } from "./proxy";

vi.mock("@/lib/supabase/proxy", () => ({ updateSession: vi.fn() }));

const session = (signedOut: boolean) => {
  const response = NextResponse.next();
  response.cookies.set("sb-token", "refreshed", { path: "/", maxAge: 60 });
  response.headers.set("cache-control", "private, no-store");
  vi.mocked(updateSession).mockResolvedValue({ response, signedOut });
};

const visit = (path: string, init?: ConstructorParameters<typeof NextRequest>[1]) =>
  proxy(new NextRequest(`http://localhost:3000${path}`, init));

beforeEach(() => session(true));

test("a signed-out visit goes to /sign-in and keeps the refreshed cookies", async () => {
  const response = await visit("/players?next=https://evil.test");
  expect(getRedirectUrl(response)).toBe("http://localhost:3000/sign-in");
  expect(response.cookies.get("sb-token")).toMatchObject({ value: "refreshed", maxAge: 60 });
  expect(response.headers.get("cache-control")).toBe("private, no-store");
});

test("a signed-out server action reaches its own check", async () => {
  const init = { method: "POST", headers: { "next-action": "abc" } };
  expect(getRedirectUrl(await visit("/", init))).toBeNull();
});

test("the server action header does not let a page visit through", async () => {
  const init = { headers: { "next-action": "abc" } };
  expect(getRedirectUrl(await visit("/", init))).toBe("http://localhost:3000/sign-in");
});

test.each(["/sign-in", "/auth/confirm?token_hash=x"])("%s opens signed out", async (path) => {
  expect(getRedirectUrl(await visit(path))).toBeNull();
});

test("anyone not known to be signed out passes", async () => {
  session(false);
  expect(getRedirectUrl(await visit("/"))).toBeNull();
});

test.each([
  ["/", true],
  ["/api/cron/email", false],
  ["/icon-32.png", false],
])("runs on %s: %s", (url, runs) => {
  expect(unstable_doesMiddlewareMatch({ config, nextConfig: {}, url })).toBe(runs);
});
