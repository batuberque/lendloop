"use client";

import { useLayoutEffect, useState } from "react";
import { useSubmit } from "@/lib/use-submit";
import { ErrorText } from "./error-text";
import { PendingButton } from "./pending-button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "./ui/alert-dialog";
import { Button } from "./ui/button";

type Props = {
  /** Text of the outline button in the row. */
  label: string;
  /** Accessible name of that button, for rows that share a label. */
  name?: string;
  title: string;
  text: string;
  confirmLabel: string;
  /** Toast text after success. */
  done: string;
  run: () => Promise<unknown>;
  /** Look of the confirm button in the dialog. */
  variant?: "default" | "destructive";
  disabled?: boolean;
};

export function ConfirmButton({
  label,
  name,
  title,
  text,
  confirmLabel,
  done,
  run,
  variant = "destructive",
  disabled,
}: Props) {
  const [open, setOpen] = useState(false);
  const { pending, error, submit, clearError } = useSubmit();

  // Next keeps a visited route mounted but hidden, so close the dialog when the route goes away.
  useLayoutEffect(() => () => setOpen(false), []);

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        // The button stays mounted, so an old error would greet the next attempt.
        if (next) clearError();
        setOpen(next);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button variant="outline" aria-label={name} disabled={disabled}>
          {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{text}</AlertDialogDescription>
        </AlertDialogHeader>
        {error && <ErrorText>{error}</ErrorText>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Go back</AlertDialogCancel>
          <PendingButton
            variant={variant}
            pending={pending}
            onClick={async () => {
              if (await submit(run, done)) setOpen(false);
            }}
          >
            {confirmLabel}
          </PendingButton>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
