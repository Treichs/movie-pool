import "server-only";

import type { User } from "@supabase/supabase-js";

import type { createAdminClient } from "@/lib/supabase/admin";

type Admin = ReturnType<typeof createAdminClient>;

/** Every Auth user, in pages: the admin API returns at most 1000 at a time. */
export async function allAuthUsers(admin: Admin) {
  const perPage = 1000;
  const users: User[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    users.push(...data.users);
    if (data.users.length < perPage) return users;
  }
}

/** Auth's own record of an email, if it has one. */
export async function findAuthUser(admin: Admin, email: string) {
  return (await allAuthUsers(admin)).find((user) => user.email?.toLowerCase() === email) ?? null;
}

/** Ids of the Auth users who have signed in at least once. */
export async function signedInUserIds(admin: Admin) {
  return new Set(
    (await allAuthUsers(admin)).filter((user) => user.last_sign_in_at).map((user) => user.id)
  );
}
