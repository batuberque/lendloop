"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Props = {
  label: string;
  /** The search parameter that holds the choice. */
  param: string;
  /** The first option is the default and removes the parameter from the URL. */
  options: readonly { value: string; label: string }[];
  current: string;
};

// Outside the component, so React calls it only when another pill becomes the current one.
// It scrolls the row sideways only, never the page.
function showCurrent(link: HTMLAnchorElement | null) {
  const row = link?.closest("nav");
  if (!link || !row) return;
  const pill = link.getBoundingClientRect();
  const view = row.getBoundingClientRect();
  if (pill.left < view.left || pill.right > view.right)
    row.scrollLeft += pill.left - view.left - (view.width - pill.width) / 2;
}

/** React would wait for the motion of the last choice before it shows the next one. */
function finishRunningTransition() {
  (
    document as { activeViewTransition?: ViewTransition | null }
  ).activeViewTransition?.skipTransition();
}

export function FilterLinks({ label, param, options, current }: Props) {
  const pathname = usePathname();
  return (
    // One scrolling line, so the skeleton can keep its exact height.
    <nav
      aria-label={label}
      className="-mx-4 mb-6 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:-mx-6 sm:px-6"
    >
      <ul className="current-marker flex w-max gap-1 whitespace-nowrap after:rounded-full">
        {options.map((option, i) => (
          <li key={option.value}>
            <Link
              ref={option.value === current ? showCurrent : undefined}
              href={
                i === 0
                  ? pathname
                  : `${pathname}?${new URLSearchParams({ [param]: option.value })}`
              }
              scroll={false}
              transitionTypes={["filter"]}
              onClick={finishRunningTransition}
              aria-current={option.value === current ? "true" : undefined}
              className={`inline-flex h-9 items-center rounded-full px-4 text-sm font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:h-11 ${
                option.value === current
                  ? "text-primary-foreground not-supports-[anchor-name:--a]:bg-primary"
                  : "text-muted-foreground hover:text-foreground active:text-foreground"
              }`}
            >
              {option.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
