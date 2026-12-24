import { Skeleton } from "./ui/skeleton";

type Props = {
  /** Keeps the space of a PageHeader. */
  title?: boolean;
  /** Keeps the space of a row of FilterLinks. */
  filter?: boolean;
  /** Keeps the space of a ListSection title. */
  section?: boolean;
};

export function ListSkeleton({ title, filter, section }: Props) {
  return (
    <div>
      <span className="sr-only">Loading</span>
      <div aria-hidden>
        {title && (
          <div className="mb-6 flex min-h-9 items-center pointer-coarse:min-h-11"><Skeleton className="h-6 w-32" /></div>
        )}
        {filter && (
          <div className="mb-6 flex gap-1 overflow-hidden py-1">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-9 w-24 shrink-0 rounded-full pointer-coarse:h-11" />
            ))}
          </div>
        )}
        {section && <div className="mb-6 flex h-7 items-center"><Skeleton className="h-5 w-40" /></div>}
        <div className="grid gap-2">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="rounded-xl bg-card p-4">
              <div className="flex h-[1.59375rem] items-center"><Skeleton className="h-4 w-40" /></div>
              <div className="flex h-5 items-center"><Skeleton className="h-3 w-56 max-w-full" /></div>
              <div className="mt-2 flex h-[1.59375rem] items-center"><Skeleton className="h-4 w-full max-w-md" /></div>
              <div className="mt-2 flex h-5 items-center"><Skeleton className="h-3 w-32" /></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
