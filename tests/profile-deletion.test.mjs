import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";

// Resolve Convex's extensionless imports when running its handlers in Node.
registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (!specifier.startsWith(".")) throw error;
      for (const extension of [".ts", ".js"]) {
        try {
          return nextResolve(specifier + extension, context);
        } catch {}
      }
      throw error;
    }
  },
});

const admin = await import("../convex/admin.ts");
const profiles = await import("../convex/profiles.ts");
const conversations = await import("../convex/conversations.ts");
const posts = await import("../convex/posts.ts");
const people = await import("../convex/people.ts");
const likes = await import("../convex/likes.ts");
const notifications = await import("../convex/notifications.ts");
const verification = await import("../convex/verification.ts");
const { ConvexError } = await import("convex/values");
const { errorMessage } = await import("../src/lib/errors.ts");
process.env.ADMIN_USER_IDS = "admin-user";
process.env.ADMIN_EMAILS = "";

test("profile and admin errors display useful messages without Convex internals", () => {
  assert.equal(errorMessage(new ConvexError("Add at least one photo.")), "Add at least one photo.");
  assert.equal(
    errorMessage(new Error("[CONVEX M(profiles:save)] Server Error"), "Please retry."),
    "Please retry.",
  );
});

test("all admin endpoints reject regular members", async () => {
  const { ctx } = fixture("member-user");
  assert.equal((await admin.access._handler(ctx, {})).isAdmin, false);
  for (const [endpoint, args] of [
    [admin.overview, {}],
    [admin.members, {}],
    [admin.reports, {}],
    [admin.setMemberStatus, { profileId: "member", status: "suspended" }],
    [admin.setVerified, { profileId: "member", verified: true }],
    [admin.setPlan, { profileId: "member", plan: "vip" }],
    [admin.deleteProfile, { profileId: "member" }],
    [admin.resolveReport, { reportId: "report", status: "resolved" }],
  ])
    await assert.rejects(endpoint._handler(ctx, args), /permission/);
});

test("admin verification, plans, suspension, and restoration update members and audits", async () => {
  const { ctx, member, tables } = fixture();
  assert.equal((await admin.access._handler(ctx, {})).isAdmin, true);
  await admin.setVerified._handler(ctx, { profileId: "member", verified: true });
  assert.equal(member.verified, true);
  await admin.setVerified._handler(ctx, { profileId: "member", verified: false });
  assert.equal(member.verified, false);
  for (const plan of ["premium", "vip", "free"]) {
    await admin.setPlan._handler(ctx, { profileId: "member", plan });
    assert.equal(member.plan, plan);
  }
  await admin.setMemberStatus._handler(ctx, {
    profileId: "member",
    status: "suspended",
    note: " Review ",
  });
  assert.equal(member.status, "suspended");
  assert.equal(member.moderationNote, "Review");
  await admin.setMemberStatus._handler(ctx, { profileId: "member", status: "active" });
  assert.equal(member.status, "active");
  assert.equal(tables.adminAudit.length, 7);
});

test("admin member filters and overview reflect updated and deleted profiles", async () => {
  const { ctx, member } = fixture();
  await admin.setPlan._handler(ctx, { profileId: "member", plan: "vip" });
  const members = await admin.members._handler(ctx, {
    search: "MEMBER",
    plan: "vip",
    status: "active",
  });
  assert.deepEqual(
    members.map((member) => member._id),
    ["member"],
  );
  assert.equal((await admin.overview._handler(ctx, {})).plans.vip, 1);
  await admin.deleteProfile._handler(ctx, { profileId: member._id });
  assert.deepEqual(
    (await admin.members._handler(ctx, {})).map((member) => member._id),
    ["other"],
  );
  assert.equal((await admin.overview._handler(ctx, {})).metrics.members, 1);
});

