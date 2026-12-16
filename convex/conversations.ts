import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { isProfileActive } from "../shared/profileStatus";
import {
  ageFromDateOfBirth,
  anonymousLabel,
  boardLimits,
  chipLabel,
  isLivePost,
  withinLimit,
} from "../shared/board";
import { currentUsageMonth, normalizePlan } from "./plans";
import { planLimits } from "./plans";
import { createNotification } from "./notificationHelpers";
import { isBlocked, insertBlock, blockedIds } from "./safety";
import { bumpToday, usedToday } from "./usage";
import { findConversation, identityHidden, otherProfileId, requireViewer } from "./viewer";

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

function limitsFor(profile: Doc<"profiles">) {
  return boardLimits(normalizePlan(profile.plan), profile._creationTime);
}

async function deliverMessage(
  ctx: MutationCtx,
  conversation: Doc<"conversations">,
  sender: Doc<"profiles">,
  body: string,
) {
  const clean = body.trim().slice(0, 1000);
  if (!clean) return { status: "empty" as const };
  const recipientId = otherProfileId(conversation, sender._id);
  const recipient = await ctx.db.get(recipientId);
  if (!recipient || !isProfileActive(recipient)) return { status: "not_found" as const };
  if (await isBlocked(ctx, sender._id, recipientId)) return { status: "blocked" as const };
  if (conversation.status === "ignored") return { status: "ignored" as const };
  if (conversation.status === "request" && conversation.requestedBy !== sender._id) {
    return { status: "request_pending" as const, conversationId: conversation._id };
  }

  const month = currentUsageMonth();
  const plan = normalizePlan(sender.plan);
  const used = sender.usageMonth === month ? (sender.messagesUsedThisMonth ?? 0) : 0;
  const limit = planLimits[plan].messagesPerMonth;
  if (limit !== null && used >= limit) {
    return { status: "plan_limit" as const, kind: "messages" as const, limit, plan };
  }

  const createdAt = Date.now();
  const messageId = await ctx.db.insert("messages", {
    conversationId: conversation._id,
    senderProfileId: sender._id,
    body: clean,
    createdAt,
  });
  await ctx.db.patch(conversation._id, { lastMessage: clean, lastMessageAt: createdAt });
  await ctx.db.patch(sender._id, {
    usageMonth: month,
    messagesUsedThisMonth: used + 1,
    profileViewsUsedThisMonth:
      sender.usageMonth === month ? (sender.profileViewsUsedThisMonth ?? 0) : 0,
  });

  const hidden = identityHidden(
    { ...conversation, anonymousSender: conversation.anonymousSender },
    recipientId,
  );
  const label = anonymousLabel(conversation.senderTown ?? sender.town);
  await createNotification(ctx, {
    recipientProfileId: recipientId,
    actorProfileId: sender._id,
    type: "message",
    conversationId: conversation._id,
    messagePreview: clean.slice(0, 80),
    anonymous: hidden || undefined,
    anonymousLabel: hidden ? label : undefined,
  });
  if (recipient.email && recipient.emailNotifications !== false && !recipient.isDemo) {
    await ctx.scheduler.runAfter(0, internal.emails.sendActivityEmail, {
      to: recipient.email,
      recipientName: recipient.displayName,
      actorName: hidden ? label : sender.displayName,
      event: "message",
    });
  }
  return { status: "ready" as const, conversationId: conversation._id, messageId };
}

