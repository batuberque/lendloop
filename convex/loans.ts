import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { enqueue } from "./automation";
import { requireAdmin, requireUser } from "./lib/auth";
import { assertLoanRange, isoDay } from "./lib/dates";

const LIMIT = 200;
// Every request sends an email to a lender, so one member must not be able to flood them.
const MAX_REQUESTS_PER_DAY = 20;
const DAY_MS = 24 * 60 * 60 * 1000;
// One mutation can schedule 1000 functions, and each decline schedules 2.
const DECLINE_BATCH = 100;
const MAX_NOTE = 280;
const NOTES_SHOWN = 3;

/** Every status change goes through here, so no change can miss its notification. */
async function changeStatus(
  ctx: MutationCtx,
  loan: Doc<"loans">,
  status: Doc<"loans">["status"],
) {
  await ctx.db.patch("loans", loan._id, { status });
  // The person who did not make the change gets the message.
  const recipientId = status === "cancelled" ? loan.ownerId : loan.borrowerId;
  await enqueue(ctx, {
    loanId: loan._id,
    kind: "status_changed",
    loanStatus: status,
    recipientId,
  });
}

/** The tool is already marked as removed, so nobody can approve the requests that wait for a later batch. */
export async function declinePending(ctx: MutationCtx, toolId: Id<"tools">) {
  const pending = await ctx.db
    .query("loans")
    .withIndex("by_tool_status", (q) =>
      q.eq("toolId", toolId).eq("status", "pending"),
    )
    .take(DECLINE_BATCH);
  for (const loan of pending) await changeStatus(ctx, loan, "declined");
  if (pending.length === DECLINE_BATCH)
    await ctx.scheduler.runAfter(0, internal.loans.declineRest, { toolId });
}

export const declineRest = internalMutation({
  args: { toolId: v.id("tools") },
  returns: v.null(),
  handler: async (ctx, { toolId }) => {
    await declinePending(ctx, toolId);
    return null;
  },
});

export const request = mutation({
  args: { toolId: v.id("tools"), startDate: v.string(), endDate: v.string() },
  returns: v.id("loans"),
  handler: async (ctx, { toolId, startDate, endDate }) => {
    const me = await requireUser(ctx);
    const tool = await ctx.db.get("tools", toolId);
    if (!tool || tool.removed)
      throw new ConvexError("This tool is no longer listed.");
    if (tool.ownerId === me._id)
      throw new ConvexError("This is your own tool.");
    if (tool.activeLoanId)
      throw new ConvexError("This tool is booked right now.");
    assertLoanRange(startDate, endDate, Date.now());
    const pending = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) =>
        q.eq("toolId", toolId).eq("status", "pending"),
      )
      .collect();
    if (
      pending.some(
        (l) => l.borrowerId === me._id && l.endDate >= isoDay(Date.now()),
      )
    ) {
      throw new ConvexError(
        "You already have a pending request for this tool.",
      );
    }
    const recent = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) =>
        q.eq("borrowerId", me._id).gt("_creationTime", Date.now() - DAY_MS),
      )
      .take(MAX_REQUESTS_PER_DAY);
    if (recent.length === MAX_REQUESTS_PER_DAY)
      throw new ConvexError(
        `You can send at most ${MAX_REQUESTS_PER_DAY} requests in 24 hours.`,
      );
    const loanId = await ctx.db.insert("loans", {
      toolId,
      ownerId: tool.ownerId,
      borrowerId: me._id,
      startDate,
      endDate,
      status: "pending",
    });
    await enqueue(ctx, {
      loanId,
      kind: "request_created",
      loanStatus: "pending",
      recipientId: tool.ownerId,
    });
    return loanId;
  },
});

/** Checks who asks before the status, so a stranger with a loan id cannot learn the status. */
async function getOwnLoan(
  ctx: QueryCtx,
  loanId: Doc<"loans">["_id"],
  side: "ownerId" | "borrowerId",
  refusal: string,
  expected: Doc<"loans">["status"],
) {
  const me = await requireUser(ctx);
  const loan = await ctx.db.get("loans", loanId);
  if (!loan) throw new ConvexError("This request does not exist.");
  if (loan[side] !== me._id) throw new ConvexError(refusal);
  if (loan.status !== expected)
    throw new ConvexError(`This request is already ${loan.status}.`);
  return loan;
}

export const decide = mutation({
  args: { loanId: v.id("loans"), approve: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { loanId, approve }) => {
    const loan = await getOwnLoan(
      ctx,
      loanId,
      "ownerId",
      "Only the owner of the tool can answer this request.",
      "pending",
    );
    if (approve) {
      if (loan.endDate < isoDay(Date.now()))
        throw new ConvexError("This request has expired.");
      const tool = await ctx.db.get("tools", loan.toolId);
      if (!tool || tool.removed)
        throw new ConvexError("This tool is no longer listed.");
      if (tool.activeLoanId)
        throw new ConvexError("This tool is already booked for someone else.");
      await ctx.db.patch("tools", tool._id, { activeLoanId: loanId });
    }
    await changeStatus(ctx, loan, approve ? "approved" : "declined");
    return null;
  },
});

export const cancel = mutation({
  args: { loanId: v.id("loans") },
  returns: v.null(),
  handler: async (ctx, { loanId }) => {
    const loan = await getOwnLoan(
      ctx,
      loanId,
      "borrowerId",
      "You can cancel only your own requests.",
      "pending",
    );
    await changeStatus(ctx, loan, "cancelled");
    return null;
  },
});

