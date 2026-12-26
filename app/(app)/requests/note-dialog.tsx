"use client";

import { useMutation } from "convex/react";
import { useId, useLayoutEffect, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { PendingButton } from "@/components/pending-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import type { Loan } from "@/lib/format";
import { useSubmit } from "@/lib/use-submit";

/** Writes the note about a returned loan, or edits it when there is one. */
export function NoteDialog({ loan }: { loan: Loan }) {
  const [open, setOpen] = useState(false);
  const submission = useSubmit();
  const label = loan.note ? "Edit note" : "Leave a note";

  // Next keeps a visited route mounted but hidden, so close the dialog when the route goes away.
  useLayoutEffect(() => () => setOpen(false), []);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (submission.pending) return;
        // The button stays mounted, so an old error would greet the next attempt.
        if (next) submission.clearError();
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" aria-label={`${label}: ${loan.toolName}`}>
          {label}
        </Button>
      </DialogTrigger>
      {/* The content mounts with each opening, so the field starts fresh. */}
      <DialogContent
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          // On touch, a focused field opens the keyboard over the rest of the form.
          if (!matchMedia("(pointer: coarse)").matches) return;
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <NoteForm
          loan={loan}
          submission={submission}
          close={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

type FormProps = {
  loan: Loan;
  submission: ReturnType<typeof useSubmit>;
  close: () => void;
};

function NoteForm({
  loan,
  submission: { pending, error, submit },
  close,
}: FormProps) {
  const leaveNote = useMutation(api.loans.leaveNote);
  const id = useId();

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const note = String(new FormData(e.currentTarget).get("note"));
    const run = () => leaveNote({ loanId: loan._id, note });
    if (await submit(run, "Note saved.")) close();
  }

  return (
    <>
      <DialogTitle>A note for the next neighbor</DialogTitle>
      <form onSubmit={save} className="grid gap-5">
        <div className="grid gap-2">
          <Label htmlFor={`${id}-note`}>{`Note about ${loan.toolName}`}</Label>
          <Textarea
            id={`${id}-note`}
            name="note"
            required
            maxLength={280}
            defaultValue={loan.note}
            aria-describedby={`${id}-hint`}
          />
          <p id={`${id}-hint`} className="text-sm text-muted-foreground">
            Other members see it without your name. {loan.ownerName} and admins
            can see that it is yours. Don’t write about people or add contact
            details.
          </p>
        </div>
        {error && <ErrorText>{error}</ErrorText>}
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={pending}>
              Go back
            </Button>
          </DialogClose>
          <PendingButton type="submit" pending={pending}>
            Save note
          </PendingButton>
        </DialogFooter>
      </form>
    </>
  );
}
