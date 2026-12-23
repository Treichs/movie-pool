import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { clock } from "@/lib/clock";
import { sendEmail } from "@/lib/email";
import { createAdminClient } from "@/lib/supabase/admin";
import { POST } from "./route";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/email", () => ({ SITE_URL: "https://example.test", sendEmail: vi.fn() }));

const SECRET = "s3cret-value";
const HOUR = 3_600_000;
const iso = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString();

type Row = Record<string, unknown>;
type Db = {
  season: Row | null;
  weeks: Row[];
  players: Row[];
  log: Row[];
  insertError?: { code: string; message: string };
  deleteError?: { code: string; message: string };
};

/** Answers the route's queries like PostgREST would, and records every write. */
function fakeAdmin(db: Db, events: unknown[][]) {
  const from = (table: string) => {
    let op = "select";
    let payload: unknown;
    let range: [number, number] | undefined;
    const builder: Record<string, unknown> = {};
    for (const name of ["select", "eq", "is", "lte", "gt", "in", "order", "match"]) {
      builder[name] = () => builder;
    }
    for (const name of ["insert", "delete"]) {
      builder[name] = (value: unknown) => {
        [op, payload] = [name, value];
        return builder;
      };
    }
    builder.range = (from: number, to: number) => {
      range = [from, to];
      return builder;
    };
    builder.maybeSingle = async () => ({ data: db.season, error: null });
    builder.then = (resolve: (value: unknown) => unknown) => {
      if (op === "insert") {
        events.push(["insert", payload]);
        return Promise.resolve({ error: db.insertError ?? null }).then(resolve);
      }
      if (op === "delete") {
        events.push(["delete", table]);
        return Promise.resolve({ error: db.deleteError ?? null }).then(resolve);
      }
      const rows = { weeks: db.weeks, players: db.players, email_log: db.log }[table] ?? [];
      const [start, end] = range ?? [0, rows.length];
      return Promise.resolve({ data: rows.slice(start, end + 1), error: null }).then(resolve);
    };
    return builder;
  };
  return { from };
}

const call = (authorization?: string) =>
  POST(
    new Request("http://localhost:3000/api/emails", {
      method: "POST",
      headers: authorization ? { authorization } : {},
    })
  );

let events: unknown[][];
let db: Db;

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", SECRET);
  events = [];
  db = {
    season: { id: "s1", reminder_hours: 24 },
    weeks: [
      {
        id: "w1",
        number: 2,
        opens_at: iso(-1),
        closes_at: iso(48),
        films: [
          { title: "Backrooms", removed_at: null },
          { title: "Gone", removed_at: iso(-0.5) },
        ],
      },
    ],
    players: [
      { id: "p1", email: "delivered@resend.dev" },
      { id: "p2", email: "delivered+two@resend.dev" },
    ],
    log: [{ week_id: "w1", kind: "opens", player_id: "p2" }],
  };
  vi.spyOn(clock, "now").mockReturnValue(0);
  vi.spyOn(clock, "sleep").mockResolvedValue();
  vi.mocked(createAdminClient).mockImplementation(
    () => fakeAdmin(db, events) as unknown as ReturnType<typeof createAdminClient>
  );
  vi.mocked(sendEmail).mockImplementation(async (to) => {
    events.push(["send", to]);
    return { ok: true };
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

test.each([
  ["no header", undefined],
  ["a wrong secret", "Bearer wrong"],
  ["the secret without Bearer", SECRET],
  ["a longer secret", `Bearer ${SECRET}x`],
])("%s gets 401 and nothing happens", async (_, authorization) => {
  const response = await call(authorization);
  expect(response.status).toBe(401);
  expect(createAdminClient).not.toHaveBeenCalled();
  expect(sendEmail).not.toHaveBeenCalled();
});

test("with CRON_SECRET unset, even an empty bearer gets 401", async () => {
  vi.stubEnv("CRON_SECRET", "");
  for (const authorization of [undefined, "Bearer ", "Bearer undefined"]) {
    expect((await call(authorization)).status).toBe(401);
  }
  expect(createAdminClient).not.toHaveBeenCalled();
});

test("each due email is logged first, then sent once with its idempotency key", async () => {
  const response = await call(`Bearer ${SECRET}`);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ sent: 1, failed: 0, stuck: 0 });

  expect(events).toEqual([
    ["insert", { week_id: "w1", kind: "opens", player_id: "p1" }],
    ["send", "delivered@resend.dev"],
  ]);
  const [, subject, html, key] = vi.mocked(sendEmail).mock.calls[0];
  expect(subject).toBe("Bidding is open for week 2");
  expect(html).toContain("Backrooms");
  expect(html).not.toContain("Gone");
  expect(key).toMatch(/^opens\/w1:p1\/[0-9a-f]{16}$/);
});

