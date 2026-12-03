import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { ConvexError } from "convex/values";
import { getClerkUserId } from "./authHelpers";
import { isProfileActive } from "../shared/profileStatus";

export async function requireViewer(ctx: QueryCtx | MutationCtx) {
  const userId = await getClerkUserId(ctx);
  if (!userId) throw new ConvexError("You need to sign in first.");
  const profile = await ctx.db
    .query("profiles")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
  if (!profile) throw new ConvexError("Complete your profile first.");
  if (!isProfileActive(profile)) throw new ConvexError("Your profile is not available.");
  return profile;
}

export function orderedPair(a: Id<"profiles">, b: Id<"profiles">) {
  return String(a) < String(b) ? ([a, b] as const) : ([b, a] as const);
}

export async function findConversation(
  ctx: QueryCtx | MutationCtx,
  a: Id<"profiles">,
  b: Id<"profiles">,
) {
  const [userA, userB] = orderedPair(a, b);
  return ctx.db
    .query("conversations")
    .withIndex("by_pair", (q) => q.eq("userA", userA).eq("userB", userB))
    .unique();
}

export function otherProfileId(conversation: Doc<"conversations">, viewerId: Id<"profiles">) {
  return conversation.userA === viewerId ? conversation.userB : conversation.userA;
}

export function identityHidden(conversation: Doc<"conversations">, viewerId: Id<"profiles">) {
  return Boolean(
    conversation.anonymousSender &&
    conversation.anonymousSender !== viewerId &&
    !conversation.revealedAt,
  );
}
