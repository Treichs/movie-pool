import { NavLinks } from "./_components/nav-links";
import { requirePlayer } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { player } = await requirePlayer();

  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-1 px-4 py-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="font-semibold">The Movie Pool</span>
          <NavLinks isCommissioner={player.is_commissioner} />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 p-4">
        {children}
      </main>
    </>
  );
}