test("reports can be resolved or dismissed even if a related profile is missing", async () => {
  const { ctx, tables } = fixture();
  tables.reports[0].reporterProfileId = "missing";
  const reports = await admin.reports._handler(ctx, { status: "open" });
  assert.equal(reports[0].reporter.displayName, "Deleted member");
  await admin.resolveReport._handler(ctx, { reportId: "report", status: "resolved" });
  assert.equal(tables.reports[0].status, "resolved");
  assert.deepEqual(await admin.reports._handler(ctx, { status: "open" }), []);
  await admin.resolveReport._handler(ctx, { reportId: "report", status: "dismissed" });
  assert.equal(tables.reports[0].status, "dismissed");
  assert.equal(tables.adminAudit.length, 2);
});

test("admin directory includes all members past 200 and searches by region", async () => {
  const { ctx, tables, member } = fixture();
  tables.profiles = Array.from({ length: 225 }, (_, index) => ({
    ...member,
    _id: `member-${index}`,
    _creationTime: index,
    region: index === 0 ? "Erongo" : "Khomas",
  }));
  assert.equal((await admin.members._handler(ctx, {})).length, 225);
  assert.deepEqual(
    (await admin.members._handler(ctx, { search: " ERONGO " })).map((profile) => profile._id),
    ["member-0"],
  );
});

function fixture(userId = "admin-user") {
  const member = {
    _id: "member",
    userId: "member-user",
    status: "active",
    completed: true,
    photos: ["photo"],
    displayName: "Member",
    _creationTime: Date.now(),
    lastActive: Date.now(),
  };
  const other = {
    _id: "other",
    userId: "other-user",
    displayName: "Other",
    _creationTime: Date.now(),
    lastActive: Date.now(),
    completed: true,
    photos: ["other-photo"],
  };
  const tables = {
    profiles: [member, other],
    adminAudit: [],
    verificationRequests: [],
    reports: [
      {
        _id: "report",
        reporterProfileId: "other",
        reportedProfileId: "member",
        status: "open",
        reason: "spam",
        createdAt: Date.now(),
      },
    ],
    preferences: [],
    profileViews: [],
    conversations: [{ _id: "chat", userA: "other", userB: "member" }],
    blocks: [],
    posts: [],
    messages: [
      {
        _id: "message",
        conversationId: "chat",
        senderProfileId: "member",
        body: "Hello",
        createdAt: Date.now(),
      },
    ],
    likes: [{ _id: "like", fromProfileId: "member", toProfileId: "other" }],
    notifications: [
      { _id: "notice", recipientProfileId: "other", actorProfileId: "member", read: false },
    ],
  };
  let insertCount = 0;
  const ctx = {
    auth: { getUserIdentity: async () => ({ subject: userId }) },
    db: {
      system: { get: async () => ({ contentType: "image/jpeg", size: 1024 }) },
      get: async (id) =>
        Object.values(tables)
          .flat()
          .find((row) => row._id === id) ?? null,
      patch: async (id, values) => Object.assign(await ctx.db.get(id), values),
      insert: async (table, values) => {
        const id = insertCount === 0 ? "inserted" : `inserted-${insertCount}`;
        insertCount += 1;
        tables[table].push({ _id: id, ...values });
        return id;
      },
      query(table) {
        let rows = [...tables[table]];
        const query = {
          withIndex(name, predicate) {
            const index = {
              gte(field, value) {
                rows = rows.filter((row) => row[field] >= value);
                return index;
              },
              eq(field, value) {
                rows = rows.filter((row) => row[field] === value);
                return index;
              },
            };
            predicate(index);
            return query;
          },
          order: () => query,
          filter(predicate) {
            const matches = predicate({
              field: (name) => name,
              eq: (field, value) => (row) => row[field] === value,
            });
            rows = rows.filter(matches);
            return query;
          },
          unique: async () => rows[0] ?? null,
          collect: async () => rows,
          take: async (count) => rows.slice(0, count),
        };
        return query;
      },
    },
  };
  return { ctx, tables, member };
}

