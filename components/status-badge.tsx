import { CheckIcon } from "lucide-react";
import {
  LOAN_STATE_LABELS,
  loanState,
  type Loan,
  type LoanState,
} from "@/lib/format";
import { Badge } from "./ui/badge";

const TONES: Record<LoanState, React.ComponentProps<typeof Badge>["variant"]> =
  {
    pending: "warning",
    expired: "neutral",
    approved: "accent",
    overdue: "destructive",
    declined: "neutral",
    cancelled: "neutral",
    returned: "neutral",
  };

export function LoanBadge({
  loan,
}: {
  loan: Pick<Loan, "status" | "endDate">;
}) {
  const state = loanState(loan);
  return <Badge variant={TONES[state]}>{LOAN_STATE_LABELS[state]}</Badge>;
}

export function AvailabilityBadge({ available }: { available: boolean }) {
  return (
    <Badge variant={available ? "positive" : "neutral"}>
      {available ? "Available" : "Booked"}
    </Badge>
  );
}

export function TrustedBadge() {
  return (
    <Badge variant="neutral">
      <CheckIcon aria-hidden />
      Trusted Lender
    </Badge>
  );
}
