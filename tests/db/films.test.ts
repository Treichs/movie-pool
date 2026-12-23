import { beforeAll, beforeEach, expect, test } from "vitest";

import type { SupabaseClient } from "@/lib/supabase";

import {
  addFilm,
  admin,
  createPlayer,
  expectRefusal,
  moveWeek,
  ok,
  resetDb,
  resetSeasons,
  signIn,
  startSeason,
  type TestPlayer,
} from "./helpers";

let bidder: TestPlayer;
let commissionerClient: SupabaseClient;
let bidderClient: SupabaseClient;

let seasonId: string;
let week1: string;
let filmId: string;

beforeAll(async () => {
  await resetDb();
  const commissioner = await createPlayer("Commissioner", { isCommissioner: true });
  bidder = await createPlayer("Bidder");
  commissionerClient = await signIn(commissioner);
  bidderClient = await signIn(bidder);
});

// Every test starts with week 1 open and an $11 bid on its one film.
beforeEach(async () => {
  await resetSeasons();
  ({
    seasonId,
    weekIds: [week1],
  } = await startSeason(commissionerClient));
  await moveWeek(week1, -2, 2);
  filmId = await addFilm(commissionerClient, week1, "Backrooms");
  ok(
    await bidderClient.rpc("place_bids", {
      week_id: week1,
      bids: [{ film_id: filmId, amount: 11 }],
    })
  );
});

const film = async () =>
  ok(
    await admin
      .from("films")
      .select("gross_m, tomatometer, scored_at, removed_at")
      .eq("id", filmId)
      .single()
  );

const score = (gross_m: number | null, tomatometer: number | null) =>
  commissionerClient.rpc("record_score", { film_id: filmId, gross_m, tomatometer });

const add = (week_id: string, tmdb_id: number, client = commissionerClient) =>
  client.rpc("add_film", {
    week_id,
    tmdb_id,
    title: "Stray",
    poster_path: "/stray.jpg",
    release_date: "2027-03-05",
  });

test("add_film stores the film in the week", async () => {
  const id = ok(await add(week1, 900));
  expect(ok(await admin.from("films").select().eq("id", id).single())).toMatchObject({
    season_id: seasonId,
    week_id: week1,
    tmdb_id: 900,
    title: "Stray",
    poster_path: "/stray.jpg",
    release_date: "2027-03-05",
    removed_at: null,
    gross_m: null,
  });
});

test("a film can't join a season twice, a closed week, or a week that isn't there", async () => {
  ok(await add(week1, 900));
  await expectRefusal(add(week1, 900), "Stray is already in this season.");
  await expectRefusal(add(seasonId, 901), "That week does not exist.");

  await moveWeek(week1, -2, -1);
  await expectRefusal(add(week1, 901), "has closed");
});

test("a removed film refunds its winners", async () => {
  const remaining = async () =>
    ok(
      await bidderClient.rpc("remaining_budget", {
        season_id: seasonId,
        player_id: bidder.id,
      })
    );
  await moveWeek(week1, -2, -1);
  expect(await remaining()).toBe(89);
  expect(
    ok(await bidderClient.rpc("season_bids", { p_season_id: seasonId }))
  ).toMatchObject([{ film_id: filmId, amount: 11, won: true }]);

  ok(await commissionerClient.rpc("remove_film", { film_id: filmId }));
  expect(await remaining()).toBe(100);
  expect(
    ok(await bidderClient.rpc("season_bids", { p_season_id: seasonId }))
  ).toMatchObject([{ film_id: filmId, amount: 11, won: false }]);

  await expectRefusal(
    commissionerClient.rpc("remove_film", { film_id: filmId }),
    "already been removed"
  );
  await expectRefusal(score(81.4, 89), "was removed");
  await expectRefusal(
    commissionerClient.rpc("remove_film", { film_id: seasonId }),
    "That film does not exist."
  );
});

test("a score is pending without a Tomatometer, then locks, and can be corrected", async () => {
  await moveWeek(week1, -2, -1);

  ok(await score(81.4, null));
  expect(await film()).toMatchObject({
    gross_m: 81.4,
    tomatometer: null,
    scored_at: null,
  });

  ok(await score(81.4, 89));
  expect(await film()).toMatchObject({
    gross_m: 81.4,
    tomatometer: 89,
    scored_at: expect.any(String),
  });

  ok(await score(80, 0));
  expect(await film()).toMatchObject({
    gross_m: 80,
    tomatometer: 0,
    scored_at: expect.any(String),
  });

  ok(await score(80, null));
  expect(await film()).toMatchObject({ tomatometer: null, scored_at: null });
});

test("a score needs a closed week and a gross", async () => {
  await expectRefusal(score(81.4, 89), "hasn't closed yet");

  await moveWeek(week1, -2, -1);
  await expectRefusal(score(null, 89), "Enter the opening weekend gross.");
  expect(await film()).toMatchObject({ gross_m: null, tomatometer: null });
});

test("a plain player can't add, remove or score a film", async () => {
  await moveWeek(week1, -2, -1);
  await expectRefusal(add(week1, 900, bidderClient), "Only the commissioner");
  await expectRefusal(
    bidderClient.rpc("remove_film", { film_id: filmId }),
    "Only the commissioner"
  );
  await expectRefusal(
    bidderClient.rpc("record_score", { film_id: filmId, gross_m: 1, tomatometer: 1 }),
    "Only the commissioner"
  );
  expect(await film()).toMatchObject({ removed_at: null, gross_m: null });
});
