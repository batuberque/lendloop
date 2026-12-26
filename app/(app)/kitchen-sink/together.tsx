"use client";

import { ConfirmButton } from "@/components/confirm-button";
import { ToolGrid } from "@/components/list";
import { PageHeader } from "@/components/page-header";
import { ToolCard } from "@/components/tool-card";
import { ToolFormDialog } from "../listings/tool-form-dialog";
import { Section } from "./cell";
import { MY_TOOLS } from "./data";

/** The screen "My listings" with sample tools. "List a tool" is the real form and adds a real listing. */
export function TogetherSection() {
  return (
    <Section id="together" title="Together">
      <div className="border-t pt-8">
        <PageHeader title="My listings" action={<ToolFormDialog />} />
        <ToolGrid>
          {MY_TOOLS.map((tool) => (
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
                    title={`Delete "${tool.name}"?`}
                    text="Pending requests for it will be declined."
                    confirmLabel="Delete listing"
                    done={`${tool.name} is removed.`}
                    run={async () => {}}
                    disabled={!tool.available}
                  />
                </>
              }
            />
          ))}
        </ToolGrid>
      </div>
    </Section>
  );
}
