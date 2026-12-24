"use client";

import dynamic from "next/dynamic";

/** Decoration, so it loads after the page and is not in the static HTML. The page also works when the file does not load. */
export const LazyToolField = dynamic(
  () => import("./tool-field").catch(() => ({ default: () => null })),
  { ssr: false },
);
