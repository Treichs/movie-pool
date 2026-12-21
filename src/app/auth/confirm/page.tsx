import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ConfirmForm } from "./_components/confirm-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Sign in | The Movie Pool" };

// Opening the email's link must not sign in by itself: mail scanners open links,
// and the token (which is also the code) works once.
export default async function ConfirmPage({ searchParams }: {
  searchParams: Promise<{ token_hash?: string | string[] }>;
}) {
  const { token_hash } = await searchParams;
  if (typeof token_hash !== "string" || !token_hash) redirect("/sign-in?error=link");

  return (
    <main className="flex flex-1 flex-col items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>
            <h1>Sign in to The Movie Pool</h1>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ConfirmForm tokenHash={token_hash} />
        </CardContent>
      </Card>
    </main>
  );
}