export async function requestConversation(
  ctx: MutationCtx,
  profile: Doc<"profiles">,
  targetId: Id<"profiles">,
  body: string,
  anonymous: boolean,
  postId?: Id<"posts">,
) {
  const blockedGate = gate(profile);
  if (blockedGate) return { status: blockedGate };
  if (profile._id === targetId) return { status: "self" as const };
  const target = await ctx.db.get(targetId);
  if (!target || !target.completed || !isProfileActive(target))
    return { status: "not_found" as const };
  if (await isBlocked(ctx, profile._id, targetId)) return { status: "blocked" as const };
  const clean = body.trim().slice(0, 1000);
  if (!clean) return { status: "empty" as const };

  const existing = await findConversation(ctx, profile._id, targetId);
  if (existing) {
    const senderIsHidden = identityHidden(existing, targetId);
    if (anonymous && !senderIsHidden) return { status: "already_named" as const };
    if (!anonymous && senderIsHidden) return { status: "already_anonymous" as const };
    if (existing.status === "ignored" && identityHidden(existing, profile._id)) {
      return { status: "chat_unavailable" as const };
    }
  }
  if (existing && existing.status !== "ignored" && existing.status !== "request") {
    return deliverMessage(ctx, existing, profile, clean);
  }
  if (existing?.status === "request" && existing.requestedBy === profile._id) {
    return deliverMessage(ctx, existing, profile, clean);
  }
  if (existing?.status === "request" && existing.requestedBy !== profile._id) {
    await ctx.db.patch(existing._id, { status: "active" });
    return deliverMessage(ctx, { ...existing, status: "active" }, profile, clean);
  }

  const limits = limitsFor(profile);
  const plan = normalizePlan(profile.plan);
  if (!withinLimit(usedToday(profile, "newChatsUsedToday"), limits.newChatsPerDay)) {
    return {
      status: "plan_limit" as const,
      kind: "new_chats" as const,
      limit: limits.newChatsPerDay,
      plan,
    };
  }
  if (
    anonymous &&
    !withinLimit(usedToday(profile, "anonymousMessagesUsedToday"), limits.anonymousMessagesPerDay)
  ) {
    return {
      status: "plan_limit" as const,
      kind: "anonymous_messages" as const,
      limit: limits.anonymousMessagesPerDay,
      plan,
    };
  }

  const month = currentUsageMonth();
  const used = profile.usageMonth === month ? (profile.messagesUsedThisMonth ?? 0) : 0;
  const messageLimit = planLimits[plan].messagesPerMonth;
  if (messageLimit !== null && used >= messageLimit) {
    return { status: "plan_limit" as const, kind: "messages" as const, limit: messageLimit, plan };
  }

  const [userA, userB] =
    String(profile._id) < String(targetId) ? [profile._id, targetId] : [targetId, profile._id];
  const conversationId =
    existing?._id ??
    (await ctx.db.insert("conversations", {
      userA,
      userB,
    }));
  const senderTown = profile.town?.trim() || "Namibia";
  await ctx.db.patch(conversationId, {
    status: "request",
    requestedBy: profile._id,
    anonymousSender: anonymous ? profile._id : undefined,
    revealedAt: anonymous ? undefined : Date.now(),
    senderTown,
    postId,
  });
  await bumpToday(
    ctx,
    profile,
    anonymous ? ["newChatsUsedToday", "anonymousMessagesUsedToday"] : ["newChatsUsedToday"],
  );
  if (postId && existing?.postId !== postId) {
    const post = await ctx.db.get(postId);
    if (post) await ctx.db.patch(postId, { messageCount: post.messageCount + 1 });
  }
  const conversation = await ctx.db.get(conversationId);
  if (!conversation) return { status: "not_found" as const };
  return deliverMessage(ctx, conversation, profile, clean);
}

/** The board post a conversation started from, as either person may see it. */
async function postContext(
  ctx: QueryCtx,
  conversation: Doc<"conversations">,
  viewerId: Id<"profiles">,
) {
  if (!conversation.postId) return null;
  const post = await ctx.db.get(conversation.postId);
  if (!post || post.removedAt) return null;
  return {
    body: post.body.slice(0, 160),
    hasPhoto: Boolean(post.photoId),
    chip: post.chip,
    chipLabel: chipLabel(post.chip),
    town: post.town,
    mine: post.authorProfileId === viewerId,
    live: isLivePost(post),
  };
}

