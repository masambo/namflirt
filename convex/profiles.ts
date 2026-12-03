import { mutation, query, type MutationCtx } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { getClerkUserId, isConfiguredAdmin, requireClerkUserId } from "./authHelpers";
import { currentUsageDay, currentUsageMonth, normalizePlan, planLimits } from "./plans";
import { COUNTRY_CODES, matchesDiscovery } from "../shared/discovery";
import { isProfileActive } from "../shared/profileStatus";
import { isPlaceholderName, nameFromEmail, removeNewMemberFromName } from "../shared/profileName";

const PREMIUM_TRIAL_MS = 30 * 24 * 60 * 60 * 1000;

const demoProfiles = [
  {
    displayName: "Ndemona",
    dateOfBirth: "1998-03-18",
    gender: "female",
    region: "Khomas",
    town: "Windhoek",
    tribe: "Aawambo",
    bio: "Architect by day, sunset chaser by instinct. I like honest conversations, tiny cafés and weekends that turn into stories.",
    languages: ["English", "Oshiwambo"],
    hobbies: ["Art", "Hiking", "Traveling"],
    lifestyle: ["Doesn't smoke"],
    relationshipGoal: "serious",
    religion: "Christian",
    education: "Degree",
    occupation: "Architect",
    verified: true,
    photos: [
      "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=1200&q=88",
      "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=900&q=86",
    ],
  },
  {
    displayName: "Tuli",
    dateOfBirth: "1996-08-07",
    gender: "male",
    region: "Erongo",
    town: "Swakopmund",
    tribe: "Herero",
    bio: "Ocean mornings, good coffee, live music. Building a life I don't need a holiday from — looking for someone warm and curious.",
    languages: ["English", "Otjiherero", "Afrikaans"],
    hobbies: ["Music", "Gym", "Cooking"],
    lifestyle: ["Doesn't smoke"],
    relationshipGoal: "serious",
    religion: "Christian",
    education: "Degree",
    occupation: "Product designer",
    verified: true,
    photos: [
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=1200&q=88",
      "https://images.unsplash.com/photo-1506277886164-e25aa3f4ef7f?w=900&q=86",
    ],
  },
  {
    displayName: "Amalia",
    dateOfBirth: "2000-01-22",
    gender: "female",
    region: "Oshana",
    town: "Ongwediva",
    tribe: "Aawambo",
    bio: "A soft heart with a loud laugh. Sundays are for family, playlists and trying one more recipe than necessary.",
    languages: ["English", "Oshiwambo"],
    hobbies: ["Cooking", "Dancing", "Music"],
    lifestyle: ["Doesn't drink"],
    relationshipGoal: "marriage",
    religion: "Christian",
    education: "Diploma",
    occupation: "Marketing",
    verified: false,
    photos: [
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=1200&q=88",
      "https://images.unsplash.com/photo-1488426862026-3ee34a7d66df?w=900&q=86",
    ],
  },
  {
    displayName: "Ruben",
    dateOfBirth: "1995-11-03",
    gender: "male",
    region: "Khomas",
    town: "Windhoek",
    tribe: "Damara",
    bio: "Photographer, road-trip planner and committed braai optimist. Here for something grounded, playful and mutual.",
    languages: ["English", "Afrikaans", "Khoekhoegowab"],
    hobbies: ["Art", "Traveling", "Football"],
    lifestyle: ["No children"],
    relationshipGoal: "serious",
    religion: "Spiritual",
    education: "Diploma",
    occupation: "Photographer",
    verified: true,
    photos: [
      "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=1200&q=88",
      "https://images.unsplash.com/photo-1531384441138-2736e62e0919?w=900&q=86",
    ],
  },
  {
    displayName: "Selma",
    dateOfBirth: "1997-05-14",
    gender: "female",
    region: "Zambezi",
    town: "Katima Mulilo",
    tribe: "Zambezi",
    bio: "I care about community, quiet confidence and people who mean what they say. Bonus points for a very good road-trip playlist.",
    languages: ["English", "Silozi"],
    hobbies: ["Volunteering", "Reading", "Traveling"],
    lifestyle: ["Doesn't smoke"],
    relationshipGoal: "marriage",
    religion: "Christian",
    education: "Postgraduate",
    occupation: "Researcher",
    verified: true,
    photos: [
      "https://images.unsplash.com/photo-1534751516642-a1af1ef26a56?w=1200&q=88",
      "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=900&q=86",
    ],
  },
  {
    displayName: "Jerome",
    dateOfBirth: "1999-09-30",
    gender: "male",
    region: "Otjozondjupa",
    town: "Otjiwarongo",
    tribe: "Herero",
    bio: "Engineer with farmer roots. Gym after work, football on weekends, and always time for the people who matter.",
    languages: ["English", "Otjiherero"],
    hobbies: ["Gym", "Football", "Farming"],
    lifestyle: ["Wants children"],
    relationshipGoal: "serious",
    religion: "Christian",
    education: "Degree",
    occupation: "Engineer",
    verified: false,
    photos: [
      "https://images.unsplash.com/photo-1501196354995-cbb51c65aaea?w=1200&q=88",
      "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=900&q=86",
    ],
  },
] as const;

