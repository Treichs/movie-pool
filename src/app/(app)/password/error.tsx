"use client";

import { ErrorCard } from "@/components/error-card";

// No <main>: this renders inside the layout, which has it.
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <div className="flex justify-center py-8">
      <ErrorCard retry={retry} />
    </div>
  );
}
