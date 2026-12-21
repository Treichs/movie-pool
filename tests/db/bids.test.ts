import { beforeAll, beforeEach, expect, test } from "vitest";

import type { SupabaseClient } from "@/lib/supabase";

import {
  addFilm,
  admin,
  createPlayer,
  createUser,
  expectRefusal,
  fromNow,
  moveWeek,
  ok,
  resetDb,
  resetSeasons,
  signIn,
  startSeason,
  type TestPlayer,
} from "./helpers";

const SECOND = 1 / 3600;
const sleepUntil = (time: number) =>
  new Promise((resolve) => setTimeout(resolve, time - Date.now()));

let bidder: TestPlayer;
let commissionerClient: SupabaseClient;
let bidderClient: SupabaseClient;
let rivalClient: SupabaseClient;
let outsiderClient: SupabaseClient;

let seasonId: string;
let week1: string;
let week2: string;
let filmA: string;
let filmB: string;

beforeAll(async () => {
  await resetDb();
  const commissioner = await createPlayer("Commissioner", { isCommissioner: true });
  bidder = await createPlayer("Bidder");
  const rival = await createPlayer("Rival");
  commissionerClient = await signIn(commissioner);
  bidderClient = await signIn(bidder);
  rivalClient = await signIn(rival);
  outsiderClient = await signIn(await createUser());
});

// Every test starts with week 1 open, two films on its slate, and no bids.
beforeEach(async () => {
  await resetSeasons();
  ({
    seasonId,
    weekIds: [week1, week2],
  } = await startSeason(commissionerClient));
  await moveWeek(week1, -2, 2);
  filmA = await addFilm(commissionerClient, week1, "Backrooms");
  filmB = await addFilm(commissionerClient, week1, "Stray");
});

const place = (
  weekId: string,
  bids: { film_id: string; amount: unknown }[],
  client = bidderClient
) => client.rpc("place_bids", { week_id: weekId, bids: bids as never });

const storedBids = async () =>
  ok(
    await admin
      .from("bids")
      .select("film_id, amount")
      .eq("player_id", bidder.id)
      .order("amount", { ascending: false })
  );

const remaining = async (client = bidderClient) =>
  ok(
    await client.rpc("remaining_budget", { season_id: seasonId, player_id: bidder.id })
  );

test("backrooms resolves to six winners", async () => {
  const amounts = [11, 8, 6, 6, 6, 6, 5, 0];
  const players = ok(
    await admin
      .from("players")
      .insert(
        amounts.map((_, i) => ({
          email: `backrooms-${i}@db-test.example.com`,
          display_name: `Backrooms ${i}`,
        }))
      )
      .select("id")
  );
  ok(
    await admin
      .from("bids")
      .insert(
        amounts.map((amount, i) => ({
          week_id: week1,
          film_id: filmA,
          player_id: players[i].id,
          amount,
        }))
      )
      .select()
  );
  await moveWeek(week1, -2, -1);

  const winners = ok(
    await bidderClient
      .from("film_winners")
      .select("amount")
      .eq("film_id", filmA)
      .order("amount", { ascending: false })
  );
  expect(winners.map((winner) => winner.amount)).toEqual([11, 8, 6, 6, 6, 6]);
});

test("a new set of bids replaces the old one, and $0 is stored", async () => {
  ok(await place(week1, [{ film_id: filmA, amount: 60 }, { film_id: filmB, amount: 40 }]));
  expect(await storedBids()).toEqual([
    { film_id: filmA, amount: 60 },
    { film_id: filmB, amount: 40 },
  ]);

  ok(await place(week1, [{ film_id: filmB, amount: 0 }]));
  expect(await storedBids()).toEqual([{ film_id: filmB, amount: 0 }]);

  ok(await place(week1, []));
  expect(await storedBids()).toEqual([]);
});

test("a bad bid is refused and the bids already placed stay", async () => {
  await resetSeasons();
  ({
    seasonId,
    weekIds: [week1, week2],
  } = await startSeason(commissionerClient, { min_bid: 5 }));
  await moveWeek(week1, -2, 2);
  filmA = await addFilm(commissionerClient, week1, "Backrooms");
  filmB = await addFilm(commissionerClient, week1, "Stray");
  const removed = await addFilm(commissionerClient, week1, "Pulled");
  ok(await commissionerClient.rpc("remove_film", { film_id: removed }));
  const elsewhere = await addFilm(commissionerClient, week2, "Later");
  ok(await place(week1, [{ film_id: filmA, amount: 5 }]));

  for (const amount of [5.5, "7", null, true, -1]) {
    await expectRefusal(
      place(week1, [{ film_id: filmA, amount }]),
      "Bids must be whole dollars."
    );
  }
  await expectRefusal(place(week1, [{ film_id: filmA, amount: 4 }]), "at least $5");
  await expectRefusal(
    place(week1, [{ film_id: filmA, amount: 6 }, { film_id: filmA, amount: 7 }]),
    "one bid per film"
  );
  await expectRefusal(
    place(week1, [{ film_id: elsewhere, amount: 6 }]),
    "not in this week"
  );
  await expectRefusal(
    place(week1, [{ film_id: removed, amount: 6 }]),
    "Pulled was removed"
  );
  await expectRefusal(
    place(week1, [{ film_id: filmA, amount: 60 }, { film_id: filmB, amount: 41 }]),
    "You have $100 left; these bids add up to $101."
  );
  await expectRefusal(
    bidderClient.rpc("place_bids", { week_id: week1, bids: {} }),
    "Bids must be a list."
  );
  await expectRefusal(place(seasonId, []), "That week does not exist.");

  expect(await storedBids()).toEqual([{ film_id: filmA, amount: 5 }]);
});

