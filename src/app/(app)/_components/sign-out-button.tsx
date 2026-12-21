"use client";

import { unstable_rethrow } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { signOut } from "../actions";
import { clearDrafts } from "./bid-draft";
import { Button } from "@/components/ui/button";

export function SignOutButton() {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      variant="ghost"
      size="lg"
      disabled={pending}
      focusableWhenDisabled
      onClick={() => {
        clearDrafts();
        startTransition(async () => {
          try {
            await signOut();
          } catch (error) {
            // The redirect to /sign-in arrives as an error too.
            unstable_rethrow(error);
            toast.error("We couldn't sign you out. Check your connection, then try again.");
          }
        });
      }}
    >
      Sign out
    </Button>
  );
}
