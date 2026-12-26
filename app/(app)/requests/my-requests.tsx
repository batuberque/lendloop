"use client";

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { ConfirmButton } from "@/components/confirm-button";
import { EmptyState } from "@/components/empty-state";
import { ListLimit, ListSection } from "@/components/list";
import { ListSkeleton } from "@/components/list-skeleton";
import { LoanRow } from "@/components/loan-row";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { loanState, type Loan, type LoanState } from "@/lib/format";
import { useLive } from "@/lib/use-live";

/** The states of the "Active" section, in display order. */
const ACTIVE: LoanState[] = ["overdue", "approved", "pending"];

export function MyRequests() {
  const loans = useLive(useQuery(api.loans.myRequests));
  const cancel = useMutation(api.loans.cancel);

  if (!loans) return <ListSkeleton section />;
  if (loans.length === 0) {
    return (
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
    );
  }

  // The server returns newest first, and the stable sort keeps that order inside each state.
  const active = loans
    .filter((loan) => ACTIVE.includes(loanState(loan)))
    .sort(
      (a, b) => ACTIVE.indexOf(loanState(a)) - ACTIVE.indexOf(loanState(b)),
    );
  const past = loans.filter((loan) => !ACTIVE.includes(loanState(loan)));

  const section = (title: string, rows: Loan[]) =>
    rows.length > 0 && (
      <ListSection title={title}>
        {rows.map((loan) => (
          <LoanRow
            key={loan._id}
            loan={loan}
            viewer="borrower"
            actions={
              loanState(loan) === "pending" && (
                <ConfirmButton
                  label="Cancel request"
                  name={`Cancel request: ${loan.toolName}`}
                  title={`Cancel your request for "${loan.toolName}"?`}
                  text="You can send a new one later."
                  confirmLabel="Cancel request"
                  done="Request cancelled."
                  run={() => cancel({ loanId: loan._id })}
                />
              )
            }
          />
        ))}
      </ListSection>
    );

  return (
    <>
      <div className="grid gap-10">
        {section("Active", active)}
        {section("Past", past)}
      </div>
      <ListLimit count={loans.length} />
    </>
  );
}
