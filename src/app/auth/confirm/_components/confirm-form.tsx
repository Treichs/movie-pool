"use client";

import { useActionState } from "react";

import { confirmLink } from "../actions";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";

export function ConfirmForm({ tokenHash }: { tokenHash: string }) {
  const [result, submit, pending] = useActionState(() => confirmLink(tokenHash), null);

  return (
    <form action={submit} className="flex flex-col gap-2">
      <Button type="submit" size="lg" disabled={pending} focusableWhenDisabled>
        {pending && <Spinner />}
        Sign in
      </Button>
      <FieldError>{result && !result.ok && result.error}</FieldError>
    </form>
  );
}
