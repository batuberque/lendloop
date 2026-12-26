"use client";

import { ConvexError } from "convex/values";
import { useId, useState } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { DateField } from "@/components/date-field";
import { ErrorText } from "@/components/error-text";
import { PendingButton } from "@/components/pending-button";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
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
import { MAX_LOAN_DAYS } from "@/convex/lib/dates";
import {
  addDays,
  CATEGORY_LABELS,
  formatDay,
  toLocalDate,
  utcToday,
} from "@/lib/format";
import { useSubmit } from "@/lib/use-submit";
import { ToolFormDialog } from "../listings/tool-form-dialog";
import { RequestDialog } from "../tools/request-dialog";
import { Cell, Cells, Section } from "./cell";
import { LONGEST_NAME, MY_TOOLS, NOTES, TOOLS } from "./data";

function Field({
  label,
  children,
}: {
  label: string;
  children: (id: string) => React.ReactNode;
}) {
  const id = useId();
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children(id)}
    </div>
  );
}

function CategorySelect({ id, disabled }: { id: string; disabled?: boolean }) {
  return (
    <Select defaultValue="power tools" disabled={disabled}>
      <SelectTrigger id={id}>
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
  );
}

function SlowButton() {
  const { pending, submit } = useSubmit();
  return (
    <PendingButton
      pending={pending}
      pendingLabel="Sending…"
      onClick={() => submit(() => wait(2000), "Request sent to Deniz.")}
    >
      Send request
    </PendingButton>
  );
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function FormsSection() {
  const today = utcToday();
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(addDays(today, 4));
  const [requestOpen, setRequestOpen] = useState(false);
  const latest = addDays(today, MAX_LOAN_DAYS - 1);

  return (
    <Section id="forms" title="Buttons, forms and dialogs">
      <Cells>
        <Cell label="Button: variants">
          <div className="flex flex-wrap gap-2">
            <Button>Approve</Button>
            <Button variant="outline">Go back</Button>
            <Button variant="ghost">Skip</Button>
            <Button variant="destructive">Delete listing</Button>
          </div>
        </Cell>
        <Cell label="Button: disabled">
          <div className="flex flex-wrap gap-2">
            <Button disabled>Approve</Button>
            <Button variant="outline" disabled>
              Go back
            </Button>
            <Button variant="ghost" disabled>
              Skip
            </Button>
            <Button variant="destructive" disabled>
              Delete listing
            </Button>
          </div>
        </Cell>
        <Cell label="Button: longest label, and one that waits (press it)">
          <div className="flex flex-wrap gap-2">
            <Button>Sign in to lend or borrow</Button>
            <SlowButton />
          </div>
        </Cell>
        <Cell label="Button on a card">
          <div className="flex flex-wrap gap-2 rounded-xl bg-card p-4">
            <Button>Approve</Button>
            <Button variant="outline">Decline</Button>
            <Button variant="ghost">Skip</Button>
          </div>
        </Cell>
        <Cell label="Input: longest value, disabled">
          <Field label="Name">
            {(id) => <Input id={id} defaultValue={LONGEST_NAME} />}
          </Field>
          <Field label="Name">
            {(id) => <Input id={id} defaultValue="Garden shovel" disabled />}
          </Field>
        </Cell>
        <Cell label="Input: empty, error">
          <Field label="Name">{(id) => <Input id={id} />}</Field>
          <Field label="Name">
            {(id) => (
              <>
                <Input
                  id={id}
                  defaultValue="a"
                  aria-invalid
                  aria-describedby={`${id}-error`}
                />
                <ErrorText id={`${id}-error`}>
                  The name needs 2 to 80 characters.
                </ErrorText>
              </>
            )}
          </Field>
        </Cell>
        <Cell label="Input, Select and Button in one line">
          <div className="flex items-center gap-2">
            <Input aria-label="Name" defaultValue="Garden shovel" />
            <CategorySelect id="line-category" />
            <Button>Save</Button>
          </div>
        </Cell>
        <Cell label="Select: enabled, disabled">
          <Field label="Category">{(id) => <CategorySelect id={id} />}</Field>
          <Field label="Category">
            {(id) => <CategorySelect id={id} disabled />}
          </Field>
        </Cell>
        <Cell label="Textarea: longest text, disabled">
          <Field label="Description (optional)">
            {(id) => (
              <Textarea id={id} defaultValue={TOOLS[0].description} />
            )}
          </Field>
          <Field label="Description (optional)">
            {(id) => (
              <Textarea
                id={id}
                defaultValue="Dry it before you fold it."
                disabled
              />
            )}
          </Field>
        </Cell>
        <Cell label="DateField: chosen, empty with an error">
          <DateField
            label="First day"
            value={start}
            min={today}
            range={{ start, end }}
            onChange={setStart}
          />
          <DateField
            label="Last day"
            value=""
            min={start}
            max={latest}
            range={{ start, end: "" }}
            error="Choose the last day."
            onChange={setEnd}
          />
        </Cell>
        <Cell label="Calendar with a range">
          <div className="w-fit rounded-xl border border-input bg-card p-3">
            <Calendar
              mode="single"
              required
              fixedWeeks
              selected={toLocalDate(end)}
              onSelect={() => {}}
              defaultMonth={toLocalDate(today)}
              disabled={[{ before: toLocalDate(today) }]}
              modifiers={{
                range_start: toLocalDate(today),
                range_middle: {
                  after: toLocalDate(today),
                  before: toLocalDate(end),
                },
                range_end: toLocalDate(end),
              }}
            />
          </div>
        </Cell>
        <Cell label="Dialogs of the product">
          <div className="flex flex-wrap gap-2">
            <RequestDialog
              tool={TOOLS[0]}
              notes={NOTES}
              open={requestOpen}
              onOpenChange={setRequestOpen}
            />
            <ToolFormDialog tool={MY_TOOLS[0]} />
          </div>
        </Cell>
        <Cell label="ConfirmButton: works after a second, fails, disabled">
          <div className="flex flex-wrap gap-2">
            <ConfirmButton
              label="Delete"
              title={`Delete "${LONGEST_NAME}"?`}
              text="Pending requests for it will be declined."
              confirmLabel="Delete listing"
              done="Garden shovel is removed."
              run={() => wait(1000)}
            />
            <ConfirmButton
              label="Cancel request"
              title="Cancel your request?"
              text={`You can send a new one later. The loan was due ${formatDay(today)}.`}
              confirmLabel="Cancel request"
              done="Request cancelled."
              run={async () => {
                throw new ConvexError("This request was already answered.");
              }}
            />
            <ConfirmButton
              label="Delete"
              title="Delete?"
              text="Pending requests for it will be declined."
              confirmLabel="Delete listing"
              done="Removed."
              run={() => wait(0)}
              disabled
            />
          </div>
        </Cell>
      </Cells>
    </Section>
  );
}
