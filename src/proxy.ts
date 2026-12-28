import { NextResponse, type NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/proxy";
import { weekQuery } from "@/lib/week-query";

const SIGNED_OUT_PATHS = ["/sign-in", "/auth/confirm"];

export async function proxy(request: NextRequest) {
  const { response, signedOut } = await updateSession(request);
  const { pathname, searchParams } = request.nextUrl;
  if (!signedOut || SIGNED_OUT_PATHS.includes(pathname)) return response;
  // Redirecting a server action's POST crashes the page that sent it. The action
  // calls requirePlayer(), whose redirect the page understands.
  if (request.method === "POST" && request.headers.has("next-action")) return response;

  // The emails link to a week on the home page.
  const week = pathname === "/" ? weekQuery(searchParams.get("week")) : "";
  const redirect = NextResponse.redirect(new URL(`/sign-in${week}`, request.url));
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  const cacheControl = response.headers.get("cache-control");
  if (cacheControl) redirect.headers.set("cache-control", cacheControl);
  return redirect;
}

// API routes check their own secret.
export const config = {
  matcher: [
    "/((?!api/|_next/static|_next/image|.*\\.(?:ico|png|svg|jpg|jpeg|webp|txt|webmanifest)$).*)",
  ],
};
