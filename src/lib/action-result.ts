/**
 * The result of a server action. `field` names the form control to mark.
 * The discriminant is the literal `ok`, so `isOk` narrows; testing a message
 * string for truthiness would read an empty error as a success.
 */
export type ActionResult<T = void> =
  | { ok: true; data: T; notice?: string }
  | { ok: false; error: string; field?: string };

export const ok = <T>(data: T, notice?: string): ActionResult<T> => ({
  ok: true,
  data,
  notice,
});

export const fail = (error: string, field?: string): ActionResult<never> => ({
  ok: false,
  error,
  field,
});

export const isOk = <T>(
  r: ActionResult<T>
): r is Extract<ActionResult<T>, { ok: true }> => r.ok;
