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
let week2: string;
let filmId: string;

beforeAll(async () => {
  await resetDb();
  const commissioner = await createPlayer("Commissioner", { isCommissioner: true });
  bidder = await createPlayer("Bidder");
  commissionerClient = await signIn(commissioner);
  bidderClient = await signIn(bidder);
});

// Every test starts with every week open and an $11 bid on week 1's one film.
beforeEach(async () => {
  await resetSeasons();
  ({
    seasonId,
    weekIds: [week1, week2],
  } = await startSeason(commissionerClient));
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

type Row = { film_id: string; gross_m: number | null; tomatometer: number | null };
const row = (
  gross_m: number | null,
  tomatometer: number | null,
  film_id = filmId
): Row => ({ film_id, gross_m, tomatometer });
const score = (scores: Row[], week_id = week1, client = commissionerClient) =>
  client.rpc("record_scores", { week_id, scores });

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

  await moveWeek(week1, -1);
  await expectRefusal(add(week1, 901), "has closed");
});

test("a film moves only between two open weeks of its season", async () => {
  const move = (week_id: string, film_id = filmId) =>
    commissionerClient.rpc("move_film", { film_id, week_id });
  const weekOf = async () =>
    ok(await admin.from("films").select("week_id").eq("id", filmId).single()).week_id;

  await expectRefusal(move(week1), "Backrooms is already on week 1.");
  await expectRefusal(move(seasonId), "That week does not exist.");
  await expectRefusal(move(week2, seasonId), "That film does not exist.");

  const removed = ok(await add(week1, 900));
  ok(await commissionerClient.rpc("remove_film", { film_id: removed }));
  await expectRefusal(move(week2, removed), "Stray was removed, so it can't be moved.");

  await moveWeek(week2, -1);
  await expectRefusal(
    move(week2),
    "Bidding for week 2 has closed, so no film can move to it."
  );
  await moveWeek(week2, 48);
  await moveWeek(week1, -1);
  await expectRefusal(
    move(week2),
    "Bidding for week 1 has closed, so its films can't change."
  );
  await moveWeek(week1, 24);
  expect(await weekOf()).toBe(week1);

  ok(await move(week2));
  expect(await weekOf()).toBe(week2);
});

test("a film can't move to another season, or once its season has ended", async () => {
  ok(
    await admin
      .from("seasons")
      .update({ ended_at: new Date().toISOString() })
      .eq("id", seasonId)
      .select()
  );
  const { weekIds } = await startSeason(commissionerClient);
  const next = await addFilm(commissionerClient, weekIds[0], "Next");

  await expectRefusal(
    commissionerClient.rpc("move_film", { film_id: next, week_id: week2 }),
    "Next can only move to a week of its own season."
  );
  await expectRefusal(
    commissionerClient.rpc("move_film", { film_id: filmId, week_id: week2 }),
    "This season has ended."
  );
});

test("a removed film refunds its winners", async () => {
  const remaining = async () =>
    ok(
      await bidderClient.rpc("remaining_budget", {
        season_id: seasonId,
        player_id: bidder.id,
      })
    );
  await moveWeek(week1, -1);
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
  await expectRefusal(score([row(81.4, 89)]), "was removed");
  await expectRefusal(
    commissionerClient.rpc("remove_film", { film_id: seasonId }),
    "That film does not exist."
  );
});

test("a score is pending without a Tomatometer, then locks, and can be corrected", async () => {
  await moveWeek(week1, -1);

  ok(await score([row(81.4, null)]));
  expect(await film()).toMatchObject({
    gross_m: 81.4,
    tomatometer: null,
    scored_at: null,
  });

  ok(await score([row(81.4, 89)]));
  expect(await film()).toMatchObject({
    gross_m: 81.4,
    tomatometer: 89,
    scored_at: expect.any(String),
  });

  ok(await score([row(80, 0)]));
  expect(await film()).toMatchObject({
    gross_m: 80,
    tomatometer: 0,
    scored_at: expect.any(String),
  });

  ok(await score([row(80, null)]));
  expect(await film()).toMatchObject({ tomatometer: null, scored_at: null });
});

test("a score needs a closed week and a gross", async () => {
  await expectRefusal(score([row(81.4, 89)]), "hasn't closed yet");

  await moveWeek(week1, -1);
  await expectRefusal(score([row(null, 89)]), "Enter the opening weekend gross.");
  expect(await film()).toMatchObject({ gross_m: null, tomatometer: null });
});

test("a week's scores save together or not at all", async () => {
  const second = await addFilm(commissionerClient, week1, "Second");
  await moveWeek(week1, -1);

  await expectRefusal(
    score([row(81.4, 89), row(null, 50, second)]),
    "Enter the opening weekend gross."
  );
  expect(await film()).toMatchObject({ gross_m: null, tomatometer: null });
});

test("a blank row is skipped, but can't clear a saved gross", async () => {
  await moveWeek(week1, -1);

  ok(await score([row(null, null)]));
  expect(await film()).toMatchObject({
    gross_m: null,
    tomatometer: null,
    scored_at: null,
  });

  ok(await score([row(81.4, 89)]));
  await expectRefusal(score([row(null, null)]), "Enter the opening weekend gross.");
  expect(await film()).toMatchObject({ gross_m: 81.4, tomatometer: 89 });
});

test("saving again leaves an unchanged film's scored_at alone", async () => {
  const second = await addFilm(commissionerClient, week1, "Second");
  await moveWeek(week1, -1);
  const scoredAt = async (id: string) =>
    ok(await admin.from("films").select("scored_at").eq("id", id).single()).scored_at;

  ok(await score([row(81.4, 89), row(12, 50, second)]));
  const first = await scoredAt(filmId);
  const other = await scoredAt(second);

  ok(await score([row(81.4, 89), row(12, 51, second)]));
  expect(await scoredAt(filmId)).toBe(first);
  expect(await scoredAt(second)).not.toBe(other);
});

test("a gross is rounded to 2 decimals, and saving it again changes nothing", async () => {
  await moveWeek(week1, -1);

  ok(await score([row(81.456, 89)]));
  const saved = await film();
  expect(saved.gross_m).toBe(81.46);

  ok(await score([row(81.456, 89)]));
  expect(await film()).toEqual(saved);
});

test("scores are refused for the wrong week or film", async () => {
  const later = await addFilm(commissionerClient, week2, "Later");
  await expectRefusal(score([row(81.4, 89)]), "hasn't closed yet");

  await moveWeek(week1, -1);
  await expectRefusal(score([row(81.4, 89, later)]), "isn't on this week");
  await expectRefusal(score([row(81.4, 89)], seasonId), "That week does not exist.");

  ok(await commissionerClient.rpc("remove_film", { film_id: filmId }));
  await expectRefusal(score([row(null, null)]), "Backrooms was removed");
});

test("a plain player can't add, move, remove or score a film", async () => {
  await expectRefusal(add(week1, 900, bidderClient), "Only the commissioner");
  await expectRefusal(
    bidderClient.rpc("move_film", { film_id: filmId, week_id: week2 }),
    "Only the commissioner"
  );
  await moveWeek(week1, -1);
  await expectRefusal(
    bidderClient.rpc("remove_film", { film_id: filmId }),
    "Only the commissioner"
  );
  await expectRefusal(
    score([row(1, 1)], week1, bidderClient),
    "Only the commissioner"
  );
  expect(await film()).toMatchObject({ removed_at: null, gross_m: null });
});