// The lender confirms the return, because the lender is the one who has the tool back.
export const markReturned = mutation({
  args: { loanId: v.id("loans") },
  returns: v.null(),
  handler: async (ctx, { loanId }) => {
    const loan = await getOwnLoan(
      ctx,
      loanId,
      "ownerId",
      "Only the owner of the tool can confirm the return.",
      "approved",
    );
    await ctx.db.patch("tools", loan.toolId, { activeLoanId: undefined });
    await changeStatus(ctx, loan, "returned");
    return null;
  },
});

export const leaveNote = mutation({
  args: { loanId: v.id("loans"), note: v.string() },
  returns: v.null(),
  handler: async (ctx, { loanId, note }) => {
    const loan = await getOwnLoan(
      ctx,
      loanId,
      "borrowerId",
      "You can write a note only about your own loans.",
      "returned",
    );
    if (loan.note === "")
      throw new ConvexError("The lender removed your note for this loan.");
    const text = note.trim();
    if (text.length < 1 || text.length > MAX_NOTE)
      throw new ConvexError(`The note must have 1 to ${MAX_NOTE} characters.`);
    await ctx.db.patch("loans", loanId, { note: text });
    return null;
  },
});

export const removeNote = mutation({
  args: { loanId: v.id("loans") },
  returns: v.null(),
  handler: async (ctx, { loanId }) => {
    const loan = await getOwnLoan(
      ctx,
      loanId,
      "ownerId",
      "Only the owner of the tool can remove a note.",
      "returned",
    );
    if (!loan.note) throw new ConvexError("There is no note to remove.");
    await ctx.db.patch("loans", loanId, { note: "" });
    return null;
  },
});

// Plain strings only: an author, date or loan id would tell members who borrowed what.
export const notes = query({
  args: { toolId: v.id("tools") },
  returns: v.array(v.string()),
  handler: async (ctx, { toolId }) => {
    await requireUser(ctx);
    const tool = await ctx.db.get("tools", toolId);
    if (!tool || tool.removed) return [];
    // shortcut: only the newest 50 returned loans are read, so an older note drops out. Index the notes when a tool is lent that often.
    const returned = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) =>
        q.eq("toolId", toolId).eq("status", "returned"),
      )
      .order("desc")
      .take(50);
    return returned.flatMap((loan) => loan.note || []).slice(0, NOTES_SHOWN);
  },
});

async function present(ctx: QueryCtx, loan: Doc<"loans">) {
  const [tool, owner, borrower, events] = await Promise.all([
    ctx.db.get("tools", loan.toolId),
    ctx.db.get("users", loan.ownerId),
    ctx.db.get("users", loan.borrowerId),
    ctx.db
      .query("automationEvents")
      .withIndex("by_loan", (q) => q.eq("loanId", loan._id))
      .order("desc")
      .take(3),
  ]);
  return {
    _id: loan._id,
    toolId: loan.toolId,
    toolBooked: !!tool?.activeLoanId && tool.activeLoanId !== loan._id,
    toolName: tool?.name ?? "Removed tool",
    ownerName: owner?.name ?? "Former neighbor",
    borrowerName: borrower?.name ?? "Former neighbor",
    startDate: loan.startDate,
    endDate: loan.endDate,
    status: loan.status,
    note: loan.note,
    activity: events.map((e) => ({
      _id: e._id,
      kind: e.kind,
      loanStatus: e.loanStatus,
      state: e.state,
      at: e.updatedAt,
    })),
  };
}

const presentNewestFirst = (ctx: QueryCtx, loans: Doc<"loans">[]) =>
  Promise.all(
    loans
      .sort((a, b) => b._creationTime - a._creationTime)
      .map((l) => present(ctx, l)),
  );

export const myRequests = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", me._id))
      .order("desc")
      .take(LIMIT);
    return await Promise.all(loans.map((l) => present(ctx, l)));
  },
});

export const incoming = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireUser(ctx);
    const open = (status: "approved" | "pending", rows: number) =>
      ctx.db
        .query("loans")
        .withIndex("by_owner_status", (q) =>
          q.eq("ownerId", me._id).eq("status", status),
        )
        .order("desc")
        .take(rows);
    // Closed loans get only the rows that open ones leave, so they cannot push an open loan out of the list.
    const approved = await open("approved", LIMIT);
    const pending = await open("pending", LIMIT - approved.length);
    const closed = await ctx.db
      .query("loans")
      .withIndex("by_owner", (q) => q.eq("ownerId", me._id))
      .order("desc")
      .filter((q) =>
        q.and(
          q.neq(q.field("status"), "approved"),
          q.neq(q.field("status"), "pending"),
        ),
      )
      .take(LIMIT - approved.length - pending.length);
    return await presentNewestFirst(ctx, [...approved, ...pending, ...closed]);
  },
});

export const listAll = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    // Booked loans first, for the same reason as in `incoming`.
    const approved = await ctx.db
      .query("loans")
      .withIndex("by_status_end", (q) => q.eq("status", "approved"))
      .take(LIMIT);
    const others = await ctx.db
      .query("loans")
      .order("desc")
      .filter((q) => q.neq(q.field("status"), "approved"))
      .take(LIMIT - approved.length);
    return await presentNewestFirst(ctx, [...approved, ...others]);
  },
});
