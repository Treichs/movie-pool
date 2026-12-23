import { beforeAll, expect, test } from "vitest";

import type { SupabaseClient } from "@/lib/supabase";

import {
  admin,
  addDays,
  anon,
  apiDefaultGrants,
  createPlayer,
  createUser,
  ok,
  resetDb,
  signIn,
  startsOn,
  tableLevelSelects,
  type TestPlayer,
} from "./helpers";

const TABLES = [
  "players",
  "seasons",
  "season_payouts",
  "season_dues",
  "weeks",
  "films",
  "email_log",
] as const;

const HOUR = 3_600_000;
const fromNow = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString();

const season = {
  name: "Test season",
  starts_on: startsOn(),
  week_count: 2,
  previews_counted: true,
  buy_in: 50,
  best_prize: 10,
  dessert_penalty: 10,
};

let commissioner: TestPlayer;
let bidder: TestPlayer;
let commissionerClient: SupabaseClient;
let bidderClient: SupabaseClient;
let rivalClient: SupabaseClient;
let outsiderClient: SupabaseClient;
let seasonId: string;
let weekId: string;
let filmId: string;

beforeAll(async () => {
  await resetDb();

  commissioner = await createPlayer("Commissioner", { isCommissioner: true });
  bidder = await createPlayer("Bidder");
  const rival = await createPlayer("Rival");
  commissionerClient = await signIn(commissioner);
  bidderClient = await signIn(bidder);
  rivalClient = await signIn(rival);
  outsiderClient = await signIn(await createUser());

  seasonId = ok(await admin.from("seasons").insert(season).select("id").single()).id;
  weekId = ok(
    await admin
      .from("weeks")
      .insert({
        season_id: seasonId,
        number: 1,
        weekend_of: season.starts_on,
        opens_at: fromNow(-2),
        closes_at: fromNow(2),
      })
      .select("id")
      .single()
  ).id;
  filmId = ok(
    await admin
      .from("films")
      .insert({ season_id: seasonId, week_id: weekId, tmdb_id: 1, title: "Backrooms" })
      .select("id")
      .single()
  ).id;
  ok(
    await admin
      .from("bids")
      .insert({ week_id: weekId, film_id: filmId, player_id: bidder.id, amount: 11 })
      .select()
  );
  ok(
    await admin
      .from("season_payouts")
      .insert({ season_id: seasonId, place: 1, amount: 100 })
      .select()
  );
  ok(
    await admin
      .from("season_dues")
      .insert({ season_id: seasonId, player_id: bidder.id })
      .select()
  );
  ok(
    await admin
      .from("email_log")
      .insert({ week_id: weekId, kind: "opens", player_id: bidder.id })
      .select()
  );
});

test("a second open season is refused", async () => {
  const { error } = await admin.from("seasons").insert(season);
  expect(error).toMatchObject({
    code: "23505",
    message: expect.stringContaining("seasons_one_open"),
  });
});

test("overlapping week windows are refused, back-to-back ones are not", async () => {
  const { closes_at } = ok(
    await admin.from("weeks").select("closes_at").eq("id", weekId).single()
  );
  const second = { season_id: seasonId, number: 2, weekend_of: addDays(season.starts_on, 7) };

  const overlap = await admin
    .from("weeks")
    .insert({ ...second, opens_at: fromNow(1), closes_at: fromNow(3) });
  expect(overlap.error?.code).toBe("23P01");

  const touching = await admin
    .from("weeks")
    .insert({ ...second, opens_at: closes_at, closes_at: fromNow(3) });
  expect(touching.error).toBeNull();
});

test("a second commissioner is refused", async () => {
  const { error } = await admin
    .from("players")
    .update({ is_commissioner: true })
    .eq("id", bidder.id);
  expect(error).toMatchObject({
    code: "23505",
    message: expect.stringContaining("players_one_commissioner"),
  });
});

