import { ChevronDownIcon } from "lucide-react";
import { ViewTransition } from "react";
import { CATEGORY_LABELS, CONDITION_LABELS, type Tool } from "@/lib/format";
import { LIST_ITEM_MOTION } from "./list";
import { AvailabilityBadge, TrustedBadge } from "./status-badge";
import { ToolBoard } from "./tool-board";

/** Renders an `<li>`. Put it in a `ToolGrid`. In `action`, a `<p>` takes its own line. */
export function ToolCard({
  tool,
  action,
}: {
  tool: Tool;
  action?: React.ReactNode;
}) {
  return (
    <ViewTransition default={LIST_ITEM_MOTION}>
      <li className="grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)] content-start rounded-xl bg-card p-1.5 sm:flex sm:flex-col">
        <ToolBoard
          category={tool.category}
          available={tool.available}
          className="h-22 sm:h-28"
        />
        <div className="self-center py-1 pr-2.5 pl-3 sm:self-stretch sm:pl-2.5 sm:pt-4 sm:pb-0">
          <p className="font-medium wrap-break-word">{tool.name}</p>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <p className="text-sm text-muted-foreground">
              {CATEGORY_LABELS[tool.category]} ·{" "}
              {CONDITION_LABELS[tool.condition]}
            </p>
            <AvailabilityBadge available={tool.available} />
          </div>
        </div>
        {tool.description && <Description text={tool.description} />}
        {(tool.ownerName || action) && (
          <div className="col-span-2 mt-auto flex flex-wrap items-end justify-between gap-3 px-2.5 pt-4 pb-2.5 text-sm">
            {tool.ownerName && (
              <div className="grid min-h-9 min-w-0 grid-cols-1 content-center gap-1 text-muted-foreground">
                <span className="wrap-break-word">From {tool.ownerName}</span>
                {tool.trustedLender && <TrustedBadge />}
              </div>
            )}
            {action && (
              <div
                className={`flex min-h-9 flex-wrap items-center gap-2 [&>p]:w-full ${tool.ownerName ? "shrink-0" : "w-full [&>button]:flex-1"}`}
              >
                {action}
              </div>
            )}
          </div>
        )}
      </li>
    </ViewTransition>
  );
}

/** A text of more than about three lines starts folded, so one card does not stretch its whole row. */
function Description({ text }: { text: string }) {
  const textClass = "whitespace-pre-line wrap-break-word";
  if (text.length <= 150 && text.split("\n").length <= 3) {
    return (
      <p className={`col-span-2 px-2.5 pt-3 text-sm ${textClass}`}>{text}</p>
    );
  }
  return (
    <details className="group col-span-2 px-2.5 pt-3 text-sm">
      <summary className="flex cursor-pointer list-none items-end gap-1 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
        <span
          className={`line-clamp-3 min-w-0 group-open:line-clamp-none ${textClass}`}
        >
          {text}
        </span>
        <ChevronDownIcon
          aria-hidden
          className="my-0.75 size-3.5 shrink-0 text-muted-foreground group-open:rotate-180"
        />
      </summary>
    </details>
  );
}
