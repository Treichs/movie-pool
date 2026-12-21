import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { SignInForm } from "./_components/sign-in-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NOT_ON_LIST } from "@/lib/auth-message";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in | The Movie Pool" };

export default async function SignInPage({ searchParams }: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const { email, player } = await getSession();
  if (player) redirect("/");
  const { error } = await searchParams;

  return (
    <main className="flex flex-1 flex-col items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>
            <h1>Sign in to The Movie Pool</h1>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {email ? (
            <Alert variant="destructive">
              <AlertTitle className="break-all">{email}</AlertTitle>
              <AlertDescription>{NOT_ON_LIST}</AlertDescription>
            </Alert>
          ) : (
            error === "link" && (
              <Alert variant="destructive">
                <AlertDescription>
                  That sign-in link has expired or was already used. Enter your email
                  to get a new one.
                </AlertDescription>
              </Alert>
            )
          )}
          <SignInForm />
        </CardContent>
      </Card>
    </main>
  );
}