async function requireUser(ctx: MutationCtx) {
  const userId = await requireClerkUserId(ctx);
  const profile = await ctx.db
    .query("profiles")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
  if (profile && !isProfileActive(profile)) throw new ConvexError("Your profile is not available.");
  return userId;
}

function withPlanDefaults<
  T extends {
    plan?: string;
    usageMonth?: string;
    usageDay?: string;
    messagesUsedThisMonth?: number;
    profileViewsUsedThisMonth?: number;
    likesUsedToday?: number;
    premiumTrialEndsAt?: number;
  },
>(profile: T) {
  return {
    ...profile,
    plan: normalizePlan(profile.plan),
    usageMonth: profile.usageMonth ?? currentUsageMonth(),
    usageDay: profile.usageDay ?? currentUsageDay(),
    messagesUsedThisMonth: profile.messagesUsedThisMonth ?? 0,
    profileViewsUsedThisMonth: profile.profileViewsUsedThisMonth ?? 0,
    likesUsedToday: profile.likesUsedToday ?? 0,
    premiumTrialEndsAt: profile.premiumTrialEndsAt,
  };
}

function isAdminProfile(profile: { userId?: string; email?: string }) {
  return isConfiguredAdmin(profile.userId, profile.email);
}

export const viewer = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getClerkUserId(ctx);
    if (!userId) return null;
    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (!profile) return null;
    const preferences = await ctx.db
      .query("preferences")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    return { ...withPlanDefaults(profile), preferences };
  },
});

export const ensureViewer = mutation({
  args: { displayName: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError("You need to sign in first.");

    const existing = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", identity.subject))
      .unique();

    if (existing) {
      if (existing.status === "deleted") return existing._id;
      const fallbackName = nameFromEmail(identity.email);
      const suppliedName = args.displayName
        ? removeNewMemberFromName(args.displayName, identity.email).slice(0, 60)
        : undefined;
      const cleanedExistingName = removeNewMemberFromName(existing.displayName, identity.email);
      await ctx.db.patch(existing._id, {
        email: identity.email,
        displayName: isPlaceholderName(cleanedExistingName)
          ? suppliedName && !isPlaceholderName(suppliedName)
            ? suppliedName
            : fallbackName || cleanedExistingName
          : cleanedExistingName,
        lastActive: Date.now(),
      });
      return existing._id;
    }

    const displayName = removeNewMemberFromName(
      args.displayName ?? identity.name ?? identity.givenName ?? nameFromEmail(identity.email),
      identity.email,
    ).slice(0, 60);
    if (displayName.length < 2)
      throw new ConvexError("Choose a display name with at least 2 characters to continue.");

    return ctx.db.insert("profiles", {
      userId: identity.subject,
      email: identity.email,
      displayName,
      languages: [],
      hobbies: [],
      lifestyle: [],
      photos: identity.pictureUrl ? [identity.pictureUrl] : [],
      verified: false,
      completed: false,
      isDemo: false,
      plan: "premium",
      premiumTrialEndsAt: Date.now() + PREMIUM_TRIAL_MS,
      usageMonth: currentUsageMonth(),
      usageDay: currentUsageDay(),
      messagesUsedThisMonth: 0,
      profileViewsUsedThisMonth: 0,
      likesUsedToday: 0,
      lastActive: Date.now(),
    });
  },
});

