import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";

import { SignInForm } from "./_components/sign-in-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSession } from "@/lib/session";
import { weekQuery } from "@/lib/week-query";

export const metadata: Metadata = { title: "Sign in | The Movie Pool" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[]; week?: string | string[] }>;
}) {
  const { email, player } = await getSession();
  const { error, week } = await searchParams;
  if (player) redirect(`/${weekQuery(week)}`);

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 p-4">
      {/* No alt text: the heading right below already says the name. */}
      <Image
        src="/movie-pool-primary-flip.svg"
        alt=""
        width={240}
        height={40}
        loading="eager"
      />
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>
            <h1>Sign in to The Movie Pool</h1>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <SignInForm
            notOnList={email}
            linkFailed={error === "link"}
            week={typeof week === "string" ? week : ""}
          />
        </CardContent>
      </Card>
    </main>
  );
}
