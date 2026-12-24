"use client";

import { useMutation } from "convex/react";
import { useId, useLayoutEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { CATEGORY_LABELS, CONDITION_LABELS, type Tool } from "@/lib/format";
import { useSubmit } from "@/lib/use-submit";

/** Adds a tool, or edits `tool` when it is given. */
export function ToolFormDialog({ tool }: { tool?: Tool }) {
  const [open, setOpen] = useState(false);

  // Next keeps a visited route mounted but hidden, so close the dialog when the route goes away.
  useLayoutEffect(() => () => setOpen(false), []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={tool ? "outline" : "default"}>{tool ? "Edit" : "List a tool"}</Button>
      </DialogTrigger>
      {/* Mounted only while open, so the fields and the error start fresh each time. */}
      {open && <ToolForm tool={tool} close={() => setOpen(false)} />}
    </Dialog>
  );
}

function ToolForm({ tool, close }: { tool?: Tool; close: () => void }) {
  const create = useMutation(api.tools.create);
  const update = useMutation(api.tools.update);
  const { pending, error, submit } = useSubmit();
  const id = useId();
  const keepWhilePending = (e: Event) => {
    if (pending) e.preventDefault();
  };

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
    <DialogContent aria-describedby={undefined} onEscapeKeyDown={keepWhilePending} onInteractOutside={keepWhilePending}>
      <DialogTitle>{tool ? `Edit ${tool.name}` : "List a tool"}</DialogTitle>
      <form onSubmit={save} className="grid gap-5">
        <div className="grid gap-2">
          <Label htmlFor={`${id}-name`}>Name</Label>
          <Input id={`${id}-name`} name="name" required minLength={2} maxLength={80} defaultValue={tool?.name} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`${id}-category`}>Category</Label>
          <NativeSelect id={`${id}-category`} name="category" defaultValue={tool?.category}>
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`${id}-condition`}>Condition</Label>
          <NativeSelect id={`${id}-condition`} name="condition" defaultValue={tool?.condition}>
            {Object.entries(CONDITION_LABELS).map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>
            ))}
          </NativeSelect>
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
            All members can read this. Don&apos;t add your address or phone number.
          </p>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={pending}>Go back</Button>
          </DialogClose>
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : tool ? "Save changes" : "List tool"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