export const touchActive = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getClerkUserId(ctx);
    if (!userId) return;
    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (!profile) return;
    await ctx.db.patch(profile._id, { lastActive: Date.now() });
  },
});

export const setEmailNotifications = mutation({
  args: { enabled: v.boolean() },
  handler: async (ctx, { enabled }) => {
    const userId = await requireClerkUserId(ctx);
    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (!profile || !isProfileActive(profile))
      throw new ConvexError("Your profile is not available.");
    await ctx.db.patch(profile._id, { emailNotifications: enabled });
  },
});

export const list = query({
  args: { discoveryScope: v.optional(v.union(v.literal("local"), v.literal("international"))) },
  handler: async (ctx, { discoveryScope }) => {
    const userId = await getClerkUserId(ctx);
    if (!userId) throw new ConvexError("You need to sign in first.");
    const viewer = userId
      ? await ctx.db
          .query("profiles")
          .withIndex("by_user", (q) => q.eq("userId", userId))
          .unique()
      : null;
    const preferences = userId
      ? await ctx.db
          .query("preferences")
          .withIndex("by_user", (q) => q.eq("userId", userId))
          .unique()
      : null;
    const profiles = await ctx.db
      .query("profiles")
      .withIndex("by_completed", (q) => q.eq("completed", true))
      .collect();
    const [sentLikes, receivedLikes] = viewer
      ? await Promise.all([
          ctx.db
            .query("likes")
            .withIndex("by_from", (q) => q.eq("fromProfileId", viewer._id))
            .collect(),
          ctx.db
            .query("likes")
            .withIndex("by_to", (q) => q.eq("toProfileId", viewer._id))
            .collect(),
        ])
      : [[], []];
    const receivedFrom = new Set(receivedLikes.map((like) => like.fromProfileId));
    const matchedProfileIds = new Set(
      sentLikes
        .filter((like) => receivedFrom.has(like.toProfileId))
        .map((like) => like.toProfileId),
    );
    return {
      viewer: viewer ? withPlanDefaults(viewer) : null,
      preferences,
      profiles: profiles.filter(
        (profile) =>
          Boolean(
            viewer &&
            isProfileActive(viewer) &&
            matchesDiscovery(viewer, preferences, profile, discoveryScope),
          ) &&
          profile._id !== viewer?._id &&
          isProfileActive(profile) &&
          !isAdminProfile(profile) &&
          !matchedProfileIds.has(profile._id),
      ),
    };
  },
});

export const get = query({
  args: { profileId: v.id("profiles") },
  handler: async (ctx, { profileId }) => {
    const viewerUserId = await getClerkUserId(ctx);
    if (!viewerUserId) throw new ConvexError("You need to sign in first.");
    const viewer = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", viewerUserId))
      .unique();
    if (!isProfileActive(viewer)) return null;
    const profile = await ctx.db.get(profileId);
    const viewerIsAdmin = isConfiguredAdmin(viewerUserId);
    if (
      !profile ||
      !isProfileActive(profile) ||
      (isAdminProfile(profile) && profile.userId !== viewerUserId && !viewerIsAdmin)
    )
      return null;
    return profile;
  },
});

