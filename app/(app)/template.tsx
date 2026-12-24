import { ViewTransition } from "react";

const PAGE_MOTION = {
  "nav-forward": "page-forward",
  "nav-back": "page-back",
  default: "none",
};

/** A template, because it is new on every page. A layout stays, so nothing in it enters or leaves. */
export default function PageTransition({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ViewTransition enter={PAGE_MOTION} exit={PAGE_MOTION} default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
