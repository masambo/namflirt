// Small, local helpers that make the first move easier: openers for a first
// message, reply ideas for someone who just accepted a request, and post
// prompts for an empty composer.

const placeOf = (town?: string | null) => town?.trim() || "town";

const CHIP_OPENERS: Record<string, (town: string) => string[]> = {
  tonight: (town) => [
    "Still looking for plans tonight?",
    `Where in ${town} are you heading tonight?`,
    "I'm free tonight too. What did you have in mind?",
  ],
  weekend: (town) => [
    "What's the plan for the weekend?",
    `Up for something in ${town} this weekend?`,
    "Braai or a drive out of town this weekend?",
  ],
  serious: () => [
    "Your post stood out. What are you looking for in someone?",
    "What does a good first date look like to you?",
    "What's something people only learn about you later?",
  ],
  new_in_town: (town) => [
    `Welcome to ${town}! How are you finding it so far?`,
    `Want a local's tip on where to eat in ${town}?`,
    `What brought you to ${town}?`,
  ],
  just_chat: () => [
    "Hey, how's your day going?",
    "What's keeping you busy these days?",
    "Best thing that happened to you this week?",
  ],
  general: (town) => [
    "Saw your post. How's your day going?",
    `Hey! What's good in ${town} right now?`,
    "Your post made me smile. Tell me more?",
  ],
};

/** Up to three first-message ideas that fit the post tag and any shared interest. */
export function openersFor({
  chip,
  town,
  sharedInterest,
  interest,
}: {
  chip?: string | null;
  town?: string | null;
  sharedInterest?: string | null;
  interest?: string | null;
}) {
  const place = placeOf(town);
  const fromChip = chip ? CHIP_OPENERS[chip]?.(place) : undefined;
  const ideas: string[] = [];
  if (sharedInterest) {
    ideas.push(`You're into ${sharedInterest.toLowerCase()} too? Tell me everything.`);
  } else if (interest) {
    ideas.push(`What got you into ${interest.toLowerCase()}?`);
  }
  ideas.push(...(fromChip ?? CHIP_OPENERS.general(place)));
  return [...new Set(ideas)].slice(0, 3);
}

/** Ideas for the person answering a request, so an accepted chat doesn't stall. */
export function replyIdeasFor({ chip, town }: { chip?: string | null; town?: string | null }) {
  const place = placeOf(town);
  const byChip: Record<string, string> = {
    tonight: "Plans are still open. What were you thinking?",
    weekend: "This weekend works. What do you enjoy doing?",
    serious: "Thanks for writing. What are you looking for?",
    new_in_town: "Thanks! Any tips for someone new here?",
    just_chat: "Happy to chat. How's your day going?",
  };
  return [
    "Hey! Thanks for the message 😊",
    (chip && byChip[chip]) || `Where in ${place} are you?`,
    "Tell me a bit about yourself.",
  ];
}

const POST_PROMPTS = [
  (town: string) => `Who knows the best kapana spot in ${town}?`,
  () => "Anyone up for sundowners tonight?",
  () => "Looking for someone to join a braai this weekend.",
  (town: string) => `New in ${town}. Who wants to show me around?`,
  () => "Coffee and a walk this afternoon, anyone?",
  () => "Looking for something real. Tell me about your perfect Sunday.",
  () => "Need a gym partner who won't skip leg day.",
  () => "Road trip to the coast soon. Who's got the playlist?",
] as const;

export const POST_PROMPT_COUNT = POST_PROMPTS.length;

/** A post idea for the composer, wrapping around the list. */
export function postPrompt(index: number, town?: string | null) {
  const size = POST_PROMPTS.length;
  return POST_PROMPTS[((index % size) + size) % size](placeOf(town));
}

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfLocalDay(time: number) {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/** "Today", "Yesterday", a weekday within the week, then a short date. */
export function dayLabel(time: number, now = Date.now()) {
  const days = Math.round((startOfLocalDay(now) - startOfLocalDay(time)) / DAY_MS);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return new Intl.DateTimeFormat("en", { weekday: "long" }).format(time);
  const sameYear = new Date(time).getFullYear() === new Date(now).getFullYear();
  return new Intl.DateTimeFormat(
    "en-GB",
    sameYear
      ? { day: "numeric", month: "short" }
      : { day: "numeric", month: "short", year: "numeric" },
  ).format(time);
}

/** Inbox timestamp: a clock time today, otherwise the day. */
export function inboxTime(time: number, now = Date.now()) {
  const days = Math.round((startOfLocalDay(now) - startOfLocalDay(time)) / DAY_MS);
  if (days <= 0) {
    return new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(time);
  }
  if (days < 7 && days > 1) {
    return new Intl.DateTimeFormat("en", { weekday: "short" }).format(time);
  }
  return dayLabel(time, now);
}

/** Compact age for a board post: "now", "12m", "3h". */
export function postedAgo(createdAt: number, now = Date.now()) {
  const minutes = Math.floor((now - createdAt) / 60_000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h`;
}

/** Time left on a live post: "23h left", "40m left". */
export function timeLeft(expiresAt: number, now = Date.now()) {
  const minutes = Math.max(0, Math.floor((expiresAt - now) / 60_000));
  if (minutes < 60) return `${minutes}m left`;
  return `${Math.floor(minutes / 60)}h left`;
}

const VIBE_OPENERS: Record<string, (town: string) => string> = {
  coffee: (town) => `Coffee sounds good. Where's your favourite spot in ${town}?`,
  sundowners: (town) => `Sundowners tonight? Where's the best view in ${town}?`,
  out: () => "Where's the place to be tonight?",
  gym: () => "Need a gym buddy too. What are you training these days?",
  chat: () => "Hey! How's your day going?",
  serious: () => "Looking for something real too. What matters most to you?",
};

/** Openers for someone who shares your vibe today. */
export function vibeOpeners(vibe: string | null | undefined, town?: string | null) {
  const place = placeOf(town);
  const first = (vibe && VIBE_OPENERS[vibe]?.(place)) || "Hey! Same vibe today, it seems.";
  return [first, "Same vibe today! What are you up to?", "Hey! How's your day going?"].filter(
    (idea, index, list) => list.indexOf(idea) === index,
  );
}

function shorten(text: string, size = 60) {
  const clean = text.trim().replace(/\s+/g, " ");
  return clean.length > size ? `${clean.slice(0, size - 1).trimEnd()}…` : clean;
}

/** Openers for the author of a question-of-the-day answer. */
export function answerOpeners(answer: string) {
  const quote = shorten(answer);
  return [
    `Your answer made me smile: “${quote}”`,
    `Okay, I need the full story behind “${quote}”`,
    "Your answer was my favourite today. Tell me more?",
  ];
}

/** Openers for someone in the same circle. */
export function circleOpeners(circleLabel: string, sharedInterest?: string | null) {
  const ideas = [
    `Hey, fellow ${circleLabel} person! How did you get into it?`,
    `What's the best thing about being into ${circleLabel.toLowerCase()} here?`,
  ];
  if (sharedInterest)
    ideas.push(`We're both into ${sharedInterest.toLowerCase()} too. Tell me more?`);
  else ideas.push("Hey! Saw you in the circle. How's your week going?");
  return ideas;
}
