"use client";

import {
  startTransition,
  useCallback,
  useState,
  ViewTransition,
} from "react";
import { LIST_ITEM_MOTION } from "@/components/list";
import { ToolBoard } from "@/components/tool-board";
import { Button } from "@/components/ui/button";
import { Cell, Cells, Section } from "./cell";
import { useMeasured } from "./measure";

/** Shows the motion of the class that the product uses, and the timing that the browser reads from it. */
function Tile({
  label,
  selector,
  children,
}: {
  label: string;
  /** The element that moves. */
  selector: string;
  children: (step: number) => React.ReactNode;
}) {
  const [step, setStep] = useState(0);
  const read = useCallback(
    (element: HTMLElement) => {
      const s = getComputedStyle(element.querySelector(selector)!);
      return s.animationName === "none"
        ? `${s.transitionDuration}, ${s.transitionTimingFunction}`
        : `${s.animationDuration}, ${s.animationTimingFunction}`;
    },
    [selector],
  );
  const [ref, timing] = useMeasured<HTMLDivElement>(read);
  return (
    <Cell label={label}>
      <div ref={ref}>{children(step)}</div>
      <p className="text-xs text-muted-foreground tabular-nums">{timing}</p>
      <Button
        variant="outline"
        className="w-fit"
        onClick={() => setStep(step + 1)}
      >
        Play
      </Button>
    </Cell>
  );
}

function ListMotion() {
  const [names, setNames] = useState(["Garden shovel", "Two-person tent"]);
  return (
    <Cell label="A row that moves in a list">
      <ul className="grid gap-2">
        {names.map((name) => (
          <ViewTransition key={name} default={LIST_ITEM_MOTION}>
            <li className="rounded-xl bg-card px-4 py-3 text-sm">{name}</li>
          </ViewTransition>
        ))}
      </ul>
      <Button
        variant="outline"
        className="w-fit"
        onClick={() => startTransition(() => setNames(names.toReversed()))}
      >
        Play
      </Button>
    </Cell>
  );
}

export function MotionSection() {
  return (
    <Section id="motion" title="Motion">
      <Cells>
        <Tile label="Tool leaves its board and comes back" selector=".board-tool">
          {(step) => (
            <ToolBoard
              category="kitchen"
              available={step % 2 === 0}
              className="h-28"
            />
          )}
        </Tile>
        <Tile label="Tool drops into the public board" selector=".board-tool">
          {(step) => (
            <div
              key={step}
              className="board-fill"
              style={{ "--place": 0 } as React.CSSProperties}
            >
              <ToolBoard category="camping" available className="h-28" />
            </div>
          )}
        </Tile>
        <Tile label="Dialog and popup" selector=".dialog-motion">
          {(step) => (
            <div
              data-state={step % 2 === 0 ? "open" : "closed"}
              className="dialog-motion rounded-xl bg-card p-6 text-sm data-[state=closed]:scale-98 motion-reduce:scale-100!"
            >
              Request Garden shovel
            </div>
          )}
        </Tile>
        <Tile label="Digit of the waiting count" selector=".digit">
          {(step) => (
            <div className="h-6 overflow-hidden">
              <span
                className="digit"
                style={{ translate: `0 ${(step % 10) * -10}%` }}
              >
                {Array.from({ length: 10 }, (_, n) => (
                  <span key={n} className="block h-6">
                    {n}
                  </span>
                ))}
              </span>
            </div>
          )}
        </Tile>
        <ListMotion />
      </Cells>
    </Section>
  );
}
