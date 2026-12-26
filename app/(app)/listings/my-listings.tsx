"use client";

import { useMutation, useQuery } from "convex/react";
import { ConfirmButton } from "@/components/confirm-button";
import { EmptyState } from "@/components/empty-state";
import { ListLimit, ToolGrid } from "@/components/list";
import { ListSkeleton } from "@/components/list-skeleton";
import { ToolCard } from "@/components/tool-card";
import { api } from "@/convex/_generated/api";
import { useLive } from "@/lib/use-live";
import { ToolFormDialog } from "./tool-form-dialog";

export function MyListings() {
  const tools = useLive(useQuery(api.tools.mine));
  const remove = useMutation(api.tools.remove);

  if (!tools) return <ListSkeleton cards />;
  if (tools.length === 0) {
    return (
      <EmptyState
        title="You haven’t listed anything yet."
        text="Lend a tool you rarely use."
      />
    );
  }

  return (
    <>
      <ToolGrid>
        {tools.map((tool) => (
          <ToolCard
            key={tool._id}
            tool={tool}
            action={
              <>
                {!tool.available && (
                  <p className="text-muted-foreground">
                    Mark it as returned before you delete it.
                  </p>
                )}
                <ToolFormDialog tool={tool} />
                <ConfirmButton
                  label="Delete"
                  name={`Delete: ${tool.name}`}
                  title={`Delete "${tool.name}"?`}
                  text="Pending requests for it will be declined."
                  confirmLabel="Delete listing"
                  done={`${tool.name} is removed.`}
                  run={() => remove({ toolId: tool._id })}
                  disabled={!tool.available}
                />
              </>
            }
          />
        ))}
      </ToolGrid>
      <ListLimit count={tools.length} />
    </>
  );
}
