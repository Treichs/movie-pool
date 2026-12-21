import "server-only";

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { authUnavailable } from "../auth-message";
import type { Database } from "./types";

// Refreshes the auth cookies on every request and writes them onto both the
// forwarded request and the response, so Server Components see a live session
// without being able to set cookies themselves. A caller that answers with a
// different response must carry its cookies over.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
          // Keeps a CDN from caching one player's session for another.
          Object.entries(headers).forEach(([name, value]) =>
            response.headers.set(name, value)
          );
        },
      },
    }
  );

  // getClaims() verifies the token's signature and refreshes an expired one;
  // getSession() would trust the cookie unverified.
  const { data, error } = await supabase.auth.getClaims();

  // When Auth can't be reached nobody knows who this is: the page says so.
  return { response, signedOut: !data && !(error && authUnavailable(error)) };
}