test("an anonymous first message never lands in a named thread, including pending or ignored requests", async () => {
  for (const status of [undefined, "active", "request", "ignored"]) {
    const { ctx, tables, member } = fixture("member-user");
    member.dateOfBirth = "1992-01-01";
    Object.assign(tables.conversations[0], { userA: "member", userB: "other", status, requestedBy: "other" });
    const before = structuredClone(tables);
    const result = await conversations.request._handler(ctx, { profileId: "other", anonymous: true, body: "Hello" });
    assert.equal(result.status, "already_named");
    assert.deepEqual(tables, before);
  }
});

test("the anonymous choice carries from a new request into the chat and notification", async () => {
  const { ctx, tables, member } = fixture("member-user");
  member.dateOfBirth = "1992-01-01";
  tables.conversations.length = 0;
  const args = { profileId: "other", anonymous: true, body: "Hello" };
  const result = await conversations.request._handler(ctx, args);
  assert.equal(result.status, "ready");
  assert.equal(tables.conversations[0].anonymousSender, member._id);
  assert.equal(tables.notifications.at(-1).anonymous, true);
  assert.equal((await conversations.withProfile._handler(ctx, { profileId: "other" })).sendingAnonymously, true);
  const before = structuredClone(tables);
  assert.equal((await conversations.request._handler(ctx, { ...args, anonymous: false })).status, "already_anonymous");
  assert.deepEqual(tables, before);
});

test("People shows shared interests and only quotes a visible member's live named post", async () => {
  const { ctx, member, tables } = fixture("member-user");
  member.hobbies = ["Music"];
  const other = tables.profiles[1];
  Object.assign(other, { dateOfBirth: "1992-01-01", hobbies: ["Hiking", "Music"], languages: [] });
  const now = Date.now();
  const named = { _id: "public", authorProfileId: other._id, anonymous: false, createdAt: now-10, expiresAt: now+10000, body: "Who plays guitar?", chip: "general", town: "Rundu" };
  tables.posts.push(named, { ...named, _id: "anon", body: "Private identity", anonymous: true, createdAt: now },
    { ...named, _id: "expired", expiresAt: now-1, createdAt: now });
  const [result] = await people.search._handler(ctx, { query: "hiking", sharedInterestsOnly: true });
  assert.equal(result.livePost.id, "public");
  assert.equal(result.livePost.body, named.body);
  assert.deepEqual(result.interests[0], { label: "Music", shared: true });
  member.hobbies = [];
  assert.deepEqual(await people.search._handler(ctx, { sharedInterestsOnly: true }), []);
  assert.deepEqual(await people.search._handler(ctx, {}), []);
  assert.deepEqual(await people.search._handler(ctx, {query:" ",minAge:18,maxAge:99}), []);
  other.isDemo = true;
  assert.deepEqual(await people.search._handler(ctx, { query: "hiking" }), []);
  other.isDemo = false;
  other.searchVisible = false;
  assert.deepEqual(await people.search._handler(ctx, { query: "hiking" }), []);
});

test("board posts accept free text without a tag and preserve the optional preset", async () => {
  const { ctx, member, tables } = fixture("member-user");
  member.dateOfBirth = "1992-01-01";
  const fields = { town: "Rundu", anonymous: false, audience: "everyone", body: "Who wants to go hiking?" };
  assert.equal((await posts.create._handler(ctx, { ...fields, body: " " })).status, "empty");
  assert.equal((await posts.create._handler(ctx, fields)).status, "posted");
  assert.equal((await posts.create._handler(ctx, { ...fields, chip: "weekend" })).status, "posted");
  assert.deepEqual(tables.posts.map(p => p.chip), ["general", "weekend"]);
});

