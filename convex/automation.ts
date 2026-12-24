import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import {
  internalAction,
  internalMutation,
  internalQuery,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { requireAdmin } from "./lib/auth";
import { daysBetween, isoDay } from "./lib/dates";
import { sign } from "./lib/signature";

// Who changes the state of an event:
//   new             -> queued   enqueue
//   queued          -> queued   deliveryFailed, which counts the try and schedules the next one
//   queued          -> failed   deliveryFailed, after the last try
//   queued, failed  -> sending  claim. For reminders claimOverdue, which also creates the row
//   sending         -> sent     complete
//   sending         -> failed   complete (reported by n8n or by expireClaim), recordFailure

const MAX_ATTEMPTS = 5;
// Longer than the webhook call (10 s) and the three tries of the n8n claim call (34 s) together.
const CLAIM_WAIT_MS = 60 * 1000;
const CLAIM_LEASE_MS = 15 * 60 * 1000;
const WEBHOOK_SCOPE = "loan-events";

type NewEvent = Pick<
  Doc<"automationEvents">,
  "loanId" | "kind" | "loanStatus" | "recipientId"
>;

/** Writes the outbox row in the same transaction as the change, then schedules the delivery. */
export async function enqueue(ctx: MutationCtx, event: NewEvent) {
  // A loan enters each status once, so this key is unique per real change.
  const key = `${event.loanId}:${event.kind}:${event.loanStatus}`;
  await ctx.db.insert("automationEvents", {
    ...event,
    key,
    state: "queued",
    attempts: 0,
    updatedAt: Date.now(),
  });
  await scheduleDelivery(ctx, key, 0, 0);
}

/** Convex runs a scheduled action at most once but a mutation exactly once, so the check is scheduled here and not in `deliver`. */
async function scheduleDelivery(
  ctx: MutationCtx,
  key: string,
  attempt: number,
  delayMs: number,
) {
  await ctx.scheduler.runAfter(delayMs, internal.automation.deliver, {
    key,
    attempt,
  });
  await ctx.scheduler.runAfter(
    delayMs + CLAIM_WAIT_MS,
    internal.automation.deliveryFailed,
    {
      key,
      attempt,
      error: "n8n did not claim the event",
    },
  );
}

const byKey = (ctx: QueryCtx, key: string) =>
  ctx.db
    .query("automationEvents")
    .withIndex("by_key", (q) => q.eq("key", key))
    .unique();

/** The only data that leaves Convex. No ids of people, no last names, no description. */
async function toMessage(
  ctx: QueryCtx,
  event: Pick<
    Doc<"automationEvents">,
    "key" | "kind" | "loanStatus" | "loanId" | "recipientId"
  >,
) {
  const loan = await ctx.db.get("loans", event.loanId);
  const [tool, recipient] = await Promise.all([
    loan && ctx.db.get("tools", loan.toolId),
    ctx.db.get("users", event.recipientId),
  ]);
  if (!loan || !tool || !recipient) return null;
  return {
    key: event.key,
    kind: event.kind,
    loanStatus: event.loanStatus,
    toolName: tool.name,
    startDate: loan.startDate,
    endDate: loan.endDate,
    recipient: {
      firstName: recipient.name.split(" ")[0],
      email: recipient.email,
    },
  };
}

export const getMessage = internalQuery({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    const event = await byKey(ctx, key);
    return event?.state === "queued" ? await toMessage(ctx, event) : null;
  },
});

export const deliver = internalAction({
  args: { key: v.string(), attempt: v.number() },
  returns: v.null(),
  handler: async (ctx, { key, attempt }) => {
    const message = await ctx.runQuery(internal.automation.getMessage, { key });
    if (!message) return null;
    let error: string;
    try {
      const url = process.env.N8N_WEBHOOK_URL;
      const secret = process.env.CONVEX_TO_N8N_SECRET;
      if (!url || !secret)
        throw new Error("N8N_WEBHOOK_URL or CONVEX_TO_N8N_SECRET is not set");
      const body = JSON.stringify(message);
      const timestamp = String(Math.floor(Date.now() / 1000));
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-lendloop-timestamp": timestamp,
          "x-lendloop-signature": await sign(
            secret,
            timestamp,
            WEBHOOK_SCOPE,
            body,
          ),
        },
        body,
        signal: AbortSignal.timeout(10_000),
      });
      // Accepted is not claimed: n8n may lose the event before the claim. The scheduled check covers that.
      if (response.ok) return null;
      error = `n8n answered ${response.status}`;
    } catch (e) {
      error = e instanceof Error ? e.message : "Unknown delivery error";
    }
    await ctx.runMutation(internal.automation.deliveryFailed, {
      key,
      attempt,
      error,
    });
    return null;
  },
});

export const deliveryFailed = internalMutation({
  args: { key: v.string(), attempt: v.number(), error: v.string() },
  returns: v.null(),
  handler: async (ctx, { key, attempt, error }) => {
    const event = await byKey(ctx, key);
    // n8n may have taken the event even though its answer got lost.
    if (!event || event.state !== "queued") return null;
    // `deliver` and the scheduled check can both report the same try. It counts once.
    if (event.attempts !== attempt) return null;
    const attempts = event.attempts + 1;
    const giveUp = attempts >= MAX_ATTEMPTS;
    await ctx.db.patch("automationEvents", event._id, {
      attempts,
      error: error.slice(0, 300),
      updatedAt: Date.now(),
      state: giveUp ? "failed" : "queued",
    });
    // 10 s, 40 s, 160 s, 640 s
    if (!giveUp)
      await scheduleDelivery(ctx, key, attempts, 10_000 * 4 ** (attempts - 1));
    return null;
  },
});

