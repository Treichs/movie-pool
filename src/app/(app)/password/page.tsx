import type { Metadata } from "next";

import { PasswordForm } from "./_components/password-form";
import { Card, CardContent } from "@/components/ui/card";
import { requirePlayer } from "@/lib/session";

export const metadata: Metadata = { title: "Password | The Movie Pool" };

export default async function PasswordPage() {
  const { player } = await requirePlayer();

  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="page-title">Password</h1>
        <p className="measure text-sm text-muted-foreground">
          Set one to sign in without waiting for a code. You can always use a code instead.
        </p>
      </header>
      <Card className="max-w-md">
        <CardContent>
          <PasswordForm email={player.email} />
        </CardContent>
      </Card>
    </>
  );
}
