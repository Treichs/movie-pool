import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { requireCommissioner } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { updatePlayer } from "./actions";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/lib/session", () => ({ requireCommissioner: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

const PLAYER_ID = "7f8a2b1c-3d4e-4f5a-8b6c-7d8e9f0a1b2c";
const USER_ID = "user-1";

let lastSignIn: string | null;
let saveError: { code: string; message: string } | null;
let putBackError: { code: string } | null;
let writes: unknown[][];

/** The players table as PostgREST answers it: one player, no other holder of an email. */
function fakeSupabase() {
  return {
    from: () => {
      let updating: unknown;
      let email: unknown;
      const builder = {
        select: () => builder,
        eq: (column: string, value: unknown) => {
          if (column === "email") email = value;
          return builder;
        },
        update: (value: unknown) => {
          updating = value;
          return builder;
        },
        maybeSingle: async () => ({
          data: email
            ? null
            : { user_id: USER_ID, email: "fiona@example.com", display_name: "Fiona" },
          error: null,
        }),
        then: (resolve: (value: unknown) => unknown) => {
          writes.push(["players", updating]);
          return Promise.resolve({ error: saveError }).then(resolve);
        },
      };
      return builder;
    },
  };
}

function fakeAdmin() {
  return {
    auth: {
      admin: {
        getUserById: async () => ({
          data: { user: { id: USER_ID, last_sign_in_at: lastSignIn } },
          error: null,
        }),
        listUsers: async () => ({ data: { users: [] }, error: null }),
        updateUserById: async (id: string, change: { email: string }) => {
          writes.push(["auth", change.email]);
          const putBack = change.email === "fiona@example.com";
          return { data: {}, error: putBack ? putBackError : null };
        },
      },
    },
  };
}

const form = (email: string, name = "Fiona") => {
  const data = new FormData();
  data.set("id", PLAYER_ID);
  data.set("name", name);
  data.set("email", email);
  return data;
};

beforeEach(() => {
  lastSignIn = null;
  saveError = null;
  putBackError = null;
  writes = [];
  vi.mocked(requireCommissioner).mockResolvedValue({
    supabase: fakeSupabase(),
  } as unknown as Awaited<ReturnType<typeof requireCommissioner>>);
  vi.mocked(createAdminClient).mockImplementation(
    () => fakeAdmin() as unknown as ReturnType<typeof createAdminClient>
  );
});

afterEach(() => vi.restoreAllMocks());

test("the email of a player who has signed in can't be changed", async () => {
  lastSignIn = "2026-12-20T17:00:00Z";
  expect(await updatePlayer(form("someone-else@example.com"))).toEqual({
    ok: false,
    field: "email",
    error: "Fiona has signed in, so only the project owner can change their email.",
  });
  expect(writes).toEqual([]);
});

test("a player who has signed in can still be renamed", async () => {
  lastSignIn = "2026-12-20T17:00:00Z";
  expect(await updatePlayer(form("fiona@example.com", "Fi"))).toMatchObject({ ok: true });
  expect(writes).toEqual([["players", { display_name: "Fi", email: "fiona@example.com" }]]);
});

test("the email of a player who has never signed in moves in Auth and on the list", async () => {
  expect(await updatePlayer(form("fiona@example.org"))).toMatchObject({ ok: true });
  expect(writes).toEqual([
    ["auth", "fiona@example.org"],
    ["players", { display_name: "Fiona", email: "fiona@example.org" }],
  ]);
});

test("a failed put-back after a failed save is logged by its code", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  saveError = { code: "XX000", message: "boom" };
  putBackError = { code: "unexpected_failure" };
  expect(await updatePlayer(form("fiona@example.org"))).toMatchObject({ ok: false });
  expect(writes.at(-1)).toEqual(["auth", "fiona@example.com"]);
  expect(log).toHaveBeenCalledWith("Auth email not put back", { code: "unexpected_failure" });
});
