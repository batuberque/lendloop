import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const category = v.union(
  v.literal("power tools"),
  v.literal("garden"),
  v.literal("kitchen"),
  v.literal("camping"),
  v.literal("other"),
);
export const condition = v.union(
  v.literal("like new"),
  v.literal("good"),
  v.literal("worn"),
);
const loanStatus = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("cancelled"),
  v.literal("returned"),
);
const eventKind = v.union(
  v.literal("request_created"),
  v.literal("status_changed"),
  v.literal("overdue_reminder"),
);

export default defineSchema({
  users: defineTable({
    tokenIdentifier: v.string(),
    name: v.string(),
    email: v.string(),
    role: v.union(v.literal("admin"), v.literal("user")),
    trustedLender: v.boolean(),
  })
    .index("by_token", ["tokenIdentifier"])
    .index("by_email", ["email"]),

  tools: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    category,
    condition,
    description: v.string(),
    // Set while a loan is approved and not yet returned. One active loan per tool.
    activeLoanId: v.optional(v.id("loans")),
    // Soft delete, so past loans keep their tool name.
    removed: v.boolean(),
  })
    .index("by_removed", ["removed"])
    .index("by_removed_category", ["removed", "category"])
    .index("by_owner", ["ownerId", "removed"]),

  loans: defineTable({
    toolId: v.id("tools"),
    ownerId: v.id("users"),
    borrowerId: v.id("users"),
    // Calendar days as YYYY-MM-DD, so they sort and compare as strings.
    startDate: v.string(),
    endDate: v.string(),
    status: loanStatus,
    // The borrower's note about the tool. Missing: never written. Empty string: removed for good.
    note: v.optional(v.string()),
  })
    .index("by_tool_status", ["toolId", "status"])
    .index("by_owner", ["ownerId"])
    .index("by_owner_status", ["ownerId", "status"])
    .index("by_borrower", ["borrowerId"])
    .index("by_status_end", ["status", "endDate"]),

  // Outbox and activity log in one table: every notification has exactly one row, found by `key`.
  automationEvents: defineTable({
    key: v.string(),
    loanId: v.id("loans"),
    kind: eventKind,
    loanStatus,
    recipientId: v.id("users"),
    state: v.union(
      v.literal("queued"),
      v.literal("sending"),
      v.literal("sent"),
      v.literal("failed"),
      v.literal("skipped"),
    ),
    // The n8n execution that holds the claim, and when it took it.
    runId: v.optional(v.string()),
    claimedAt: v.optional(v.number()),
    attempts: v.number(),
    // How often an admin sent it again. Missing until the first time.
    resends: v.optional(v.number()),
    error: v.optional(v.string()),
    updatedAt: v.number(),
  })
    .index("by_key", ["key"])
    .index("by_loan", ["loanId"])
    .index("by_state", ["state"])
    .index("by_run", ["runId", "state"]),

  // Written by the n8n error workflow, shown to admins.
  automationFailures: defineTable({
    executionId: v.string(),
    workflow: v.string(),
    node: v.string(),
    message: v.string(),
  }).index("by_execution", ["executionId"]),
});
