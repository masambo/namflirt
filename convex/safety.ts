import type { Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";

type Ctx = QueryCtx | MutationCtx;

export async function blockedIds(ctx: Ctx, profileId: Id<"profiles">) {
  const [outgoing, incoming] = await Promise.all([
    ctx.db
      .query("blocks")
      .withIndex("by_blocker", (q) => q.eq("blockerProfileId", profileId))
      .collect(),
    ctx.db
      .query("blocks")
      .withIndex("by_blocked", (q) => q.eq("blockedProfileId", profileId))
      .collect(),
  ]);
  return new Set<string>([
    ...outgoing.map((block) => String(block.blockedProfileId)),
    ...incoming.map((block) => String(block.blockerProfileId)),
  ]);
}

export async function isBlocked(ctx: Ctx, a: Id<"profiles">, b: Id<"profiles">) {
  const direct = await ctx.db
    .query("blocks")
    .withIndex("by_pair", (q) => q.eq("blockerProfileId", a).eq("blockedProfileId", b))
    .unique();
  if (direct) return true;
  const reverse = await ctx.db
    .query("blocks")
    .withIndex("by_pair", (q) => q.eq("blockerProfileId", b).eq("blockedProfileId", a))
    .unique();
  return Boolean(reverse);
}

export async function insertBlock(
  ctx: MutationCtx,
  blockerProfileId: Id<"profiles">,
  blockedProfileId: Id<"profiles">,
) {
  if (blockerProfileId === blockedProfileId) return;
  const existing = await ctx.db
    .query("blocks")
    .withIndex("by_pair", (q) =>
      q.eq("blockerProfileId", blockerProfileId).eq("blockedProfileId", blockedProfileId),
    )
    .unique();
  if (existing) return;
  await ctx.db.insert("blocks", {
    blockerProfileId,
    blockedProfileId,
    createdAt: Date.now(),
  });
}
