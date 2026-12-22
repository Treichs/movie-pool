import { unstable_rethrow } from "next/navigation";

import { type ActionResult, fail } from "@/lib/action-result";

export const GENERIC_FAILURE = "Something went wrong on our side. Try again in a minute.";

/**
 * A server action that answers an unexpected throw (Auth, the admin API, TMDB)
 * with the generic failure instead of letting it reach the browser, where it
 * reads as a lost connection. `redirect()` and `notFound()` still pass through.
 * Only the error's name and code are logged: a message could name a row.
 */
export function serverAction<A extends unknown[], T>(
  action: (...args: A) => Promise<ActionResult<T>>
) {
  return async (...args: A): Promise<ActionResult<T>> => {
    try {
      return await action(...args);
    } catch (error) {
      unstable_rethrow(error);
      const { name, code } = (error ?? {}) as { name?: unknown; code?: unknown };
      console.error("Server action failed", { name, code });
      return fail(GENERIC_FAILURE);
    }
  };
}
