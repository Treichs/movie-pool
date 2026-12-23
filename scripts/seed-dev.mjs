// Fill the test project with fake players, a running season and two ended ones. Safe
// to run again: it replaces those seasons and leaves everyone else alone.
// Run: npm run seed:dev                (the first fake player is commissioner)
//      npm run seed:dev -- <email>     (this address is commissioner)
import { createClient } from "@supabase/supabase-js";

const SEASON = "Fake season (seed:dev)";
const PAST_SEASON = "Fake past season (seed:dev)";
const FIRST_SEASON = "Fake first season (seed:dev)";
const DOMAIN = "@seed-dev.example.com";
const FAKES = ["Fake Fiona", "Fake Gus", "Fake Hana", "Fake Ivan", "Fake Judy"];
const emailOf = (name) => name.toLowerCase().replace(" ", ".") + DOMAIN;

const DAY = 86_400_000;
const daysFrom = (date, days) => new Date(date.getTime() + days * DAY);
const dateOnly = (date) => date.toISOString().slice(0, 10);

// Noon in Toronto, an hour later in summer. The open week closes four days from
// today whatever the weekday, so there is always one to bid on.
const today = new Date(`${dateOnly(new Date())}T17:00:00Z`);
const closes = daysFrom(today, 4);
const friday = daysFrom(closes, (12 - closes.getUTCDay()) % 7);

// `week` counts from the open one. Bids go to FAKES in order; null is no bid.
const WEEKS = [
  {
    week: -2,
    films: [
      // A tie at the third and last winning amount.
      { title: "The Tie at Six", gross_m: 81.4, tomatometer: 89, bids: [11, 8, 6, 6, 4] },
      { title: "Cheap Thrills Two", gross_m: 9.25, tomatometer: 41, bids: [1, 0, 1, null, 2] },
      { title: "Gone by Friday", removed: true, bids: [5, null, 9, null, null] },
    ],
  },
  {
    week: -1,
    films: [
      // Leaves two pairs tied in the standings: Gus and Ivan, Fiona and Hana.
      { title: "Loud Robots", gross_m: 44.1, tomatometer: 63, bids: [null, 12, 3, 10, 9] },
      { title: "No Reviews Yet", gross_m: 6.8, tomatometer: null, bids: [2, null, null, 7, 1] },
    ],
  },
  {
    week: 0,
    films: [
      {
        title: "Fight Club",
        poster_path: "/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg",
        bids: [7, 3, null, null, null],
      },
      { title: "Midnight at the Lighthouse", bids: [null, 4, 5, null, null] },
      { title: "Paws and Order", bids: [2, null, null, 0, null] },
      {
        title: "The Extraordinarily Long Title of a Film That Keeps Going",
        bids: [null, null, 6, null, null],
      },
    ],
  },
  { week: 1, films: [{ title: "Next Week's Big One" }, { title: "Quiet Little Drama" }] },
  { week: 2, films: [] },
];

// Fiona and Hana tie for 1st.
const PAST_WEEKS = [
  {
    week: -6,
    films: [
      { title: "Last Year's Hit", gross_m: 60, tomatometer: 90, bids: [20, 15, 15, null, 4] },
      { title: "The Flop", gross_m: 2.5, tomatometer: 20, bids: [null, 8, null, 5, 1] },
    ],
  },
  {
    week: -5,
    films: [
      { title: "Late Bloomer", gross_m: 12.4, tomatometer: 75, bids: [3, null, 2, 6, 1] },
      { title: "Never Reviewed", removed: true, bids: [null, 4, null, null, null] },
    ],
  },
];

// Hana wins alone. Ivan's 27 points for $2 ties Judy's 54 for $4 in the season
// after; Gus's 27 for $1 is better but at the minimum, so it holds no record.
const FIRST_WEEKS = [
  {
    week: -12,
    films: [
      { title: "Penny Stock", gross_m: 30, tomatometer: 90, bids: [null, 1, 5, 2, null] },
      { title: "Sleeper", gross_m: 20, tomatometer: 60, bids: [0, null, 3, null, 4] },
    ],
  },
  {
    week: -11,
    films: [{ title: "Also Ran", gross_m: 5, tomatometer: 40, bids: [null, null, 1, null, 2] }],
  },
];

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

async function run(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

function refuseUnlessTestProject() {
  const urlRef = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0];
  const testRef = process.env.TEST_SUPABASE_REF;
  if (!testRef || urlRef !== testRef) {
    throw new Error(
      `Refused: .env.local points at ${urlRef}, TEST_SUPABASE_REF is ${testRef}.`
    );
  }
}

async function deleteSeededSeason() {
  const open = await run(supabase.from("seasons").select("name").is("ended_at", null));
  if (open.length && open[0].name !== SEASON) {
    throw new Error(`Refused: "${open[0].name}" is running and this script didn't make it.`);
  }
  const seasons = await run(
    supabase.from("seasons").select("id, weeks(id)").in("name", [SEASON, PAST_SEASON, FIRST_SEASON])
  );
  for (const { id, weeks } of seasons) {
    const weekIds = weeks.map((week) => week.id);
    await run(supabase.from("email_log").delete().in("week_id", weekIds));
    await run(supabase.from("bids").delete().in("week_id", weekIds));
    for (const table of ["films", "weeks", "season_dues", "season_payouts"]) {
      await run(supabase.from(table).delete().eq("season_id", id));
    }
    await run(supabase.from("seasons").delete().eq("id", id));
  }
}

