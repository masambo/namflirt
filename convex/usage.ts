import type { Doc } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { currentUsageDay } from "./plans";

export type DailyCounter =
  | "postsUsedToday"
  | "anonymousPostsUsedToday"
  | "newChatsUsedToday"
  | "anonymousMessagesUsedToday";

export function usedToday(profile: Doc<"profiles">, field: DailyCounter) {
  if (profile.usageDay !== currentUsageDay()) return 0;
  return profile[field] ?? 0;
}

export async function bumpToday(
  ctx: MutationCtx,
  profile: Doc<"profiles">,
  fields: DailyCounter[],
) {
  const day = currentUsageDay();
  const fresh = profile.usageDay === day;
  const next = {
    usageDay: day,
    postsUsedToday: fresh ? (profile.postsUsedToday ?? 0) : 0,
    anonymousPostsUsedToday: fresh ? (profile.anonymousPostsUsedToday ?? 0) : 0,
    newChatsUsedToday: fresh ? (profile.newChatsUsedToday ?? 0) : 0,
    anonymousMessagesUsedToday: fresh ? (profile.anonymousMessagesUsedToday ?? 0) : 0,
  };
  for (const field of fields) next[field] += 1;
  await ctx.db.patch(profile._id, next);
}
