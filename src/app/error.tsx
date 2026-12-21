"use client";

import { ErrorCard } from "@/components/error-card";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center p-4">
      <ErrorCard retry={retry} />
    </main>
  );
}
