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

const CHANGED = "The films on this week just changed. Check your bids and save again.";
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

// Every test starts with every week open, two films on week 1, and no bids.
beforeEach(async () => {
  await resetSeasons();
  ({
    seasonId,
    weekIds: [week1, week2, week3],
  } = await startSeason(commissionerClient));
  filmA = await addFilm(commissionerClient, week1, "Backrooms");
  filmB = await addFilm(commissionerClient, week1, "Stray");
});

const place = (
  weekId: string,
  bids: { film_id?: string; amount?: unknown }[],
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

const moveFilm = (film_id: string, week_id: string) =>
  commissionerClient.rpc("move_film", { film_id, week_id });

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
  await moveWeek(week1, -1);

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

  ok(await place(week1, [{ film_id: filmA, amount: null }, { film_id: filmB, amount: 0 }]));
  expect(await storedBids()).toEqual([{ film_id: filmB, amount: 0 }]);

  ok(await place(week1, [{ film_id: filmA, amount: null }, { film_id: filmB, amount: null }]));
  expect(await storedBids()).toEqual([]);
});

test("a bad bid is refused and the bids already placed stay", async () => {
  await resetSeasons();
  ({
    seasonId,
    weekIds: [week1, week2],
  } = await startSeason(commissionerClient, { min_bid: 5 }));
  filmA = await addFilm(commissionerClient, week1, "Backrooms");
  filmB = await addFilm(commissionerClient, week1, "Stray");
  const removed = await addFilm(commissionerClient, week1, "Pulled");
  ok(await commissionerClient.rpc("remove_film", { film_id: removed }));
  const elsewhere = await addFilm(commissionerClient, week2, "Later");
  ok(await place(week1, [{ film_id: filmA, amount: 5 }]));

  // undefined leaves the amount out, which is not the same as no bid.
  for (const amount of [5.5, "7", undefined, true, -1]) {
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
    place(week1, [{ film_id: filmB, amount: null }, { film_id: filmB, amount: 7 }]),
    "one bid per film"
  );
  const same = { film_id: filmA, amount: 5 };
  for (const film_id of [elsewhere, "nonsense", undefined]) {
    await expectRefusal(place(week1, [same, { film_id, amount: 6 }]), CHANGED);
  }
  await expectRefusal(
    place(week1, [same, { film_id: removed, amount: 6 }]),
    "Pulled was removed"
  );
  await expectRefusal(
    place(week1, [{ film_id: filmA, amount: 60 }, { film_id: filmB, amount: 41 }]),
    "You can bid up to $100 on this week; these bids add up to $101."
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

test("a bid just before the close is taken; from the close on it is refused", async () => {
  await moveWeek(week1, 6 * SECOND);
  const past = Date.now() + 8_000;
  ok(await place(week1, [{ film_id: filmA, amount: 5 }]));

  await sleepUntil(past);
  await expectRefusal(place(week1, [{ film_id: filmA, amount: 6 }]), "has closed");
  expect(await storedBids()).toEqual([{ film_id: filmA, amount: 5 }]);
});

test("an open week extended before its close still takes bids", async () => {
  await moveWeek(week1, 6 * SECOND);
  const past = Date.now() + 8_000;
  ok(
    await commissionerClient.rpc("set_week_close", {
      week_id: week1,
      closes_at: fromNow(1),
    })
  );

  await sleepUntil(past);
  ok(await place(week1, [{ film_id: filmA, amount: 5 }]));
  expect(await storedBids()).toEqual([{ film_id: filmA, amount: 5 }]);
});

test("money spent in a closed week lowers the cap in the next", async () => {
  ok(await place(week1, [{ film_id: filmA, amount: 60 }]));
  await moveWeek(week1, -3);
  const next = await addFilm(commissionerClient, week2, "Next");

  expect(await remaining()).toBe(40);
  await expectRefusal(
    place(week2, [{ film_id: next, amount: 41 }]),
    "You can bid up to $40 on this week; these bids add up to $41."
  );
  ok(await place(week2, [{ film_id: next, amount: 40 }]));
});

test("bids on weeks 4 and 7 leave $35 for week 2", async () => {
  await resetSeasons();
  const { weekIds } = await startSeason(commissionerClient, { week_count: 7 });
  const [spent, two, four, seven] = [
    await addFilm(commissionerClient, weekIds[0], "Spent"),
    await addFilm(commissionerClient, weekIds[1], "Two"),
    await addFilm(commissionerClient, weekIds[3], "Four"),
    await addFilm(commissionerClient, weekIds[6], "Seven"),
  ];
  ok(await place(weekIds[0], [{ film_id: spent, amount: 40 }]));
  await moveWeek(weekIds[0], -1);
  ok(await place(weekIds[3], [{ film_id: four, amount: 15 }]));
  ok(await place(weekIds[6], [{ film_id: seven, amount: 10 }]));
  await expectRefusal(
    place(weekIds[1], [{ film_id: two, amount: 36 }]),
    "You can bid up to $35 on this week; these bids add up to $36."
  );
  ok(await place(weekIds[1], [{ film_id: two, amount: 35 }]));
});

test("two simultaneous sets of bids leave exactly one", async () => {
  const set = (a: number | null, b: number | null) => [
    { film_id: filmA, amount: a },
    { film_id: filmB, amount: b },
  ];
  for (let round = 0; round < 8; round++) {
    ok(await place(week1, set(null, null)));
    const results = await Promise.all([
      place(week1, set(60, null)),
      place(week1, set(null, 60)),
    ]);
    results.forEach(ok);
    expect([
      [{ film_id: filmA, amount: 60 }],
      [{ film_id: filmB, amount: 60 }],
    ]).toContainEqual(await storedBids());
  }
});

test("two weeks saved at the same moment can't spend the same money", async () => {
  const later = await addFilm(commissionerClient, week2, "Later");
  const results = await Promise.all([
    place(week1, [{ film_id: filmA, amount: 60 }]),
    place(week2, [{ film_id: later, amount: 60 }]),
  ]);
  expect(results.filter(({ error }) => error === null)).toHaveLength(1);
  expect(results.find(({ error }) => error)?.error).toMatchObject({
    code: "P0001",
    message: "You can bid up to $40 on this week; these bids add up to $60.",
  });
});

test("a page from before a film moved can't wipe its bid or spend it twice", async () => {
  const later = await addFilm(commissionerClient, week2, "Later");
  ok(await place(week1, [{ film_id: filmA, amount: 60 }, { film_id: filmB, amount: null }]));
  ok(await commissionerClient.rpc("move_film", { film_id: filmA, week_id: week2 }));

  await expectRefusal(place(week2, [{ film_id: later, amount: 60 }]), CHANGED);
  await expectRefusal(place(week1, [{ film_id: filmA, amount: 5 }]), CHANGED);
  expect(await storedBids()).toEqual([{ film_id: filmA, amount: 60 }]);

  // A blank for the film that left is ignored; its $60 is still held.
  ok(await place(week1, [{ film_id: filmA, amount: null }, { film_id: filmB, amount: 40 }]));
  expect(await storedBids()).toEqual([
    { film_id: filmA, amount: 60 },
    { film_id: filmB, amount: 40 },
  ]);
});

test("a save leaves a bid on a removed film alone, and its money is free at once", async () => {
  ok(await place(week1, [{ film_id: filmA, amount: 60 }, { film_id: filmB, amount: 40 }]));
  ok(await commissionerClient.rpc("remove_film", { film_id: filmA }));
  expect(await available(week2)).toBe(60);

  ok(await place(week1, [{ film_id: filmB, amount: 100 }]));
  // A page from before the removal sends the film too, now cleared.
  ok(await place(week1, [{ film_id: filmA, amount: null }, { film_id: filmB, amount: 99 }]));
  expect(await storedBids()).toEqual([
    { film_id: filmB, amount: 99 },
    { film_id: filmA, amount: 60 },
  ]);
});

test("a moved film takes its bids along, there and back, still sealed", async () => {
  const later = await addFilm(commissionerClient, week2, "Later");
  let amounts = { bidder: 30, rival: 20 };
  const onFilm = (amount: number) => [{ film_id: filmA, amount }];
  ok(await place(week1, onFilm(amounts.bidder)));
  ok(await place(week1, onFilm(amounts.rival), rivalClient));

  for (const week of [week2, week1]) {
    ok(await moveFilm(filmA, week));

    const bid = { week_id: week, film_id: filmA, won: false };
    const mine = { ...bid, player_id: bidder.id, amount: amounts.bidder };
    const theirs = { ...bid, player_id: rival.id, amount: amounts.rival };
    expect(ok(await seasonBids(bidderClient))).toEqual([mine]);
    expect(ok(await seasonBids(rivalClient))).toEqual([theirs]);
    expect(ok(await seasonBids(commissionerClient))).toEqual([]);
    expect(await available(week3)).toBe(100 - amounts.bidder);
    expect(await available(week3, rivalClient)).toBe(100 - amounts.rival);

    amounts = { bidder: amounts.bidder + 1, rival: amounts.rival + 1 };
    ok(await place(week, onFilm(amounts.bidder)));
    ok(await place(week, onFilm(amounts.rival), rivalClient));
  }

  // Nobody else's page is refused, which would show that the film has bids.
  ok(await moveFilm(filmA, week2));
  ok(await place(week2, [{ film_id: later, amount: 5 }], commissionerClient));
});

/**
 * Queues `first`, then a bid, behind a held season lock, so the two run back to
 * back in that order. Returns the bid's result.
 */
async function raceBid(
  first: () => PromiseLike<{ error: unknown }>,
  {
    prepare = async () => {},
    bid = () => place(week1, [{ film_id: filmA, amount: 5 }]),
  }: { prepare?: () => Promise<void>; bid?: () => ReturnType<typeof place> } = {}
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
  const giveUp = Date.now() + 40_000;
  while (await answers()) {
    if (Date.now() > giveUp) throw new Error("The season lock was never held.");
  }

  await prepare();
  const firstDone = Promise.resolve(first());
  await sleepUntil(Date.now() + 700);
  const result = await bid();
  expect((await firstDone).error).toBeNull();
  await released;
  return result;
}

test("a bid racing remove_film can't land on the removed film", async () => {
  const bid = raceBid(() => commissionerClient.rpc("remove_film", { film_id: filmA }));
  await expectRefusal(bid, "Backrooms was removed");
  expect(await storedBids()).toEqual([]);
}, 120_000);

test("a bid racing move_film can't land on the film that left", async () => {
  const bid = raceBid(() => moveFilm(filmA, week2));
  await expectRefusal(bid, CHANGED);
  expect(await storedBids()).toEqual([]);
}, 120_000);

test("a bid racing close_week can't land after the reveal", async () => {
  const bid = raceBid(() => commissionerClient.rpc("close_week", { week_id: week1 }));
  await expectRefusal(bid, "Bidding for this week has closed.");
  expect(await storedBids()).toEqual([]);
}, 120_000);

test("a week closing early while another is saved doesn't free its money", async () => {
  const later = await addFilm(commissionerClient, week2, "Later");
  ok(await place(week1, [{ film_id: filmA, amount: 60 }]));
  const bid = raceBid(() => commissionerClient.rpc("close_week", { week_id: week1 }), {
    bid: () => place(week2, [{ film_id: later, amount: 41 }]),
  });
  await expectRefusal(bid, "You can bid up to $40 on this week; these bids add up to $41.");
  expect(await storedBids()).toEqual([{ film_id: filmA, amount: 60 }]);
}, 120_000);

test("a bid racing end_season can't land in the ended season", async () => {
  await moveWeek(week2, -7);
  await moveWeek(week3, -5);
  const bid = raceBid(
    () => commissionerClient.rpc("end_season", { season_id: seasonId }),
    { prepare: () => moveWeek(week1, -1) }
  );
  await expectRefusal(bid, "This season has ended.");
  expect(await storedBids()).toEqual([]);
}, 120_000);

test("bids are sealed until the close, from the commissioner too", async () => {
  ok(await place(week1, [{ film_id: filmA, amount: 11 }]));
  const bid = { week_id: week1, film_id: filmA, player_id: bidder.id, amount: 11 };

  for (const client of [rivalClient, commissionerClient]) {
    expect(ok(await seasonBids(client))).toEqual([]);
    expect(await remaining(client)).toBe(100);
  }
  expect(ok(await seasonBids(bidderClient))).toEqual([{ ...bid, won: false }]);

  await moveWeek(week1, -1);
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
  await moveWeek(week1, -1);
  expect(
    ok(await seasonBids(bidderClient)).map(({ film_id, player_id }) => ({
      film_id,
      player_id,
    }))
  ).toEqual(inOrder);
});

test("bids can't be read directly, or through the films they are on", async () => {
  ok(await place(week1, [{ film_id: filmA, amount: 11 }]));
  await moveWeek(week1, -1);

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
  const later = await addFilm(commissionerClient, week2, "Later");
  ok(await place(week2, [{ film_id: later, amount: 25 }]));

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
