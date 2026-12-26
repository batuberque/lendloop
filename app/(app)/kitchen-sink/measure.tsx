"use client";

import { useEffect, useRef, useState } from "react";

/** Text that is read from the rendered element. Read again when the theme, the width or the fonts change. */
export function useMeasured<T extends HTMLElement>(
  read: (element: T) => string,
) {
  const ref = useRef<T>(null);
  const [value, setValue] = useState("");
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    // After the color transitions.
    const update = () => {
      clearTimeout(timer);
      timer = setTimeout(() => ref.current && setValue(read(ref.current)), 400);
    };
    update();
    document.fonts.ready.then(update);
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributeFilter: ["data-theme"],
    });
    const system = matchMedia("(prefers-color-scheme: dark)");
    system.addEventListener("change", update);
    window.addEventListener("resize", update);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      system.removeEventListener("change", update);
      window.removeEventListener("resize", update);
    };
  }, [read]);
  return [ref, value] as const;
}

function luminance(rgb: number[]) {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Paints every background behind the element, then `color` on top, and compares the two. */
function contrast(element: HTMLElement, color: string) {
  const context = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true })!;
  const paint = (fill: string) => {
    context.fillStyle = fill;
    context.fillRect(0, 0, 1, 1);
    return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
  };
  const layers: string[] = [];
  for (let e: HTMLElement | null = element; e; e = e.parentElement)
    layers.unshift(getComputedStyle(e).backgroundColor);
  let behind = [0, 0, 0];
  for (const layer of layers) behind = paint(layer);
  const [low, high] = [luminance(behind), luminance(paint(color))].sort(
    (a, b) => a - b,
  );
  return (high + 0.05) / (low + 0.05);
}

const readText = (element: HTMLElement) => {
  const style = getComputedStyle(element);
  const ratio = contrast(element, style.color);
  const size = parseFloat(style.fontSize);
  const large =
    size >= 24 || (size >= 18.66 && parseInt(style.fontWeight) >= 700);
  return `${ratio.toFixed(2)}:1${ratio < (large ? 3 : 4.5) ? ", too low" : ""}`;
};
const readBorder = (element: HTMLElement) =>
  `${contrast(element.parentElement!, getComputedStyle(element).borderTopColor).toFixed(2)}:1`;

/** A sentence in one text role, with its contrast on the surface behind it. */
export function TextSample({
  className,
  children,
}: {
  className: string;
  children: React.ReactNode;
}) {
  const [ref, ratio] = useMeasured<HTMLParagraphElement>(readText);
  return (
    <div className="flex items-baseline justify-between gap-4">
      <p ref={ref} className={`min-w-0 text-sm ${className}`}>
        {children}
      </p>
      <span className="shrink-0 text-xs tabular-nums">{ratio}</span>
    </div>
  );
}

export function BorderSample({
  className,
  label,
}: {
  className: string;
  label: string;
}) {
  const [ref, ratio] = useMeasured<HTMLDivElement>(readBorder);
  return (
    <div
      ref={ref}
      className={`flex justify-between gap-2 rounded-md border px-3 py-2 text-xs tabular-nums ${className}`}
    >
      <span>{label}</span>
      <span>{ratio}</span>
    </div>
  );
}
