import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { v } from "convex/values";
import { isConfiguredAdmin } from "./authHelpers";
import { isProfileActive } from "../shared/profileStatus";
import { ageFromDateOfBirth, canonicalTown, containsPhoneNumber } from "../shared/board";
import {
  ANSWER_MAX_LENGTH,
  CIRCLES,
  MAX_CIRCLES,
  VIBES,
  activeVibe,
  choosePicks,
  circleInfo,
  endOfNamibiaDay,
  isCircle,
  isVibe,
  namibiaDay,
  questionForDay,
  type PickPerson,
} from "../shared/discover";
import { presentPost } from "./posts";
import { blockedIds, isBlocked } from "./safety";
import { requireViewer } from "./viewer";

type Ctx = QueryCtx | MutationCtx;

const reportReason = v.union(
  v.literal("fake_profile"),
  v.literal("harassment"),
  v.literal("spam"),
  v.literal("inappropriate"),
  v.literal("other"),
);

function ready(profile: Doc<"profiles">) {
  if (!profile.completed) return "incomplete" as const;
  const age = ageFromDateOfBirth(profile.dateOfBirth);
  if (age === null || age < 18) return "age" as const;
  return null;
}

function sameTown(a?: string | null, b?: string | null) {
  return Boolean(a && b && canonicalTown(a) === canonicalTown(b));
}

/** People the viewer may find: complete, active, adult, visible in search and not blocked. */
async function findablePeople(ctx: Ctx, viewer: Doc<"profiles">) {
  const blocked = await blockedIds(ctx, viewer._id);
  const profiles = await ctx.db
    .query("profiles")
    .withIndex("by_completed", (q) => q.eq("completed", true))
    .collect();
  return profiles.filter((profile) => {
    if (profile._id === viewer._id || !isProfileActive(profile)) return false;
    if (profile.isDemo || profile.searchVisible === false || blocked.has(String(profile._id))) return false;
    if (isConfiguredAdmin(profile.userId, profile.email)) return false;
    const age = ageFromDateOfBirth(profile.dateOfBirth);
    return age !== null && age >= 18;
  });
}

function summary(profile: Doc<"profiles">, viewer: Doc<"profiles">, now = Date.now()) {
  const mine = new Set(viewer.hobbies.map((hobby) => hobby.toLowerCase()));
  return {
    _id: profile._id,
    displayName: profile.displayName,
    dateOfBirth: profile.dateOfBirth,
    town: profile.town,
    bio: profile.bio,
    photo: profile.photos[0],
    verified: profile.verified,
    lastActive: profile.lastActive,
    vibe: activeVibe(profile, now),
    interests: profile.hobbies
      .toSorted((a, b) => Number(mine.has(b.toLowerCase())) - Number(mine.has(a.toLowerCase())))
      .slice(0, 3)
      .map((label) => ({ label, shared: mine.has(label.toLowerCase()) })),
  };
}

async function circlesOf(ctx: Ctx, profileId: Id<"profiles">) {
  const rows = await ctx.db
    .query("circleMembers")
    .withIndex("by_profile", (q) => q.eq("profileId", profileId))
    .collect();
  return rows.map((row) => row.circle);
}

// ---------- Today's vibe ----------

export const setVibe = mutation({
  args: { vibe: v.union(v.string(), v.null()) },
  handler: async (ctx, { vibe }) => {
    const viewer = await requireViewer(ctx);
    if (vibe === null) {
      await ctx.db.patch(viewer._id, { vibe: undefined, vibeSetAt: undefined });
      return { status: "set" as const };
    }
    if (!isVibe(vibe)) return { status: "invalid" as const };
    const gate = ready(viewer);
    if (gate) return { status: gate };
    await ctx.db.patch(viewer._id, { vibe, vibeSetAt: Date.now() });
    return { status: "set" as const };
  },
});

