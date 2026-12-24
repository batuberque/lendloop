type Props = { name: string; badge: React.ReactNode; children: React.ReactNode; actions?: React.ReactNode };

/** The shared list item of ToolRow and LoanRow. Put it in a `<ul className="grid gap-2">`. */
export function Row({ name, badge, children, actions }: Props) {
  return (
    <li className="flex min-w-0 flex-col gap-4 rounded-xl bg-card p-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3 sm:justify-start">
          <p className="min-w-0 font-medium wrap-break-word">{name}</p>
          <div className="flex h-[1.59375rem] shrink-0 items-center">{badge}</div>
        </div>
        {children}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 text-sm sm:max-w-xs sm:shrink-0 sm:justify-end sm:[&>p]:text-right [&>button]:flex-1 sm:[&>button]:flex-none [&>p]:w-full [&>p]:text-balance">
          {actions}
        </div>
      )}
    </li>
  );
}
