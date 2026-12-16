import assert from "node:assert/strict";
import test from "node:test";
import {
  POST_PROMPT_COUNT,
  dayLabel,
  inboxTime,
  openersFor,
  postPrompt,
  postedAgo,
  replyIdeasFor,
  timeLeft,
} from "../shared/connect.ts";

test("openers follow the post tag and name the town", () => {
  const ideas = openersFor({ chip: "new_in_town", town: "Rundu" });
  assert.equal(ideas.length, 3);
  assert.ok(ideas.some((idea) => idea.includes("Rundu")));
});

test("a shared interest leads the openers", () => {
  const ideas = openersFor({ chip: "tonight", town: "Oshakati", sharedInterest: "Football" });
  assert.equal(ideas.length, 3);
  assert.match(ideas[0], /football too/);
});

test("unknown or missing tags fall back to general openers", () => {
  assert.equal(openersFor({}).length, 3);
  assert.equal(openersFor({ chip: "made_up", town: " " }).length, 3);
  assert.ok(openersFor({ chip: "general" }).every((idea) => !idea.includes("undefined")));
});

test("reply ideas give the person who accepted a way to answer", () => {
  const ideas = replyIdeasFor({ chip: "tonight", town: "Windhoek" });
  assert.equal(ideas.length, 3);
  assert.match(ideas[1], /tonight|Plans/);
  assert.match(replyIdeasFor({ town: "Gobabis" })[1], /Gobabis/);
});

test("post prompts wrap around in both directions", () => {
  assert.equal(postPrompt(0, "Rundu"), postPrompt(POST_PROMPT_COUNT, "Rundu"));
  assert.equal(postPrompt(-1, "Rundu"), postPrompt(POST_PROMPT_COUNT - 1, "Rundu"));
  assert.match(postPrompt(0, "Rundu"), /Rundu/);
});

test("day labels and inbox times read naturally", () => {
  const now = new Date(2026, 11, 16, 15, 0).getTime();
  assert.equal(dayLabel(new Date(2026, 11, 16, 8, 0).getTime(), now), "Today");
  assert.equal(dayLabel(new Date(2026, 11, 15, 23, 0).getTime(), now), "Yesterday");
  assert.equal(dayLabel(new Date(2026, 11, 12, 9, 0).getTime(), now), "Saturday");
  assert.equal(dayLabel(new Date(2026, 10, 2, 9, 0).getTime(), now), "2 Nov");
  assert.equal(dayLabel(new Date(2025, 10, 2, 9, 0).getTime(), now), "2 Nov 2025");
  assert.equal(inboxTime(new Date(2026, 11, 15, 9, 0).getTime(), now), "Yesterday");
  assert.equal(inboxTime(new Date(2026, 11, 10, 9, 0).getTime(), now), "Thu");
  assert.match(inboxTime(new Date(2026, 11, 16, 9, 5).getTime(), now), /9:05/);
});

test("post ages and time left stay compact", () => {
  const now = Date.parse("2026-12-16T12:00:00.000Z");
  assert.equal(postedAgo(now - 20_000, now), "now");
  assert.equal(postedAgo(now - 12 * 60_000, now), "12m");
  assert.equal(postedAgo(now - 3 * 60 * 60_000, now), "3h");
  assert.equal(timeLeft(now + 23.5 * 60 * 60_000, now), "23h left");
  assert.equal(timeLeft(now + 40 * 60_000, now), "40m left");
  assert.equal(timeLeft(now - 1, now), "0m left");
});

test("context openers fit a vibe, an answer, and a circle", async () => {
  const { vibeOpeners, answerOpeners, circleOpeners } = await import("../shared/connect.ts");
  assert.match(vibeOpeners("coffee", "Rundu")[0], /Rundu/);
  assert.equal(vibeOpeners("unknown").length, 3);
  const long = "a".repeat(120);
  assert.ok(answerOpeners(long)[0].length < 100);
  assert.match(answerOpeners("Kapana at Single Quarters")[0], /Single Quarters/);
  assert.match(circleOpeners("Football", "Gym")[2], /gym/);
  assert.equal(circleOpeners("Faith").length, 3);
});