test("changed content is sent under a new idempotency key, the same content under the same", async () => {
  const keyOf = async () => {
    vi.mocked(sendEmail).mockClear();
    await call(`Bearer ${SECRET}`);
    return vi.mocked(sendEmail).mock.calls[0][3]!;
  };
  const first = await keyOf();
  expect(await keyOf()).toBe(first);
  db.weeks[0].films = [{ title: "Stray", removed_at: null }];
  const changed = await keyOf();
  expect(changed).not.toBe(first);
  expect(changed.length).toBeLessThan(256);
});

test("a failed send removes its log row so the next run retries", async () => {
  vi.mocked(sendEmail).mockResolvedValue({ ok: false, error: "500" });
  const response = await call(`Bearer ${SECRET}`);
  expect(await response.json()).toEqual({ sent: 0, failed: 1, stuck: 0 });
  expect(events).toEqual([
    ["insert", { week_id: "w1", kind: "opens", player_id: "p1" }],
    ["delete", "email_log"],
  ]);
});

test("a row another run already logged is not sent again", async () => {
  db.insertError = { code: "23505", message: "duplicate key" };
  const response = await call(`Bearer ${SECRET}`);
  expect(await response.json()).toEqual({ sent: 0, failed: 0, stuck: 0 });
  expect(sendEmail).not.toHaveBeenCalled();
});

test("a week whose films were all removed sends nothing", async () => {
  db.weeks[0].films = [{ title: "Gone", removed_at: iso(-0.5) }];
  expect(await (await call(`Bearer ${SECRET}`)).json()).toEqual({ sent: 0, failed: 0 });
  expect(events).toEqual([]);
});

test("with no open season, nothing is read past it and nothing is sent", async () => {
  db.season = null;
  expect(await (await call(`Bearer ${SECRET}`)).json()).toEqual({ sent: 0, failed: 0 });
  expect(sendEmail).not.toHaveBeenCalled();
});

test("sends pause between emails, within Resend's 10 a second", async () => {
  await call(`Bearer ${SECRET}`);
  expect(clock.sleep).toHaveBeenCalledWith(120);
});

test("no new email is claimed once 40 seconds have passed", async () => {
  db.log = [];
  // Reads 0 at the start, 0 before the first claim, then 41 s before the second.
  vi.mocked(clock.now).mockReturnValueOnce(0).mockReturnValueOnce(0).mockReturnValue(41_000);
  const response = await call(`Bearer ${SECRET}`);
  expect(await response.json()).toEqual({ sent: 1, failed: 0, stuck: 0 });
  expect(events).toEqual([
    ["insert", { week_id: "w1", kind: "opens", player_id: "p1" }],
    ["send", "delivered@resend.dev"],
  ]);
});

test("a log row that cannot be released does not stop the next send", async () => {
  db.log = [];
  db.deleteError = { code: "08006", message: "connection failure" };
  vi.mocked(sendEmail)
    .mockResolvedValueOnce({ ok: false, error: "500" })
    .mockResolvedValueOnce({ ok: true });
  const response = await call(`Bearer ${SECRET}`);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ sent: 1, failed: 1, stuck: 1 });
  expect(sendEmail).toHaveBeenCalledTimes(2);
});