/** The players row for this email, created with its auth user if missing. */
async function ensurePlayer(users, email, displayName) {
  const fake = email.endsWith(DOMAIN);
  const [existing] = await run(supabase.from("players").select("*").eq("email", email));
  if (existing?.user_id && !fake) return existing;
  let user = users.find((found) => found.email === email);
  if (!user) {
    // Creating a user this way sends no email.
    const created = await run(
      supabase.auth.admin.createUser({ email, email_confirm: true })
    );
    user = created.user;
  }
  const row = {
    user_id: user.id,
    email,
    display_name: (!fake && existing?.display_name) || displayName,
  };
  return run(
    supabase.from("players").upsert(row, { onConflict: "email" }).select().single()
  );
}

/** Gives the role to `wanted`, unless someone this script didn't make holds it. */
async function chooseCommissioner(wanted) {
  const [current] = await run(
    supabase.from("players").select("*").eq("is_commissioner", true)
  );
  if (current && current.id !== wanted.id) {
    if (!current.email.endsWith(DOMAIN)) return current;
    await run(
      supabase.from("players").update({ is_commissioner: false }).eq("id", current.id)
    );
  }
  await run(
    supabase.from("players").update({ is_commissioner: true }).eq("id", wanted.id)
  );
  return wanted;
}

/** Straight into the tables: the functions refuse bids and films in the past. */
async function seedSeason(name, plan, fakes, endedAt) {
  const season = await run(
    supabase
      .from("seasons")
      .insert({
        name,
        starts_on: dateOnly(daysFrom(friday, 7 * plan[0].week)),
        week_count: plan.length,
        previews_counted: true,
        buy_in: 50,
        best_prize: 10,
        dessert_penalty: 10,
        ended_at: endedAt,
      })
      .select()
      .single()
  );

  await run(
    supabase.from("season_payouts").insert(
      [150, 60, 40].map((amount, index) => ({
        season_id: season.id,
        place: index + 1,
        amount,
      }))
    )
  );

  let tmdbId = 990_000_001;
  for (const [index, { week, films }] of plan.entries()) {
    const closesAt = daysFrom(closes, 7 * week);
    const { id: weekId } = await run(
      supabase
        .from("weeks")
        .insert({
          season_id: season.id,
          number: index + 1,
          weekend_of: dateOnly(daysFrom(friday, 7 * week)),
          opens_at: daysFrom(closesAt, -5).toISOString(),
          closes_at: closesAt.toISOString(),
        })
        .select()
        .single()
    );

    for (const { bids = [], removed, ...film } of films) {
      const scored = film.tomatometer != null;
      const { id: filmId } = await run(
        supabase
          .from("films")
          .insert({
            ...film,
            season_id: season.id,
            week_id: weekId,
            tmdb_id: tmdbId++,
            release_date: dateOnly(daysFrom(friday, 7 * week)),
            removed_at: removed ? daysFrom(closesAt, -1).toISOString() : null,
            scored_at: scored ? daysFrom(closesAt, 4).toISOString() : null,
          })
          .select()
          .single()
      );
      const rows = bids.flatMap((amount, player) =>
        amount === null
          ? []
          : [{ week_id: weekId, film_id: filmId, player_id: fakes[player].id, amount }]
      );
      if (rows.length) await run(supabase.from("bids").insert(rows));
    }
  }
}

async function main() {
  refuseUnlessTestProject();
  const email = process.argv[2]?.trim().toLowerCase();
  if (email && !/^\S+@\S+\.\S+$/.test(email)) {
    throw new Error("Usage: npm run seed:dev -- <email>");
  }

  await deleteSeededSeason();

  const { users } = await run(supabase.auth.admin.listUsers({ perPage: 1000 }));
  const fakes = [];
  for (const name of FAKES) fakes.push(await ensurePlayer(users, emailOf(name), name));
  const wanted = email
    ? (fakes.find((fake) => fake.email === email) ??
      (await ensurePlayer(users, email, email.split("@")[0])))
    : fakes[0];
  const commissioner = await chooseCommissioner(wanted);

  await seedSeason(FIRST_SEASON, FIRST_WEEKS, fakes, daysFrom(closes, -73).toISOString());
  await seedSeason(PAST_SEASON, PAST_WEEKS, fakes, daysFrom(closes, -30).toISOString());
  await seedSeason(SEASON, WEEKS, fakes, null);

  console.log(`Seeded "${FIRST_SEASON}", "${PAST_SEASON}" and "${SEASON}". Bidding is open until ${closes.toISOString()}.`);
  console.log(`Commissioner: ${commissioner.email}`);
  console.log(`Fake players: ${fakes.map((fake) => fake.email).join(", ")}`);
  console.log("Sign in with: npm run dev:sign-in -- <email>");
}

// Not process.exit(): straight after a fetch it crashes Node on Windows.
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
