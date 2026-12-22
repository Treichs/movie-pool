import { createHash, timingSafeEqual } from "node:crypto";

import { clock } from "@/lib/clock";
import { SITE_URL, sendEmail } from "@/lib/email";
import { createAdminClient } from "@/lib/supabase/admin";
import { dueEmails, type EmailLogRow, weeklyEmail } from "@/lib/weekly-email";

export const maxDuration = 60;

const PAGE = 1000;
// maxDuration is 60 s and one send can take 10 s, so stop claiming at 40 s.
const BUDGET_MS = 40_000;
// Resend allows 10 requests a second per team by default.
const SEND_GAP_MS = 120;
const digest = (text: string) => createHash("sha256").update(text).digest();

/** Fails closed: with CRON_SECRET unset, no header matches. */
function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = request.headers.get("authorization") ?? "";
  return timingSafeEqual(digest(given), digest(`Bearer ${secret}`));
}

/** Every row, in pages: the API stops at 1000 without saying so. */
async function readAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1);
    if (error || !data) throw error ?? new Error("No data");
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

const failure = (error: unknown) => {
  const code = (error as { code?: string } | null)?.code;
  console.error("Weekly emails failed", { code });
  return Response.json({ error: "Weekly emails failed" }, { status: 500 });
};

/** Called every 5 minutes by the `weekly-emails` pg_cron job. */
export async function POST(request: Request) {
  if (!authorized(request)) return new Response(null, { status: 401 });

  const startedAt = clock.now();
  const now = new Date();
  const nowIso = now.toISOString();
  const admin = createAdminClient();

  try {
    const { data: season, error } = await admin
      .from("seasons")
      .select("id, reminder_hours")
      .is("ended_at", null)
      .maybeSingle();
    if (error) throw error;
    if (!season) return Response.json({ sent: 0, failed: 0 });

    // Windows may not overlap, so this is one week at most.
    const weeks = await readAll((from, to) =>
      admin
        .from("weeks")
        .select("id, number, opens_at, closes_at, films(title, removed_at)")
        .eq("season_id", season.id)
        .lte("opens_at", nowIso)
        .gt("closes_at", nowIso)
        .order("opens_at")
        .range(from, to)
    );
    const slates = new Map(
      weeks.map((week) => [week.id, week.films.filter((film) => film.removed_at === null)])
    );
    if (![...slates.values()].some((films) => films.length > 0)) {
      return Response.json({ sent: 0, failed: 0 });
    }

    const weekIds = [...slates.keys()];
    const log = await readAll<EmailLogRow>((from, to) =>
      admin
        .from("email_log")
        .select("week_id, kind, player_id")
        .in("week_id", weekIds)
        .order("week_id")
        .order("kind")
        .order("player_id")
        .range(from, to)
    );
    const players = await readAll((from, to) =>
      admin.from("players").select("id, email").order("id").range(from, to)
    );

    const due = dueEmails(
      now,
      weeks.map((week) => ({ ...week, reminder_hours: season.reminder_hours })),
      new Map([...slates].map(([id, films]) => [id, films.length])),
      log,
      players
    );

    let sent = 0;
    let failed = 0;
    let stuck = 0;
    for (const { weekId, kind, playerId } of due) {
      // Past the budget, claim nothing: the next run sends the rest.
      if (clock.now() - startedAt >= BUDGET_MS) break;
      const row = { week_id: weekId, kind, player_id: playerId };
      // The primary key is the claim: a run that overlaps this one is refused here.
      const claim = await admin.from("email_log").insert(row);
      if (claim.error?.code === "23505") continue;
      if (claim.error) throw claim.error;

      const week = weeks.find(({ id }) => id === weekId)!;
      const email = players.find(({ id }) => id === playerId)!.email;
      const films = slates.get(weekId)!.map((film) => film.title);
      const { subject, html } = weeklyEmail(kind, week, films, SITE_URL);
      // Resend answers a reused key with its first send, so a retry with changed
      // content needs its own key.
      const content = createHash("sha256").update(`${subject}\n${html}`).digest("hex").slice(0, 16);
      const key = `${kind}/${weekId}:${playerId}/${content}`;
      const result = await sendEmail(email, subject, html, key);
      if (result.ok) {
        sent++;
      } else {
        failed++;
        console.error("Weekly email not sent", { kind, weekId, playerId, error: result.error });
        // A row that stays means this email is not retried: count it, do not stop.
        const release = await admin.from("email_log").delete().match(row);
        if (release.error) {
          stuck++;
          console.error("Weekly email log row not released", { code: release.error.code });
        }
      }
      await clock.sleep(SEND_GAP_MS);
    }
    return Response.json({ sent, failed, stuck });
  } catch (error) {
    return failure(error);
  }
}
