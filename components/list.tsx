import { ViewTransition } from "react";

/**
 * The view transition class of everything that enters, leaves or moves in a list, see `globals.css`.
 * A change of page has the type "nav", and a whole list that arrives at once must not move.
 * A click on a filter has the type "filter". The new list comes in a later render, which has the motion.
 */
export const LIST_ITEM_MOTION = {
  nav: "none",
  filter: "none",
  default: "list-item",
};

/** The grid of `ToolCard`. */
export function ToolGrid({ children }: { children: React.ReactNode }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</ul>
  );
}

/** A titled list of rows on a page that has more than one list. */
export function ListSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <ViewTransition default={LIST_ITEM_MOTION}>
        <h2 className="mb-4 w-fit text-xl font-semibold tracking-title">
          {title}
        </h2>
      </ViewTransition>
      <ul className="grid gap-2">{children}</ul>
    </section>
  );
}

/** Says that the server cut the list off. `max` is the limit of the query. */
export function ListLimit({
  count,
  max = 200,
}: {
  count: number;
  max?: number;
}) {
  return count >= max ? (
    <p className="mt-4 text-sm text-muted-foreground">
      Showing the latest {max}.
    </p>
  ) : null;
}