export const vibes = query({
  args: { vibe: v.optional(v.string()), town: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx).catch(() => null);
    if (!viewer) return null;
    const now = Date.now();
    const myVibe = activeVibe(viewer, now);
    const town = args.town === undefined ? (viewer.town ?? "") : args.town;
    const selected = args.vibe && isVibe(args.vibe) ? args.vibe : myVibe;
    const people = (await findablePeople(ctx, viewer)).filter(
      (profile) => !town.trim() || sameTown(profile.town, town),
    );
    const counts: Record<string, number> = Object.fromEntries(VIBES.map((item) => [item.value, 0]));
    const matching: Doc<"profiles">[] = [];
    for (const profile of people) {
      const vibe = activeVibe(profile, now);
      if (!vibe) continue;
      counts[vibe] += 1;
      if (vibe === selected) matching.push(profile);
    }
    return {
      myVibe,
      myVibeEndsAt: myVibe && viewer.vibeSetAt ? viewer.vibeSetAt + 24 * 60 * 60 * 1000 : null,
      hiddenFromSearch: viewer.searchVisible === false,
      town: town.trim() ? canonicalTown(town) : "",
      selected,
      counts,
      people: matching
        .sort((a, b) => (b.vibeSetAt ?? 0) - (a.vibeSetAt ?? 0))
        .slice(0, 40)
        .map((profile) => summary(profile, viewer, now)),
    };
  },
});

// ---------- Circles ----------

export const circles = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx).catch(() => null);
    if (!viewer) return null;
    const mine = new Set(await circlesOf(ctx, viewer._id));
    const people = await findablePeople(ctx, viewer);
    const visible = new Set(people.map((person) => String(person._id)));
    const sameTownIds = new Set(
      people
        .filter((person) => sameTown(person.town, viewer.town))
        .map((person) => String(person._id)),
    );
    const rows = await ctx.db.query("circleMembers").collect();
    const totals = new Map<string, { members: number; nearby: number }>();
    for (const row of rows) {
      const id = String(row.profileId);
      if (!visible.has(id)) continue;
      const entry = totals.get(row.circle) ?? { members: 0, nearby: 0 };
      entry.members += 1;
      if (sameTownIds.has(id)) entry.nearby += 1;
      totals.set(row.circle, entry);
    }
    return {
      max: MAX_CIRCLES,
      town: viewer.town ?? "",
      circles: CIRCLES.map((circle) => ({
        ...circle,
        joined: mine.has(circle.id),
        members: totals.get(circle.id)?.members ?? 0,
        nearby: totals.get(circle.id)?.nearby ?? 0,
      })).sort((a, b) => Number(b.joined) - Number(a.joined) || b.members - a.members),
    };
  },
});

export const joinCircle = mutation({
  args: { circle: v.string() },
  handler: async (ctx, { circle }) => {
    const viewer = await requireViewer(ctx);
    if (!isCircle(circle)) return { status: "invalid" as const };
    const gate = ready(viewer);
    if (gate) return { status: gate };
    const mine = await circlesOf(ctx, viewer._id);
    if (mine.includes(circle)) return { status: "joined" as const };
    if (mine.length >= MAX_CIRCLES) return { status: "circle_limit" as const };
    await ctx.db.insert("circleMembers", { profileId: viewer._id, circle, joinedAt: Date.now() });
    return { status: "joined" as const };
  },
});

export const leaveCircle = mutation({
  args: { circle: v.string() },
  handler: async (ctx, { circle }) => {
    const viewer = await requireViewer(ctx);
    const row = await ctx.db
      .query("circleMembers")
      .withIndex("by_pair", (q) => q.eq("profileId", viewer._id).eq("circle", circle))
      .unique();
    if (row) await ctx.db.delete(row._id);
    return { status: "left" as const };
  },
});

export const circle = query({
  args: { circle: v.string() },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx).catch(() => null);
    const info = circleInfo(args.circle);
    if (!viewer || !info) return null;
    const now = Date.now();
    const blocked = await blockedIds(ctx, viewer._id);
    const people = new Map(
      (await findablePeople(ctx, viewer)).map((person) => [String(person._id), person]),
    );
    const rows = await ctx.db
      .query("circleMembers")
      .withIndex("by_circle", (q) => q.eq("circle", info.id))
      .collect();
    const joined = rows.some((row) => row.profileId === viewer._id);
    const members = rows
      .map((row) => people.get(String(row.profileId)))
      .filter((person): person is Doc<"profiles"> => Boolean(person))
      .sort(
        (a, b) =>
          Number(sameTown(b.town, viewer.town)) - Number(sameTown(a.town, viewer.town)) ||
          b.lastActive - a.lastActive,
      );
    const since = now - 24 * 60 * 60 * 1000;
    const postRows = await ctx.db
      .query("posts")
      .withIndex("by_circle", (q) => q.eq("circle", info.id).gte("createdAt", since))
      .order("desc")
      .take(60);
    const posts = [];
    for (const post of postRows) {
      if (post.removedAt || post.expiresAt <= now) continue;
      if (blocked.has(String(post.authorProfileId))) continue;
      const author =
        post.authorProfileId === viewer._id ? viewer : await ctx.db.get(post.authorProfileId);
      if (!isProfileActive(author)) continue;
      posts.push(await presentPost(ctx, post, viewer._id, author));
    }
    return {
      ...info,
      joined,
      town: viewer.town ?? "",
      memberCount: members.length + (joined ? 1 : 0),
      members: members.slice(0, 60).map((person) => summary(person, viewer, now)),
      posts,
    };
  },
});

