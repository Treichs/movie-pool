import { notFound, redirect } from "next/navigation";
import { afterEach, expect, test, vi } from "vitest";

import { fail, ok } from "./action-result";
import { GENERIC_FAILURE, serverAction } from "./server-action";

afterEach(() => vi.restoreAllMocks());

test("a result passes through as returned", async () => {
  expect(await serverAction(async () => ok(1))()).toEqual(ok(1));
  expect(await serverAction(async () => fail("No.", "x"))()).toEqual(fail("No.", "x"));
});

test("a throw becomes the generic failure, and the log holds no message", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const thrown = Object.assign(new Error("user fiona@example.com not found"), { code: "x1" });
  const result = await serverAction(async () => {
    throw thrown;
  })();
  expect(result).toEqual(fail(GENERIC_FAILURE));
  expect(log.mock.calls).toEqual([["Server action failed", { name: "Error", code: "x1" }]]);
});

test("redirect and notFound still reach Next.js", async () => {
  await expect(serverAction(async () => redirect("/"))()).rejects.toMatchObject({
    digest: expect.stringContaining("NEXT_REDIRECT"),
  });
  await expect(serverAction(async () => notFound())()).rejects.toMatchObject({
    digest: expect.stringContaining("404"),
  });
});
