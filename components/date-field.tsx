"use client";

import { CalendarIcon } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { formatDay, toDay, toLocalDate } from "@/lib/format";
import { Button } from "./ui/button";
import { Label } from "./ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";

type CalendarModule = typeof import("./ui/calendar");

/** Every day is a string like 2026-12-24. */
type Props = {
  label: string;
  /** Empty when no day is chosen. */
  value: string;
  onChange: (day: string) => void;
  min: string;
  max?: string;
  /** Marked in the calendar when both ends are chosen. */
  range: { start: string; end: string };
  /** The id of a hint outside the field. */
  hintId?: string;
  error?: string;
  /** The button of the field, to focus it. */
  ref?: React.Ref<HTMLButtonElement>;
};

export function DateField({
  label,
  value,
  onChange,
  min,
  max,
  range,
  hintId,
  error,
  ref,
}: Props) {
  const [open, setOpen] = useState(false);
  const [calendar, setCalendar] = useState<CalendarModule>();
  const id = useId();
  const first = toLocalDate(min);
  const last = max ? toLocalDate(max) : undefined;
  const start = toLocalDate(range.start);
  const end = toLocalDate(range.end);

  // Fetched with the field, so the calendar is there when the field is pressed. Not `lazy`: React would show the
  // fallback for 300ms on the first opening, also when the file is already here. After a failure, opening asks again.
  useEffect(() => {
    if (!calendar) import("./ui/calendar").then(setCalendar, () => {});
  }, [calendar, open]);

  return (
    <div className="grid gap-2">
      <Label id={`${id}-label`} htmlFor={id}>
        {label}
      </Label>
      <Popover open={open} onOpenChange={setOpen} modal>
        <PopoverTrigger asChild>
          <Button
            ref={ref}
            id={id}
            type="button"
            variant="outline"
            // The label alone would hide the chosen day from screen readers.
            aria-labelledby={`${id}-label ${id}-value`}
            aria-describedby={
              [error && `${id}-error`, hintId].filter(Boolean).join(" ") ||
              undefined
            }
            aria-invalid={error ? true : undefined}
            className="w-full justify-between rounded-md px-3 text-base font-normal tabular-nums hover:bg-transparent active:scale-100 pointer-fine:text-sm dark:bg-input/10"
          >
            <span
              id={`${id}-value`}
              className={value ? undefined : "text-muted-foreground"}
            >
              {value ? formatDay(value) : "Choose a day"}
            </span>
            <CalendarIcon aria-hidden className="text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          collisionPadding={16}
          aria-label={label}
          onOpenAutoFocus={(e) => {
            // The calendar focuses its day before the popup has the focus, so the dialog takes it back. Do it again.
            const day = (
              e.currentTarget as HTMLElement
            ).querySelector<HTMLElement>("td [tabindex='0']");
            if (!day) return;
            e.preventDefault();
            day.focus();
          }}
        >
          {calendar ? (
            <calendar.Calendar
              mode="single"
              required
              autoFocus
              fixedWeeks
              selected={value ? toLocalDate(value) : undefined}
              onSelect={(date) => {
                onChange(toDay(date));
                setOpen(false);
              }}
              defaultMonth={toLocalDate(value || min)}
              startMonth={first}
              endMonth={last}
              disabled={[{ before: first }, ...(last ? [{ after: last }] : [])]}
              modifiers={
                range.end > range.start
                  ? {
                      range_start: start,
                      range_middle: { after: start, before: end },
                      range_end: end,
                    }
                  : undefined
              }
            />
          ) : (
            <p className="text-sm text-muted-foreground">Loading…</p>
          )}
        </PopoverContent>
      </Popover>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
