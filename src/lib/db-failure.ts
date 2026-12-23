import { type ActionResult, fail } from "@/lib/action-result";
import { GENERIC_FAILURE } from "@/lib/server-action";

/**
 * A refused database write. A rule refusal (P0001) is a sentence written for
 * players; any other message could name a row, so only its code is logged.
 */
export function dbFailure(
  { code, message }: { code: string; message: string },
  field?: string
): ActionResult<never> {
  if (code === "P0001") return fail(message, field);
  console.error("Database error", { code });
  return fail(GENERIC_FAILURE, field);
}
