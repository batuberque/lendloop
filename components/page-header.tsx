export function PageHeader({
  title,
  action,
}: {
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex min-h-9 items-center justify-between gap-4 pointer-coarse:min-h-11">
      <h1 className="font-display text-3xl leading-[1.15] font-semibold tracking-display text-balance sm:text-4xl sm:leading-[1.15]">
        {title}
      </h1>
      {action}
    </div>
  );
}
