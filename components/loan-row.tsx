import { eventLabel, formatDay, formatDayCount, formatRange, formatTime, loanState, utcToday, type Loan } from "@/lib/format";
import { Row } from "./row";
import { LoanBadge } from "./status-badge";

type Viewer = "borrower" | "lender" | "admin";

const EVENT_STATES: Record<Loan["activity"][number]["state"], string> = {
  queued: "queued",
  sending: "sending",
  sent: "sent",
  failed: "not delivered",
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
      return borrower ? `Waiting for ${loan.ownerName}` : "Needs your answer";
    case "expired":
      return borrower ? "No answer before the dates passed" : "The dates have passed";
    case "approved":
      if (utcToday() < loan.startDate) return `Starts ${formatDay(loan.startDate)}`;
      return borrower ? `Return by ${lastDay}` : `Due back ${lastDay}`;
    case "overdue":
      return borrower ? `Was due ${lastDay}. Please return it` : `Was due ${lastDay}`;
    case "declined":
      return borrower ? "This request was declined" : null;
    case "cancelled":
      return borrower ? "You cancelled this" : `${loan.borrowerName} cancelled`;
    case "returned":
      return "This loan is closed";
  }
}

/** Renders an `<li>`. In `actions`, buttons share the width on small screens and a `<p>` takes its own line. */
export function LoanRow({ loan, viewer, actions }: { loan: Loan; viewer: Viewer; actions?: React.ReactNode }) {
  const step = nextStep(loan, viewer);
  return (
    <Row name={loan.toolName} badge={<LoanBadge loan={loan} />} actions={actions}>
      <div className="text-sm tabular-nums wrap-break-word">
        <p className="text-muted-foreground">
          {formatRange(loan.startDate, loan.endDate)}, {formatDayCount(loan.startDate, loan.endDate)}
        </p>
        <p className="text-muted-foreground">{people(loan, viewer)}</p>
        {step && <p className="mt-2">{step}</p>}
        <details className="mt-2">
          <summary className="w-fit cursor-pointer rounded-md text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:py-3">
            Activity
          </summary>
          {loan.activity.length === 0 ? (
            <p className="mt-1 text-muted-foreground">No notifications yet.</p>
          ) : (
            <ul className="mt-1 grid gap-1 text-muted-foreground">
              {loan.activity.map((event) => (
                <li key={event._id}>
                  {eventLabel(event)}:{" "}
                  <span className={event.state === "failed" ? "text-destructive" : undefined}>{EVENT_STATES[event.state]}</span>
                  , {formatTime(event.at)}
                </li>
              ))}
            </ul>
          )}
        </details>
      </div>
    </Row>
  );
}
