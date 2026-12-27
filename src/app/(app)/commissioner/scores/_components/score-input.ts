import { type Problems, settle } from "@/lib/action-result";

/** The largest gross films.gross_m (numeric(8, 2)) holds. */
const MOST_GROSS = 999_999.99;

function read(grossText: string, tomatometerText: string) {
  const problems: Problems = {};
  const gross = grossText.trim().replace(/^\$/, "");
  const grossM = Number(gross);
  if (!gross) {
    problems.gross_m = "Enter the opening weekend gross.";
  } else if (!/^\d+(\.\d{1,2})?$/.test(gross)) {
    problems.gross_m = "Enter the gross in millions, like 81.4, with at most 2 decimals.";
  } else if (grossM > MOST_GROSS) {
    problems.gross_m = "That gross is too large.";
  }

  const meter = tomatometerText.trim().replace(/%$/, "");
  if (meter && (!/^\d+$/.test(meter) || Number(meter) > 100)) {
    problems.tomatometer = "Enter the Tomatometer as a whole number from 0 to 100.";
  }
  return { problems, data: { grossM, tomatometer: meter ? Number(meter) : null } };
}

/**
 * A film's opening gross ($M) and Tomatometer as typed. An empty Tomatometer
 * is a pending film. Checked here because the database's own refusal of a bad
 * number is a constraint error, which players never see.
 */
export const readScore = (grossText: string, tomatometerText: string) =>
  settle(read(grossText, tomatometerText));

export const scoreProblems = (form: FormData) =>
  read(String(form.get("gross_m") ?? ""), String(form.get("tomatometer") ?? "")).problems;
