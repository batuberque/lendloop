"use client";

import { useMutation } from "convex/react";
import { useId, useState } from "react";
import { TrustedBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/convex/_generated/api";
import { MAX_LOAN_DAYS } from "@/convex/lib/dates";
import { addDays, firstLoanDay, formatDayCount, formatRange, type Tool } from "@/lib/format";
import { useSubmit } from "@/lib/use-submit";

type Props = { tool: Tool; open: boolean; onOpenChange: (open: boolean) => void };

export function RequestDialog({ tool, open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button>Request to borrow</Button>
      </DialogTrigger>
      {/* Mounted only while open, so every opening starts with a fresh form. */}
      {open && <RequestForm tool={tool} close={() => onOpenChange(false)} />}
    </Dialog>
  );
}

// A date field can hold a year with more than four digits, which the day helpers cannot read.
const isDay = (value: string) => value.length === 10;

function RequestForm({ tool, close }: { tool: Tool; close: () => void }) {
  const request = useMutation(api.loans.request);
  const { pending, error, submit } = useSubmit();
  const [earliest] = useState(firstLoanDay);
  const [start, setStart] = useState(earliest);
  const [end, setEnd] = useState("");
  const startId = useId();
  const endId = useId();
  const hintId = useId();
  const keepWhilePending = (e: Event) => {
    if (pending) e.preventDefault();
  };

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const run = () => request({ toolId: tool._id, startDate: start, endDate: end });
    if (await submit(run, `Request sent to ${tool.ownerName}.`)) close();
  }

  return (
    <DialogContent onEscapeKeyDown={keepWhilePending} onInteractOutside={keepWhilePending}>
      <DialogHeader>
        <DialogTitle>Request {tool.name}</DialogTitle>
        <DialogDescription asChild>
          <div className="flex flex-wrap items-center gap-2">
            <span className="min-w-0">From {tool.ownerName}</span>
            {tool.trustedLender && <TrustedBadge />}
          </div>
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={send} className="grid gap-5">
        <div className="grid gap-2">
          <Label htmlFor={startId}>First day</Label>
          <Input
            id={startId}
            type="date"
            required
            min={earliest}
            value={start}
            aria-describedby={hintId}
            onChange={(e) => {
              const day = e.target.value;
              setStart(day);
              if (end && day > end) setEnd(day);
            }}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor={endId}>Last day</Label>
          <Input
            id={endId}
            type="date"
            required
            min={start || undefined}
            max={isDay(start) ? addDays(start, MAX_LOAN_DAYS - 1) : undefined}
            value={end}
            aria-describedby={hintId}
            onChange={(e) => setEnd(e.target.value)}
          />
          <p id={hintId} className="text-sm text-muted-foreground">Up to {MAX_LOAN_DAYS} days. Same-day loans are fine.</p>
        </div>
        {isDay(start) && isDay(end) && end >= start && (
          <p className="font-medium tabular-nums">
            {formatRange(start, end)}, {formatDayCount(start, end)}
          </p>
        )}
        <p className="max-w-[65ch] text-pretty wrap-break-word text-muted-foreground">{tool.ownerName} will approve or decline. You can cancel until then.</p>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={pending}>Go back</Button>
          </DialogClose>
          <Button type="submit" disabled={pending}>{pending ? "Sending…" : "Send request"}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
