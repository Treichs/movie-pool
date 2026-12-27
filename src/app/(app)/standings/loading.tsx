import { CardLoading, LineLoading, PageLoading } from "@/components/page-loading";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageLoading title="Standings">
      <div aria-hidden className="flex flex-col gap-2">
        <div className="divide-y">
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <div key={row} className="flex h-11 items-center">
              <Skeleton className="h-5 w-full" />
            </div>
          ))}
        </div>
        <LineLoading className="w-96 text-sm" />
      </div>
      <CardLoading>
        <LineLoading className="w-52" />
      </CardLoading>
    </PageLoading>
  );
}
