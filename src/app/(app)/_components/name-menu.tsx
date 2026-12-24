"use client";

import {
  ChevronDownIcon,
  ClipboardListIcon,
  KeyRoundIcon,
  LogOutIcon,
  UserRoundIcon,
} from "lucide-react";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { signOut } from "../actions";
import { clearDrafts } from "./bid-draft";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const ITEM =
  "min-h-11 gap-3 rounded-xl px-3 text-base focus:bg-foreground/10 [&_svg]:text-muted-foreground [&_svg:not([class*='size-'])]:size-4.5";

/** Everything that belongs to the signed-in player, behind their own name. */
export function NameMenu({
  id,
  name,
  isCommissioner,
}: {
  id: string;
  name: string;
  isCommissioner: boolean;
}) {
  const [pending, startTransition] = useTransition();

  function leave() {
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
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          // Capped from 768px, where the fixed menu sits in the same row.
          <Button
            variant="ghost"
            size="lg"
            className="-mr-2.5 min-w-0 shrink gap-1.5 text-base md:max-w-40 lg:max-w-72"
          />
        }
      >
        <span className="sr-only">Your menu: </span>
        <span className="flex min-w-0 text-you">
          <span className="truncate">{name}</span>
          <span className="shrink-0">&nbsp;(you)</span>
        </span>
        <ChevronDownIcon aria-hidden className="text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-56 rounded-2xl p-1.5 shadow-none"
      >
        <DropdownMenuItem className={ITEM} render={<Link href={`/players/${id}`} />}>
          <UserRoundIcon aria-hidden />
          Your page
        </DropdownMenuItem>
        <DropdownMenuItem className={ITEM} render={<Link href="/password" />}>
          <KeyRoundIcon aria-hidden />
          Password
        </DropdownMenuItem>
        {isCommissioner && (
          <DropdownMenuItem className={ITEM} render={<Link href="/commissioner" />}>
            <ClipboardListIcon aria-hidden />
            Commissioner
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator className="-mx-1.5 my-1.5" />
        <DropdownMenuItem className={ITEM} disabled={pending} onClick={leave}>
          <LogOutIcon aria-hidden />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
