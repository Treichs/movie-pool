import { CardLoading, LineLoading, PageLoading } from "@/components/page-loading";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageLoading
      title="League"
      aside={
        <>
          <LineLoading className="w-72 text-sm" />
          <LineLoading className="w-52 text-sm" />
          <LineLoading className="w-32 text-sm" />
          <LineLoading className="w-28 text-sm" />
        </>
      }
    >
      <CardLoading>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-x-3 gap-y-4 md:grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] md:gap-x-4">
          {[0, 1, 2, 3].map((film) => (
            <Skeleton key={film} className="aspect-2/3 rounded-xl" />
          ))}
        </div>
      </CardLoading>
    </PageLoading>
  );
}
