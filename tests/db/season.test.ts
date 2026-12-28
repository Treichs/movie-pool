import { beforeAll, beforeEach, expect, test } from "vitest";

import { formatTorontoTime } from "@/lib/format";
import type { SupabaseClient } from "@/lib/supabase";

import {
  addFilm,
  addDays,
  admin,
  anon,
  createPlayer,
  expectRefusal,
  fromNow,
  moveWeek,
  ok,
  resetDb,
  resetSeasons,
  SEASON,
  signIn,
  springStart,
  startSeason,
  torontoMoment,
  type TestPlayer,
} from "./helpers";

const NOBODY = "00000000-0000-0000-0000-000000000000";

let commissioner: TestPlayer;
let bidder: TestPlayer;
let commissionerClient: SupabaseClient;
let bidderClient: SupabaseClient;

beforeAll(async () => {
  await resetDb();
  commissioner = await createPlayer("Commissioner", { isCommissioner: true });
  bidder = await createPlayer("Bidder");
  commissionerClient = await signIn(commissioner);
  bidderClient = await signIn(bidder);
});

beforeEach(resetSeasons);

const weeksOf = async (seasonId: string) =>
  ok(
    await admin
      .from("weeks")
      .select("number, weekend_of, closes_at")
      .eq("season_id", seasonId)
      .order("number")
  );

const setClose = (
  week_id: string,
  closes_at: string | null,
  client = commissionerClient
) => client.rpc("set_week_close", { week_id, closes_at });

const closeWeek = (week_id: string, client = commissionerClient) =>
  client.rpc("close_week", { week_id });

const bid = (week_id: string, film_id: string, amount: number) =>
  bidderClient.rpc("place_bids", { week_id, bids: [{ film_id, amount }] });

test("create_season fills in the defaults and stores the payouts", async () => {
  const { payouts, ...settings } = {
    ...SEASON,
    payouts: [
      { place: 1, percent: 75 },
      { place: 2, percent: 25 },
    ],
  };
  const { seasonId } = await startSeason(commissionerClient, { payouts });

  expect(
    ok(await admin.from("seasons").select().eq("id", seasonId).single())
  ).toMatchObject({
    ...settings,
    bankroll: 100,
    min_bid: 1,
    tiers: 3,
    close_dow: 4,
    close_time: "12:00:00",
    reminder_hours: 24,
    ended_at: null,
  });
  expect(
    ok(
      await admin
        .from("season_payouts")
        .select("place, percent")
        .eq("season_id", seasonId)
        .order("place")
    )
  ).toEqual(payouts);
});

test("create_season keeps the settings it is given", async () => {
  const settings = {
    bankroll: 200,
    min_bid: 2,
    tiers: 4,
    close_dow: 3,
    close_time: "20:00:00",
    reminder_hours: 12,
  };
  const { seasonId } = await startSeason(commissionerClient, settings);

  expect(
    ok(await admin.from("seasons").select().eq("id", seasonId).single())
  ).toMatchObject(settings);
  expect((await weeksOf(seasonId))[0]).toEqual({
    number: 1,
    weekend_of: SEASON.starts_on,
    closes_at: torontoMoment(`${addDays(SEASON.starts_on, -2)}T20:00`),
  });
});

test("weeks keep noon across DST", async () => {
  // Toronto springs forward on a Sunday between weeks 2 and 3: noon is 17:00Z before, 16:00Z after.
  const start = springStart();
  const { seasonId } = await startSeason(commissionerClient, { starts_on: start });

  const week = (number: number, noonUtc: string) => {
    const friday = addDays(start, 7 * (number - 1));
    return {
      number,
      weekend_of: friday,
      closes_at: `${addDays(friday, -1)}T${noonUtc}:00:00+00:00`,
    };
  };
  expect(await weeksOf(seasonId)).toEqual([week(1, "17"), week(2, "17"), week(3, "16")]);
});

test("every week takes bids as soon as the season is created", async () => {
  const { weekIds } = await startSeason(commissionerClient);
  for (const [index, weekId] of weekIds.entries()) {
    const film = await addFilm(commissionerClient, weekId, `Film ${index + 1}`);
    ok(await bid(weekId, film, 10));
  }
  expect(ok(await admin.from("bids").select("week_id"))).toHaveLength(weekIds.length);
});

test("create_season refuses a second open season", async () => {
  const create = (settings = {}) =>
    commissionerClient.rpc("create_season", { p: { ...SEASON, ...settings } });

  ok(await create());
  await expectRefusal(create({ starts_on: "2028-03-03" }), "season is still open");
  expect(ok(await admin.from("seasons").select())).toHaveLength(1);
});

test("create_season refuses a start whose first week has already closed", async () => {
  await expectRefusal(
    commissionerClient.rpc("create_season", { p: { ...SEASON, starts_on: "2026-12-18" } }),
    "Bidding for that weekend has already closed. Choose a later Friday."
  );
  expect(ok(await admin.from("seasons").select())).toEqual([]);
});

