import { beforeAll, beforeEach, expect, test } from "vitest";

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
      .select("number, weekend_of, opens_at, closes_at")
      .eq("season_id", seasonId)
      .order("number")
  );

const setTimes = (
  week_id: string,
  opens: number,
  closes: number,
  client = commissionerClient
) =>
  client.rpc("set_week_times", {
    week_id,
    opens_at: fromNow(opens),
    closes_at: fromNow(closes),
  });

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
    open_dow: 1,
    open_time: "12:00:00",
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
    open_dow: 5,
    open_time: "09:30:00",
    close_dow: 3,
    close_time: "20:00:00",
    reminder_hours: 12,
  };
  const { seasonId } = await startSeason(commissionerClient, settings);

  expect(
    ok(await admin.from("seasons").select().eq("id", seasonId).single())
  ).toMatchObject(settings);
  // A Friday open is the Friday before, never the release day itself.
  expect((await weeksOf(seasonId))[0]).toEqual({
    number: 1,
    weekend_of: SEASON.starts_on,
    opens_at: torontoMoment(`${addDays(SEASON.starts_on, -7)}T09:30`),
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
      opens_at: `${addDays(friday, -4)}T${noonUtc}:00:00+00:00`,
      closes_at: `${addDays(friday, -1)}T${noonUtc}:00:00+00:00`,
    };
  };
  expect(await weeksOf(seasonId)).toEqual([week(1, "17"), week(2, "17"), week(3, "16")]);
});

test("create_season refuses a second open season and a backwards window", async () => {
  const create = (settings = {}) =>
    commissionerClient.rpc("create_season", { p: { ...SEASON, ...settings } });

  await expectRefusal(
    create({ open_dow: 4, close_dow: 1 }),
    "Bidding must open before it closes."
  );
  expect(ok(await admin.from("seasons").select())).toEqual([]);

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

test("create_season refuses weeks that overlap an earlier season", async () => {
  const { seasonId } = await startSeason(commissionerClient);
  ok(
    await admin
      .from("seasons")
      .update({ ended_at: fromNow(0) })
      .eq("id", seasonId)
      .select()
  );
  await expectRefusal(
    commissionerClient.rpc("create_season", { p: SEASON }),
    "These weeks overlap a week of an earlier season."
  );
});

test("set_week_times moves a week, and refuses times that can't work", async () => {
  const { seasonId, weekIds } = await startSeason(commissionerClient);

  const opens_at = fromNow(-1);
  const closes_at = fromNow(5);
  ok(
    await commissionerClient.rpc("set_week_times", {
      week_id: weekIds[0],
      opens_at,
      closes_at,
    })
  );
  const [week] = await weeksOf(seasonId);
  expect([week.opens_at, week.closes_at].map((time) => Date.parse(time))).toEqual(
    [opens_at, closes_at].map((time) => Date.parse(time))
  );

  await expectRefusal(setTimes(weekIds[0], -3, -1), "must be in the future");
  await expectRefusal(setTimes(weekIds[0], 2, 1), "must open before it closes");
  await expectRefusal(setTimes(weekIds[1], 4, 8), "overlaps another week");
  await expectRefusal(setTimes(NOBODY, 4, 8), "That week does not exist.");
  for (const missing of [{ opens_at: null }, { closes_at: null }]) {
    await expectRefusal(
      commissionerClient.rpc("set_week_times", {
        week_id: weekIds[0],
        opens_at,
        closes_at,
        ...missing,
      }),
      "Enter both an opening and a closing time."
    );
  }

  await moveWeek(weekIds[0], -2, -1);
  await expectRefusal(setTimes(weekIds[0], -2, 1), "has closed");
});

test("end_season refunds unscored films, then nothing can change", async () => {
  const { seasonId, weekIds } = await startSeason(commissionerClient);
  await moveWeek(weekIds[0], -8, 1);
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
    commissionerClient.rpc("record_score", { film_id, gross_m: 50, tomatometer });
  const end = (season_id: string) =>
    commissionerClient.rpc("end_season", { season_id });

  await moveWeek(weekIds[0], -8, -7);
  await moveWeek(weekIds[1], -6, -5);
  ok(await score(scored, 80));
  ok(await score(pending, null));
  expect(await remaining()).toBe(40);

  await expectRefusal(end(seasonId), "last week");
  await expectRefusal(end(NOBODY), "That season does not exist.");
  await moveWeek(weekIds[2], -4, -3);
  ok(await end(seasonId));

  expect(await remaining()).toBe(90);
  expect(
    ok(await admin.from("films").select("id").is("removed_at", null))
  ).toEqual([{ id: scored }]);

  const ended = "This season has ended.";
  await expectRefusal(end(seasonId), ended);
  await expectRefusal(score(scored, 81), ended);
  await expectRefusal(score(pending, 81), ended);
  await expectRefusal(setTimes(weekIds[2], 1, 2), ended);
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
  await expectRefusal(setTimes(weekIds[0], 1, 2, bidderClient), refusal);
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
    set_week_times: setTimes(NOBODY, 1, 2, client),
    add_film: client.rpc("add_film", {
      week_id: NOBODY,
      tmdb_id: 1,
      title: "x",
      poster_path: null,
      release_date: null,
    }),
    remove_film: client.rpc("remove_film", { film_id: NOBODY }),
    record_score: client.rpc("record_score", {
      film_id: NOBODY,
      gross_m: 1,
      tomatometer: 1,
    }),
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
