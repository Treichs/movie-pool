import { LineLoading, PageLoading } from "@/components/page-loading";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <>
      <div aria-hidden className="-mx-4 flex gap-2 overflow-hidden px-4 md:mx-0 md:px-0">
        {Array.from({ length: 10 }, (_, week) => (
          <Skeleton key={week} className="h-21 w-26 shrink-0 rounded-xl" />
        ))}
      </div>
      <PageLoading
        aside={
          <>
            <Skeleton className="h-15 w-44" />
            <LineLoading className="w-80 text-sm" />
          </>
        }
      >
        <Skeleton aria-hidden className="h-10 w-96 max-w-full" />
        <ul
          aria-hidden
          className="divide-y border-y md:grid md:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] md:gap-x-7 md:gap-y-10 md:divide-y-0 md:border-y-0"
        >
          {[0, 1, 2, 3].map((film) => (
            <li
              key={film}
              className="flex gap-4 py-4 md:flex-col md:py-0"
            >
              <Skeleton className="aspect-2/3 w-32 shrink-0 rounded-xl md:w-full" />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <LineLoading className="w-40 text-xl leading-tight" />
                <LineLoading className="w-32 text-sm" />
                <Skeleton className="mt-2 h-13 rounded-lg" />
              </div>
            </li>
          ))}
        </ul>
      </PageLoading>
    </>
  );
}