test("photo-only posts schedule cleanup, preserve anonymity, and release rejected uploads", async () => {
  const { ctx, member, tables } = fixture("member-user");
  member.dateOfBirth = "1992-01-01";
  const deleted = [], scheduled = [];
  ctx.storage = { store: async () => "attachment", delete: async id => deleted.push(id) };
  ctx.scheduler = { runAt: async (...args) => scheduled.push(args) };
  ctx.runMutation = (_, args) => posts.attachAndPublish._handler(ctx, args);
  const fields = { town: "Rundu", anonymous: true, audience: "everyone", body: "", photo: new Uint8Array([255,216,255,224,255,217]).buffer };
  assert.equal((await posts.createWithPhoto._handler(ctx, { ...fields, photo: new ArrayBuffer(8) })).status, "invalid_photo");
  assert.equal((await posts.createWithPhoto._handler(ctx, { ...fields, body: "081 123 4567" })).status, "phone");
  assert.deepEqual(deleted, ["attachment"]);
  const { postId } = await posts.createWithPhoto._handler(ctx, fields);
  const [post] = tables.posts;
  assert.equal(post.anonymous, true);
  assert.equal(post.photoId, "attachment");
  assert.equal(scheduled[0][0], post.expiresAt);
  await posts.remove._handler(ctx, { postId });
  await posts.expirePhoto._handler(ctx, { postId });
  assert.equal(post.photoId, undefined);
  assert.deepEqual(deleted, ["attachment", "attachment"]);
});

test("members can request verification, with no duplicate pending requests or public selfie data", async () => {
  const { ctx, tables, member } = fixture("member-user");
  ctx.storage = { getUrl: async () => "private-selfie" };
  await verification.submit._handler(ctx, { storageId: "selfie" });
  assert.equal(tables.verificationRequests[0].status, "pending");
  assert.notEqual(member.verified, true);
  const status = await verification.status._handler(ctx, {});
  assert.equal(status.request.status, "pending");
  assert.equal(status.request.selfieStorageId, undefined);
  await assert.rejects(
    verification.submit._handler(ctx, { storageId: "another" }),
    /awaiting review/,
  );
  await assert.rejects(verification.queue._handler(ctx, {}), /permission/);
  await assert.rejects(
    verification.review._handler(ctx, { requestId: "inserted", decision: "approved" }),
    /permission/,
  );
});

test("verification rejects invalid uploads and incomplete or unavailable profiles", async () => {
  const { ctx, member } = fixture("member-user");
  ctx.storage = { getUrl: async () => "private-selfie" };
  ctx.db.system.get = async () => ({ contentType: "application/pdf", size: 1024 });
  await assert.rejects(verification.submit._handler(ctx, { storageId: "file" }), /JPG/);
  ctx.db.system.get = async () => ({ contentType: "image/jpeg", size: 9_000_000 });
  await assert.rejects(verification.submit._handler(ctx, { storageId: "file" }), /8 MB/);
  member.completed = false;
  await assert.rejects(
    verification.submit._handler(ctx, { storageId: "file" }),
    /Complete your profile/,
  );
  member.status = "deleted";
  await assert.rejects(verification.submit._handler(ctx, { storageId: "file" }), /not available/);
});

test("admin approval awards a badge, deletes the private selfie, and records the review", async () => {
  const { ctx, tables, member } = fixture("member-user");
  const deleted = [];
  ctx.storage = { getUrl: async () => "private-selfie", delete: async (id) => deleted.push(id) };
  await verification.submit._handler(ctx, { storageId: "selfie" });
  ctx.auth.getUserIdentity = async () => ({ subject: "admin-user" });
  assert.equal((await verification.queue._handler(ctx, {})).length, 1);
  await verification.review._handler(ctx, { requestId: "inserted", decision: "approved" });
  assert.equal(member.verified, true);
  assert.equal(tables.verificationRequests[0].status, "approved");
  assert.equal(tables.verificationRequests[0].selfieStorageId, undefined);
  assert.deepEqual(deleted, ["selfie"]);
  assert.equal(tables.adminAudit[0].action, "verification_approved");
  await assert.rejects(
    verification.review._handler(ctx, { requestId: "inserted", decision: "approved" }),
    /already been reviewed/,
  );
});

