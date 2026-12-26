"use client";

import { PauseIcon, PlayIcon } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { DRAWINGS } from "@/components/tool-board";
import { Button } from "@/components/ui/button";
import {
  letterAt,
  restDelay,
  SCRAMBLE,
  scrambledLetter,
} from "@/lib/tool-field";

/** The tools of the board, drawn with the letters of "lend, borrow, return". One changes into the next. */
export default function ToolField() {
  const root = useRef<HTMLDivElement>(null);
  const field = useRef<ReturnType<typeof startField>>(undefined);
  const [paused, setPaused] = useState(false);

  // Next hides a page that was left and starts its effects again later, but keeps the choice of the visitor.
  const start = useEffectEvent(() => startField(root.current!, paused));
  useEffect(() => {
    field.current = start();
    return field.current?.stop;
  }, []);

  return (
    <>
      <div
        ref={root}
        aria-hidden
        className="size-full border-border text-input"
      >
        {Object.values(DRAWINGS).map(({ Icon, body, gap }, i) => (
          <Icon key={i} className="hidden">
            {body && <path d={body} />}
            {gap && <path d={gap} data-gap />}
          </Icon>
        ))}
        <canvas className="size-full" />
      </div>
      <Button
        variant="ghost"
        size="icon"
        aria-label={
          paused ? "Play background animation" : "Pause background animation"
        }
        className="absolute top-full right-0 motion-reduce:hidden"
        onClick={() => {
          field.current?.setPaused(!paused);
          setPaused(!paused);
        }}
      >
        {paused ? (
          <PlayIcon className="text-muted-foreground" />
        ) : (
          <PauseIcon className="text-muted-foreground" />
        )}
      </Button>
    </>
  );
}

/** Milliseconds that a tool stays before it changes into the next one. */
const HOLD = 5000;
/** How much of a cell the tool covers: nothing, a part, or all of it. */
const EMPTY = 0;
const EDGE = 1;
const FULL = 2;

/** Draws into the canvas of `root`, outside React. The shapes are the icons next to the canvas. */
function startField(root: HTMLElement, paused: boolean) {
  const icons = root.querySelectorAll("svg");
  const canvas = root.querySelector("canvas")!;
  const context = canvas.getContext("2d");
  if (!context) return;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const darkTheme = matchMedia("(prefers-color-scheme: dark)");

  let onScreen = true;
  let frame = 0;
  let timer = 0;

  // The size of a cell is in whole device pixels, so that every letter is equally sharp.
  let cellWidth = 0;
  let cellHeight = 0;
  let columns = 0;
  let rows = 0;

  // Per cell: the tool before, the tool now, and the time at which the change is over.
  let tool = 0;
  let before: number[] = [];
  let now: number[] = [];
  let restsAt: number[] = [];

  /** Draws the icon of the tool with one pixel per cell. The opacity of a pixel tells how much is covered. */
  function readTool() {
    const small = new OffscreenCanvas(columns, rows).getContext("2d", {
      willReadFrequently: true,
    })!;
    small.scale(columns / 24, rows / 24);
    small.lineCap = small.lineJoin = "round";
    for (const path of icons[tool].querySelectorAll("path")) {
      const shape = new Path2D(path.getAttribute("d")!);
      const gap = "gap" in path.dataset;
      small.globalCompositeOperation = gap ? "destination-out" : "source-over";
      small.lineWidth = gap ? 1.3 : 2;
      small.fill(shape);
      small.stroke(shape);
    }
    const { data } = small.getImageData(0, 0, columns, rows);
    return Array.from({ length: columns * rows }, (_, cell) => {
      const opacity = data[cell * 4 + 3];
      return opacity > 150 ? FULL : opacity > 60 ? EDGE : EMPTY;
    });
  }

  /** Draws one frame, and tells if the change goes on. */
  function draw(time: number) {
    // Real color properties: a canvas does not understand the light-dark() of the variables.
    const { color: fullColor, borderTopColor: edgeColor } =
      getComputedStyle(root);
    context!.clearRect(0, 0, canvas.width, canvas.height);
    let changing = false;
    for (let cell = 0; cell < now.length; cell++) {
      const left = restsAt[cell] - time;
      const scrambles = left > 0 && left <= SCRAMBLE;
      if (left > 0) changing = true;

      let cover = left > 0 ? before[cell] : now[cell];
      if (scrambles) cover = before[cell] || now[cell] ? EDGE : EMPTY;
      if (cover === EMPTY) continue;

      const column = cell % columns;
      const row = Math.floor(cell / columns);
      context!.fillStyle = cover === FULL ? fullColor : edgeColor;
      context!.fillText(
        scrambles ? scrambledLetter(cell, time) : letterAt(column, row),
        (column + 0.5) * cellWidth,
        (row + 0.86) * cellHeight,
      );
    }
    return changing;
  }

  function tick(time: number) {
    if (draw(time)) frame = requestAnimationFrame(tick);
    // The next change waits for a frame, and a hidden tab gives none.
    else
      timer = window.setTimeout(() => {
        frame = requestAnimationFrame(change);
      }, HOLD);
  }

  function change(time: number) {
    tool = (tool + 1) % icons.length;
    before = now;
    now = readTool();
    restsAt = now.map((_, cell) => time + restDelay(cell, columns));
    tick(time);
  }

  /** Goes on, or stops on a finished tool. */
  function update() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    if (paused || !onScreen || reducedMotion.matches) {
      restsAt.fill(0);
      draw(0);
    } else {
      frame = requestAnimationFrame(tick);
    }
  }

  function resize() {
    // Next.js keeps the page in the document, hidden, after a visitor leaves it.
    if (!canvas.clientWidth) return;
    const first = columns === 0;
    const scale = devicePixelRatio;
    const small = canvas.clientWidth < 200;
    cellWidth = Math.round((small ? 5 : 7) * scale);
    cellHeight = Math.round((small ? 6 : 9) * scale);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    columns = Math.floor(canvas.width / cellWidth);
    rows = Math.floor(canvas.height / cellHeight);
    // A new size resets the context.
    context!.font = `600 ${cellHeight * 1.06}px ui-monospace, Menlo, Consolas, monospace`;
    context!.textAlign = "center";

    now = readTool();
    before = now.map(() => EMPTY);
    // Only the first tool appears letter by letter.
    restsAt = now.map((_, cell) =>
      first ? performance.now() + restDelay(cell, columns) : 0,
    );
    update();
  }

  const size = new ResizeObserver(resize);
  const view = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    update();
  });
  size.observe(canvas);
  view.observe(canvas);
  const theme = new MutationObserver(update);
  theme.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  reducedMotion.addEventListener("change", update);
  darkTheme.addEventListener("change", update);

  return {
    setPaused(value: boolean) {
      paused = value;
      update();
      // Who presses Play sees the next tool at once, not after the usual rest.
      if (!paused && onScreen && !reducedMotion.matches) {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(change);
      }
    },
    stop() {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      size.disconnect();
      view.disconnect();
      theme.disconnect();
      reducedMotion.removeEventListener("change", update);
      darkTheme.removeEventListener("change", update);
    },
  };
}