// ---------- Question of the day ----------

async function todaysAnswer(ctx: Ctx, profileId: Id<"profiles">, day: string) {
  const answer = await ctx.db
    .query("questionAnswers")
    .withIndex("by_profile_day", (q) => q.eq("profileId", profileId).eq("day", day))
    .unique();
  return answer && !answer.removedAt ? answer : null;
}

export const question = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx).catch(() => null);
    if (!viewer) return null;
    const now = Date.now();
    const day = namibiaDay(now);
    const mine = await todaysAnswer(ctx, viewer._id, day);
    const blocked = await blockedIds(ctx, viewer._id);
    const rows = await ctx.db
      .query("questionAnswers")
      .withIndex("by_day", (q) => q.eq("day", day))
      .order("desc")
      .take(300);
    const authors = new Map<string, Doc<"profiles"> | null>();
    const answers = [];
    for (const row of rows) {
      if (row.removedAt || row.profileId === viewer._id) continue;
      const key = String(row.profileId);
      if (blocked.has(key)) continue;
      if (!authors.has(key)) authors.set(key, await ctx.db.get(row.profileId));
      if (!isProfileActive(authors.get(key) ?? null)) continue;
      answers.push(row);
    }
    answers.sort(
      (a, b) =>
        Number(sameTown(b.town, viewer.town)) - Number(sameTown(a.town, viewer.town)) ||
        b.createdAt - a.createdAt,
    );
    return {
      day,
      question: questionForDay(day),
      endsAt: endOfNamibiaDay(now),
      maxLength: ANSWER_MAX_LENGTH,
      myAnswer: mine ? { _id: mine._id, body: mine.body } : null,
      answerCount: answers.length,
      // Answers stay sealed until you add your own: everyone plays.
      answers: mine
        ? answers.slice(0, 100).map((answer) => ({
            _id: answer._id,
            body: answer.body,
            town: answer.town,
            createdAt: answer.createdAt,
          }))
        : [],
    };
  },
});

export const answerQuestion = mutation({
  args: { body: v.string() },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    const gate = ready(viewer);
    if (gate) return { status: gate };
    const body = args.body.trim().replace(/\s+/g, " ").slice(0, ANSWER_MAX_LENGTH);
    if (!body) return { status: "empty" as const };
    if (containsPhoneNumber(body)) return { status: "phone" as const };
    const day = namibiaDay();
    const existing = await ctx.db
      .query("questionAnswers")
      .withIndex("by_profile_day", (q) => q.eq("profileId", viewer._id).eq("day", day))
      .unique();
    const fields = {
      body,
      town: canonicalTown(viewer.town ?? "") || "Namibia",
      createdAt: Date.now(),
      removedAt: undefined,
    };
    if (existing) await ctx.db.patch(existing._id, fields);
    else await ctx.db.insert("questionAnswers", { profileId: viewer._id, day, ...fields });
    return { status: "answered" as const };
  },
});

export const removeAnswer = mutation({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx);
    const answer = await todaysAnswer(ctx, viewer._id, namibiaDay());
    if (answer) await ctx.db.patch(answer._id, { removedAt: Date.now() });
    return { status: "removed" as const };
  },
});

