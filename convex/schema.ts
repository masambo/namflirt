import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  profiles: defineTable({
    userId: v.optional(v.string()),
    email: v.optional(v.string()),
    emailNotifications: v.optional(v.boolean()),
    displayName: v.string(),
    dateOfBirth: v.optional(v.string()),
    gender: v.optional(v.string()),
    bio: v.optional(v.string()),
    country: v.optional(v.string()),
    region: v.optional(v.string()),
    town: v.optional(v.string()),
    tribe: v.optional(v.string()),
    languages: v.array(v.string()),
    hobbies: v.array(v.string()),
    lifestyle: v.array(v.string()),
    relationshipGoal: v.optional(v.string()),
    religion: v.optional(v.string()),
    education: v.optional(v.string()),
    occupation: v.optional(v.string()),
    photos: v.array(v.string()),
    verified: v.boolean(),
    completed: v.boolean(),
    isDemo: v.boolean(),
    status: v.optional(v.union(v.literal("active"), v.literal("suspended"), v.literal("deleted"))),
    moderationNote: v.optional(v.string()),
    plan: v.optional(v.union(v.literal("free"), v.literal("premium"), v.literal("vip"))),
    premiumTrialEndsAt: v.optional(v.number()),
    usageMonth: v.optional(v.string()),
    usageDay: v.optional(v.string()),
    messagesUsedThisMonth: v.optional(v.number()),
    profileViewsUsedThisMonth: v.optional(v.number()),
    likesUsedToday: v.optional(v.number()),
    postsUsedToday: v.optional(v.number()),
    anonymousPostsUsedToday: v.optional(v.number()),
    newChatsUsedToday: v.optional(v.number()),
    anonymousMessagesUsedToday: v.optional(v.number()),
    searchVisible: v.optional(v.boolean()),
    vibe: v.optional(v.string()),
    vibeSetAt: v.optional(v.number()),
    lastActive: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_completed", ["completed"]),
  preferences: defineTable({
    userId: v.string(),
    discoveryScope: v.optional(v.union(v.literal("local"), v.literal("international"))),
    preferredGender: v.optional(v.string()),
    minAge: v.number(),
    maxAge: v.number(),
    preferredRegions: v.array(v.string()),
    preferredLanguages: v.array(v.string()),
    preferredTribes: v.array(v.string()),
    tribeImportance: v.string(),
    preferredRelationshipGoal: v.optional(v.string()),
    preferredHobbies: v.array(v.string()),
    openToLongDistance: v.boolean(),
  }).index("by_user", ["userId"]),
  likes: defineTable({
    fromProfileId: v.id("profiles"),
    toProfileId: v.id("profiles"),
    emailNotified: v.optional(v.boolean()),
  })
    .index("by_from", ["fromProfileId"])
    .index("by_to", ["toProfileId"])
    .index("by_pair", ["fromProfileId", "toProfileId"]),
  profileViews: defineTable({
    viewerProfileId: v.id("profiles"),
    targetProfileId: v.id("profiles"),
    viewedAt: v.number(),
  })
    .index("by_target", ["targetProfileId", "viewedAt"])
    .index("by_pair", ["viewerProfileId", "targetProfileId"]),
  posts: defineTable({
    authorProfileId: v.id("profiles"),
    town: v.string(),
    body: v.string(),
    photoId: v.optional(v.id("_storage")),
    chip: v.union(
      v.literal("general"),
      v.literal("tonight"),
      v.literal("weekend"),
      v.literal("serious"),
      v.literal("new_in_town"),
      v.literal("just_chat"),
    ),
    audience: v.union(v.literal("women"), v.literal("men"), v.literal("everyone")),
    anonymous: v.boolean(),
    createdAt: v.number(),
    expiresAt: v.number(),
    removedAt: v.optional(v.number()),
    messageCount: v.number(),
    circle: v.optional(v.string()),
  })
    .index("by_created", ["createdAt"])
    .index("by_author", ["authorProfileId", "createdAt"])
    .index("by_town", ["town", "createdAt"])
    .index("by_circle", ["circle", "createdAt"]),
  circleMembers: defineTable({
    profileId: v.id("profiles"),
    circle: v.string(),
    joinedAt: v.number(),
  })
    .index("by_circle", ["circle", "joinedAt"])
    .index("by_profile", ["profileId"])
    .index("by_pair", ["profileId", "circle"]),
  questionAnswers: defineTable({
    profileId: v.id("profiles"),
    day: v.string(),
    town: v.string(),
    body: v.string(),
    createdAt: v.number(),
    removedAt: v.optional(v.number()),
  })
    .index("by_day", ["day", "createdAt"])
    .index("by_profile_day", ["profileId", "day"]),
  blocks: defineTable({
    blockerProfileId: v.id("profiles"),
    blockedProfileId: v.id("profiles"),
    createdAt: v.number(),
  })
    .index("by_blocker", ["blockerProfileId"])
    .index("by_blocked", ["blockedProfileId"])
    .index("by_pair", ["blockerProfileId", "blockedProfileId"]),
  conversations: defineTable({
    userA: v.id("profiles"),
    userB: v.id("profiles"),
    lastMessage: v.optional(v.string()),
    lastMessageAt: v.optional(v.number()),
    status: v.optional(v.union(v.literal("request"), v.literal("active"), v.literal("ignored"))),
    requestedBy: v.optional(v.id("profiles")),
    anonymousSender: v.optional(v.id("profiles")),
    revealedAt: v.optional(v.number()),
    senderTown: v.optional(v.string()),
    postId: v.optional(v.id("posts")),
  })
    .index("by_a", ["userA"])
    .index("by_b", ["userB"])
    .index("by_pair", ["userA", "userB"]),
  messages: defineTable({
    conversationId: v.id("conversations"),
    senderProfileId: v.id("profiles"),
    body: v.string(),
    createdAt: v.number(),
    readAt: v.optional(v.number()),
  }).index("by_conversation", ["conversationId", "createdAt"]),
  notifications: defineTable({
    recipientProfileId: v.id("profiles"),
    actorProfileId: v.id("profiles"),
    type: v.union(v.literal("like"), v.literal("match"), v.literal("message")),
    conversationId: v.optional(v.id("conversations")),
    messagePreview: v.optional(v.string()),
    anonymous: v.optional(v.boolean()),
    anonymousLabel: v.optional(v.string()),
    read: v.boolean(),
    createdAt: v.number(),
  }).index("by_recipient", ["recipientProfileId", "createdAt"]),
  reports: defineTable({
    reporterProfileId: v.id("profiles"),
    reportedProfileId: v.id("profiles"),
    reason: v.union(
      v.literal("fake_profile"),
      v.literal("harassment"),
      v.literal("spam"),
      v.literal("inappropriate"),
      v.literal("other"),
    ),
    details: v.optional(v.string()),
    postId: v.optional(v.id("posts")),
    answerId: v.optional(v.id("questionAnswers")),
    status: v.union(v.literal("open"), v.literal("resolved"), v.literal("dismissed")),
    createdAt: v.number(),
    resolvedAt: v.optional(v.number()),
    resolvedBy: v.optional(v.string()),
  })
    .index("by_status", ["status", "createdAt"])
    .index("by_reported", ["reportedProfileId", "createdAt"])
    .index("by_reporter", ["reporterProfileId", "createdAt"]),
  verificationRequests: defineTable({
    profileId: v.id("profiles"),
    selfieStorageId: v.optional(v.id("_storage")),
    status: v.union(v.literal("pending"), v.literal("approved"), v.literal("declined")),
    submittedAt: v.number(),
    reviewedAt: v.optional(v.number()),
    reviewedBy: v.optional(v.string()),
    feedback: v.optional(v.string()),
  })
    .index("by_profile", ["profileId"])
    .index("by_status", ["status", "submittedAt"]),
  adminAudit: defineTable({
    adminUserId: v.string(),
    action: v.string(),
    targetProfileId: v.optional(v.id("profiles")),
    details: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_created_at", ["createdAt"]),
});
