import { formatTorontoTime } from "@/lib/format";

export type EmailKind = "opens" | "reminder";
export type EmailWeek = {
  id: string;
  opens_at: string;
  closes_at: string;
  reminder_hours: number;
};
export type EmailLogRow = { week_id: string; kind: string; player_id: string };
export type DueEmail = { weekId: string; kind: EmailKind; playerId: string };

const HOUR = 3_600_000;

/**
 * The weekly emails owed now and not yet logged. Only a week with a film on its
 * slate opens, and nothing is sent once it has closed. A reminder that would fall
 * at or before the open adds nothing to the opens email, so it is skipped.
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
    const opens = Date.parse(week.opens_at);
    const closes = Date.parse(week.closes_at);
    if (!(filmCounts.get(week.id) ?? 0) || time < opens || time >= closes) continue;

    const remindAt = closes - week.reminder_hours * HOUR;
    const kinds: EmailKind[] = ["opens"];
    if (remindAt > opens && time >= remindAt) kinds.push("reminder");

    for (const kind of kinds) {
      for (const { id } of players) {
        if (!logged.has(`${kind}/${week.id}:${id}`)) {
          due.push({ weekId: week.id, kind, playerId: id });
        }
      }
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
  week: { number: number; closes_at: string },
  films: string[],
  siteUrl: string
) {
  const closes = `${formatTorontoTime(week.closes_at)} Toronto time`;
  const link = `<p><a href="${escapeHtml(siteUrl)}">Place your bids</a></p>`;

  if (kind === "opens") {
    const list = films.map((title) => `<li>${escapeHtml(title)}</li>`).join("");
    return {
      subject: `Bidding is open for week ${week.number}`,
      html: `<p>This week's films:</p><ul>${list}</ul><p>Bidding closes ${closes}.</p>${link}`,
    };
  }
  return {
    subject: `Bidding for week ${week.number} closes soon`,
    html: `<p>Bidding for week ${week.number} closes ${closes}.</p>${link}`,
  };
}
