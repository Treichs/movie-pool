export type ParsedBid = { ok: true; amount: number | null } | { ok: false };

export const NOT_WHOLE = "Enter whole dollars, like 12.";

/** Reads a bid as typed. Blank is no bid (null), which is not the same as $0. */
export function parseBid(typed: string): ParsedBid {
  const text = typed.trim();
  if (text === "") return { ok: true, amount: null };
  const dollars = text.match(/^\$?(\d+)$/)?.[1];
  return dollars ? { ok: true, amount: Number(dollars) } : { ok: false };
}

/** $0 and no bid are always allowed. */
export const belowMinimum = (amount: number | null, minBid: number) =>
  !!amount && amount < minBid;
