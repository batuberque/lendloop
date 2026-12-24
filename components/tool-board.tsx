import {
  CookingPot,
  Drill,
  Shovel,
  Tent,
  Toolbox,
  type LucideIcon,
} from "lucide-react";
import type { Tool } from "@/lib/format";

/** Lucide draws lines. To look solid, some icons need a surface (`body`) or an opening (`gap`) as well. */
export const DRAWINGS: Record<
  Tool["category"],
  { Icon: LucideIcon; body?: string; gap?: string }
> = {
  "power tools": { Icon: Drill, body: "M5 10h8l-1 4H8l-1 4H3z" },
  garden: { Icon: Shovel, gap: "m17.7 5 1.4-1.4L20.5 5l-1.4 1.4z" },
  kitchen: { Icon: CookingPot },
  camping: {
    Icon: Tent,
    body: "M12 6.4 3.5 21h17z",
    gap: "M12 15.4 9.6 19.6h4.8z",
  },
  other: { Icon: Toolbox, gap: "M10.5 4h3M3 14h18M8 12.5v3M16 12.5v3" },
};

type Props = Pick<Tool, "category" | "available"> & {
  /** Sets the size. The tool takes 60% of the shorter side. */
  className: string;
};

/** A pale shape marks the place of a tool. The tool covers it, and only the shape and a dashed outline stay when it is away. */
export function ToolBoard({ category, available, className }: Props) {
  const { Icon, body, gap } = DRAWINGS[category];
  return (
    <div
      aria-hidden
      className={`@container-size grid shrink-0 place-items-center rounded-md bg-background *:col-start-1 *:row-start-1 *:size-[60cqmin] ${className}`}
    >
      <Icon
        fill="currentColor"
        strokeWidth={4.6}
        className="overflow-visible text-secondary"
      >
        {body && <path d={body} />}
      </Icon>
      {/* The same line and dashes in every size. A small board has no room for them. */}
      <Icon
        strokeWidth={1.5}
        strokeDasharray="4 3.5"
        className="text-input @max-[5rem]:hidden *:[vector-effect:non-scaling-stroke]"
      />
      <Icon
        fill="currentColor"
        data-away={!available || undefined}
        className="board-tool"
      >
        {body && <path d={body} />}
        {gap && (
          <path
            d={gap}
            fill="var(--fill)"
            stroke="var(--fill)"
            strokeWidth={0.9}
          />
        )}
      </Icon>
    </div>
  );
}
