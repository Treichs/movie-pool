import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { sendEmail } from "./email";

vi.mock("server-only", () => ({}));

beforeEach(() => vi.stubEnv("RESEND_KEY", "test-key"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("a request that times out is a failed send, not an exception", async () => {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => {
    throw new DOMException("The operation was aborted due to timeout", "TimeoutError");
  });
  vi.stubGlobal("fetch", fetch);

  expect(await sendEmail("delivered@resend.dev", "Hi", "<p>Hi</p>")).toEqual({
    ok: false,
    error: "TimeoutError",
  });
  expect(fetch.mock.calls[0][1]).toMatchObject({ signal: expect.any(AbortSignal) });
});
