import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/list-skeleton";
import { PageHeader } from "@/components/page-header";
import { ToolBrowser } from "./tool-browser";

export const metadata: Metadata = { title: "Tools" };

export default function ToolsPage() {
  return (
    <>
      <PageHeader title="Tools" />
      <Suspense fallback={<ListSkeleton filter cards />}>
        <ToolBrowser />
      </Suspense>
    </>
  );
}