test("a fraction below the minimum is refused", async () => {
  await expectRefusal(
    place(week1, [{ film_id: filmA, amount: 0.5 }]),
    "Bids must be whole dollars."
  );
});

test("bids are refused before the week opens", async () => {
  await moveWeek(week1, 1, 2);
  await expectRefusal(place(week1, [{ film_id: filmA, amount: 5 }]), "not opened yet");
});

test("a bid just before the close is taken; from the close on it is refused", async () => {
  await moveWeek(week1, -1, 6 * SECOND);
  const past = Date.now() + 8_000;
  ok(await place(week1, [{ film_id: filmA, amount: 5 }]));

  await sleepUntil(past);
  await expectRefusal(place(week1, [{ film_id: filmA, amount: 6 }]), "has closed");
  expect(await storedBids()).toEqual([{ film_id: filmA, amount: 5 }]);
});

test("an open week extended before its close still takes bids", async () => {
  const opens_at = fromNow(-1);
  await moveWeek(week1, -1, 6 * SECOND);
  const past = Date.now() + 8_000;
  ok(
    await commissionerClient.rpc("set_week_times", {
      week_id: week1,
      opens_at,
      closes_at: fromNow(1),
    })
  );

  await sleepUntil(past);
  ok(await place(week1, [{ film_id: filmA, amount: 5 }]));
  expect(await storedBids()).toEqual([{ film_id: filmA, amount: 5 }]);
});

test("money spent in a closed week lowers the cap in the next", async () => {
  ok(await place(week1, [{ film_id: filmA, amount: 60 }]));
  await moveWeek(week1, -4, -3);
  await moveWeek(week2, -2, 2);
  const next = await addFilm(commissionerClient, week2, "Next");

  expect(await remaining()).toBe(40);
  await expectRefusal(
    place(week2, [{ film_id: next, amount: 41 }]),
    "You have $40 left; these bids add up to $41."
  );
  ok(await place(week2, [{ film_id: next, amount: 40 }]));
});

test("bids in a week that was opened and then postponed count against the cap", async () => {
  ok(await place(week1, [{ film_id: filmA, amount: 60 }]));
  const move = (week_id: string, opens: number, closes: number) =>
    commissionerClient.rpc("set_week_times", {
      week_id,
      opens_at: fromNow(opens),
      closes_at: fromNow(closes),
    });
  ok(await move(week1, 3, 4));
  ok(await move(week2, -1, 2));
  const next = await addFilm(commissionerClient, week2, "Next");

  await expectRefusal(
    place(week2, [{ film_id: next, amount: 41 }]),
    "You have $40 left; these bids add up to $41."
  );
  ok(await place(week2, [{ film_id: next, amount: 40 }]));
});

test("two simultaneous sets of bids leave exactly one", async () => {
  const setA = [{ film_id: filmA, amount: 60 }];
  const setB = [{ film_id: filmB, amount: 60 }];
  for (let round = 0; round < 8; round++) {
    ok(await place(week1, []));
    const results = await Promise.all([place(week1, setA), place(week1, setB)]);
    results.forEach(ok);
    expect([setA, setB]).toContainEqual(await storedBids());
  }
});

test("bids are sealed until the close, from the commissioner too", async () => {
  ok(await place(week1, [{ film_id: filmA, amount: 11 }]));
  const read = async (client: SupabaseClient) => ({
    bids: ok(await client.from("bids").select("amount")),
    winners: ok(await client.from("film_winners").select("amount")),
    remaining: await remaining(client),
  });

  for (const client of [rivalClient, commissionerClient]) {
    expect(await read(client)).toEqual({ bids: [], winners: [], remaining: 100 });
  }

  await moveWeek(week1, -2, -1);
  for (const client of [rivalClient, commissionerClient]) {
    expect(await read(client)).toEqual({
      bids: [{ amount: 11 }],
      winners: [{ amount: 11 }],
      remaining: 89,
    });
  }
});

test("row counts do not give away a sealed bid", async () => {
  const counts = async () => {
    const seen: Record<string, unknown> = {};
    for (const count of ["exact", "estimated"] as const) {
      const bids = () => rivalClient.from("bids").select("*", { count });
      const reads = {
        all: bids(),
        week: bids().eq("week_id", week1),
        film: bids().eq("film_id", filmA),
        player: bids().eq("player_id", bidder.id),
        amount: bids().eq("film_id", filmA).gte("amount", 10),
        winners: rivalClient.from("film_winners").select("*", { count }),
      };
      for (const [name, read] of Object.entries(reads)) {
        const { data, count: total, error } = await read;
        seen[`${name} ${count}`] = { rows: data?.length, total, error };
      }
    }
    return seen;
  };

  const withoutBid = await counts();
  ok(await place(week1, [{ film_id: filmA, amount: 11 }]));
  expect(await counts()).toEqual(withoutBid);
});

// Known leak: once Postgres has analyzed the table, a count=planned request
// returns the planner's guess, which is higher for a film or player with bids.
test.todo("planned row counts do not give away a sealed bid");

test("someone who is not a player can neither bid nor read a budget", async () => {
  await expectRefusal(place(week1, [], outsiderClient), "Only players");
  await expectRefusal(
    outsiderClient.rpc("remaining_budget", {
      season_id: seasonId,
      player_id: bidder.id,
    }),
    "Only players"
  );
});
