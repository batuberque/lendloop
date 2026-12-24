import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import { currentUser, requireAdmin } from "./lib/auth";

// Called once after sign-in. Everything comes from the verified token, nothing from the client.
export const store = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError("Sign in to continue.");
    if (!identity.email)
      throw new ConvexError(
        "Your account has no email address. Add one, then sign in again.",
      );
    const profile = {
      name: identity.name ?? identity.givenName ?? "Neighbor",
      email: identity.email,
    };
    const user = await currentUser(ctx);
    if (!user) {
      await ctx.db.insert("users", {
        ...profile,
        tokenIdentifier: identity.tokenIdentifier,
        role: "user",
        trustedLender: false,
      });
    } else if (user.name !== profile.name || user.email !== profile.email) {
      await ctx.db.patch("users", user._id, profile);
    }
    return null;
  },
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    const user = await currentUser(ctx);
    return (
      user && {
        _id: user._id,
        name: user.name,
        role: user.role,
        trustedLender: user.trustedLender,
      }
    );
  },
});

export const listForAdmin = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const users = await ctx.db.query("users").order("desc").take(200);
    return users.map(({ _id, name, email, role, trustedLender }) => ({
      _id,
      name,
      email,
      role,
      trustedLender,
    }));
  },
});

export const setTrustedLender = mutation({
  args: { userId: v.id("users"), trusted: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { userId, trusted }) => {
    await requireAdmin(ctx);
    await ctx.db.patch("users", userId, { trustedLender: trusted });
    return null;
  },
});

// Internal on purpose: roles change only through the CLI or dashboard, so no client can promote itself.
// npx convex run users:setRole '{"email":"you@example.com","role":"admin"}'
export const setRole = internalMutation({
  args: {
    email: v.string(),
    role: v.union(v.literal("admin"), v.literal("user")),
  },
  returns: v.null(),
  handler: async (ctx, { email, role }) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();
    if (!user)
      throw new ConvexError("No user with this email has signed in yet.");
    await ctx.db.patch("users", user._id, { role });
    return null;
  },
});
