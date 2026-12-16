import assert from "node:assert/strict";
import test from "node:test";
import {
  DAILY_QUESTIONS,
  activeVibe,
  choosePicks,
  dailyJitter,
  endOfNamibiaDay,
  isCircle,
  suggestedCircles,
  hasPeopleFilters,
  namibiaDay,
  questionForDay,
  scorePick,
} from "../shared/discover.ts";

const base = {
  hobbies: [],
  languages: [],
  lastActive: 0,
  verified: false,
};

test("days roll over at Namibian midnight, not UTC midnight", () => {
  const lateUtc = Date.parse("2026-12-16T22:30:00.000Z");
  assert.equal(namibiaDay(lateUtc), "2026-12-17");
  assert.equal(namibiaDay(Date.parse("2026-12-16T21:59:00.000Z")), "2026-12-16");
  assert.equal(
    endOfNamibiaDay(Date.parse("2026-12-16T10:00:00.000Z")),
    Date.parse("2026-12-16T22:00:00.000Z"),
  );
});

test("a vibe lasts 24 hours and ignores unknown values", () => {
  const now = Date.parse("2026-12-16T12:00:00.000Z");
  assert.equal(activeVibe({ vibe: "coffee", vibeSetAt: now - 60_000 }, now), "coffee");
  assert.equal(activeVibe({ vibe: "coffee", vibeSetAt: now - 25 * 3600_000 }, now), null);
  assert.equal(activeVibe({ vibe: "made_up", vibeSetAt: now }, now), null);
  assert.equal(activeVibe({}, now), null);
});

test("everyone gets the same question on a day and it changes the next day", () => {
  assert.equal(questionForDay("2026-12-16"), questionForDay("2026-12-16"));
  assert.notEqual(questionForDay("2026-12-16"), questionForDay("2026-12-17"));
  assert.ok(DAILY_QUESTIONS.includes(questionForDay("2025-03-01")));
});

test("circles are a fixed list", () => {
  assert.equal(isCircle("football"), true);
  assert.equal(isCircle("anything"), false);
});

test("pick reasons explain the fit in plain words", () => {
  const viewer = {
    ...base,
    id: "me",
    town: "Rundu",
    hobbies: ["Football", "Music"],
    languages: ["English", "Rukavango"],
    vibe: "coffee",
    circles: ["football"],
  };
  const person = {
    ...base,
    id: "p1",
    town: "rundu",
    hobbies: ["football"],
    languages: ["Rukavango", "English"],
    vibe: "coffee",
    circles: ["football", "music"],
  };
  const { reasons, score } = scorePick(viewer, person);
  assert.ok(score > 10);
  assert.equal(reasons[0], "Both in Football");
  assert.ok(reasons.includes("Both speak Rukavango"));
  assert.ok(reasons.includes("Also in rundu"));
  assert.ok(!reasons.some((reason) => reason.includes("English")));
  // Football is already named by the shared circle, so it is not repeated as a hobby.
  assert.ok(!reasons.some((reason) => reason.startsWith("Both into")));
});

test("picks need at least one reason, are limited to three, and change by day", () => {
  const viewer = { ...base, id: "me", town: "Windhoek", hobbies: ["Gym"] };
  const people = Array.from({ length: 12 }, (_, i) => ({
    ...base,
    id: `p${i}`,
    town: "Windhoek",
    hobbies: i % 2 ? ["Gym"] : [],
  }));
  people.push({ ...base, id: "stranger", town: "Oshakati" });
  const today = choosePicks(viewer, people, "2026-12-16");
  assert.equal(today.length, 3);
  assert.ok(today.every((pick) => pick.person.id !== "stranger"));
  const days = new Set(
    ["2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19"].map((day) =>
      choosePicks(viewer, people, day)
        .map((pick) => pick.person.id)
        .join(),
    ),
  );
  assert.ok(days.size > 1);
});

test("daily jitter is stable and between 0 and 1", () => {
  assert.equal(dailyJitter("a"), dailyJitter("a"));
  for (const seed of ["a", "b", "2026-12-16:me:p1"]) {
    const value = dailyJitter(seed);
    assert.ok(value >= 0 && value <= 1);
  }
});

test("student and interest suggestions use the member’s profile", () => {
  const result = suggestedCircles({ occupation: "Student", hobbies: ["Gaming", "Art", "Fashion"] });
  assert.deepEqual(
    result.map((item) => item.id),
    ["students", "gaming", "creatives"],
  );
  assert.deepEqual(suggestedCircles({ hobbies: [] }), []);
});

test("a blank search never fetches a directory", () => {
  assert.equal(hasPeopleFilters({ query: "   ", minAge: 18, maxAge: 99 }), false);
  for (const filter of [
    { query: "Music" },
    { sharedInterestsOnly: true },
    { minAge: 35 },
    { maxAge: 24 },
    { chip: "tonight" },
    { town: "Rundu" },
    { language: "English" },
    { gender: "female" },
  ]) {
    assert.equal(hasPeopleFilters(filter), true);
  }
});
