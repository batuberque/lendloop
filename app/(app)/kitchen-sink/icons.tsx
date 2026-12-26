import { ToolBoard } from "@/components/tool-board";
import { CATEGORY_LABELS, type Tool } from "@/lib/format";
import { Section } from "./cell";

export function IconsSection() {
  return (
    <Section id="icons" title="Icons">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {(
          Object.entries(CATEGORY_LABELS) as [Tool["category"], string][]
        ).map(([category, label]) => (
          <div key={category} className="grid content-start gap-3">
            <p className="text-xs text-muted-foreground">
              {label}: available, booked, in a row
            </p>
            <div className="grid gap-3 rounded-xl bg-card p-1.5">
              <ToolBoard category={category} available className="h-28" />
              <ToolBoard
                category={category}
                available={false}
                className="h-28"
              />
              <ToolBoard category={category} available className="size-16" />
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}
