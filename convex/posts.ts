import {
  action,
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { internal } from "./_generated/api";
import { requireClerkUserId } from "./authHelpers";
import type { Doc, Id } from "./_generated/dataModel";
import { v } from "convex/values";
import { isProfileActive } from "../shared/profileStatus";
import {
  POST_TTL_MS,
  BOARD_PHOTO_MAX_BYTES,
  ageFromDateOfBirth,
  anonymousLabel,
  audienceLabel,
  boardLimits,
  canonicalTown,
  chipLabel,
  containsPhoneNumber,
  isLivePost,
  withinLimit,
} from "../shared/board";
import { normalizePlan } from "./plans";
import { blockedIds, insertBlock } from "./safety";
import { bumpToday, usedToday } from "./usage";
import { requireViewer } from "./viewer";
import { requestConversation } from "./conversations";
import { isCircle } from "../shared/discover";

const chip = v.union(
  v.literal("tonight"),
  v.literal("weekend"),
  v.literal("serious"),
  v.literal("new_in_town"),
  v.literal("just_chat"),
);
const audience = v.union(v.literal("women"), v.literal("men"), v.literal("everyone"));
const reportReason = v.union(
  v.literal("fake_profile"),
  v.literal("harassment"),
  v.literal("spam"),
  v.literal("inappropriate"),
  v.literal("other"),
);

function gate(profile: Doc<"profiles">) {
  if (!profile.completed) return "incomplete" as const;
  const age = ageFromDateOfBirth(profile.dateOfBirth);
  if (age === null || age < 18) return "age" as const;
  return null;
}

async function recentPosts(ctx: QueryCtx, town?: string) {
  const since = Date.now() - POST_TTL_MS;
  if (town) {
    return ctx.db
      .query("posts")
      .withIndex("by_town", (q) => q.eq("town", town).gte("createdAt", since))
      .collect();
  }
  return ctx.db
    .query("posts")
    .withIndex("by_created", (q) => q.gte("createdAt", since))
    .collect();
}

export async function liveNamedPosts(ctx: QueryCtx, now = Date.now()) {
  const posts = await recentPosts(ctx);
  return posts.filter((post) => !post.anonymous && isLivePost(post, now));
}

export async function presentPost(
  ctx: QueryCtx,
  post: Doc<"posts">,
  viewerId: Id<"profiles"> | null,
  author: Doc<"profiles"> | null,
) {
  const mine = viewerId !== null && post.authorProfileId === viewerId;
  const named = !post.anonymous;
  return {
    _id: post._id,
    town: post.town,
    body: post.body,
    photoUrl: post.photoId && isLivePost(post) ? await ctx.storage.getUrl(post.photoId) : null,
    chip: post.chip,
    chipLabel: chipLabel(post.chip),
    audience: post.audience,
    audienceLabel: audienceLabel(post.audience),
    createdAt: post.createdAt,
    expiresAt: post.expiresAt,
    anonymous: post.anonymous,
    isMine: mine,
    removed: Boolean(post.removedAt),
    messageCount: mine ? post.messageCount : undefined,
    label: named ? (author?.displayName ?? "Member") : anonymousLabel(post.town),
    author:
      named && author
        ? {
            _id: author._id,
            displayName: author.displayName,
            photo: author.photos[0],
            verified: author.verified,
          }
        : null,
  };
}

export const feed = query({
  args: { town: v.optional(v.string()) },
  handler: async (ctx, { town }) => {
    const viewer = await requireViewer(ctx).catch(() => null);
    if (!viewer) return { posts: [], postingToday: 0, homeTown: "" };
    const selected = town?.trim() ? canonicalTown(town) : "";
    const blocked = await blockedIds(ctx, viewer._id);
    const now = Date.now();
    const startOfDay = Date.parse(`${new Date(now).toISOString().slice(0, 10)}T00:00:00.000Z`);
    const rows = await recentPosts(ctx, selected || undefined);
    const authors = new Map<string, Doc<"profiles"> | null>();
    const posts = [];
    const postersToday = new Set<string>();
    for (const post of rows.sort((a, b) => b.createdAt - a.createdAt)) {
      if (!isLivePost(post, now) || post.circle) continue;
      const key = String(post.authorProfileId);
      if (!authors.has(key)) authors.set(key, await ctx.db.get(post.authorProfileId));
      const author = authors.get(key) ?? null;
      if (!isProfileActive(author) || blocked.has(key)) continue;
      if (post.createdAt >= startOfDay) postersToday.add(key);
      if (posts.length < 80) posts.push(presentPost(ctx, post, viewer._id, author));
    }
    return {
      posts: await Promise.all(posts),
      postingToday: postersToday.size,
      homeTown: canonicalTown(viewer.town ?? ""),
    };
  },
});

export const mine = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx).catch(() => null);
    if (!viewer) return [];
    const posts = await ctx.db
      .query("posts")
      .withIndex("by_author", (q) => q.eq("authorProfileId", viewer._id))
      .order("desc")
      .take(30);
    return Promise.all(posts.map((post) => presentPost(ctx, post, viewer._id, viewer)));
  },
});