function publicConversation(
  conversation: Doc<"conversations">,
  viewerId: Id<"profiles">,
  other: Doc<"profiles"> | null,
  unreadCount: number,
) {
  const hidden = other ? identityHidden(conversation, viewerId) : false;
  return {
    _id: conversation._id,
    _creationTime: conversation._creationTime,
    lastMessage: conversation.lastMessage,
    lastMessageAt: conversation.lastMessageAt,
    other: hidden ? null : other,
    displayName: hidden
      ? anonymousLabel(conversation.senderTown)
      : (other?.displayName ?? "Member"),
    anonymous: hidden,
    canReveal: conversation.anonymousSender === viewerId && !conversation.revealedAt,
    incomingRequest: conversation.status === "request" && conversation.requestedBy !== viewerId,
    outgoingRequest: conversation.status === "request" && conversation.requestedBy === viewerId,
    ignored: conversation.status === "ignored",
    unreadCount,
  };
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    const profile = await requireViewer(ctx).catch(() => null);
    if (!profile) return [];
    const blocked = await blockedIds(ctx, profile._id);
    const [asA, asB] = await Promise.all([
      ctx.db
        .query("conversations")
        .withIndex("by_a", (q) => q.eq("userA", profile._id))
        .collect(),
      ctx.db
        .query("conversations")
        .withIndex("by_b", (q) => q.eq("userB", profile._id))
        .collect(),
    ]);
    const rows = await Promise.all(
      [...asA, ...asB].map(async (conversation) => {
        const other = await ctx.db.get(otherProfileId(conversation, profile._id));
        if (!isProfileActive(other) || (other && blocked.has(String(other._id)))) return null;
        if (conversation.status === "ignored") return null;
        const messages = await ctx.db
          .query("messages")
          .withIndex("by_conversation", (q) => q.eq("conversationId", conversation._id))
          .collect();
        return {
          ...publicConversation(
            conversation,
            profile._id,
            other,
            messages.filter((message) => message.senderProfileId !== profile._id && !message.readAt)
              .length,
          ),
          post: await postContext(ctx, conversation, profile._id),
        };
      }),
    );
    return rows
      .filter((row) => row !== null)
      .sort((a, b) => (b.lastMessageAt ?? b._creationTime) - (a.lastMessageAt ?? a._creationTime));
  },
});

export const withProfile = query({
  args: { profileId: v.id("profiles") },
  handler: async (ctx, { profileId }) => {
    const profile = await requireViewer(ctx).catch(() => null);
    if (!profile || profile._id === profileId) return null;
    const existing = await findConversation(ctx, profile._id, profileId);
    if (!existing || existing.status === "ignored") return null;
    return {
      conversationId: existing._id,
      sendingAnonymously: identityHidden(existing, profileId),
      incomingRequest: existing.status === "request" && existing.requestedBy !== profile._id,
      active: existing.status !== "request",
    };
  },
});

export const request = mutation({
  args: {
    profileId: v.id("profiles"),
    body: v.string(),
    anonymous: v.boolean(),
    postId: v.optional(v.id("posts")),
  },
  handler: async (ctx, args) => {
    const profile = await requireViewer(ctx);
    return requestConversation(
      ctx,
      profile,
      args.profileId,
      args.body,
      args.anonymous,
      args.postId,
    );
  },
});

export const detail = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, { conversationId }) => {
    const profile = await requireViewer(ctx).catch(() => null);
    const conversation = await ctx.db.get(conversationId);
    if (
      !profile ||
      !conversation ||
      (conversation.userA !== profile._id && conversation.userB !== profile._id)
    )
      return null;
    const other = await ctx.db.get(otherProfileId(conversation, profile._id));
    if (!isProfileActive(other) || (other && (await isBlocked(ctx, profile._id, other._id))))
      return null;
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) => q.eq("conversationId", conversationId))
      .collect();
    const hideSender = identityHidden(conversation, profile._id);
    const visibleMessages = messages.map((message) =>
      hideSender && message.senderProfileId !== profile._id
        ? { ...message, senderProfileId: "hidden" as typeof message.senderProfileId }
        : message,
    );
    return {
      ...publicConversation(conversation, profile._id, other, 0),
      post: await postContext(ctx, conversation, profile._id),
      messages: visibleMessages,
      viewerProfileId: profile._id,
      canSeeReadReceipts: planLimits[normalizePlan(profile.plan)].readReceipts,
    };
  },
});