export const save = mutation({
  args: {
    removedPhotos: v.optional(v.array(v.string())),
    photoStorageIds: v.optional(v.array(v.id("_storage"))),
    displayName: v.string(),
    dateOfBirth: v.string(),
    gender: v.string(),
    bio: v.string(),
    country: v.optional(v.string()),
    region: v.string(),
    town: v.string(),
    tribe: v.string(),
    languages: v.array(v.string()),
    hobbies: v.array(v.string()),
    lifestyle: v.array(v.string()),
    relationshipGoal: v.string(),
    religion: v.string(),
    education: v.string(),
    occupation: v.string(),
    preferredGender: v.string(),
    discoveryScope: v.optional(v.union(v.literal("local"), v.literal("international"))),
    minAge: v.number(),
    maxAge: v.number(),
    preferredRegions: v.array(v.string()),
    preferredLanguages: v.array(v.string()),
    preferredTribes: v.array(v.string()),
    tribeImportance: v.string(),
    preferredRelationshipGoal: v.string(),
    preferredHobbies: v.array(v.string()),
    openToLongDistance: v.boolean(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const existing = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    const country = args.country ?? existing?.country ?? "NA";
    const age = Math.floor((Date.now() - new Date(args.dateOfBirth).getTime()) / 31_557_600_000);
    if (!Number.isFinite(age) || age < 18)
      throw new ConvexError("NamFlirt is for adults aged 18 and over.");
    if (args.displayName.trim().length < 2 || args.bio.trim().length < 30)
      throw new ConvexError("Add a real name and a little more about yourself.");
    if (
      !args.gender ||
      (country === "NA" && !args.region.trim()) ||
      !args.town.trim() ||
      !args.relationshipGoal ||
      !args.preferredGender
    )
      throw new ConvexError("Complete every required profile and matching field.");
    if (!args.languages.length || !args.hobbies.length)
      throw new ConvexError("Choose at least one language and interest.");
    const uploadedPhotos = await Promise.all(
      (args.photoStorageIds ?? []).map(async (storageId) => {
        const url = await ctx.storage.getUrl(storageId);
        if (!url) throw new ConvexError("A photo upload could not be resolved. Please try again.");
        return url;
      }),
    );
    const photos = [
      ...new Set([
        ...(existing?.photos ?? []).filter((photo) => !args.removedPhotos?.includes(photo)),
        ...uploadedPhotos,
      ]),
    ];
    if (!photos.length) throw new ConvexError("Add at least one photo before saving your profile.");
    if (photos.length > 6) throw new ConvexError("You can add up to 6 photos.");
    if (args.minAge < 18 || args.maxAge > 100 || args.minAge > args.maxAge)
      throw new ConvexError("Check your preferred age range.");
    const profile = {
      userId,
      displayName: args.displayName.trim().slice(0, 60),
      dateOfBirth: args.dateOfBirth,
      gender: args.gender,
      bio: args.bio.trim().slice(0, 600),
      country,
      region: args.region.trim().slice(0, 80),
      town: args.town.trim().slice(0, 80),
      tribe: args.tribe,
      languages: args.languages,
      hobbies: args.hobbies,
      lifestyle: args.lifestyle,
      relationshipGoal: args.relationshipGoal,
      religion: args.religion,
      education: args.education,
      occupation: args.occupation,
      photos,
      verified: existing?.verified ?? false,
      completed: true,
      isDemo: false,
      lastActive: Date.now(),
      plan: existing?.plan ?? "premium",
      premiumTrialEndsAt: existing?.premiumTrialEndsAt ?? Date.now() + PREMIUM_TRIAL_MS,
      usageMonth: existing?.usageMonth ?? currentUsageMonth(),
      usageDay: existing?.usageDay ?? currentUsageDay(),
      messagesUsedThisMonth: existing?.messagesUsedThisMonth ?? 0,
      profileViewsUsedThisMonth: existing?.profileViewsUsedThisMonth ?? 0,
      likesUsedToday: existing?.likesUsedToday ?? 0,
    };
    if (!COUNTRY_CODES.includes(profile.country)) throw new ConvexError("Choose a valid country.");
    if (!["female", "male", "non_binary", "other"].includes(args.preferredGender))
      throw new ConvexError("Choose who you would like to meet.");
    const profileId = existing
      ? (await ctx.db.patch(existing._id, profile), existing._id)
      : await ctx.db.insert("profiles", profile);
    const pref = await ctx.db
      .query("preferences")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    const preferences = {
      userId,
      discoveryScope: args.discoveryScope ?? pref?.discoveryScope ?? "local",
      preferredGender: args.preferredGender,
      minAge: args.minAge,
      maxAge: args.maxAge,
      preferredRegions: args.preferredRegions,
      preferredLanguages: args.preferredLanguages,
      preferredTribes: args.preferredTribes,
      tribeImportance: args.tribeImportance,
      preferredRelationshipGoal: args.preferredRelationshipGoal,
      preferredHobbies: args.preferredHobbies,
      openToLongDistance: args.openToLongDistance,
    };
    if (pref) await ctx.db.patch(pref._id, preferences);
    else await ctx.db.insert("preferences", preferences);
    const demos = await ctx.db
      .query("profiles")
      .filter((q) => q.eq(q.field("isDemo"), true))
      .take(1);
    if (!demos.length) {
      for (const [index, demo] of demoProfiles.entries())
        await ctx.db.insert("profiles", {
          ...demo,
          languages: [...demo.languages],
          hobbies: [...demo.hobbies],
          lifestyle: [...demo.lifestyle],
          photos: [...demo.photos],
          completed: true,
          isDemo: true,
          lastActive: Date.now() - index * 120_000,
        });
    }
    return profileId;
  },
});

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireUser(ctx);
    return ctx.storage.generateUploadUrl();
  },
});

