import { loanProgress, type Loan } from "@/lib/format";

const percent = (share: number) => `${share * 100}%`;

/** The way from the first to the last day: solid behind today, dashed ahead, red after the due date. The text next to it says the same. */
export function LoanTimeline({
  loan,
}: {
  loan: Pick<Loan, "startDate" | "endDate">;
}) {
  const { today, due } = loanProgress(loan);
  const late = due < 1;
  return (
    <div aria-hidden className="relative h-2.5">
      <span className="absolute inset-x-0 top-1 border-t-2 border-dashed border-input" />
      <span
        className="absolute top-1 left-0 border-t-2 border-foreground"
        style={{ width: percent(Math.min(today, due)) }}
      />
      {late && (
        <span
          className="absolute top-1 right-0 border-t-2 border-destructive"
          style={{ left: percent(due) }}
        />
      )}
      {[0, due].map((at) => (
        <span
          key={at}
          className="absolute top-0 h-2.5 border-l-2 border-foreground"
          style={{ left: at === 1 ? "calc(100% - 2px)" : percent(at) }}
        />
      ))}
      {today > 0 && (
        // Shifted by its own share, so the dot never leaves the line at an end.
        <span
          className={`absolute top-0 size-2.5 rounded-full ${late ? "bg-destructive" : "bg-foreground"}`}
          style={{ left: percent(today), translate: percent(-today) }}
        />
      )}
    </div>
  );
}
