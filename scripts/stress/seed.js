// Copied into the temp copy of convex/ by backend.mjs. It must never be part of the real app.
import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";

export const insert = internalMutation({
  args: { table: v.string(), docs: v.array(v.any()) },
  handler: async (ctx, { table, docs }) => {
    const ids = [];
    for (const doc of docs) ids.push(await ctx.db.insert(table, doc));
    return ids;
  },
});

export const dump = internalQuery({
  args: { table: v.string() },
  handler: (ctx, { table }) => ctx.db.query(table).collect(),
});
