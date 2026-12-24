import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";
import { CATEGORY_LABELS } from "@/lib/format";
import { ToolGrid } from "@/components/list";
import { ToolBoard } from "@/components/tool-board";
import { Skeleton } from "@/components/ui/skeleton";

const cardClass =
  "grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)] items-center rounded-xl bg-card p-1.5 sm:block";
const textClass = "min-w-0 px-3 py-1 sm:px-2.5 sm:pt-4 sm:pb-2.5";

export function PublicBoard({
  tools,
}: {
  tools: FunctionReturnType<typeof api.tools.listPublic>;
}) {
  return (
    <ToolGrid>
      {tools.map((tool, i) => (
        // The tenth tool and all after it drop in together, so a long list does not keep anyone waiting.
        <li
          key={i}
          className={`board-fill ${cardClass}`}
          style={{ "--place": Math.min(i, 9) } as React.CSSProperties}
        >
          <ToolBoard
            category={tool.category}
            available
            className="h-22 sm:h-28"
          />
          <div className={textClass}>
            <p className="font-medium wrap-break-word">{tool.name}</p>
            <p className="text-sm text-muted-foreground">
              {CATEGORY_LABELS[tool.category]}
            </p>
          </div>
        </li>
      ))}
    </ToolGrid>
  );
}

export function PublicBoardSkeleton() {
  return (
    <div>
      <span className="sr-only">Loading</span>
      <div aria-hidden>
        <ToolGrid>
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className={cardClass}>
              <div className="h-22 rounded-md bg-background sm:h-28" />
              <div className={textClass}>
                <div className="flex h-[1.59375rem] items-center">
                  <Skeleton className="h-4 w-32" />
                </div>
                <div className="flex h-5 items-center">
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
            </li>
          ))}
        </ToolGrid>
      </div>
    </div>
  );
}
