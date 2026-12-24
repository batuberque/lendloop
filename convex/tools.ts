import { ConvexError, v } from "convex/values";
import { mutation, query, type QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { declinePending } from "./loans";
import { requireUser } from "./lib/auth";
import { category, condition } from "./schema";

// shortcut: lists are capped at 200 rows, switch to usePaginatedQuery when a neighborhood outgrows that.
const LIMIT = 200;
// Without this, one member could fill those rows and hide the tools of everyone else.
const MAX_LISTINGS = 50;

const fields = {
  name: v.string(),
  category,
  condition,
  description: v.string(),
};

function clean<T extends { name: string; description: string }>(input: T): T {
  const name = input.name.trim();
  const description = input.description.trim();
  if (name.length < 2 || name.length > 80)
    throw new ConvexError("The name must have 2 to 80 characters.");
  if (description.length > 500)
    throw new ConvexError("The description can have 500 characters at most.");
  return { ...input, name, description };
}

async function getLiveTool(ctx: QueryCtx, toolId: Id<"tools">) {
  const tool = await ctx.db.get("tools", toolId);
  if (!tool || tool.removed)
    throw new ConvexError("This tool is no longer listed.");
  return tool;
}

// The only query that works without sign-in. It returns name and category and nothing else.
export const listPublic = query({
  args: {},
  returns: v.array(v.object({ name: v.string(), category })),
  handler: async (ctx) => {
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_removed", (q) => q.eq("removed", false))
      .order("desc")
      .filter((q) => q.eq(q.field("activeLoanId"), undefined))
      .take(LIMIT);
    return tools.map(({ name, category }) => ({ name, category }));
  },
});

export const list = query({
  args: { category: v.optional(category) },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const wanted = args.category;
    const tools = await (
      wanted
        ? ctx.db
            .query("tools")
            .withIndex("by_removed_category", (q) =>
              q.eq("removed", false).eq("category", wanted),
            )
        : ctx.db
            .query("tools")
            .withIndex("by_removed", (q) => q.eq("removed", false))
    )
      .order("desc")
      .take(LIMIT);
    return await Promise.all(
      tools.map(async (tool) => {
        const owner = await ctx.db.get("users", tool.ownerId);
        return {
          _id: tool._id,
          name: tool.name,
          category: tool.category,
          condition: tool.condition,
          description: tool.description,
          available: !tool.activeLoanId,
          mine: tool.ownerId === me._id,
          ownerName: owner?.name ?? "Former neighbor",
          trustedLender: owner?.trustedLender ?? false,
        };
      }),
    );
  },
});

export const mine = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireUser(ctx);
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) =>
        q.eq("ownerId", me._id).eq("removed", false),
      )
      .order("desc")
      .take(LIMIT);
    return tools.map(
      ({ _id, name, category, condition, description, activeLoanId }) => ({
        _id,
        name,
        category,
        condition,
        description,
        available: !activeLoanId,
      }),
    );
  },
});

export const create = mutation({
  args: fields,
  returns: v.id("tools"),
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const listed = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) =>
        q.eq("ownerId", me._id).eq("removed", false),
      )
      .take(MAX_LISTINGS);
    if (listed.length === MAX_LISTINGS)
      throw new ConvexError(`You can list at most ${MAX_LISTINGS} tools.`);
    return await ctx.db.insert("tools", {
      ...clean(args),
      ownerId: me._id,
      removed: false,
    });
  },
});

export const update = mutation({
  args: { toolId: v.id("tools"), ...fields },
  returns: v.null(),
  handler: async (ctx, { toolId, ...input }) => {
    const me = await requireUser(ctx);
    const tool = await getLiveTool(ctx, toolId);
    if (tool.ownerId !== me._id)
      throw new ConvexError("You can edit only your own listings.");
    await ctx.db.patch("tools", toolId, clean(input));
    return null;
  },
});

export const remove = mutation({
  args: { toolId: v.id("tools") },
  returns: v.null(),
  handler: async (ctx, { toolId }) => {
    const me = await requireUser(ctx);
    const tool = await getLiveTool(ctx, toolId);
    const isAdmin = me.role === "admin";
    if (tool.ownerId !== me._id && !isAdmin)
      throw new ConvexError("You can remove only your own listings.");
    // An admin may take a listing down at any time. The running loan stays open until it is returned.
    if (tool.activeLoanId && !isAdmin)
      throw new ConvexError("This tool is booked. Mark it as returned first.");
    await ctx.db.patch("tools", toolId, { removed: true });
    await declinePending(ctx, toolId);
    return null;
  },
});
