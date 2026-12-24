"use client";

import * as React from "react";
import { cn } from "cn";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { DayPicker, type DayButton } from "react-day-picker";
import { enGB } from "react-day-picker/locale/en-GB";

import { Button, buttonVariants } from "@/components/ui/button";

function Calendar({
  className,
  classNames,
  components,
  ...props
}: React.ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      locale={enGB}
      showOutsideDays
      className={cn(
        // Seven cells of 44px are wider than the smallest phones.
        "w-fit [--cell-size:--spacing(9)] pointer-coarse:[--cell-size:min(--spacing(11),(100vw-4rem)/7)]",
        className,
      )}
      classNames={{
        months: "relative",
        month: "grid gap-2",
        nav: "absolute inset-x-0 top-0 flex items-center justify-between",
        button_previous: cn(
          buttonVariants({ variant: "ghost", size: "icon" }),
          "aria-disabled:pointer-events-none aria-disabled:opacity-50",
        ),
        button_next: cn(
          buttonVariants({ variant: "ghost", size: "icon" }),
          "aria-disabled:pointer-events-none aria-disabled:opacity-50",
        ),
        month_caption:
          "flex h-9 items-center justify-center pointer-coarse:h-11",
        caption_label: "text-sm font-medium select-none",
        month_grid: "border-collapse",
        weekdays: "flex",
        weekday:
          "w-(--cell-size) text-xs leading-5 font-normal text-muted-foreground select-none",
        week: "mt-1 flex",
        day: "size-(--cell-size) p-0 text-center select-none",
        range_start: "rounded-l-md bg-accent last:rounded-r-md",
        range_middle: "bg-accent first:rounded-l-md last:rounded-r-md",
        range_end: "rounded-r-md bg-accent first:rounded-l-md",
        today: "*:font-semibold *:underline",
        outside: "text-muted-foreground",
        disabled: "text-muted-foreground",
        hidden: "invisible",
        ...classNames,
      }}
      components={{
        Chevron: ({ className, orientation }) =>
          orientation === "left" ? (
            <ChevronLeftIcon className={className} />
          ) : (
            <ChevronRightIcon className={className} />
          ),
        DayButton: CalendarDayButton,
        ...components,
      }}
      {...props}
    />
  );
}

function CalendarDayButton({
  className,
  day,
  modifiers,
  ...props
}: React.ComponentProps<typeof DayButton>) {
  const ref = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    if (modifiers.focused) ref.current?.focus();
  }, [modifiers.focused]);

  return (
    <Button
      ref={ref}
      variant="ghost"
      size="icon"
      data-day={day.isoDate}
      data-end={
        modifiers.selected || modifiers.range_start || modifiers.range_end
      }
      className={cn(
        "size-full min-h-0! min-w-0! rounded-md font-normal tabular-nums focus-visible:relative focus-visible:z-10 data-[end=true]:bg-primary data-[end=true]:text-primary-foreground",
        className,
      )}
      {...props}
    />
  );
}

export { Calendar };
