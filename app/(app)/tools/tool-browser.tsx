"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { FilterLinks } from "@/components/filter-links";
import { ListLimit, ToolGrid } from "@/components/list";
import { ListSkeleton } from "@/components/list-skeleton";
import { ToolCard } from "@/components/tool-card";
import { Button } from "@/components/ui/button";
import { UserGate } from "@/components/user-gate";
import { api } from "@/convex/_generated/api";
import { CATEGORY_LABELS, loanState, type Tool } from "@/lib/format";
import { useLive } from "@/lib/use-live";
import { useToolOrder } from "@/lib/use-tool-order";
import { RequestDialog } from "./request-dialog";

type Category = keyof typeof CATEGORY_LABELS;

const OPTIONS = [
  { value: "all", label: "All" },
  ...Object.entries(CATEGORY_LABELS).map(([value, label]) => ({
    value,
    label,
  })),
];

export function ToolBrowser() {
  const param = useSearchParams().get("category");
  const category =
    param && Object.hasOwn(CATEGORY_LABELS, param)
      ? (param as Category)
      : undefined;
  return (
    <>
      <FilterLinks
        label="Category"
        param="category"
        options={OPTIONS}
        current={category ?? "all"}
      />
      <UserGate skeleton={<ListSkeleton cards />}>
        <ToolList category={category} />
      </UserGate>
    </>
  );
}

function ToolList({ category }: { category?: Category }) {
  const result = useQuery(api.tools.list, { category });
  const tools = useToolOrder(useLive(result));
  const requests = useLive(useQuery(api.loans.myRequests));

  // An empty list of the category before says nothing about this one.
  if (!tools || !requests || (!result && tools.length === 0))
    return <ListSkeleton cards />;

  if (tools.length === 0) {
    return category ? (
      <EmptyState
        title={`No tools in ${CATEGORY_LABELS[category]} yet.`}
        action={
          <Link
            href="/tools"
            scroll={false}
            className="inline-flex items-center text-sm text-brand underline focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:min-h-11"
          >
            Show all tools
          </Link>
        }
      />
    ) : (
      <EmptyState
        title="No tools yet. List the first one."
        action={
          <Button asChild>
            <Link href="/listings" transitionTypes={["nav", "nav-forward"]}>
              List a tool
            </Link>
          </Button>
        }
      />
    );
  }

  const requested = new Set(
    requests
      .filter((loan) => loanState(loan) === "pending")
      .map((loan) => loan.toolId),
  );

  return (
    <>
      <ToolGrid>
        {tools.map((tool) => (
          <ToolItem
            key={tool._id}
            tool={tool}
            requested={requested.has(tool._id)}
          />
        ))}
      </ToolGrid>
      <ListLimit count={tools.length} />
    </>
  );
}

function ToolItem({ tool, requested }: { tool: Tool; requested: boolean }) {
  const [open, setOpen] = useState(false);
  // Next keeps a visited route mounted but hidden, so close the dialog when the route goes away.
  useLayoutEffect(() => () => setOpen(false), []);

  function action() {
    if (tool.mine) return <p className="text-muted-foreground">Your tool</p>;
    // An open dialog stays when someone else books the tool, so the server message has a place to appear.
    if (!open) {
      if (!tool.available) return undefined;
      if (requested) {
        return (
          <Link
            href="/requests"
            transitionTypes={["nav"]}
            className="inline-flex items-center font-medium text-brand underline focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:min-h-11"
          >
            View request
          </Link>
        );
      }
    }
    return <RequestDialog tool={tool} open={open} onOpenChange={setOpen} />;
  }

  return <ToolCard tool={tool} action={action()} />;
}