export const forProfile = query({
  args: { profileId: v.id("profiles") },
  handler: async (ctx, { profileId }) => {
    const viewer = await requireViewer(ctx).catch(() => null);
    if (!viewer) return null;
    const posts = await ctx.db
      .query("posts")
      .withIndex("by_author", (q) => q.eq("authorProfileId", profileId))
      .order("desc")
      .take(10);
    const live = posts.find((post) => !post.anonymous && isLivePost(post));
    if (!live) return null;
    return { town: live.town, chip: live.chip, chipLabel: chipLabel(live.chip) };
  },
});

const postFields = {
  town: v.string(),
  body: v.string(),
  chip: v.optional(chip),
  audience,
  anonymous: v.boolean(),
  circle: v.optional(v.string()),
};

async function publishPost(
  ctx: MutationCtx,
  args: {
    town: string;
    body: string;
    chip?: Doc<"posts">["chip"];
    audience: Doc<"posts">["audience"];
    anonymous: boolean;
    circle?: string;
  },
  photoId?: Id<"_storage">,
) {
  const viewer = await requireViewer(ctx);
  const blocked = gate(viewer);
  if (blocked) return { status: blocked };
  const town = canonicalTown(args.town);
  if (town.length < 2) return { status: "town" as const };
  const body = args.body.trim().slice(0, 280);
  if (!body && !photoId) return { status: "empty" as const };
  if (containsPhoneNumber(body)) return { status: "phone" as const };
  if (args.circle !== undefined) {
    // Circle posts are named: the circle is about who you are.
    if (!isCircle(args.circle) || args.anonymous) return { status: "not_found" as const };
    const member = await ctx.db
      .query("circleMembers")
      .withIndex("by_pair", (q) => q.eq("profileId", viewer._id).eq("circle", args.circle!))
      .unique();
    if (!member) return { status: "not_member" as const };
  }
  const limits = boardLimits(normalizePlan(viewer.plan), viewer._creationTime);
  if (!withinLimit(usedToday(viewer, "postsUsedToday"), limits.postsPerDay)) {
    return { status: "plan_limit" as const, kind: "posts" as const, limit: limits.postsPerDay };
  }
  if (
    args.anonymous &&
    !withinLimit(usedToday(viewer, "anonymousPostsUsedToday"), limits.anonymousPostsPerDay)
  ) {
    return {
      status: "plan_limit" as const,
      kind: "anonymous_posts" as const,
      limit: limits.anonymousPostsPerDay,
    };
  }
  const createdAt = Date.now();
  const postId = await ctx.db.insert("posts", {
    authorProfileId: viewer._id,
    town,
    body,
    chip: args.chip ?? "general",
    photoId,
    audience: args.audience,
    anonymous: args.anonymous,
    circle: args.circle,
    createdAt,
    expiresAt: createdAt + POST_TTL_MS,
    messageCount: 0,
  });
  if (photoId)
    await ctx.scheduler.runAt(createdAt + POST_TTL_MS, internal.posts.expirePhoto, { postId });
  await bumpToday(
    ctx,
    viewer,
    args.anonymous ? ["postsUsedToday", "anonymousPostsUsedToday"] : ["postsUsedToday"],
  );
  return { status: "posted" as const, postId };
}

export const create = mutation({
  args: postFields,
  handler: (ctx, args) => publishPost(ctx, args),
});

