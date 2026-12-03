import { mutation } from "./_generated/server";
import { v } from "convex/values";
import { insertBlock } from "./safety";
import { requireViewer } from "./viewer";

export const blockProfile = mutation({
  args: { profileId: v.id("profiles") },
  handler: async (ctx, { profileId }) => {
    const viewer = await requireViewer(ctx);
    if (viewer._id === profileId) return { status: "self" as const };
    const target = await ctx.db.get(profileId);
    if (!target) return { status: "not_found" as const };
    await insertBlock(ctx, viewer._id, profileId);
    return { status: "blocked" as const };
  },
});
