import Link from "next/link";

import { NavLinks } from "./_components/nav-links";
import { SignOutButton } from "./_components/sign-out-button";
import { buttonVariants } from "@/components/ui/button";
import { requirePlayer } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { player } = await requirePlayer();

  return (
    <>
      <header className="mx-auto flex w-full max-w-6xl items-center gap-1 px-4 py-3 md:h-20 md:px-6">
        <span className="mr-auto text-lg font-bold tracking-tight">The Movie Pool</span>
        <Link href="/password" className={buttonVariants({ variant: "ghost", size: "lg" })}>
          Password
        </Link>
        <SignOutButton />
      </header>
      <NavLinks isCommissioner={player.is_commissioner} />
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 pt-2 pb-32 md:px-6 md:pt-6 md:pb-16">
        {children}
      </main>
    </>
  );
}
