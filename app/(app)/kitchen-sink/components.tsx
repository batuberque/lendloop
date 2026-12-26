"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { EmptyState } from "@/components/empty-state";
import { ErrorText } from "@/components/error-text";
import { FilterLinks } from "@/components/filter-links";
import { ListLimit, ListSection, ToolGrid } from "@/components/list";
import { ListSkeleton } from "@/components/list-skeleton";
import { LoanRow } from "@/components/loan-row";
import { PageNotFound } from "@/components/page-not-found";
import {
  AvailabilityBadge,
  LoanBadge,
  TrustedBadge,
} from "@/components/status-badge";
import { TextLink } from "@/components/text-link";
import { ToolCard } from "@/components/tool-card";
import { Button } from "@/components/ui/button";
import type { Id } from "@/convex/_generated/dataModel";
import { CATEGORY_LABELS, loanState } from "@/lib/format";
import { MemberRow } from "../admin/member-row";
import { ToolRow } from "../admin/tool-row";
import { Cell, Cells, Section } from "./cell";
import { sampleLoans, TOOLS } from "./data";

const FILTERS = [
  { value: "all", label: "All" },
  ...Object.entries(CATEGORY_LABELS).map(([value, label]) => ({
    value,
    label,
  })),
];

export function ComponentsSection() {
  const category = useSearchParams().get("category") ?? "all";
  const loans = sampleLoans();
  return (
    <Section id="components" title="Lists and states">
      <Cells>
        <Cell label="Badges: every loan state, availability, trusted">
          <div className="flex flex-wrap gap-2">
            {loans.map((loan) => (
              <LoanBadge key={loan._id} loan={loan} />
            ))}
            <AvailabilityBadge available />
            <AvailabilityBadge available={false} />
            <TrustedBadge />
          </div>
        </Cell>
        <Cell label="FilterLinks">
          <FilterLinks
            label="Category"
            param="category"
            options={FILTERS}
            current={category}
          />
        </Cell>
        <Cell label="EmptyState with an action">
          <EmptyState
            title="No requests yet."
            text="Find a tool to borrow."
            action={
              <Button asChild>
                <Link href="/tools" transitionTypes={["nav", "nav-back"]}>
                  Browse tools
                </Link>
              </Button>
            }
          />
        </Cell>
        <Cell label="EmptyState with a text, ListLimit">
          <EmptyState
            title="You haven’t listed anything yet."
            text="Lend a tool you rarely use."
          />
          <ListLimit count={200} />
        </Cell>
        <Cell label="TextLink">
          <TextLink asChild>
            <Link href="/tools" transitionTypes={["nav", "nav-back"]}>
              Show all tools
            </Link>
          </TextLink>
        </Cell>
        <Cell label="ErrorText">
          <ErrorText>Something went wrong. Try again.</ErrorText>
        </Cell>
        <Cell label="PageNotFound" wide>
          <div>
            <PageNotFound />
          </div>
        </Cell>
        <Cell label="ToolCard" wide>
          <ToolGrid>
            {TOOLS.map((tool) => (
              <ToolCard
                key={tool._id}
                tool={tool}
                action={
                  tool.available && (
                    <Button variant="outline">Request to borrow</Button>
                  )
                }
              />
            ))}
          </ToolGrid>
        </Cell>
        <Cell label="ListSkeleton with cards" wide>
          <ListSkeleton filter cards />
        </Cell>
        <Cell label="LoanRow for the borrower" wide>
          <ListSection title="Active">
            {loans.map((loan) => (
              <LoanRow
                key={loan._id}
                loan={loan}
                viewer="borrower"
                actions={
                  loanState(loan) === "pending" && (
                    <Button variant="outline">Cancel request</Button>
                  )
                }
              />
            ))}
          </ListSection>
        </Cell>
        <Cell label="ListSkeleton with rows" wide>
          <ListSkeleton section />
        </Cell>
        <Cell label="Row: listings and members of the admin page" wide>
          <ul className="grid gap-2">
            {TOOLS.map((tool) => (
              <ToolRow
                key={tool._id}
                tool={tool}
                action={<Button variant="outline">Remove</Button>}
              />
            ))}
            <MemberRow
              member={{
                _id: "sample-member" as Id<"users">,
                name: "Maximiliane Featherstonehaugh-Oyelaran",
                email: "maximiliane@example.com",
                role: "admin",
                trustedLender: true,
              }}
            />
          </ul>
        </Cell>
      </Cells>
    </Section>
  );
}
