import { CATEGORY_LABELS, CONDITION_LABELS, type Tool } from "@/lib/format";
import { Row } from "./row";
import { AvailabilityBadge, TrustedBadge } from "./status-badge";

/** Renders an `<li>`. In `action`, buttons share the width on small screens and a `<p>` takes its own line. */
export function ToolRow({ tool, action }: { tool: Tool; action?: React.ReactNode }) {
  return (
    <Row name={tool.name} badge={<AvailabilityBadge available={tool.available} />} actions={action}>
      <p className="text-sm text-muted-foreground">{CATEGORY_LABELS[tool.category]} · {CONDITION_LABELS[tool.condition]}</p>
      {tool.description && (
        <p className="mt-2 max-w-[65ch] whitespace-pre-line wrap-break-word">{tool.description}</p>
      )}
      {tool.ownerName && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span className="min-w-0 wrap-break-word">From {tool.ownerName}</span>
          {tool.trustedLender && <TrustedBadge />}
        </div>
      )}
    </Row>
  );
}
