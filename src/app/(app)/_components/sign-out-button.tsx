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
        startTransition(async () => {
          let failed = false;
          try {
            await signOut();
          } catch (error) {
            // The redirect to /sign-in arrives as an error too, and means it worked.
            unstable_rethrow(error);
            failed = true;
            toast.error("We couldn't sign you out. Check your connection, then try again.");
          } finally {
            if (!failed) clearDrafts();
          }
        });
      }}
    >
      Sign out
    </Button>
  );
}
