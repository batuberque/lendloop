"use client";

import { useMutation, useQuery } from "convex/react";
import { ConfirmButton } from "@/components/confirm-button";
import { EmptyState } from "@/components/empty-state";
import { ErrorText } from "@/components/error-text";
import { ListLimit, ListSection } from "@/components/list";
import { ListSkeleton } from "@/components/list-skeleton";
import { LoanRow } from "@/components/loan-row";
import { PendingButton } from "@/components/pending-button";
import { api } from "@/convex/_generated/api";
import { formatDay, loanState, utcToday, type Loan } from "@/lib/format";
import { useLive } from "@/lib/use-live";
import { useSubmit } from "@/lib/use-submit";

export function IncomingRequests() {
  const loans = useLive(useQuery(api.loans.incoming));
  if (!loans) return <ListSkeleton section />;
  if (loans.length === 0) {
    return (
      <EmptyState
        title="No requests yet."
        text="They appear here when a neighbor wants one of your tools."
      />
    );
  }

  // The query returns newest first. Sorting by last day also puts the overdue loans first.
  const sections = [
    {
      title: "Needs your answer",
      rows: loans.filter((l) => loanState(l) === "pending"),
    },
    {
      title: "Booked",
      rows: loans
        .filter((l) => l.status === "approved")
        .sort((a, b) => a.endDate.localeCompare(b.endDate)),
    },
    {
      title: "Past",
      rows: loans.filter(
        (l) => l.status !== "approved" && loanState(l) !== "pending",
      ),
    },
  ];

  return (
    <>
      <div className="grid gap-10">
        {sections.map(
          ({ title, rows }) =>
            rows.length > 0 && (
              <ListSection key={title} title={title}>
                {rows.map((loan) => (
                  <LoanRow
                    key={loan._id}
                    loan={loan}
                    viewer="lender"
                    actions={actionsFor(loan)}
                  />
                ))}
              </ListSection>
            ),
        )}
      </div>
      <ListLimit count={loans.length} />
    </>
  );
}

function actionsFor(loan: Loan) {
  if (loan.status === "pending") return <AnswerActions loan={loan} />;
  if (loan.status === "approved") return <ReturnAction loan={loan} />;
  if (loan.status === "returned" && loan.note)
    return <RemoveNoteAction loan={loan} />;
  return undefined;
}

function RemoveNoteAction({ loan }: { loan: Loan }) {
  const removeNote = useMutation(api.loans.removeNote);
  return (
    <ConfirmButton
      label="Remove note"
      name={`Remove note: ${loan.toolName} from ${loan.borrowerName}`}
      title={`Remove the note about "${loan.toolName}"?`}
      text={`Members will no longer see it. ${loan.borrowerName} cannot write a new one for this loan.`}
      confirmLabel="Remove note"
      done="Note removed."
      run={() => removeNote({ loanId: loan._id })}
    />
  );
}

function AnswerActions({ loan }: { loan: Loan }) {
  const decide = useMutation(api.loans.decide);
  const { pending, error, submit } = useSubmit();
  const expired = loanState(loan) === "expired";

  return (
    <>
      {!expired && (
        <PendingButton
          pending={pending}
          disabled={loan.toolBooked}
          aria-label={`Approve: ${loan.toolName} for ${loan.borrowerName}`}
          onClick={() =>
            submit(
              () => decide({ loanId: loan._id, approve: true }),
              "Request approved.",
            )
          }
        >
          Approve
        </PendingButton>
      )}
      <ConfirmButton
        label="Decline"
        name={`Decline: ${loan.toolName} for ${loan.borrowerName}`}
        title={`Decline ${loan.borrowerName}’s request for "${loan.toolName}"?`}
        text="You can’t undo this."
        confirmLabel="Decline request"
        done="Request declined."
        run={() => decide({ loanId: loan._id, approve: false })}
        disabled={pending}
      />
      {!expired && !loan.toolBooked && (
        <p className="text-muted-foreground">
          Approving books the tool until you mark it as returned.
        </p>
      )}
      {error && (
        <ErrorText>{error}</ErrorText>
      )}
    </>
  );
}

function ReturnAction({ loan }: { loan: Loan }) {
  const markReturned = useMutation(api.loans.markReturned);
  const { pending, error, submit } = useSubmit();
  const run = () => markReturned({ loanId: loan._id });
  const today = utcToday();
  const returnName = `Mark as returned: ${loan.toolName} from ${loan.borrowerName}`;

  // On or after the last day there is nothing to confirm.
  if (today >= loan.endDate) {
    return (
      <>
        <PendingButton
          variant="outline"
          pending={pending}
          aria-label={returnName}
          onClick={() => submit(run, "Marked as returned.")}
        >
          Mark as returned
        </PendingButton>
        {error && (
          <ErrorText>{error}</ErrorText>
        )}
      </>
    );
  }
  return (
    <ConfirmButton
      label="Mark as returned"
      name={returnName}
      title={`End the loan of "${loan.toolName}" early?`}
      text={
        today < loan.startDate
          ? "It has not started yet. Ending it makes the tool available again."
          : `It runs until ${formatDay(loan.endDate)}. Confirm only if the tool is with you.`
      }
      confirmLabel="Mark as returned"
      done="Marked as returned."
      run={run}
      variant="default"
    />
  );
}
