import { Skeleton } from "@/components/ui/skeleton";

// Shown while a page's code or data is on its way (roadmap F14). It has the outline of a page, so the
// content does not jump when it arrives. The words are for screen readers and for the browser tests.
export const PageSkeleton = () => (
  <div role="status" className="page">
    <span className="sr-only">Loading...</span>
    <Skeleton className="mb-2 h-9 w-56 max-w-full" />
    <Skeleton className="mb-8 h-5 w-80 max-w-full" />
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <Skeleton className="h-56" />
      <Skeleton className="h-56" />
      <Skeleton className="h-32 md:col-span-2" />
    </div>
  </div>
);
