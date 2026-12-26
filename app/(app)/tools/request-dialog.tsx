"use client";

import { useMutation } from "convex/react";
import { useId, useRef, useState } from "react";
import { DateField } from "@/components/date-field";
import { ErrorText } from "@/components/error-text";
import { PendingButton } from "@/components/pending-button";
import { TrustedBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { api } from "@/convex/_generated/api";
import { MAX_LOAN_DAYS } from "@/convex/lib/dates";
import {
  addDays,
  firstLoanDay,
  formatDay,
  formatDayCount,
  formatRange,
  type Tool,
} from "@/lib/format";
import { useSubmit } from "@/lib/use-submit";

type Props = {
  tool: Tool;
  /** What earlier borrowers wrote about the tool. */
  notes: string[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function RequestDialog({ tool, notes, open, onOpenChange }: Props) {
  const submission = useSubmit();
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (submission.pending) return;
        // The button stays mounted, so an old error would greet the next attempt.
        if (next) submission.clearError();
        onOpenChange(next);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" aria-label={`Request to borrow: ${tool.name}`}>
          Request to borrow
        </Button>
      </DialogTrigger>
      {/* The content mounts with each opening, so the form starts fresh. */}
      <DialogContent>
        <RequestForm
          tool={tool}
          notes={notes}
          submission={submission}
          close={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function Notes({ notes }: { notes: string[] }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="grid gap-2 text-sm">
      <h3 id={headingId} className="font-medium">
        From earlier borrowers
      </h3>
      <ul className="grid gap-2 text-muted-foreground">
        {notes.map((note, i) => (
          <li key={i} className="max-w-[65ch] wrap-break-word">
            “{note}”
          </li>
        ))}
      </ul>
    </section>
  );
}

type FormProps = {
  tool: Tool;
  notes: string[];
  submission: ReturnType<typeof useSubmit>;
  close: () => void;
};

function RequestForm({
  tool,
  notes,
  submission: { pending, error, submit },
  close,
}: FormProps) {
  const request = useMutation(api.loans.request);
  const [earliest] = useState(firstLoanDay);
  const [start, setStart] = useState(earliest);
  const [end, setEnd] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const lastDayRef = useRef<HTMLButtonElement>(null);
  const hintId = useId();

  const latest = addDays(start, MAX_LOAN_DAYS - 1);
  let endError: string | undefined;
  if (!end) endError = submitted ? "Choose the last day." : undefined;
  else if (end > latest)
    endError = `Choose ${formatDay(latest)} or an earlier day.`;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (!end || end > latest) {
      lastDayRef.current?.focus();
      return;
    }
    const run = () =>
      request({ toolId: tool._id, startDate: start, endDate: end });
    if (await submit(run, `Request sent to ${tool.ownerName}.`)) close();
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Request {tool.name}</DialogTitle>
        <DialogDescription asChild>
          <div className="flex flex-wrap items-center gap-2">
            <span className="min-w-0">From {tool.ownerName}</span>
            {tool.trustedLender && <TrustedBadge />}
          </div>
        </DialogDescription>
      </DialogHeader>
      {notes.length > 0 && <Notes notes={notes} />}
      <form onSubmit={send} className="grid gap-5">
        <DateField
          label="First day"
          value={start}
          min={earliest}
          range={{ start, end }}
          hintId={hintId}
          onChange={(day) => {
            setStart(day);
            if (end && day > end) setEnd(day);
          }}
        />
        <div className="grid gap-2">
          <DateField
            ref={lastDayRef}
            label="Last day"
            value={end}
            min={start}
            max={latest}
            range={{ start, end }}
            hintId={hintId}
            error={endError}
            onChange={setEnd}
          />
          <p id={hintId} className="text-sm text-muted-foreground">
            Up to {MAX_LOAN_DAYS} days. Same-day loans are fine.
          </p>
        </div>
        {/* Always there, so the dialog does not move when the last day is chosen. Only dates in two years can need a second line, on a narrow phone. */}
        <p className="min-h-lh font-medium tabular-nums">
          {end && `${formatRange(start, end)}, ${formatDayCount(start, end)}`}
        </p>
        <p className="max-w-[65ch] text-pretty wrap-break-word text-muted-foreground">
          {tool.ownerName} will approve or decline. You can cancel until then.
        </p>
        {error && (
          <ErrorText>{error}</ErrorText>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={pending}>
              Go back
            </Button>
          </DialogClose>
          <PendingButton
            type="submit"
            pending={pending}
            pendingLabel="Sending…"
          >
            Send request
          </PendingButton>
        </DialogFooter>
      </form>
    </>
  );
}
