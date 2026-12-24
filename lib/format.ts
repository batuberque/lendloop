import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import type { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { daysBetween, isoDay } from "@/convex/lib/dates";

/** A row of `tools.mine` or `tools.list`. The fields that only `tools.list` returns are optional. */
export type Tool = FunctionReturnType<typeof api.tools.mine>[number] &
  Partial<FunctionReturnType<typeof api.tools.list>[number]>;
export type Loan = FunctionReturnType<typeof api.loans.incoming>[number];
export type LoanState = Doc<"loans">["status"] | "expired" | "overdue";

export const CATEGORY_LABELS: Record<Doc<"tools">["category"], string> = {
  "power tools": "Power tools",
  garden: "Garden",
  kitchen: "Kitchen",
  camping: "Camping",
  other: "Other",
};

export const CONDITION_LABELS: Record<Doc<"tools">["condition"], string> = {
  "like new": "Like new",
  good: "Good",
  worn: "Worn",
};

export const LOAN_STATE_LABELS: Record<LoanState, string> = {
  pending: "Pending",
  expired: "Expired",
  approved: "Approved",
  overdue: "Overdue",
  declined: "Declined",
  cancelled: "Cancelled",
  returned: "Returned",
};

export const utcToday = () => isoDay(Date.now());

/** Expired and overdue are never stored. The last day itself still counts as in time. */
export function loanState({ status, endDate }: Pick<Loan, "status" | "endDate">): LoanState {
  if (endDate >= utcToday()) return status;
  if (status === "pending") return "expired";
  if (status === "approved") return "overdue";
  return status;
}

/** The later of the user's local day and the UTC day, because the server refuses a last day before the UTC day. */
export function firstLoanDay() {
  const localDay = isoDay(Date.now() - new Date().getTimezoneOffset() * 60_000);
  const today = utcToday();
  return localDay > today ? localDay : today;
}

export const addDays = (day: string, n: number) => isoDay(Date.parse(day) + n * 86_400_000);

const shortDay = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const longDay = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function dayFormat(...days: string[]) {
  const year = utcToday().slice(0, 4);
  return days.every((day) => day.startsWith(year)) ? shortDay : longDay;
}

export const formatDay = (day: string) => dayFormat(day).format(Date.parse(day));

export const formatRange = (start: string, end: string) =>
  dayFormat(start, end).formatRange(Date.parse(start), Date.parse(end));

/** Both ends count. */
export function formatDayCount(start: string, end: string) {
  const days = daysBetween(start, end) + 1;
  return days === 1 ? "1 day" : `${days} days`;
}

const localTime = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const formatTime = (ms: number) => localTime.format(ms);

export function eventLabel({ kind, loanStatus }: Pick<Doc<"automationEvents">, "kind" | "loanStatus">) {
  if (kind === "request_created") return "New request notice";
  if (kind === "overdue_reminder") return "Overdue reminder";
  return `${LOAN_STATE_LABELS[loanStatus]} notice`;
}

export const errorMessage = (e: unknown) =>
  e instanceof ConvexError && typeof e.data === "string" ? e.data : "Something went wrong. Try again.";
