import { exec } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";

import { createClient } from "@supabase/supabase-js";
import { expect } from "vitest";

import { nextFriday } from "@/app/(app)/commissioner/_components/season-input";
import { fromTorontoInput } from "@/app/(app)/commissioner/weeks/_components/week-input";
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

const HOUR = 3_600_000;
export const fromNow = (hours: number) =>
  new Date(Date.now() + hours * HOUR).toISOString();

/** Deletes every season and everything under it. Players stay. */
export async function resetSeasons() {
  const wipes = [
    () => admin.from("email_log").delete().not("week_id", "is", null),
    () => admin.from("bids").delete().not("id", "is", null),
    () => admin.from("films").delete().not("id", "is", null),
    () => admin.from("weeks").delete().not("id", "is", null),
    () => admin.from("season_dues").delete().not("season_id", "is", null),
    () => admin.from("season_payouts").delete().not("season_id", "is", null),
    () => admin.from("seasons").delete().not("id", "is", null),
  ];
  for (const wipe of wipes) {
    const { error } = await wipe();
    if (error) throw error;
  }
}

/** Deletes every app row, then the auth users these tests created. */
export async function resetDb() {
  await resetSeasons();
  const { error } = await admin.from("players").delete().not("id", "is", null);
  if (error) throw error;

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

export const addDays = (date: string, days: number) => {
  const day = new Date(`${date}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
};

/** The first Friday at least two weeks away in Toronto, so its first week is still open. */
export const startsOn = () => nextFriday(new Date(Date.now() + 13 * 24 * HOUR));

/**
 * A Friday whose three-week season crosses the March clock change: the Sunday
 * after week 2 is the second Sunday of March, so weeks 1 and 2 close in
 * standard time and week 3 in daylight time.
 */
export function springStart() {
  for (let year = new Date().getUTCFullYear(); ; year++) {
    const march1 = new Date(Date.UTC(year, 2, 1, 12));
    const secondSunday = addDays(march1.toISOString().slice(0, 10), ((7 - march1.getUTCDay()) % 7) + 7);
    const start = addDays(secondSunday, -9);
    if (start >= startsOn()) return start;
  }
}

/** The ISO time a Toronto wall-clock time falls on, as Postgres prints it. */
export const torontoMoment = (value: string) =>
  fromTorontoInput(value)!.replace(".000Z", "+00:00");

/** A `create_season` payload that leaves every defaulted setting out. */
export const SEASON = {
  name: "Test season",
  starts_on: startsOn(),
  week_count: 3,
  previews_counted: true,
  buy_in: 50,
  dessert_penalty: 10,
  payouts: [{ place: 1, percent: 100 }],
};

/** Creates a season through `create_season`; week ids come back in order. */
export async function startSeason(commissioner: SupabaseClient, settings = {}) {
  const seasonId = ok(
    await commissioner.rpc("create_season", { p: { ...SEASON, ...settings } })
  );
  const weeks = ok(
    await admin.from("weeks").select("id").eq("season_id", seasonId).order("number")
  );
  return { seasonId, weekIds: weeks.map((week) => week.id) };
}

/** Moves a week's window past every rule, in hours from now. */
export async function moveWeek(weekId: string, opens: number, closes: number) {
  ok(
    await admin
      .from("weeks")
      .update({ opens_at: fromNow(opens), closes_at: fromNow(closes) })
      .eq("id", weekId)
      .select()
  );
}

/** Runs SQL as the database owner, for what the API can't do. */
const runSql = (sql: string) =>
  promisify(exec)(`npx supabase db query --remote=${testRef} --yes "${sql}"`);

/**
 * Refreshes the planner's statistics on bids, as autovacuum does in a real season.
 * Films too: autovacuum refreshing those between two counts would look like a leak.
 */
export const analyzeBidsAndFilms = () => runSql("analyze public.bids, public.films");

/** Public tables and views a signed-in or signed-out user may select as a whole. */
export async function tableLevelSelects(): Promise<string[]> {
  const { stdout } = await promisify(exec)(
    `npx supabase db query --remote=${testRef} --yes -o json "select r.rolname || ' ' || c.relname as grant_found from pg_class c cross join pg_roles r where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'm', 'p', 'f') and r.rolname in ('anon', 'authenticated') and has_table_privilege(r.oid, c.oid, 'select')"`
  );
  const { rows } = JSON.parse(stdout) as { rows: { grant_found: string }[] };
  return rows.map((row) => row.grant_found);
}

/**
 * Grants the API roles would get on a new public table, sequence or function,
 * as `<object type> <acl entry>`. PUBLIC shows as an entry starting with "=".
 */
export async function apiDefaultGrants(): Promise<string[]> {
  const { stdout } = await promisify(exec)(
    `npx supabase db query --remote=${testRef} --yes -o json "select d.defaclobjtype::text || ' ' || a as grant_found from pg_default_acl d cross join unnest(d.defaclacl::text[]) a where d.defaclrole = 'postgres'::regrole and (d.defaclnamespace = 0 or d.defaclnamespace = 'public'::regnamespace) and (a like 'anon=%' or a like 'authenticated=%' or a like '=%')"`
  );
  const { rows } = JSON.parse(stdout) as { rows: { grant_found: string }[] };
  return rows.map((row) => row.grant_found);
}

/** Holds the lock every season write takes, for this many seconds once it has it. */
export const holdSeasonLock = (seconds: number) =>
  runSql(
    `begin; select id from public.seasons for no key update; select pg_sleep(${seconds}); commit;`
  );

let nextTmdbId = 1;

export async function addFilm(commissioner: SupabaseClient, weekId: string, title: string) {
  return ok(
    await commissioner.rpc("add_film", {
      week_id: weekId,
      tmdb_id: nextTmdbId++,
      title,
      poster_path: null,
      release_date: null,
    })
  );
}

/** The call must be refused with a sentence written for players. */
export async function expectRefusal(
  call: PromiseLike<{ error: unknown }>,
  sentence: string
) {
  expect((await call).error).toMatchObject({
    code: "P0001",
    message: expect.stringContaining(sentence),
  });
}
