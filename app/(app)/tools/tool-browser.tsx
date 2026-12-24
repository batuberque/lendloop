"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { FilterLinks } from "@/components/filter-links";
import { ListLimit } from "@/components/list";
import { ListSkeleton } from "@/components/list-skeleton";
import { ToolRow } from "@/components/tool-row";
import { Button } from "@/components/ui/button";
import { UserGate } from "@/components/user-gate";
import { api } from "@/convex/_generated/api";
import { CATEGORY_LABELS, loanState, type Tool } from "@/lib/format";
import { RequestDialog } from "./request-dialog";

type Category = keyof typeof CATEGORY_LABELS;

const OPTIONS = [
  { value: "all", label: "All" },
  ...Object.entries(CATEGORY_LABELS).map(([value, label]) => ({ value, label })),
];

export function ToolBrowser() {
  const param = useSearchParams().get("category");
  const category = param && Object.hasOwn(CATEGORY_LABELS, param) ? (param as Category) : undefined;
  return (
    <>
      <FilterLinks label="Category" param="category" options={OPTIONS} current={category ?? "all"} />
      <UserGate>
        <ToolList category={category} />
      </UserGate>
    </>
  );
}

function ToolList({ category }: { category?: Category }) {
  const tools = useQuery(api.tools.list, { category });
  const requests = useQuery(api.loans.myRequests);

  if (!tools || !requests) return <ListSkeleton />;

  if (tools.length === 0) {
    return category ? (
      <EmptyState
        title={`No tools in ${CATEGORY_LABELS[category]} yet.`}
        action={
          <Link href="/tools" scroll={false} className="inline-flex items-center text-sm text-brand underline focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:min-h-11">
            Show all tools
          </Link>
        }
      />
    ) : (
      <EmptyState
        title="No tools yet. List the first one."
        action={<Button asChild><Link href="/listings">List a tool</Link></Button>}
      />
    );
  }

  const requested = new Set(requests.filter((loan) => loanState(loan) === "pending").map((loan) => loan.toolId));

  return (
    <>
      <ul className="grid gap-2">
        {/* The sort is stable, so each group keeps the server order. */}
        {[...tools]
          .sort((a, b) => Number(b.available) - Number(a.available))
          .map((tool) => (
            <ToolItem key={tool._id} tool={tool} requested={requested.has(tool._id)} />
          ))}
      </ul>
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
          <Link href="/requests" className="inline-flex items-center font-medium text-brand underline focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:min-h-11">
            View request
          </Link>
        );
      }
    }
    return <RequestDialog tool={tool} open={open} onOpenChange={setOpen} />;
  }

  return <ToolRow tool={tool} action={action()} />;
}
