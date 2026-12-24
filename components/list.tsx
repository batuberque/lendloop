/** A titled list of rows on a page that has more than one list. */
export function ListSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-6 text-xl font-semibold tracking-title">{title}</h2>
      <ul className="grid gap-2">{children}</ul>
    </section>
  );
}

/** Says that the server cut the list off. `max` is the limit of the query. */
export function ListLimit({ count, max = 200 }: { count: number; max?: number }) {
  return count >= max ? <p className="mt-4 text-sm text-muted-foreground">Showing the latest {max}.</p> : null;
}