export const choosePlan = mutation({
  args: { plan: v.union(v.literal("free"), v.literal("premium"), v.literal("vip")) },
  handler: async () => {
    throw new ConvexError("New members receive Premium for 30 days.");
  },
});

export const viewProfile = mutation({
  args: { profileId: v.id("profiles") },
  handler: async (ctx, { profileId }) => {
    const userId = await requireUser(ctx);
    const viewer = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (!viewer) return { status: "profile_required" as const };
    const profile = await ctx.db.get(profileId);
    if (!profile || !profile.completed || !isProfileActive(profile))
      return { status: "not_found" as const };
    if (viewer._id === profileId) {
      return { status: "ready" as const, profile: withPlanDefaults(profile) };
    }
    if (isAdminProfile(profile) && !isAdminProfile(viewer)) {
      return { status: "not_found" as const };
    }

    const month = currentUsageMonth();
    const plan = normalizePlan(viewer.plan);
    const used = viewer.usageMonth === month ? (viewer.profileViewsUsedThisMonth ?? 0) : 0;
    const limit = planLimits[plan].profileViewsPerMonth;
    if (limit !== null && used >= limit) {
      return { status: "plan_limit" as const, plan, limit };
    }
    await ctx.db.patch(viewer._id, {
      usageMonth: month,
      profileViewsUsedThisMonth: used + 1,
      messagesUsedThisMonth: viewer.usageMonth === month ? (viewer.messagesUsedThisMonth ?? 0) : 0,
    });
    const priorView = await ctx.db
      .query("profileViews")
      .withIndex("by_pair", (q) =>
        q.eq("viewerProfileId", viewer._id).eq("targetProfileId", profileId),
      )
      .unique();
    if (priorView) await ctx.db.patch(priorView._id, { viewedAt: Date.now() });
    else
      await ctx.db.insert("profileViews", {
        viewerProfileId: viewer._id,
        targetProfileId: profileId,
        viewedAt: Date.now(),
      });
    return { status: "ready" as const, profile: withPlanDefaults(profile) };
  },
});

export const addPhoto = mutation({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, { storageId }) => {
    const userId = await requireUser(ctx);
    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (!profile) throw new ConvexError("Complete your profile before adding photos.");
    if (profile.photos.length >= 6) throw new ConvexError("You can add up to 6 photos.");
    const url = await ctx.storage.getUrl(storageId);
    if (!url) throw new ConvexError("Upload could not be resolved.");
    await ctx.db.patch(profile._id, { photos: [...profile.photos, url] });
    return url;
  },
});

export const setSearchVisibility = mutation({
  args: { visible: v.boolean() },
  handler: async (ctx, { visible }) => {
    const userId = await requireClerkUserId(ctx);
    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (!profile || !isProfileActive(profile))
      throw new ConvexError("Your profile is not available.");
    await ctx.db.patch(profile._id, { searchVisible: visible });
  },
});
