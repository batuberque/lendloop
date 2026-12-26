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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { CATEGORY_LABELS, CONDITION_LABELS, type Tool } from "@/lib/format";
import { useSubmit } from "@/lib/use-submit";

/** Adds a tool, or edits `tool` when it is given. */
export function ToolFormDialog({ tool }: { tool?: Tool }) {
  const [open, setOpen] = useState(false);
  const submission = useSubmit();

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
        <Button
          variant={tool ? "outline" : "default"}
          aria-label={tool && `Edit: ${tool.name}`}
        >
          {tool ? "Edit" : "List a tool"}
        </Button>
      </DialogTrigger>
      {/* The content mounts with each opening, so the fields start fresh. */}
      <DialogContent
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          // On touch, a focused field opens the keyboard over the rest of the form.
          if (!matchMedia("(pointer: coarse)").matches) return;
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <ToolForm
          tool={tool}
          submission={submission}
          close={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

type FormProps = {
  tool?: Tool;
  submission: ReturnType<typeof useSubmit>;
  close: () => void;
};

function ToolForm({
  tool,
  submission: { pending, error, submit },
  close,
}: FormProps) {
  const create = useMutation(api.tools.create);
  const update = useMutation(api.tools.update);
  const id = useId();

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const fields = {
      name: String(data.get("name")),
      category: data.get("category") as Doc<"tools">["category"],
      condition: data.get("condition") as Doc<"tools">["condition"],
      description: String(data.get("description")),
    };
    const saved = await submit(
      () => (tool ? update({ toolId: tool._id, ...fields }) : create(fields)),
      tool ? "Changes saved." : `${fields.name.trim()} is listed.`,
    );
    if (saved) close();
  }

  return (
    <>
      <DialogTitle>{tool ? `Edit ${tool.name}` : "List a tool"}</DialogTitle>
      <form onSubmit={save} className="grid gap-5">
        <div className="grid gap-2">
          <Label htmlFor={`${id}-name`}>Name</Label>
          <Input
            id={`${id}-name`}
            name="name"
            required
            minLength={2}
            maxLength={80}
            defaultValue={tool?.name}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`${id}-category`}>Category</Label>
          <Select
            name="category"
            defaultValue={tool?.category ?? "power tools"}
          >
            <SelectTrigger id={`${id}-category`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`${id}-condition`}>Condition</Label>
          <Select name="condition" defaultValue={tool?.condition ?? "like new"}>
            <SelectTrigger id={`${id}-condition`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(CONDITION_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`${id}-description`}>Description (optional)</Label>
          <Textarea
            id={`${id}-description`}
            name="description"
            maxLength={500}
            defaultValue={tool?.description}
            aria-describedby={`${id}-hint`}
          />
          <p id={`${id}-hint`} className="text-sm text-muted-foreground">
            All members can read this. Don’t add your address or phone
            number.
          </p>
        </div>
        {error && (
          <ErrorText>{error}</ErrorText>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={pending}>
              Go back
            </Button>
          </DialogClose>
          <PendingButton type="submit" pending={pending}>
            {tool ? "Save changes" : "List tool"}
          </PendingButton>
        </DialogFooter>
      </form>
    </>
  );
}
