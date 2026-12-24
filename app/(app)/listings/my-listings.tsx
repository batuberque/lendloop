"use client";

import { useMutation, useQuery } from "convex/react";
import { ConfirmButton } from "@/components/confirm-button";
import { EmptyState } from "@/components/empty-state";
import { ListLimit } from "@/components/list";
import { ListSkeleton } from "@/components/list-skeleton";
import { ToolRow } from "@/components/tool-row";
import { api } from "@/convex/_generated/api";
import { ToolFormDialog } from "./tool-form-dialog";

export function MyListings() {
  const tools = useQuery(api.tools.mine);
  const remove = useMutation(api.tools.remove);

  if (!tools) return <ListSkeleton />;
  if (tools.length === 0) {
    return <EmptyState title="You haven't listed anything yet." text="Lend a tool you rarely use." />;
  }

  return (
    <>
      <ul className="grid gap-2">
        {tools.map((tool) => (
          <ToolRow
            key={tool._id}
            tool={tool}
            action={
              <>
                <ToolFormDialog tool={tool} />
                <ConfirmButton
                  label="Delete"
                  title={`Delete "${tool.name}"?`}
                  text="Pending requests for it will be declined."
                  confirmLabel="Delete listing"
                  done={`${tool.name} is removed.`}
                  run={() => remove({ toolId: tool._id })}
                  disabled={!tool.available}
                />
                {!tool.available && <p className="text-muted-foreground">Mark it as returned before you delete it.</p>}
              </>
            }
          />
        ))}
      </ul>
      <ListLimit count={tools.length} />
    </>
  );
}
