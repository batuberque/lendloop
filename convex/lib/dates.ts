import { ConvexError } from "convex/values";

const DAY = 24 * 60 * 60 * 1000;

export const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY);

function isRealDay(day: string) {
  // The round trip rejects days such as 2026-02-30.
  const ms = /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(day) : NaN;
  return !Number.isNaN(ms) && isoDay(ms) === day;
}

export const MAX_LOAN_DAYS = 30;

export function assertLoanRange(
  startDate: string,
  endDate: string,
  now: number,
) {
  if (!isRealDay(startDate) || !isRealDay(endDate))
    throw new ConvexError("Pick a valid start and end date.");
  if (endDate < startDate)
    throw new ConvexError("The end date must be on or after the start date.");
  // One day of slack: the server runs in UTC and the borrower may be behind it.
  if (startDate < isoDay(now - DAY))
    throw new ConvexError("The start date is in the past.");
  // Without this, that slack would allow a request that is already expired.
  if (endDate < isoDay(now))
    throw new ConvexError("The end date is in the past.");
  if (daysBetween(startDate, endDate) >= MAX_LOAN_DAYS) {
    throw new ConvexError(`A loan can last ${MAX_LOAN_DAYS} days at most.`);
  }
}