test("a film's season and a bid's week must match their parents", async () => {
  const { id: otherSeasonId } = ok(
    await admin
      .from("seasons")
      .insert({ ...season, ended_at: fromNow(-1) })
      .select("id")
      .single()
  );
  const film = await admin
    .from("films")
    .insert({ season_id: otherSeasonId, week_id: weekId, tmdb_id: 2, title: "Stray" });
  expect(film.error?.code).toBe("23503");

  const { id: otherWeekId } = ok(
    await admin
      .from("weeks")
      .insert({
        season_id: otherSeasonId,
        number: 1,
        weekend_of: "2026-03-06",
        opens_at: fromNow(-20),
        closes_at: fromNow(-10),
      })
      .select("id")
      .single()
  );
  const bid = await admin.from("bids").insert({
    week_id: otherWeekId,
    film_id: filmId,
    player_id: commissioner.id,
    amount: 5,
  });
  expect(bid.error?.code).toBe("23503");
});

test("a signed-in user with no players row reads nothing; a player reads all but bids", async () => {
  for (const table of TABLES) {
    expect(ok(await outsiderClient.from(table).select()), table).toEqual([]);
    expect((await anon().from(table).select()).error?.code, table).toBe("42501");
    expect(ok(await bidderClient.from(table).select()), table).not.toEqual([]);
  }
  for (const client of [anon(), outsiderClient, bidderClient, commissionerClient]) {
    expect((await client.from("bids").select()).error?.code).toBe("42501");
    expect((await client.from("film_winners").select()).error?.code).toBe("42501");
  }
});

// Placing a bid locks its film, player and season rows, and each keeps the id of
// the transaction that locked it in xmax.
test("row metadata can't be read, so it can't show who bid on what", async () => {
  for (const table of TABLES) {
    for (const client of [rivalClient, commissionerClient]) {
      for (const column of ["xmax", "xmin", "cmin", "cmax", "ctid", "tableoid"]) {
        const { error } = await client.from(table).select(column);
        expect(error?.code, `${table} select ${column}`).toBe("42501");
      }
      const filtered = await client.from(table).select("*").filter("xmax", "neq", "0");
      expect(filtered.error?.code, `${table} filter`).toBe("42501");
      // Postgres can't sort xmax for anyone: 42883, before it checks permission.
      const byXmax = await client.from(table).select("*").order("xmax" as never);
      expect(byXmax.error?.code, `${table} order by xmax`).toBe("42883");
      const byCtid = await client.from(table).select("*").order("ctid" as never);
      expect(byCtid.error?.code, `${table} order by ctid`).toBe("42501");

      expect(ok(await client.from(table).select("*")), table).not.toEqual([]);
    }
  }

  const update = commissionerClient
    .from("players")
    .update({ display_name: "Commissioner" })
    .eq("id", commissioner.id);
  expect((await update.select("xmax")).error?.code).toBe("42501");
});

// A table-level grant covers xmax, and Supabase gives one to every new table.
test("no table is readable as a whole, only by named columns", async () => {
  expect(await tableLevelSelects()).toEqual([]);
});

// Supabase's defaults would open every new table and function to the API roles.
test("a new table, sequence or function starts with no grant to the API roles", async () => {
  expect(await apiDefaultGrants()).toEqual([]);
});

test("nobody signed in can change who the commissioner is", async () => {
  for (const client of [bidderClient, commissionerClient]) {
    const role = await client
      .from("players")
      .update({ is_commissioner: true })
      .eq("id", bidder.id);
    expect(role.error?.code).toBe("42501");

    const login = await client
      .from("players")
      .update({ user_id: bidder.userId })
      .eq("id", commissioner.id);
    expect(login.error?.code).toBe("42501");
  }
});

