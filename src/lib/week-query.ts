import { isUuid } from "./uuid";

/**
 * The query that carries a week through sign-in, or "" for anything but one id.
 * The value comes from a URL, so it is never used as an address: the caller
 * writes the path. Source: OWASP, Unvalidated Redirects and Forwards.
 */
export const weekQuery = (week: unknown) =>
  typeof week === "string" && isUuid(week) ? `?week=${week}` : "";
