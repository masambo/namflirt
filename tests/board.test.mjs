import assert from "node:assert/strict";
import test from "node:test";
import {
  anonymousLabel,
  boardLimits,
  canonicalTown,
  containsPhoneNumber,
  isLivePost,
  withinLimit,
} from "../shared/board.ts";

test("phone numbers are caught and ordinary sentences are not", () => {
  assert.equal(containsPhoneNumber("Any women ready for tonight in Rundu"), false);
  assert.equal(containsPhoneNumber("Call me on 081 234 5678"), true);
  assert.equal(containsPhoneNumber("WhatsApp +264812345678"), true);
  assert.equal(containsPhoneNumber("I am 24"), false);
});

test("town names keep a known spelling", () => {
  assert.equal(canonicalTown(" rundu "), "Rundu");
  assert.equal(canonicalTown("Katima   Mulilo"), "Katima Mulilo");
});

test("anonymous posts stay labelled by town", () => {
  assert.equal(anonymousLabel("Rundu"), "Anonymous in Rundu");
  assert.equal(anonymousLabel("  "), "Anonymous in Namibia");
});

test("posts expire after 24 hours and removed posts are hidden", () => {
  const now = Date.parse("2026-12-03T12:00:00.000Z");
  assert.equal(isLivePost({ expiresAt: now + 1000 }, now), true);
  assert.equal(isLivePost({ expiresAt: now - 1 }, now), false);
  assert.equal(isLivePost({ expiresAt: now + 1000, removedAt: now }, now), false);
});

test("new accounts get a smaller daily limit than an established free account", () => {
  const now = Date.parse("2026-12-03T12:00:00.000Z");
  const fresh = boardLimits("free", now - 60 * 60 * 1000, now);
  const settled = boardLimits("free", now - 10 * 24 * 60 * 60 * 1000, now);
  assert.equal(fresh.newChatsPerDay, 2);
  assert.equal(settled.newChatsPerDay, 5);
  assert.equal(boardLimits("premium", now - 60 * 60 * 1000, now).newChatsPerDay, 30);
  assert.equal(withinLimit(4, settled.newChatsPerDay), true);
  assert.equal(withinLimit(5, settled.newChatsPerDay), false);
  assert.equal(boardLimits("vip", now, now).newChatsPerDay, null);
});
