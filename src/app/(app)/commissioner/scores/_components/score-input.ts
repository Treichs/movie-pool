import { type ActionResult, fail, ok } from "@/lib/action-result";

/** The largest gross films.gross_m (numeric(8, 2)) holds. */
const MOST_GROSS = 999_999.99;

/**
 * A film's opening gross ($M) and Tomatometer as typed. An empty Tomatometer
 * is a pending film. Checked here because the database's own refusal of a bad
 * number is a constraint error, which players never see.
 */
export function readScore(
  grossText: string,
  tomatometerText: string
): ActionResult<{ grossM: number; tomatometer: number | null }> {
  const gross = grossText.trim().replace(/^\$/, "");
  if (!gross) return fail("Enter the opening weekend gross.", "gross_m");
  if (!/^\d+(\.\d{1,2})?$/.test(gross)) {
    return fail("Enter the gross in millions, like 81.4, with at most 2 decimals.", "gross_m");
  }
  const grossM = Number(gross);
  if (grossM > MOST_GROSS) return fail("That gross is too large.", "gross_m");

  const meter = tomatometerText.trim().replace(/%$/, "");
  if (!meter) return ok({ grossM, tomatometer: null });
  if (!/^\d+$/.test(meter) || Number(meter) > 100) {
    return fail("Enter the Tomatometer as a whole number from 0 to 100.", "tomatometer");
  }
  return ok({ grossM, tomatometer: Number(meter) });
}
