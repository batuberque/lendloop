type Props = {
  name: string;
  badge: React.ReactNode;
  children: React.ReactNode;
  /** A small picture before the name. */
  media?: React.ReactNode;
  /** A second column of details, under the first one on narrow screens. */
  aside?: React.ReactNode;
  /** Under the first column. On narrow screens it follows `aside`. */
  footer?: React.ReactNode;
  actions?: React.ReactNode;
  /** Steps back behind the other rows. */
  quiet?: boolean;
};

/** The shared list item of ToolRow and LoanRow. Put it in a `<ul className="grid gap-2">`. */
export function Row({
  name,
  badge,
  children,
  media,
  aside,
  footer,
  actions,
  quiet,
}: Props) {
  return (
    <li
      className={`grid min-w-0 gap-x-8 gap-y-3 rounded-xl px-4 sm:grid-cols-[minmax(0,1fr)_13rem] sm:px-5 ${
        quiet ? "inset-ring py-3 inset-ring-border" : "bg-card py-4"
      } ${
        aside
          ? "md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_11.5rem] md:grid-rows-[auto_1fr] md:gap-x-6 md:gap-y-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_13rem] lg:gap-x-8"
          : ""
      }`}
    >
      <div className="flex min-w-0 gap-4">
        {media}
        <div className="min-w-0 flex-1">
          {/* On a phone the badge goes under a long name instead of squeezing it. */}
          <div className="flex flex-wrap items-start justify-between gap-x-3 sm:flex-nowrap sm:justify-start">
            <p className="min-w-0 font-medium text-pretty wrap-break-word">
              {name}
            </p>
            <div className="flex h-[1.59375rem] shrink-0 items-center empty:hidden">
              {badge}
            </div>
          </div>
          {children}
        </div>
      </div>
      {aside && (
        <div className="min-w-0 sm:col-start-1 md:col-start-2 md:row-span-2 md:row-start-1">
          {aside}
        </div>
      )}
      {footer && (
        <div className="min-w-0 sm:col-start-1 pointer-coarse:not-has-[details[open]]:-my-1.5">
          {footer}
        </div>
      )}
      {actions && (
        <div
          className={`flex flex-wrap content-start items-center gap-2 text-sm sm:col-start-2 sm:row-start-1 sm:justify-end sm:[&>p]:text-right [&>button]:flex-1 sm:[&>button]:flex-none [&>p]:w-full [&>p]:text-pretty ${
            aside
              ? "sm:row-span-3 md:col-start-3 md:row-span-2 md:row-start-1"
              : ""
          }`}
        >
          {actions}
        </div>
      )}
    </li>
  );
}
