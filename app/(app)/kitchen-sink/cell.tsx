export function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="min-w-0">
      <h2 className="mb-4 text-xl font-semibold tracking-title">{title}</h2>
      {children}
    </section>
  );
}

/** Cells divided by hairlines. */
export function Cells({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 border-t border-l md:grid-cols-2">
      {children}
    </div>
  );
}

export function Cell({
  label,
  wide,
  children,
}: {
  label: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      data-cell={label}
      className={`grid min-w-0 grid-cols-1 content-start gap-4 border-r border-b p-4 sm:p-6 ${wide ? "md:col-span-2" : ""}`}
    >
      <p className="text-xs text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}