export const accept = mutation({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, { conversationId }) => {
    const profile = await requireViewer(ctx);
    const conversation = await ctx.db.get(conversationId);
    if (!conversation || (conversation.userA !== profile._id && conversation.userB !== profile._id))
      return { status: "not_found" as const };
    if (conversation.requestedBy === profile._id || conversation.status !== "request") {
      return { status: "ready" as const, conversationId };
    }
    await ctx.db.patch(conversationId, { status: "active" });
    return { status: "ready" as const, conversationId };
  },
});

export const ignore = mutation({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, { conversationId }) => {
    const profile = await requireViewer(ctx);
    const conversation = await ctx.db.get(conversationId);
    if (!conversation || (conversation.userA !== profile._id && conversation.userB !== profile._id))
      return { status: "not_found" as const };
    if (conversation.requestedBy === profile._id) return { status: "ready" as const };
    await ctx.db.patch(conversationId, { status: "ignored" });
    return { status: "ignored" as const };
  },
});

export const reveal = mutation({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, { conversationId }) => {
    const profile = await requireViewer(ctx);
    const conversation = await ctx.db.get(conversationId);
    if (!conversation || conversation.anonymousSender !== profile._id)
      return { status: "not_found" as const };
    await ctx.db.patch(conversationId, { revealedAt: Date.now() });
    return { status: "revealed" as const };
  },
});

export const markRead = mutation({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, { conversationId }) => {
    const profile = await requireViewer(ctx);
    const conversation = await ctx.db.get(conversationId);
    if (!conversation || (conversation.userA !== profile._id && conversation.userB !== profile._id))
      return;
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) => q.eq("conversationId", conversationId))
      .collect();
    const readAt = Date.now();
    await Promise.all(
      messages
        .filter((message) => message.senderProfileId !== profile._id && !message.readAt)
        .map((message) => ctx.db.patch(message._id, { readAt })),
    );
  },
});

export const send = mutation({
  args: { conversationId: v.id("conversations"), body: v.string() },
  handler: async (ctx, { conversationId, body }) => {
    const profile = await requireViewer(ctx);
    const conversation = await ctx.db.get(conversationId);
    if (!conversation || (conversation.userA !== profile._id && conversation.userB !== profile._id))
      return { status: "not_found" as const };
    const result = await deliverMessage(ctx, conversation, profile, body);
    if (result.status === "ready") return { status: "sent" as const, messageId: result.messageId };
    return result;
  },
});

export const block = mutation({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, { conversationId }) => {
    const profile = await requireViewer(ctx);
    const conversation = await ctx.db.get(conversationId);
    if (!conversation || (conversation.userA !== profile._id && conversation.userB !== profile._id))
      return { status: "not_found" as const };
    await insertBlock(ctx, profile._id, otherProfileId(conversation, profile._id));
    return { status: "blocked" as const };
  },
});

export const report = mutation({
  args: {
    conversationId: v.id("conversations"),
    reason: reportReason,
    details: v.optional(v.string()),
  },
  handler: async (ctx, { conversationId, reason, details }) => {
    const profile = await requireViewer(ctx);
    const conversation = await ctx.db.get(conversationId);
    if (!conversation || (conversation.userA !== profile._id && conversation.userB !== profile._id))
      return { status: "not_found" as const };
    const reportedProfileId = otherProfileId(conversation, profile._id);
    const existing = await ctx.db
      .query("reports")
      .withIndex("by_reporter", (q) => q.eq("reporterProfileId", profile._id))
      .filter((q) => q.eq(q.field("reportedProfileId"), reportedProfileId))
      .filter((q) => q.eq(q.field("status"), "open"))
      .first();
    if (existing) return { status: "already_reported" as const };
    await ctx.db.insert("reports", {
      reporterProfileId: profile._id,
      reportedProfileId,
      reason,
      details: details?.trim().slice(0, 500) || undefined,
      status: "open",
      createdAt: Date.now(),
    });
    return { status: "submitted" as const };
  },
});
