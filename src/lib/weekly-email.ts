import { formatTorontoTime } from "@/lib/format";
import { mondayEmailAt } from "@/lib/game/week";

export type EmailKind = "monday" | "reminder";
export type EmailWeek = {
  id: string;
  closes_at: string;
  reminder_hours: number;
};
export type EmailLogRow = { week_id: string; kind: string; player_id: string };
/** `kind` is the email to send; `logs` is every kind to record with it. */
export type DueEmail = { weekId: string; kind: EmailKind; playerId: string; logs: EmailKind[] };

const HOUR = 3_600_000;

/**
 * The weekly emails owed now and not yet logged, at most one per player and week.
 * Only a week with a film on its slate is emailed, and nothing is sent once it
 * has closed. A reminder that would fall at or before the Monday email adds
 * nothing to it, so it is never due. One that is already due when the Monday
 * email goes out late counts as sent with it.
 */
export function dueEmails(
  now: Date,
  weeks: EmailWeek[],
  filmCounts: Map<string, number>,
  log: EmailLogRow[],
  players: { id: string }[]
): DueEmail[] {
  const logged = new Set(log.map((row) => `${row.kind}/${row.week_id}:${row.player_id}`));
  const time = now.getTime();
  const due: DueEmail[] = [];

  for (const week of weeks) {
    const monday = mondayEmailAt(week.closes_at).getTime();
    const closes = Date.parse(week.closes_at);
    if (!(filmCounts.get(week.id) ?? 0) || time < monday || time >= closes) continue;

    const remindAt = closes - week.reminder_hours * HOUR;
    const kinds: EmailKind[] = ["monday"];
    if (remindAt > monday && time >= remindAt) kinds.push("reminder");

    for (const { id } of players) {
      const logs = kinds.filter((kind) => !logged.has(`${kind}/${week.id}:${id}`));
      if (logs.length > 0) due.push({ weekId: week.id, kind: logs[0], playerId: id, logs });
    }
  }
  return due;
}

const ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => ENTITIES[c]);

/** Goes to every player alike: it names no bid, bidder or count. */
export function weeklyEmail(
  kind: EmailKind,
  week: { id: string; number: number; closes_at: string },
  films: string[],
  siteUrl: string
) {
  const closes = formatTorontoTime(week.closes_at);
  const url = `${siteUrl}/?week=${week.id}`;
  const link = `<p><a href="${escapeHtml(url)}">Place your bids</a></p>`;

  if (kind === "monday") {
    const list = films.map((title) => `<li>${escapeHtml(title)}</li>`).join("");
    return {
      subject: `Week ${week.number} closes ${closes}`,
      html: `<p>This week's films:</p><ul>${list}</ul><p>Bidding closes ${closes} Toronto time.</p><p>You can change your bids until it closes. The commissioner can close it early.</p>${link}`,
    };
  }
  return {
    subject: `Bidding for week ${week.number} closes soon`,
    html: `<p>Bidding for week ${week.number} closes ${closes} Toronto time.</p>${link}`,
  };
}