/** True when this run may send. The same run can ask again after a lost answer. */
function canClaim(event: Doc<"automationEvents">, runId: string, now: number) {
  if (event.state === "sent") return false;
  if (event.state !== "sending") return true;
  return event.runId === runId || now - (event.claimedAt ?? 0) > CLAIM_LEASE_MS;
}

/** Without this, a run that dies silently would leave the event "sending" forever. Does nothing once a result is saved. */
async function expireClaim(ctx: MutationCtx, key: string, runId: string) {
  await ctx.scheduler.runAfter(CLAIM_LEASE_MS, internal.automation.complete, {
    key,
    runId,
    outcome: "failed",
    error: "n8n did not report a result",
  });
}

export const claim = internalMutation({
  args: { key: v.string(), runId: v.string() },
  returns: v.object({ claimed: v.boolean() }),
  handler: async (ctx, { key, runId }) => {
    const now = Date.now();
    const event = await byKey(ctx, key);
    if (!event || !canClaim(event, runId, now)) return { claimed: false };
    await ctx.db.patch("automationEvents", event._id, {
      state: "sending",
      runId,
      claimedAt: now,
      updatedAt: now,
    });
    await expireClaim(ctx, key, runId);
    return { claimed: true };
  },
});

/** Returns the overdue loans this run must remind about, one reminder per loan and day. */
export const claimOverdue = internalMutation({
  args: { runId: v.string() },
  handler: async (ctx, { runId }) => {
    const now = Date.now();
    const today = isoDay(now);
    // shortcut: one run handles 200 loans, loop with a cursor when more can be overdue at once.
    const overdue = await ctx.db
      .query("loans")
      .withIndex("by_status_end", (q) =>
        q.eq("status", "approved").lt("endDate", today),
      )
      .take(200);
    const messages = [];
    for (const loan of overdue) {
      const key = `${loan._id}:overdue_reminder:${today}`;
      const existing = await byKey(ctx, key);
      if (existing && !canClaim(existing, runId, now)) continue;
      const claimFields = {
        state: "sending" as const,
        runId,
        claimedAt: now,
        updatedAt: now,
      };
      const event = {
        key,
        loanId: loan._id,
        kind: "overdue_reminder" as const,
        loanStatus: loan.status,
        recipientId: loan.borrowerId,
      };
      if (existing)
        await ctx.db.patch("automationEvents", existing._id, claimFields);
      else
        await ctx.db.insert("automationEvents", {
          ...event,
          ...claimFields,
          attempts: 0,
        });
      await expireClaim(ctx, key, runId);
      const message = await toMessage(ctx, event);
      if (message)
        messages.push({
          ...message,
          daysOverdue: daysBetween(loan.endDate, today),
        });
    }
    return messages;
  },
});

/** Write-back from n8n. Repeating it changes nothing, and a late failure cannot undo a success. */
export const complete = internalMutation({
  args: {
    key: v.string(),
    runId: v.string(),
    outcome: v.union(v.literal("sent"), v.literal("failed")),
    error: v.optional(v.string()),
  },
  returns: v.object({ updated: v.boolean() }),
  handler: async (ctx, { key, runId, outcome, error }) => {
    const event = await byKey(ctx, key);
    if (!event || event.state !== "sending" || event.runId !== runId)
      return { updated: false };
    await ctx.db.patch("automationEvents", event._id, {
      state: outcome,
      error: error?.slice(0, 300),
      updatedAt: Date.now(),
    });
    return { updated: true };
  },
});

export const recordFailure = internalMutation({
  args: {
    executionId: v.string(),
    workflow: v.string(),
    node: v.string(),
    message: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const report = { ...args, message: args.message.slice(0, 300) };
    const sameId = await ctx.db
      .query("automationFailures")
      .withIndex("by_execution", (q) => q.eq("executionId", args.executionId))
      .collect();
    // The id alone is not enough: n8n counts from 1 again when its volume is deleted.
    const known = sameId.some(
      (r) =>
        r.workflow === report.workflow &&
        r.node === report.node &&
        r.message === report.message,
    );
    if (!known) await ctx.db.insert("automationFailures", report);
    // Release what the failed run held, so it shows as failed instead of "sending" forever.
    const held = await ctx.db
      .query("automationEvents")
      .withIndex("by_run", (q) =>
        q.eq("runId", args.executionId).eq("state", "sending"),
      )
      .collect();
    for (const event of held) {
      await ctx.db.patch("automationEvents", event._id, {
        state: "failed",
        error: "The n8n run failed",
        updatedAt: Date.now(),
      });
    }
    return null;
  },
});

export const problems = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const [runs, events] = await Promise.all([
      ctx.db.query("automationFailures").order("desc").take(20),
      ctx.db
        .query("automationEvents")
        .withIndex("by_state", (q) => q.eq("state", "failed"))
        .order("desc")
        .take(20),
    ]);
    return {
      runs: runs.map((r) => ({
        _id: r._id,
        at: r._creationTime,
        where: `${r.workflow}, ${r.node}`,
        message: r.message,
      })),
      events: await Promise.all(
        events.map(async (e) => {
          const loan = await ctx.db.get("loans", e.loanId);
          const tool = loan && (await ctx.db.get("tools", loan.toolId));
          return {
            _id: e._id,
            at: e.updatedAt,
            kind: e.kind,
            loanStatus: e.loanStatus,
            toolName: tool?.name ?? "Removed tool",
            message: e.error ?? "Unknown error",
          };
        }),
      ),
    };
  },
});
