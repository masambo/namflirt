import { hasPeopleFilters } from "../shared/discover";
import { query } from "./_generated/server";
import { v } from "convex/values";
import { ageFromDateOfBirth, canonicalTown, chipLabel } from "../shared/board";
import { isConfiguredAdmin } from "./authHelpers";
import { isProfileActive } from "../shared/profileStatus";
import { liveNamedPosts } from "./posts";
import { blockedIds } from "./safety";
import { requireViewer } from "./viewer";

const chip = v.union(
  v.literal("tonight"),
  v.literal("weekend"),
  v.literal("serious"),
  v.literal("new_in_town"),
  v.literal("just_chat"),
);

export const search = query({
  args: {
    query: v.optional(v.string()),
    gender: v.optional(v.string()),
    minAge: v.optional(v.number()),
    maxAge: v.optional(v.number()),
    language: v.optional(v.string()),
    chip: v.optional(chip),
    town: v.optional(v.string()),
    sharedInterestsOnly: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    if (!hasPeopleFilters(args)) return [];
    const viewer = await requireViewer(ctx).catch(() => null);
    if (!viewer) return [];
    const blocked = await blockedIds(ctx, viewer._id);
    const posts = await liveNamedPosts(ctx);
    const liveByAuthor = new Map<string, (typeof posts)[number]>();
    const myInterests = new Set(viewer.hobbies.map((hobby) => hobby.toLowerCase()));
    const inCommon = (hobby: string) => myInterests.has(hobby.toLowerCase());
    for (const post of posts) {
      const key = String(post.authorProfileId);
      const current = liveByAuthor.get(key);
      if (!current || post.createdAt > current.createdAt) {
        liveByAuthor.set(key, post);
      }
    }
    const term = args.query?.trim().toLowerCase() ?? "";
    const town = args.town?.trim() ? canonicalTown(args.town) : "";
    const minAge = args.minAge ?? 18;
    const maxAge = args.maxAge ?? 99;
    const profiles = await ctx.db
      .query("profiles")
      .withIndex("by_completed", (q) => q.eq("completed", true))
      .collect();
    return profiles
      .filter((profile) => {
        if (profile._id === viewer._id || !isProfileActive(profile)) return false;
        if (profile.isDemo || profile.searchVisible === false) return false;
        if (blocked.has(String(profile._id))) return false;
        if (isConfiguredAdmin(profile.userId, profile.email)) return false;
        if (args.gender && profile.gender !== args.gender) return false;
        if (args.language && !profile.languages.includes(args.language)) return false;
        if (args.sharedInterestsOnly && !profile.hobbies.some(inCommon)) return false;
        if (town && canonicalTown(profile.town ?? "") !== town) return false;
        const age = ageFromDateOfBirth(profile.dateOfBirth);
        if (age === null || age < minAge || age > maxAge) return false;
        const live = liveByAuthor.get(String(profile._id));
        if (args.chip && live?.chip !== args.chip) return false;
        if (!term) return true;
        return (
          profile.displayName.toLowerCase().includes(term) ||
          (profile.town ?? "").toLowerCase().includes(term) ||
          profile.hobbies.some((hobby) => hobby.toLowerCase().includes(term))
        );
      })
      .sort((a, b) => b.lastActive - a.lastActive)
      .slice(0, 60)
      .map((profile) => {
        const live = liveByAuthor.get(String(profile._id));
        return {
          _id: profile._id,
          displayName: profile.displayName,
          dateOfBirth: profile.dateOfBirth,
          gender: profile.gender,
          bio: profile.bio,
          town: profile.town,
          region: profile.region,
          country: profile.country,
          languages: profile.languages,
          interests: profile.hobbies
            .toSorted((a, b) => Number(inCommon(b)) - Number(inCommon(a)))
            .slice(0, 3)
            .map((label) => ({ label, shared: inCommon(label) })),
          photo: profile.photos[0],
          verified: profile.verified,
          lastActive: profile.lastActive,
          livePost: live
            ? {
                id: live._id,
                town: live.town,
                chip: live.chip,
                chipLabel: chipLabel(live.chip),
                body: live.body,
                expiresAt: live.expiresAt,
              }
            : null,
        };
      });
  },
});