test.each([
  ["none", null],
  ["95%", [{ place: 1, percent: 70 }, { place: 2, percent: 25 }]],
  ["105%", [{ place: 1, percent: 80 }, { place: 2, percent: 25 }]],
])("create_season refuses a split of %s", async (_total, payouts) => {
  await expectRefusal(
    commissionerClient.rpc("create_season", { p: { ...SEASON, payouts } }),
    "The paid places must add up to 100%."
  );
  expect(ok(await admin.from("seasons").select())).toEqual([]);
});

test("set_week_close moves a close, and refuses one that can't work", async () => {
  const { seasonId, weekIds } = await startSeason(commissionerClient);
  const [first, second, third] = (await weeksOf(seasonId)).map((week) => week.closes_at);
  const minutesFrom = (time: string, minutes: number) =>
    new Date(Date.parse(time) + minutes * 60_000).toISOString();

  // Earlier and later, up to a minute from the weeks on either side.
  for (const closes_at of [minutesFrom(first, 1), minutesFrom(third, -1)]) {
    ok(await setClose(weekIds[1], closes_at));
    expect(Date.parse((await weeksOf(seasonId))[1].closes_at)).toBe(Date.parse(closes_at));
  }
  ok(await setClose(weekIds[1], second));

  const after = (number: number, closes_at: string) =>
    `Week ${number} closes ${formatTorontoTime(closes_at)}. This week must close after that.`;
  const before = (number: number, closes_at: string) =>
    `Week ${number} closes ${formatTorontoTime(closes_at)}. This week must close before that.`;
  for (const minutes of [0, 1]) {
    await expectRefusal(setClose(weekIds[1], minutesFrom(first, -minutes)), after(1, first));
    await expectRefusal(setClose(weekIds[1], minutesFrom(third, minutes)), before(3, third));
  }
  // Past two weeks at once, it names the one next to it.
  await expectRefusal(setClose(weekIds[2], fromNow(1)), after(2, second));
  await expectRefusal(setClose(weekIds[0], minutesFrom(third, 1)), before(2, second));

  await expectRefusal(setClose(weekIds[0], fromNow(-1)), "The close must be in the future.");
  await expectRefusal(setClose(weekIds[0], null), "Enter a closing time.");
  await expectRefusal(setClose(NOBODY, fromNow(1)), "That week does not exist.");
  expect((await weeksOf(seasonId)).map((week) => week.closes_at)).toEqual([
    first,
    second,
    third,
  ]);

  await moveWeek(weekIds[0], -1);
  await expectRefusal(
    setClose(weekIds[0], fromNow(1)),
    "Bidding for this week has closed, so its time can't change."
  );
});

test("close_week reveals the next week to close at once, and only that one", async () => {
  const { seasonId, weekIds } = await startSeason(commissionerClient);
  const film = await addFilm(commissionerClient, weekIds[0], "Backrooms");
  const later = await addFilm(commissionerClient, weekIds[1], "Later");
  ok(await bid(weekIds[0], film, 11));
  ok(await bid(weekIds[1], later, 5));
  const seen = async () =>
    ok(await commissionerClient.rpc("season_bids", { p_season_id: seasonId }));

  await expectRefusal(closeWeek(weekIds[1]), "Week 1 closes first.");
  await expectRefusal(closeWeek(NOBODY), "That week does not exist.");
  expect(await seen()).toEqual([]);

  ok(await closeWeek(weekIds[0]));
  await expectRefusal(bid(weekIds[0], film, 12), "Bidding for this week has closed.");
  expect(await seen()).toEqual([
    { week_id: weekIds[0], film_id: film, player_id: bidder.id, amount: 11, won: true },
  ]);

  await expectRefusal(closeWeek(weekIds[0]), "Bidding for this week has closed.");
  ok(await bid(weekIds[1], later, 6));
});