test("declined members receive feedback and can submit again", async () => {
  const { ctx, tables } = fixture("member-user");
  ctx.storage = { getUrl: async () => "private-selfie", delete: async () => {} };
  await verification.submit._handler(ctx, { storageId: "selfie" });
  ctx.auth.getUserIdentity = async () => ({ subject: "admin-user" });
  await assert.rejects(
    verification.review._handler(ctx, { requestId: "inserted", decision: "declined" }),
    /Explain/,
  );
  await verification.review._handler(ctx, {
    requestId: "inserted",
    decision: "declined",
    feedback: "Please use better lighting.",
  });
  ctx.auth.getUserIdentity = async () => ({ subject: "member-user" });
  assert.equal(
    (await verification.status._handler(ctx, {})).request.feedback,
    "Please use better lighting.",
  );
  await verification.submit._handler(ctx, { storageId: "retry" });
  assert.equal(tables.verificationRequests.length, 1);
  assert.equal(tables.verificationRequests[0].status, "pending");
});

test("admins cannot approve their own verification or approve deleted profiles", async () => {
  const { ctx, tables, member } = fixture("member-user");
  ctx.storage = { getUrl: async () => "private-selfie", delete: async () => {} };
  await verification.submit._handler(ctx, { storageId: "selfie" });
  member.userId = "admin-user";
  ctx.auth.getUserIdentity = async () => ({ subject: "admin-user" });
  await assert.rejects(
    verification.review._handler(ctx, { requestId: "inserted", decision: "approved" }),
    /Another admin/,
  );
  member.userId = "member-user";
  member.status = "deleted";
  await assert.rejects(
    verification.review._handler(ctx, { requestId: "inserted", decision: "approved" }),
    /cannot be verified/,
  );
  assert.equal(tables.verificationRequests[0].status, "pending");
});

test("deleting a member also removes their pending verification selfie", async () => {
  const { ctx, tables } = fixture("member-user");
  const deleted = [];
  ctx.storage = { getUrl: async () => "private-selfie", delete: async (id) => deleted.push(id) };
  await verification.submit._handler(ctx, { storageId: "selfie" });
  ctx.auth.getUserIdentity = async () => ({ subject: "admin-user" });
  await admin.deleteProfile._handler(ctx, { profileId: "member" });
  assert.deepEqual(deleted, ["selfie"]);
  assert.equal(tables.verificationRequests[0].status, "declined");
});

const validProfile = {
  displayName: "Member",
  dateOfBirth: "1995-01-01",
  gender: "male",
  bio: "I enjoy spending time outside and meeting new people.",
  country: "NA",
  region: "Khomas",
  town: "Windhoek",
  tribe: "",
  languages: ["English"],
  hobbies: ["Music"],
  lifestyle: [],
  relationshipGoal: "serious",
  religion: "",
  education: "",
  occupation: "",
  preferredGender: "female",
  minAge: 18,
  maxAge: 50,
  preferredRegions: [],
  preferredLanguages: [],
  preferredTribes: [],
  tribeImportance: "open_to_all",
  preferredRelationshipGoal: "serious",
  preferredHobbies: [],
  openToLongDistance: true,
};

test("photo edits cannot remove the final photo without a replacement", async () => {
  const { ctx, member } = fixture("member-user");
  await assert.rejects(
    profiles.save._handler(ctx, { ...validProfile, removedPhotos: ["photo"] }),
    /at least one photo/,
  );
  assert.deepEqual(member.photos, ["photo"]);
});

test("photo edits replace the last photo and preserve other members' photos", async () => {
  const { ctx, member, tables } = fixture("member-user");
  ctx.storage = { getUrl: async () => "replacement" };
  await profiles.save._handler(ctx, {
    ...validProfile,
    removedPhotos: ["photo", "other-photo"],
    photoStorageIds: ["upload"],
  });
  assert.deepEqual(member.photos, ["replacement"]);
  assert.deepEqual(tables.profiles.find((profile) => profile._id === "other").photos, [
    "other-photo",
  ]);
});

