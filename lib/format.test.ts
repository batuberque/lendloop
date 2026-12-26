import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { assertLoanRange, MAX_LOAN_DAYS } from "@/convex/lib/dates";
import {
  addDays,
  firstLoanDay,
  formatDayCount,
  formatRange,
  formatTime,
  loanProgress,
  loanState,
  toDay,
  toLocalDate,
} from "./format";

const setNow = (iso: string) => vi.setSystemTime(new Date(iso));
// Intl may use thin spaces around the dash.
const plain = (text: string) => text.replace(/\s/g, " ");

beforeEach(() => {
  vi.useFakeTimers();
  setNow("2026-12-24T12:00:00Z");
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

test("a loan is late only after its last day, not on it", () => {
  const states = (endDate: string) => [
    loanState({ status: "pending", endDate }),
    loanState({ status: "approved", endDate }),
  ];
  expect(states("2026-12-25")).toEqual(["pending", "approved"]);
  expect(states("2026-12-24")).toEqual(["pending", "approved"]);
  expect(states("2026-12-23")).toEqual(["expired", "overdue"]);
});

test("a closed loan never turns late", () => {
  for (const status of ["declined", "cancelled", "returned"] as const) {
    expect(loanState({ status, endDate: "2026-01-01" })).toBe(status);
  }
});

test("the first loan day is never before the user's day or the server's day", () => {
  const offset = vi.spyOn(Date.prototype, "getTimezoneOffset");
  // Istanbul, just after local midnight: the UTC day is still the 23rd.
  setNow("2026-12-23T21:30:00Z");
  offset.mockReturnValue(-180);
  expect(firstLoanDay()).toBe("2026-12-24");
  // New York in the evening: the server is already on the 25th.
  setNow("2026-12-25T01:00:00Z");
  offset.mockReturnValue(300);
  expect(firstLoanDay()).toBe("2026-12-25");
});

test("a range shows the year only when it leaves the current year", () => {
  expect(plain(formatRange("2026-12-24", "2026-12-28"))).toBe("24–28 Dec");
  expect(plain(formatRange("2027-12-24", "2027-12-28"))).toBe("24–28 Dec 2027");
  expect(plain(formatRange("2026-12-30", "2027-01-03"))).toBe(
    "30 Dec 2026 – 3 Jan 2027",
  );
});

test("both ends of a loan count", () => {
  expect(formatDayCount("2026-12-24", "2026-12-24")).toBe("1 day");
  expect(formatDayCount("2026-12-24", "2026-12-28")).toBe("5 days");
});

test("the longest range the date fields allow is the longest the server accepts", () => {
  const start = "2026-12-24";
  const last = addDays(start, 29);
  expect(formatDayCount(start, last)).toBe(`${MAX_LOAN_DAYS} days`);
  expect(() => assertLoanRange(start, last, Date.now())).not.toThrow();
  expect(() =>
    assertLoanRange(start, addDays(start, 30), Date.now()),
  ).toThrow();
});

test("a day survives the trip through the calendar in every time zone", () => {
  for (const zone of [
    "Pacific/Auckland",
    "Europe/Istanbul",
    "UTC",
    "America/Los_Angeles",
  ]) {
    vi.stubEnv("TZ", zone);
    const date = toLocalDate("2026-12-01");
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([
      2026, 11, 1,
    ]);
    expect(toDay(date)).toBe("2026-12-01");
  }
});

test("the timeline keeps the last day in time and grows only when the loan is late", () => {
  const at = (startDate: string, endDate: string) =>
    loanProgress({ startDate, endDate });
  expect(at("2026-12-25", "2026-12-28")).toEqual({ today: 0, due: 1 });
  expect(at("2026-12-24", "2026-12-24")).toEqual({ today: 0.5, due: 1 });
  expect(at("2026-12-21", "2026-12-24")).toEqual({ today: 3.5 / 4, due: 1 });
  expect(at("2026-12-21", "2026-12-22")).toEqual({ today: 1, due: 0.5 });
});

test("a time outside the current year shows the year, so old failures are not read as new", () => {
  expect(formatTime(Date.parse("2026-06-15T12:00:00Z"))).not.toContain("2026");
  expect(formatTime(Date.parse("2025-06-15T12:00:00Z"))).toContain("2025");
});
