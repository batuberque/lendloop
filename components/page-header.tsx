export function PageHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex min-h-9 items-center justify-between gap-4 pointer-coarse:min-h-11">
      <h1 className="text-2xl leading-tight font-semibold tracking-title">{title}</h1>
      {action}
    </div>
  );
}
