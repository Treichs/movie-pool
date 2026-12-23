import Link from "next/link";

import { NavLinks } from "./_components/nav-links";
import { SignOutButton } from "./_components/sign-out-button";
import { buttonVariants } from "@/components/ui/button";
import { requirePlayer } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { player } = await requirePlayer();

  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex w-full max-w-2xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2">
          <span className="mr-auto font-semibold">The Movie Pool</span>
          <Link href="/password" className={buttonVariants({ variant: "ghost", size: "lg" })}>
            Password
          </Link>
          <SignOutButton />
          <div className="w-full">
            <NavLinks isCommissioner={player.is_commissioner} />
          </div>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 p-4">
        {children}
      </main>
    </>
  );
}