test("photo replacement works at the six-photo limit", async () => {
  const { ctx, member } = fixture("member-user");
  member.photos = ["a", "b", "c", "d", "e", "f"];
  ctx.storage = { getUrl: async () => "replacement" };
  await profiles.save._handler(ctx, {
    ...validProfile,
    removedPhotos: ["a"],
    photoStorageIds: ["upload"],
  });
  assert.deepEqual(member.photos, ["b", "c", "d", "e", "f", "replacement"]);
});

test("failed uploads and excess photos leave saved photos unchanged", async () => {
  const { ctx, member } = fixture("member-user");
  ctx.storage = { getUrl: async () => null };
  await assert.rejects(
    profiles.save._handler(ctx, {
      ...validProfile,
      removedPhotos: ["photo"],
      photoStorageIds: ["missing"],
    }),
    /could not be resolved/,
  );
  assert.deepEqual(member.photos, ["photo"]);
  member.photos = ["a", "b", "c", "d", "e", "f"];
  ctx.storage.getUrl = async () => "extra";
  await assert.rejects(
    profiles.save._handler(ctx, { ...validProfile, photoStorageIds: ["upload"] }),
    /up to 6 photos/,
  );
  assert.equal(member.photos.length, 6);
});

test("only admins can delete profiles, and cannot delete themselves", async () => {
  const { ctx, member } = fixture("member-user");
  await assert.rejects(admin.deleteProfile._handler(ctx, { profileId: "member" }), /permission/);
  assert.equal(member.status, "active");
  member.userId = "admin-user";
  ctx.auth.getUserIdentity = async () => ({ subject: "admin-user" });
  await assert.rejects(
    admin.deleteProfile._handler(ctx, { profileId: "member" }),
    /own admin profile/,
  );
});

test("deletion records an audit and cannot be reversed by restore or sign-in", async () => {
  const { ctx, member, tables } = fixture();
  await admin.deleteProfile._handler(ctx, { profileId: "member" });
  assert.equal(member.status, "deleted");
  assert.equal(member.completed, false);
  assert.equal(tables.adminAudit[0].action, "profile_deleted");
  await assert.rejects(
    admin.setMemberStatus._handler(ctx, { profileId: "member", status: "active" }),
    /deleted/,
  );
  ctx.auth.getUserIdentity = async () => ({ subject: "member-user" });
  await profiles.ensureViewer._handler(ctx, {});
  assert.equal(member.status, "deleted");
  await assert.rejects(profiles.save._handler(ctx, {}), /not available/);
  await assert.rejects(profiles.generateUploadUrl._handler(ctx, {}), /not available/);
});

test("deleted profiles disappear from direct links, likes, conversations, and notifications", async () => {
  const { ctx, member } = fixture("other-user");
  assert.equal((await conversations.list._handler(ctx, {})).length, 1);
  assert.equal((await likes.summary._handler(ctx, {})).received.length, 1);
  member.status = "deleted";
  assert.equal(await profiles.get._handler(ctx, { profileId: "member" }), null);
  assert.deepEqual(await conversations.list._handler(ctx, {}), []);
  assert.equal(await conversations.detail._handler(ctx, { conversationId: "chat" }), null);
  assert.deepEqual((await likes.summary._handler(ctx, {})).received, []);
  assert.deepEqual(await notifications.list._handler(ctx, {}), { items: [], unreadCount: 0 });
  assert.deepEqual(
    await conversations.send._handler(ctx, { conversationId: "chat", body: "Hello" }),
    { status: "not_found" },
  );
  await assert.rejects(likes.toggle._handler(ctx, { profileId: "member" }), /not available/);
});

test("a deleted member cannot read conversations or send likes", async () => {
  const { ctx, member } = fixture("member-user");
  member.status = "deleted";
  assert.deepEqual(await conversations.list._handler(ctx, {}), []);
  assert.equal(await conversations.detail._handler(ctx, { conversationId: "chat" }), null);
  await assert.rejects(likes.toggle._handler(ctx, { profileId: "other" }), /not available/);
});
