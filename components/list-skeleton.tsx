import { TOOL_CARD, ToolGrid } from "./list";
import { Skeleton } from "./ui/skeleton";

type Props = {
  /** Keeps the space of a PageHeader. */
  title?: boolean;
  /** Keeps the space of a row of FilterLinks. */
  filter?: boolean;
  /** Keeps the space of a ListSection title. */
  section?: boolean;
  /** Has the shape of a ToolGrid instead of rows. */
  cards?: boolean;
};

export function ListSkeleton({ title, filter, section, cards }: Props) {
  return (
    <div>
      <span className="sr-only">Loading</span>
      <div aria-hidden>
        {title && (
          <div className="mb-6 flex min-h-9 items-center pointer-coarse:min-h-11">
            <Skeleton className="h-7 w-36" />
          </div>
        )}
        {filter && (
          <div className="mb-6 flex gap-1 overflow-hidden py-1">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton
                key={i}
                className="h-9 w-24 shrink-0 rounded-full pointer-coarse:h-11"
              />
            ))}
          </div>
        )}
        {section && (
          <div className="mb-4 flex h-7 items-center">
            <Skeleton className="h-5 w-40" />
          </div>
        )}
        {cards ? <CardShapes /> : <RowShapes />}
      </div>
    </div>
  );
}

function CardShapes() {
  return (
    <ToolGrid>
      {Array.from({ length: 6 }, (_, i) => (
        <li
          key={i}
          className={`${TOOL_CARD} sm:block`}
        >
          <div className="h-22 rounded-md bg-background sm:h-28" />
          <div className="self-center px-3 sm:px-2.5 sm:pt-4">
            <div className="flex h-[1.59375rem] items-center">
              <Skeleton className="h-4 w-32" />
            </div>
            <div className="mt-1 flex h-5.5 items-center">
              <Skeleton className="h-3 w-44 max-w-full" />
            </div>
          </div>
          <div className="col-span-2 flex h-8 items-end px-2.5">
            <Skeleton className="h-3 w-full" />
          </div>
          <div className="col-span-2 flex h-15.5 items-end justify-between px-2.5 pb-2.5 pointer-coarse:h-17.5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-9 w-36 rounded-full pointer-coarse:h-11" />
          </div>
        </li>
      ))}
    </ToolGrid>
  );
}

function RowShapes() {
  return (
    <div className="grid gap-2">
      {Array.from({ length: 5 }, (_, i) => (
        <div
          key={i}
          className="grid gap-x-8 gap-y-4 rounded-xl bg-card p-4 sm:px-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_11.5rem] md:gap-x-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_13rem] lg:gap-x-8"
        >
          <div>
            <div className="flex h-[1.59375rem] items-center">
              <Skeleton className="h-4 w-40" />
            </div>
            <div className="flex h-5 items-center">
              <Skeleton className="h-3 w-28" />
            </div>
            <div className="mt-1 flex h-5 items-center">
              <Skeleton className="h-3 w-16" />
            </div>
          </div>
          <div>
            <div className="flex h-[1.59375rem] items-center">
              <Skeleton className="h-4 w-36" />
            </div>
            <div className="flex h-5 items-center">
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
