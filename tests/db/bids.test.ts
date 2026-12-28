import { beforeAll, beforeEach, expect, test } from "vitest";

import type { SupabaseClient } from "@/lib/supabase";

import {
  addFilm,
  admin,
  analyzeBidsAndFilms,
  anon,
  createPlayer,
  createUser,
  expectRefusal,
  fromNow,
  holdSeasonLock,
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

let commissioner: TestPlayer;
let bidder: TestPlayer;
let rival: TestPlayer;
let commissionerClient: SupabaseClient;
let bidderClient: SupabaseClient;
let rivalClient: SupabaseClient;
let outsiderClient: SupabaseClient;

let seasonId: string;
let week1: string;
let week2: string;
let week3: string;
let filmA: string;
let filmB: string;

beforeAll(async () => {
  await resetDb();
  commissioner = await createPlayer("Commissioner", { isCommissioner: true });
  bidder = await createPlayer("Bidder");
  rival = await createPlayer("Rival");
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
    weekIds: [week1, week2, week3],
  } = await startSeason(commissionerClient));
  await moveWeek(week1, -2, 2);
  filmA = await addFilm(commissionerClient, week1, "Backrooms");
  filmB = await addFilm(commissionerClient, week1, "Stray");
});

const place = (
  weekId: string,
  bids: { film_id?: string; amount: unknown }[],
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

const seasonBids = (client: SupabaseClient) =>
  client.rpc("season_bids", { p_season_id: seasonId });

const remaining = async (client = bidderClient) =>
  ok(
    await client.rpc("remaining_budget", { season_id: seasonId, player_id: bidder.id })
  );

const available = async (weekId: string, client = bidderClient) =>
  ok(await client.rpc("available_budget", { week_id: weekId }));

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

  const bids = ok(await seasonBids(bidderClient).order("amount", { ascending: false }));
  expect(bids.map((bid) => [bid.amount, bid.won])).toEqual([
    [11, true],
    [8, true],
    [6, true],
    [6, true],
    [6, true],
    [6, true],
    [5, false],
    [0, false],
  ]);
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
  for (const bid of [{ film_id: "nonsense", amount: 6 }, { amount: 6 }]) {
    await expectRefusal(place(week1, [bid]), "not in this week");
  }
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

  // The week page shows the same number place_bids enforces.
  expect(await available(week2)).toBe(40);
  expect(await available(week1)).toBe(100);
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

/**
 * Queues `first`, then a bid, behind a held season lock, so the two run back to
 * back in that order. Returns the bid's result.
 */
async function raceBid(
  first: () => PromiseLike<{ error: unknown }>,
  prepare = async () => {}
) {
  const released = holdSeasonLock(5);
  // The lock is held once a call that needs it stops answering. This one is
  // always refused, so it changes nothing.
  const answers = () =>
    Promise.race([
      commissionerClient
        .rpc("record_score", { film_id: filmB, gross_m: null, tomatometer: null })
        .then(() => true),
      sleepUntil(Date.now() + 1_000).then(() => false),
    ]);
  const giveUp = Date.now() + 20_000;
  while (await answers()) {
    if (Date.now() > giveUp) throw new Error("The season lock was never held.");
  }

  await prepare();
  const firstDone = Promise.resolve(first());
  await sleepUntil(Date.now() + 700);
  const bid = await place(week1, [{ film_id: filmA, amount: 5 }]);
  expect((await firstDone).error).toBeNull();
  await released;
  return bid;
}

test("a bid racing remove_film can't land on the removed film", async () => {
  const bid = raceBid(() => commissionerClient.rpc("remove_film", { film_id: filmA }));
  await expectRefusal(bid, "Backrooms was removed");
  expect(await storedBids()).toEqual([]);
}, 60_000);

test("a bid racing set_week_times is held to the new times", async () => {
  const bid = raceBid(() =>
    commissionerClient.rpc("set_week_times", {
      week_id: week1,
      opens_at: fromNow(1),
      closes_at: fromNow(2),
    })
  );
  await expectRefusal(bid, "not opened yet");
  expect(await storedBids()).toEqual([]);
}, 60_000);

test("a bid racing end_season can't land in the ended season", async () => {
  await moveWeek(week2, -8, -7);
  await moveWeek(week3, -6, -5);
  const bid = raceBid(
    () => commissionerClient.rpc("end_season", { season_id: seasonId }),
    () => moveWeek(week1, -2, -1)
  );
  await expectRefusal(bid, "This season has ended.");
  expect(await storedBids()).toEqual([]);
}, 60_000);

test("bids are sealed until the close, from the commissioner too", async () => {
  ok(await place(week1, [{ film_id: filmA, amount: 11 }]));
  const bid = { week_id: week1, film_id: filmA, player_id: bidder.id, amount: 11 };

  for (const client of [rivalClient, commissionerClient]) {
    expect(ok(await seasonBids(client))).toEqual([]);
    expect(await remaining(client)).toBe(100);
  }
  expect(ok(await seasonBids(bidderClient))).toEqual([{ ...bid, won: false }]);

  await moveWeek(week1, -2, -1);
  for (const client of [rivalClient, commissionerClient, bidderClient]) {
    expect(ok(await seasonBids(client))).toEqual([{ ...bid, won: true }]);
    expect(await remaining(client)).toBe(89);
  }

  await expectRefusal(seasonBids(outsiderClient), "Only players");
  expect((await seasonBids(anon())).error?.code).toBe("42501");
});

test("season_bids comes back in film, then player order", async () => {
  const everyBid = [filmA, filmB].flatMap((film_id) =>
    [bidder.id, commissioner.id, rival.id].map((player_id) => ({ film_id, player_id }))
  );
  const inOrder = everyBid.sort((a, b) =>
    a.film_id + a.player_id < b.film_id + b.player_id ? -1 : 1
  );
  // Stored backwards, so table order can't pass for sorted order.
  ok(
    await admin
      .from("bids")
      .insert(inOrder.toReversed().map((bid) => ({ ...bid, week_id: week1, amount: 1 })))
      .select()
  );
  await moveWeek(week1, -2, -1);
  expect(
    ok(await seasonBids(bidderClient)).map(({ film_id, player_id }) => ({
      film_id,
      player_id,
    }))
  ).toEqual(inOrder);
});

test("bids can't be read directly, or through the films they are on", async () => {
  ok(await place(week1, [{ film_id: filmA, amount: 11 }]));
  await moveWeek(week1, -2, -1);

  for (const client of [bidderClient, rivalClient, commissionerClient]) {
    for (const count of ["exact", "planned", "estimated"] as const) {
      const reads = {
        bids: client.from("bids").select("*", { count }),
        film_winners: client.from("film_winners").select("*", { count }),
        embedded: client.from("films").select("id, bids!inner(id)", { count }),
      };
      for (const [name, read] of Object.entries(reads)) {
        const { data, count: total, error } = await read;
        expect({ data, total, code: error?.code }, `${name} ${count}`).toEqual({
          data: null,
          total: null,
          code: "42501",
        });
      }
    }
  }
});

test("row counts do not give away sealed bids", async () => {
  const counts = async () => {
    const seen: Record<string, unknown> = {};
    for (const count of ["exact", "planned", "estimated"] as const) {
      const bids = () =>
        rivalClient.rpc("season_bids", { p_season_id: seasonId }, { count });
      const reads = {
        all: bids(),
        week: bids().eq("week_id", week1),
        film: bids().eq("film_id", filmA),
        player: bids().eq("player_id", bidder.id),
        amount: bids().eq("film_id", filmA).gte("amount", 10),
        films: rivalClient.from("films").select("*", { count }),
      };
      for (const [name, read] of Object.entries(reads)) {
        const { data, count: total, error } = await read;
        expect(error, `${name} ${count}`).toBeNull();
        expect(total, `${name} ${count}`).toEqual(expect.any(Number));
        seen[`${name} ${count}`] = { rows: data?.length, total };
      }
    }
    return seen;
  };

  const films = [filmA, filmB];
  for (let i = 0; i < 6; i++) {
    films.push(await addFilm(commissionerClient, week1, `Film ${i}`));
  }
  const players = ok(
    await admin
      .from("players")
      .insert(
        Array.from({ length: 9 }, (_, i) => ({
          email: `counted-${i}@db-test.example.com`,
          display_name: `Counted ${i}`,
        }))
      )
      .select("id")
  );
  await analyzeBidsAndFilms();
  const withoutBids = await counts();

  ok(
    await admin
      .from("bids")
      .insert(
        films.flatMap((film_id) =>
          [bidder, ...players].map(({ id: player_id }) => ({
            week_id: week1,
            film_id,
            player_id,
            amount: 11,
          }))
        )
      )
      .select()
  );
  await analyzeBidsAndFilms();
  expect(await counts()).toEqual(withoutBids);
});

test("available_budget counts only the caller's own bids, and only once a removed film is gone", async () => {
  ok(await place(week1, [{ film_id: filmA, amount: 30 }]));
  ok(await place(week1, [{ film_id: filmA, amount: 70 }], rivalClient));
  await moveWeek(week2, 3, 4);
  const later = await addFilm(commissionerClient, week2, "Later");
  ok(await admin.from("bids").insert({ week_id: week2, film_id: later, player_id: bidder.id, amount: 25 }).select());

  // The rival's sealed bid changes nothing for the bidder, and the other way round.
  expect(await available(week1)).toBe(75);
  expect(await available(week1, rivalClient)).toBe(100);
  expect(await available(week2)).toBe(70);

  ok(await commissionerClient.rpc("remove_film", { film_id: later }));
  expect(await available(week1)).toBe(100);
  await expectRefusal(
    bidderClient.rpc("available_budget", { week_id: "00000000-0000-0000-0000-000000000000" }),
    "That week does not exist."
  );
});

test("someone who is not a player can neither bid nor read a budget", async () => {
  await expectRefusal(place(week1, [], outsiderClient), "Only players");
  await expectRefusal(
    outsiderClient.rpc("available_budget", { week_id: week1 }),
    "Only players"
  );
  await expectRefusal(
    outsiderClient.rpc("remaining_budget", {
      season_id: seasonId,
      player_id: bidder.id,
    }),
    "Only players"
  );
});