test("only the commissioner renames players and ticks dues", async () => {
  const rename = (client: SupabaseClient, display_name: string) =>
    client.from("players").update({ display_name }).eq("id", bidder.id).select();
  const tick = (client: SupabaseClient) =>
    client
      .from("season_dues")
      .upsert({ season_id: seasonId, player_id: bidder.id, paid: true })
      .select();

  expect(ok(await rename(bidderClient, "Sneaky"))).toEqual([]);
  expect((await tick(bidderClient)).error?.code).toBe("42501");
  const plainUpdate = await bidderClient
    .from("season_dues")
    .update({ paid: true })
    .eq("player_id", bidder.id)
    .select();
  expect(ok(plainUpdate)).toEqual([]);

  expect(ok(await rename(commissionerClient, "Renamed"))).toHaveLength(1);
  expect(ok(await tick(commissionerClient))).toMatchObject([{ paid: true }]);
});

test("nobody signed in can write bids, weeks, films or seasons directly", async () => {
  for (const client of [bidderClient, commissionerClient]) {
    const bid = { week_id: weekId, film_id: filmId, player_id: commissioner.id, amount: 1 };
    const writes = {
      "insert bid": client.from("bids").insert(bid),
      "update bid": client.from("bids").update({ amount: 0 }).eq("film_id", filmId),
      "delete bid": client.from("bids").delete().eq("film_id", filmId),
      "insert week": client.from("weeks").insert({
        season_id: seasonId,
        number: 9,
        weekend_of: "2027-05-07",
        opens_at: fromNow(100),
        closes_at: fromNow(101),
      }),
      "update week": client
        .from("weeks")
        .update({ closes_at: fromNow(-1) })
        .eq("id", weekId),
      "delete week": client.from("weeks").delete().eq("id", weekId),
      "insert film": client
        .from("films")
        .insert({ season_id: seasonId, week_id: weekId, tmdb_id: 9, title: "Direct" }),
      "update film": client.from("films").update({ gross_m: 1 }).eq("id", filmId),
      "delete film": client.from("films").delete().eq("id", filmId),
      "insert season": client.from("seasons").insert({ ...season, ended_at: fromNow(0) }),
      "update season": client.from("seasons").update({ tiers: 9 }).eq("id", seasonId),
      "delete season": client.from("seasons").delete().eq("id", seasonId),
    };
    for (const [name, write] of Object.entries(writes)) {
      expect((await write).error?.code, name).toBe("42501");
    }
  }
});

test("a film is in a season once, unless it was removed", async () => {
  const again = { season_id: seasonId, week_id: weekId, tmdb_id: 7, title: "Twice" };
  const { id } = ok(await admin.from("films").insert(again).select("id").single());

  expect((await admin.from("films").insert(again)).error).toMatchObject({
    code: "23505",
    message: expect.stringContaining("films_once_per_season"),
  });

  ok(await admin.from("films").update({ removed_at: fromNow(0) }).eq("id", id).select());
  expect((await admin.from("films").insert(again)).error).toBeNull();
});

// Last: it closes the week.
test("a bid is sealed until close, from the commissioner too", async () => {
  const read = async (client: SupabaseClient) => {
    const { data, count, error } = await client
      .rpc("season_bids", { p_season_id: seasonId }, { count: "exact" })
      .select("amount, won");
    return { bids: data, count, code: error?.code };
  };

  for (const client of [rivalClient, commissionerClient]) {
    expect(await read(client)).toEqual({ bids: [], count: 0, code: undefined });
  }
  expect(await read(bidderClient)).toEqual({
    bids: [{ amount: 11, won: false }],
    count: 1,
    code: undefined,
  });

  ok(
    await admin.from("weeks").update({ closes_at: fromNow(-1) }).eq("id", weekId).select()
  );

  for (const client of [rivalClient, commissionerClient, bidderClient]) {
    expect(await read(client)).toEqual({
      bids: [{ amount: 11, won: true }],
      count: 1,
      code: undefined,
    });
  }
  expect(await read(outsiderClient)).toEqual({ bids: null, count: null, code: "P0001" });
  expect(await read(anon())).toEqual({ bids: null, count: null, code: "42501" });
});
