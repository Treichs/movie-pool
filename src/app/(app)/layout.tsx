import { NameMenu } from "./_components/name-menu";
import { NavLinks } from "./_components/nav-links";
import { requirePlayer } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { player } = await requirePlayer();

  return (
    <>
      <header className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-2 md:h-20 md:px-6">
        <span className="mr-auto shrink-0 text-lg font-bold tracking-tight">The Movie Pool</span>
        <NameMenu
          id={player.id}
          name={player.display_name}
          isCommissioner={player.is_commissioner}
        />
      </header>
      <NavLinks />
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 pt-2 pb-24 md:px-6 md:pt-6 md:pb-16">
        {children}
      </main>
    </>
  );
}
