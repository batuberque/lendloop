import { ChevronDownIcon } from "lucide-react";
import { ViewTransition } from "react";
import {
  eventLabel,
  formatDay,
  formatDayCount,
  formatRange,
  formatTime,
  loanState,
  utcToday,
  type Loan,
} from "@/lib/format";
import { LIST_ITEM_MOTION } from "./list";
import { LoanTimeline } from "./loan-timeline";
import { Row } from "./row";
import { LoanBadge } from "./status-badge";

type Viewer = "borrower" | "lender" | "admin";

const EVENT_STATES: Record<Loan["activity"][number]["state"], string> = {
  queued: "queued",
  sending: "sending",
  sent: "sent",
  failed: "not delivered",
  skipped: "not needed any more",
};

function people(loan: Loan, viewer: Viewer) {
  if (viewer === "borrower") return `From ${loan.ownerName}`;
  if (viewer === "lender") return `For ${loan.borrowerName}`;
  return `${loan.borrowerName} from ${loan.ownerName}`;
}

function nextStep(loan: Loan, viewer: Viewer) {
  const borrower = viewer === "borrower";
  const lastDay = formatDay(loan.endDate);
  switch (loanState(loan)) {
    case "pending":
      if (viewer === "admin") return "Needs an answer";
      if (loan.toolBooked) {
        return borrower
          ? "Booked by someone else for now. You can wait or cancel"
          : "Already booked. Mark it as returned first";
      }
      // For the lender, the title of the section says it.
      return borrower ? `Waiting for ${loan.ownerName}` : null;
    case "expired":
      return borrower
        ? "No answer before the dates passed"
        : "The dates have passed";
    case "approved":
      if (utcToday() < loan.startDate)
        return `Starts ${formatDay(loan.startDate)}`;
      return borrower ? `Return by ${lastDay}` : `Due back ${lastDay}`;
    case "overdue":
      return borrower
        ? `Was due ${lastDay}. Please return it`
        : `Was due ${lastDay}`;
    case "declined":
      return borrower ? "This request was declined" : null;
    case "cancelled":
      return borrower ? "You cancelled this" : `${loan.borrowerName} cancelled`;
    case "returned":
      return "This loan is closed";
  }
}

/** Renders an `<li>`. In `actions`, buttons share the width on small screens and a `<p>` takes its own line. */
export function LoanRow({
  loan,
  viewer,
  actions,
}: {
  loan: Loan;
  viewer: Viewer;
  actions?: React.ReactNode;
}) {
  const step = nextStep(loan, viewer);
  const state = loanState(loan);
  return (
    // The name lets a row travel from one section to another. The viewer keeps it unique across the hidden routes.
    <ViewTransition
      name={`loan-${viewer}-${loan._id}`}
      default={LIST_ITEM_MOTION}
      share={{ nav: "none", default: "list-item traveller" }}
    >
      <Row
        name={loan.toolName}
        badge={<LoanBadge loan={loan} />}
        actions={actions}
        quiet={!["pending", "approved", "overdue"].includes(state)}
        aside={
          <div className="tabular-nums wrap-break-word">
            <p className="text-sm leading-[1.59375rem] font-medium">
              {formatRange(loan.startDate, loan.endDate)},{" "}
              <span className="font-normal whitespace-nowrap text-muted-foreground">
                {formatDayCount(loan.startDate, loan.endDate)}
              </span>
            </p>
            {loan.status === "approved" && (
              <div className="pt-1.5 pb-2">
                <LoanTimeline loan={loan} />
              </div>
            )}
            {step && (
              <p
                className={`text-sm ${state === "overdue" ? "text-destructive" : ""}`}
              >
                {step}
              </p>
            )}
          </div>
        }
        footer={<Activity events={loan.activity} />}
      >
        <p className="text-sm text-muted-foreground wrap-break-word">
          {people(loan, viewer)}
        </p>
        {loan.note && (
          <p className="mt-1 text-sm text-muted-foreground wrap-break-word">
            Note for the next neighbor: “{loan.note}”
          </p>
        )}
      </Row>
    </ViewTransition>
  );
}

function Activity({ events }: { events: Loan["activity"] }) {
  return (
    <details className="group text-sm text-muted-foreground tabular-nums wrap-break-word">
      <summary className="relative flex w-fit cursor-pointer list-none items-center gap-1 rounded-md hover:text-foreground active:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:min-h-11 pointer-fine:before:absolute pointer-fine:before:-inset-2 [&::-webkit-details-marker]:hidden">
        Activity
        <ChevronDownIcon
          aria-hidden
          className="size-3.5 group-open:rotate-180"
        />
      </summary>
      {events.length === 0 ? (
        <p className="mt-1">No notifications yet.</p>
      ) : (
        <ul className="mt-1 grid gap-1">
          {events.map((event) => (
            <li key={event._id}>
              {eventLabel(event)}:{" "}
              <span
                className={
                  event.state === "failed" ? "text-destructive" : undefined
                }
              >
                {EVENT_STATES[event.state]}
              </span>
              , {formatTime(event.at)}
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
