import { Loading, Skeleton } from "@/components/ui/skeleton";

export default function AppLoading() {
  return (
    <Loading label="Loading">
      <div className="flex flex-col gap-4 md:gap-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-48 rounded-card" />
        <Skeleton className="h-48 rounded-card" />
      </div>
    </Loading>
  );
}