export const attachAndPublish = internalMutation({
  args: { ...postFields, photoId: v.id("_storage") },
  handler: (ctx, args) => publishPost(ctx, args, args.photoId),
});

export const createWithPhoto = action({
  args: { ...postFields, photo: v.bytes() },
  handler: async (
    ctx,
    { photo, ...fields },
  ): Promise<{ status: string; postId?: Id<"posts">; kind?: string; limit?: number | null }> => {
    await requireClerkUserId(ctx);
    const bytes = new Uint8Array(photo);
    if (
      bytes.length > BOARD_PHOTO_MAX_BYTES ||
      bytes[0] !== 0xff ||
      bytes[1] !== 0xd8 ||
      bytes[2] !== 0xff ||
      bytes.at(-2) !== 0xff ||
      bytes.at(-1) !== 0xd9
    ) {
      return { status: "invalid_photo" };
    }
    const photoId = await ctx.storage.store(new Blob([photo], { type: "image/jpeg" }));
    let published = false;
    try {
      const result = await ctx.runMutation(internal.posts.attachAndPublish, { ...fields, photoId });
      published = result.status === "posted";
      return result;
    } finally {
      if (!published) await ctx.storage.delete(photoId);
    }
  },
});

export async function clearPostPhoto(ctx: MutationCtx, post: Doc<"posts">) {
  if (!post.photoId) return;
  await ctx.storage.delete(post.photoId);
  await ctx.db.patch(post._id, { photoId: undefined });
}

export const expirePhoto = internalMutation({
  args: { postId: v.id("posts") },
  handler: async (ctx, { postId }) => {
    const post = await ctx.db.get(postId);
    if (post) await clearPostPhoto(ctx, post);
  },
});

export const remove = mutation({
  args: { postId: v.id("posts") },
  handler: async (ctx, { postId }) => {
    const viewer = await requireViewer(ctx);
    const post = await ctx.db.get(postId);
    if (!post || post.authorProfileId !== viewer._id) return { status: "not_found" as const };
    await clearPostPhoto(ctx, post);
    await ctx.db.patch(postId, { removedAt: Date.now() });
    return { status: "removed" as const };
  },
});

export const reply = mutation({
  args: { postId: v.id("posts"), body: v.string(), anonymous: v.boolean() },
  handler: async (ctx, { postId, body, anonymous }) => {
    const viewer = await requireViewer(ctx);
    const post = await ctx.db.get(postId);
    if (!post || !isLivePost(post)) return { status: "not_found" as const };
    const author = await ctx.db.get(post.authorProfileId);
    if (!author || !isProfileActive(author)) return { status: "not_found" as const };
    return requestConversation(ctx, viewer, author._id, body, anonymous, postId);
  },
});

export const block = mutation({
  args: { postId: v.id("posts") },
  handler: async (ctx, { postId }) => {
    const viewer = await requireViewer(ctx);
    const post = await ctx.db.get(postId);
    if (!post) return { status: "not_found" as const };
    if (post.authorProfileId === viewer._id) return { status: "self" as const };
    await insertBlock(ctx, viewer._id, post.authorProfileId);
    return { status: "blocked" as const };
  },
});

export const report = mutation({
  args: { postId: v.id("posts"), reason: reportReason, details: v.optional(v.string()) },
  handler: async (ctx, { postId, reason, details }) => {
    const viewer = await requireViewer(ctx);
    const post = await ctx.db.get(postId);
    if (!post || post.authorProfileId === viewer._id) return { status: "not_found" as const };
    const existing = await ctx.db
      .query("reports")
      .withIndex("by_reporter", (q) => q.eq("reporterProfileId", viewer._id))
      .filter((q) => q.eq(q.field("postId"), postId))
      .filter((q) => q.eq(q.field("status"), "open"))
      .first();
    if (existing) return { status: "already_reported" as const };
    const note = [`Post: ${post.body || "Photo"}`, details?.trim()]
      .filter(Boolean)
      .join("\n")
      .slice(0, 500);
    await ctx.db.insert("reports", {
      reporterProfileId: viewer._id,
      reportedProfileId: post.authorProfileId,
      postId,
      reason,
      details: note || undefined,
      status: "open",
      createdAt: Date.now(),
    });
    return { status: "submitted" as const };
  },
});