test("end_season refunds unscored films, then nothing can change", async () => {
  const { seasonId, weekIds } = await startSeason(commissionerClient);
  const scored = await addFilm(commissionerClient, weekIds[0], "Scored");
  const pending = await addFilm(commissionerClient, weekIds[0], "Pending");
  const neverScored = await addFilm(commissionerClient, weekIds[0], "Never scored");
  ok(
    await bidderClient.rpc("place_bids", {
      week_id: weekIds[0],
      bids: [
        { film_id: scored, amount: 10 },
        { film_id: pending, amount: 20 },
        { film_id: neverScored, amount: 30 },
      ],
    })
  );
  const remaining = async () =>
    ok(
      await bidderClient.rpc("remaining_budget", {
        season_id: seasonId,
        player_id: bidder.id,
      })
    );
  const score = (film_id: string, tomatometer: number | null) =>
    commissionerClient.rpc("record_scores", {
      week_id: weekIds[0],
      scores: [{ film_id, gross_m: 50, tomatometer }],
    });
  const end = (season_id: string) =>
    commissionerClient.rpc("end_season", { season_id });

  await moveWeek(weekIds[0], -7);
  await moveWeek(weekIds[1], -5);
  ok(await score(scored, 80));
  ok(await score(pending, null));
  expect(await remaining()).toBe(40);

  await expectRefusal(end(seasonId), "last week");
  await expectRefusal(end(NOBODY), "That season does not exist.");
  await moveWeek(weekIds[2], -3);
  ok(await end(seasonId));

  expect(await remaining()).toBe(90);
  expect(
    ok(await admin.from("films").select("id").is("removed_at", null))
  ).toEqual([{ id: scored }]);

  const ended = "This season has ended.";
  await expectRefusal(end(seasonId), ended);
  await expectRefusal(score(scored, 81), ended);
  await expectRefusal(score(pending, 81), ended);
  await expectRefusal(setClose(weekIds[2], fromNow(1)), ended);
  await expectRefusal(closeWeek(weekIds[2]), ended);
  await expectRefusal(
    commissionerClient.rpc("remove_film", { film_id: scored }),
    ended
  );
  await expectRefusal(
    commissionerClient.rpc("add_film", {
      week_id: weekIds[2],
      tmdb_id: 900,
      title: "Late",
      poster_path: null,
      release_date: null,
    }),
    ended
  );
  await expectRefusal(
    bidderClient.rpc("place_bids", { week_id: weekIds[2], bids: [] }),
    ended
  );

  // The next season can start.
  ok(
    await commissionerClient.rpc("create_season", {
      p: { ...SEASON, starts_on: "2028-03-03" },
    })
  );
});

test("a plain player can't run the season", async () => {
  const { seasonId, weekIds } = await startSeason(commissionerClient);
  const refusal = "Only the commissioner";
  await expectRefusal(bidderClient.rpc("create_season", { p: SEASON }), refusal);
  await expectRefusal(setClose(weekIds[0], fromNow(1), bidderClient), refusal);
  await expectRefusal(closeWeek(weekIds[0], bidderClient), refusal);
  await expectRefusal(
    bidderClient.rpc("move_film", { film_id: NOBODY, week_id: weekIds[0] }),
    refusal
  );
  await expectRefusal(
    bidderClient.rpc("end_season", { season_id: seasonId }),
    refusal
  );
  await expectRefusal(
    bidderClient.rpc("transfer_commissioner", { player_id: bidder.id }),
    refusal
  );
});

test("nobody signed out can call any function", async () => {
  const client = anon();
  const calls = {
    create_season: client.rpc("create_season", { p: SEASON }),
    set_week_close: setClose(NOBODY, fromNow(1), client),
    close_week: closeWeek(NOBODY, client),
    move_film: client.rpc("move_film", { film_id: NOBODY, week_id: NOBODY }),
    add_film: client.rpc("add_film", {
      week_id: NOBODY,
      tmdb_id: 1,
      title: "x",
      poster_path: null,
      release_date: null,
    }),
    remove_film: client.rpc("remove_film", { film_id: NOBODY }),
    record_scores: client.rpc("record_scores", { week_id: NOBODY, scores: [] }),
    place_bids: client.rpc("place_bids", { week_id: NOBODY, bids: [] }),
    available_budget: client.rpc("available_budget", { week_id: NOBODY }),
    remaining_budget: client.rpc("remaining_budget", {
      season_id: NOBODY,
      player_id: NOBODY,
    }),
    season_bids: client.rpc("season_bids", { p_season_id: NOBODY }),
    transfer_commissioner: client.rpc("transfer_commissioner", { player_id: NOBODY }),
    end_season: client.rpc("end_season", { season_id: NOBODY }),
    current_player_id: client.rpc("current_player_id"),
    is_commissioner: client.rpc("is_commissioner"),
  };
  for (const [name, call] of Object.entries(calls)) {
    expect((await call).error, name).toMatchObject({
      code: "42501",
      message: `permission denied for function ${name}`,
    });
  }
});

// Last: the role changes hands.
test("transfer_commissioner leaves exactly one commissioner", async () => {
  const transfer = (player_id: string) =>
    commissionerClient.rpc("transfer_commissioner", { player_id });
  const commissioners = async () =>
    ok(await admin.from("players").select("id").eq("is_commissioner", true));
  const { id: noLogin } = ok(
    await admin
      .from("players")
      .insert({ email: "no-login@db-test.example.com", display_name: "No login" })
      .select("id")
      .single()
  );

  await expectRefusal(transfer(NOBODY), "That player does not exist.");
  await expectRefusal(transfer(noLogin), "hasn't signed in yet");
  // On the list with a sign-in made for them, but never signed in: maybe a typo.
  const neverSignedIn = await createPlayer("Never signed in");
  await expectRefusal(transfer(neverSignedIn.id), "Never signed in hasn't signed in yet.");
  await expectRefusal(transfer(commissioner.id), "already the commissioner");
  expect(await commissioners()).toEqual([{ id: commissioner.id }]);

  ok(await transfer(bidder.id));
  expect(await commissioners()).toEqual([{ id: bidder.id }]);
  await expectRefusal(transfer(commissioner.id), "Only the commissioner");
});
