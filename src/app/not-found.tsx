import NotFound from "./(app)/not-found";

/** An address no route matches. The app's own not-found page covers the rest. */
export default function RootNotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center p-4">
      <NotFound />
    </main>
  );
}
