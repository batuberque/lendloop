"use client";

import { ToolBoard } from "@/components/tool-board";
import { Input } from "@/components/ui/input";
import { Cell, Cells, Section } from "./cell";
import { useMeasured } from "./measure";

const readRadius = (element: HTMLElement) =>
  getComputedStyle(element).borderTopLeftRadius;

function Radius({ name, className }: { name: string; className: string }) {
  const [ref, value] = useMeasured<HTMLDivElement>(readRadius);
  return (
    <div>
      <div
        ref={ref}
        className={`h-16 border border-input bg-card ${className}`}
      />
      <p className="mt-2 text-xs tabular-nums">
        {name}, {value}
      </p>
    </div>
  );
}

export function ShapeSection() {
  return (
    <Section id="shape" title="Shape">
      <Cells>
        <Cell label="Radii" wide>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Radius name="md" className="rounded-md" />
            <Radius name="lg" className="rounded-lg" />
            <Radius name="xl" className="rounded-xl" />
            <Radius name="full" className="rounded-full" />
          </div>
        </Cell>
        <Cell label="Board in a card, 6px apart">
          <div className="rounded-xl bg-card p-1.5">
            <ToolBoard category="garden" available className="h-28" />
          </div>
        </Cell>
        <Cell label="Input in a dialog, 24px apart">
          <div className="rounded-xl bg-card p-6">
            <Input aria-label="Name" defaultValue="Garden shovel" />
          </div>
        </Cell>
      </Cells>
    </Section>
  );
}
