import { randomUUID } from "node:crypto";

import { createClient } from "@supabase/supabase-js";

import type { Database, SupabaseClient } from "@/lib/supabase";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const testRef = process.env.TEST_SUPABASE_REF;

// These tests wipe data. This line keeps them off the live project.
if (!testRef || url !== `https://${testRef}.supabase.co`) {
  throw new Error(
    "test:db refused: NEXT_PUBLIC_SUPABASE_URL is not the TEST_SUPABASE_REF project."
  );
}

const TEST_EMAIL_DOMAIN = "@db-test.example.com";

function connect(key: string | undefined): SupabaseClient {
  if (!key) throw new Error("test:db refused: a Supabase key is missing.");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Secret-key client: bypasses RLS. For setup and for checking stored rows. */
export const admin = connect(process.env.SUPABASE_SECRET_KEY);

/** Publishable-key client with nobody signed in. */
export const anon = () => connect(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

/** The data of a query that must succeed. */
export function ok<R extends { data: unknown; error: unknown }>({ data, error }: R) {
  if (error) throw error;
  return data as NonNullable<Extract<R, { error: null }>["data"]>;
}

/** Deletes every app row, then the auth users these tests created. */
export async function resetDb() {
  const wipes = [
    () => admin.from("email_log").delete().not("week_id", "is", null),
    () => admin.from("bids").delete().not("id", "is", null),
    () => admin.from("films").delete().not("id", "is", null),
    () => admin.from("weeks").delete().not("id", "is", null),
    () => admin.from("season_dues").delete().not("season_id", "is", null),
    () => admin.from("season_payouts").delete().not("season_id", "is", null),
    () => admin.from("seasons").delete().not("id", "is", null),
    () => admin.from("players").delete().not("id", "is", null),
  ];
  for (const wipe of wipes) {
    const { error } = await wipe();
    if (error) throw error;
  }

  const { users } = ok(await admin.auth.admin.listUsers({ perPage: 1000 }));
  for (const user of users) {
    if (user.email?.endsWith(TEST_EMAIL_DOMAIN)) {
      ok(await admin.auth.admin.deleteUser(user.id));
    }
  }
}

export type TestUser = { userId: string; email: string; password: string };
export type TestPlayer = TestUser & { id: string };

/** An auth user with no `players` row. */
export async function createUser(): Promise<TestUser> {
  const email = `${randomUUID()}${TEST_EMAIL_DOMAIN}`;
  const password = randomUUID();
  const { user } = ok(
    await admin.auth.admin.createUser({ email, password, email_confirm: true })
  );
  return { userId: user.id, email, password };
}

/** An auth user plus their `players` row. */
export async function createPlayer(
  displayName: string,
  { isCommissioner = false } = {}
): Promise<TestPlayer> {
  const user = await createUser();
  const { id } = ok(
    await admin
      .from("players")
      .insert({
        user_id: user.userId,
        email: user.email,
        display_name: displayName,
        is_commissioner: isCommissioner,
      })
      .select("id")
      .single()
  );
  return { ...user, id };
}

/**
 * A publishable-key client signed in as this user. Supabase allows 30 sign-ins
 * per 5 minutes, so sign in once per file (beforeAll), not once per test.
 */
export async function signIn({ email, password }: TestUser): Promise<SupabaseClient> {
  const client = anon();
  ok(await client.auth.signInWithPassword({ email, password }));
  return client;
}