/** Who wrote an answer. Only for someone who answered today themselves. */
export const answerAuthor = query({
  args: { answerId: v.id("questionAnswers") },
  handler: async (ctx, { answerId }) => {
    const viewer = await requireViewer(ctx).catch(() => null);
    if (!viewer) return null;
    const answer = await ctx.db.get(answerId);
    const day = namibiaDay();
    if (!answer || answer.removedAt || answer.day !== day) return null;
    if (!(await todaysAnswer(ctx, viewer._id, day))) return null;
    if (await isBlocked(ctx, viewer._id, answer.profileId)) return null;
    const author = await ctx.db.get(answer.profileId);
    if (!author || !isProfileActive(author) || author._id === viewer._id) return null;
    return summary(author, viewer);
  },
});

export const reportAnswer = mutation({
  args: {
    answerId: v.id("questionAnswers"),
    reason: reportReason,
    details: v.optional(v.string()),
  },
  handler: async (ctx, { answerId, reason, details }) => {
    const viewer = await requireViewer(ctx);
    const answer = await ctx.db.get(answerId);
    if (!answer || answer.profileId === viewer._id) return { status: "not_found" as const };
    const existing = await ctx.db
      .query("reports")
      .withIndex("by_reporter", (q) => q.eq("reporterProfileId", viewer._id))
      .filter((q) => q.eq(q.field("answerId"), answerId))
      .first();
    if (existing) return { status: "already_reported" as const };
    const note = [`Answer to “${questionForDay(answer.day)}”: ${answer.body}`, details?.trim()]
      .filter(Boolean)
      .join("\n")
      .slice(0, 500);
    await ctx.db.insert("reports", {
      reporterProfileId: viewer._id,
      reportedProfileId: answer.profileId,
      answerId,
      reason,
      details: note,
      status: "open",
      createdAt: Date.now(),
    });
    return { status: "submitted" as const };
  },
});

// ---------- Three for today ----------

function pickPerson(profile: Doc<"profiles">, circles: string[], now: number): PickPerson {
  return {
    id: String(profile._id),
    town: profile.town ? canonicalTown(profile.town) : null,
    region: profile.region,
    hobbies: profile.hobbies,
    languages: profile.languages,
    relationshipGoal: profile.relationshipGoal,
    vibe: activeVibe(profile, now),
    circles,
    lastActive: profile.lastActive,
    verified: profile.verified,
  };
}

export const picks = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx).catch(() => null);
    if (!viewer) return null;
    const now = Date.now();
    const day = namibiaDay(now);
    const preferences = viewer.userId
      ? await ctx.db
          .query("preferences")
          .withIndex("by_user", (q) => q.eq("userId", viewer.userId!))
          .unique()
      : null;
    const [asA, asB] = await Promise.all([
      ctx.db
        .query("conversations")
        .withIndex("by_a", (q) => q.eq("userA", viewer._id))
        .collect(),
      ctx.db
        .query("conversations")
        .withIndex("by_b", (q) => q.eq("userB", viewer._id))
        .collect(),
    ]);
    // Picks are for new people: skip anyone you already talk to.
    const talking = new Set(
      [...asA, ...asB].map((c) => String(c.userA === viewer._id ? c.userB : c.userA)),
    );
    const memberships = new Map<string, string[]>();
    for (const row of await ctx.db.query("circleMembers").collect()) {
      const key = String(row.profileId);
      memberships.set(key, [...(memberships.get(key) ?? []), row.circle]);
    }
    const candidates = (await findablePeople(ctx, viewer)).filter((person) => {
      if (talking.has(String(person._id))) return false;
      if (preferences?.preferredGender && person.gender !== preferences.preferredGender) {
        return false;
      }
      const age = ageFromDateOfBirth(person.dateOfBirth) ?? 0;
      if (preferences && (age < preferences.minAge || age > preferences.maxAge)) return false;
      return true;
    });
    const byId = new Map(candidates.map((person) => [String(person._id), person]));
    const chosen = choosePicks(
      pickPerson(viewer, memberships.get(String(viewer._id)) ?? [], now),
      candidates.map((person) =>
        pickPerson(person, memberships.get(String(person._id)) ?? [], now),
      ),
      day,
      undefined,
      now,
    );
    return {
      day,
      endsAt: endOfNamibiaDay(now),
      hasInterests: viewer.hobbies.length > 0,
      picks: chosen.flatMap((pick) => {
        const person = byId.get(pick.person.id);
        return person
          ? [{ ...summary(person, viewer, now), reasons: pick.reasons.slice(0, 3) }]
          : [];
      }),
    };
  },
});
