// Ways to find people that are not a mixed list: a daily vibe, interest circles,
// a town question of the day, and three daily picks. Shared by Convex and the app.

/** Namibia keeps UTC+2 all year. Days roll over at local midnight. */
const NAMIBIA_OFFSET_MS = 2 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function namibiaDay(now = Date.now()) {
  return new Date(now + NAMIBIA_OFFSET_MS).toISOString().slice(0, 10);
}

/** The moment the current Namibian day ends, as a timestamp. */
export function endOfNamibiaDay(now = Date.now()) {
  const local = now + NAMIBIA_OFFSET_MS;
  return local - (local % DAY_MS) + DAY_MS - NAMIBIA_OFFSET_MS;
}

// ---------- Today's vibe ----------

export const VIBES = [
  { value: "coffee", emoji: "☕", label: "Up for coffee" },
  { value: "sundowners", emoji: "🌅", label: "Sundowners tonight" },
  { value: "out", emoji: "💃", label: "Going out" },
  { value: "gym", emoji: "🏋️", label: "Gym buddy" },
  { value: "chat", emoji: "💬", label: "Just chatting" },
  { value: "serious", emoji: "💍", label: "Looking for serious" },
] as const;

export type Vibe = (typeof VIBES)[number]["value"];
export const VIBE_TTL_MS = DAY_MS;

export function isVibe(value: string): value is Vibe {
  return VIBES.some((item) => item.value === value);
}

export function vibeInfo(value?: string | null) {
  return VIBES.find((item) => item.value === value) ?? null;
}

/** A vibe lasts 24 hours from when it was set. */
export function activeVibe(
  profile: { vibe?: string | null; vibeSetAt?: number | null },
  now = Date.now(),
): Vibe | null {
  if (!profile.vibe || !profile.vibeSetAt || !isVibe(profile.vibe)) return null;
  return now - profile.vibeSetAt < VIBE_TTL_MS ? profile.vibe : null;
}

// ---------- Circles ----------

export const CIRCLES = [
  { id: "football", emoji: "⚽", label: "Football", blurb: "Match days, five-a-side and banter." },
  { id: "faith", emoji: "🙏", label: "Faith", blurb: "Church, prayer and values that matter." },
  { id: "gym", emoji: "🏋️", label: "Gym & Fitness", blurb: "Training partners and Saturday runs." },
  {
    id: "music",
    emoji: "🎶",
    label: "Music & Dance",
    blurb: "Gigs, playlists and the dance floor.",
  },
  {
    id: "outdoors",
    emoji: "🔥",
    label: "Braai & Outdoors",
    blurb: "Braais, camping and road trips.",
  },
  { id: "foodies", emoji: "🍲", label: "Foodies", blurb: "Kapana, kitchens and new spots." },
  { id: "students", emoji: "🎓", label: "Students", blurb: "UNAM, NUST, IUM and study breaks." },
  { id: "business", emoji: "💼", label: "Hustlers", blurb: "Side hustles, careers and big plans." },
  {
    id: "new_in_town",
    emoji: "🧭",
    label: "New in Town",
    blurb: "Just moved? Meet people who get it.",
  },
  {
    id: "parents",
    emoji: "👨‍👧",
    label: "Single Parents",
    blurb: "Dating that fits around the kids.",
  },
  {
    id: "books",
    emoji: "📚",
    label: "Book Club",
    blurb: "Reading lists, recommendations and coffee dates.",
  },
  {
    id: "gaming",
    emoji: "🎮",
    label: "Gaming",
    blurb: "Co-op partners, tournaments and game nights.",
  },
  {
    id: "creatives",
    emoji: "🎨",
    label: "Creatives",
    blurb: "Art, photography, fashion and design.",
  },
] as const;

const interestsByCircle: Partial<Record<CircleId, string[]>> = {
  students: ["Student"],
  football: ["Football"],
  faith: ["Church"],
  gym: ["Gym"],
  outdoors: ["Hiking", "Traveling"],
  music: ["Music", "Dancing"],
  foodies: ["Cooking"],
  business: ["Business", "Business owner", "Self-employed"],
  books: ["Reading"],
  gaming: ["Gaming"],
  creatives: ["Art", "Fashion"],
};

export function suggestedCircles(profile: { hobbies: string[]; occupation?: string }) {
  const interests = new Set([...profile.hobbies, profile.occupation]);
  return CIRCLES.filter(({ id }) =>
    interestsByCircle[id]?.some((item) => interests.has(item)),
  ).sort((a, b) => Number(b.id === "students") - Number(a.id === "students"));
}

export function hasPeopleFilters(args: {
  query?: string;
  gender?: string;
  town?: string;
  minAge?: number;
  maxAge?: number;
  language?: string;
  chip?: string;
  sharedInterestsOnly?: boolean;
}) {
  return Boolean(
    args.query?.trim() ||
    args.gender ||
    args.town?.trim() ||
    args.language ||
    args.chip ||
    args.sharedInterestsOnly ||
    (args.minAge ?? 18) > 18 ||
    (args.maxAge ?? 99) < 99,
  );
}

export type CircleId = (typeof CIRCLES)[number]["id"];
export const MAX_CIRCLES = 5;

export function isCircle(value: string): value is CircleId {
  return CIRCLES.some((item) => item.id === value);
}

export function circleInfo(id?: string | null) {
  return CIRCLES.find((item) => item.id === id) ?? null;
}

// ---------- Question of the day ----------

export const DAILY_QUESTIONS = [
  "Where's the best kapana in your town, and why?",
  "Describe your perfect Sunday in one sentence.",
  "What song always gets you on the dance floor?",
  "What's a small thing that instantly makes you like someone?",
  "Beach in Swakop or sunset in Sossusvlei?",
  "What would your friends say is your best quality?",
  "What's the best date you've ever been on, or the one you dream of?",
  "What's your go-to braai order?",
  "What's something you're proud of this year?",
  "If you had a free day tomorrow, what would you do?",
  "What's the most Namibian thing about you?",
  "Early bird or night owl? Defend your answer.",
  "What's a dealbreaker that people might find funny?",
  "Which road trip in Namibia should everyone take once?",
  "What's your love language, honestly?",
] as const;

const DAY_ZERO = Date.UTC(2026, 0, 1);

/** The same question for everyone in Namibia on a given day. */
export function questionForDay(day: string) {
  const index = Math.floor((Date.parse(`${day}T00:00:00Z`) - DAY_ZERO) / DAY_MS);
  const size = DAILY_QUESTIONS.length;
  return DAILY_QUESTIONS[((index % size) + size) % size];
}

export const ANSWER_MAX_LENGTH = 200;

// ---------- Three for today ----------

export const DAILY_PICKS = 3;

export interface PickPerson {
  id: string;
  town?: string | null;
  region?: string | null;
  hobbies: string[];
  languages: string[];
  relationshipGoal?: string | null;
  vibe?: string | null;
  circles?: string[];
  lastActive: number;
  verified: boolean;
}

const lower = (items: string[]) => new Set(items.map((item) => item.toLowerCase()));

function overlap(mine: string[], theirs: string[]) {
  const set = lower(mine);
  return theirs.filter((item) => set.has(item.toLowerCase()));
}

/** A stable 0–1 number for a string, so picks change daily but not on every refresh. */
export function dailyJitter(seed: string) {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967295;
}

const GOAL_LABELS: Record<string, string> = {
  serious: "a serious relationship",
  marriage: "marriage",
  friendship: "friendship first",
  casual: "something casual",
  open: "being open to anything",
};

/** How well two people fit, and the reasons in plain words, best reason first. */
export function scorePick(viewer: PickPerson, person: PickPerson, now = Date.now()) {
  const reasons: { weight: number; text: string }[] = [];
  const add = (weight: number, text: string) => reasons.push({ weight, text });

  const sharedCircles = overlap(viewer.circles ?? [], person.circles ?? []);
  if (sharedCircles.length) {
    const names = sharedCircles.map((id) => circleInfo(id)?.label ?? id);
    add(3 + sharedCircles.length, `Both in ${names.slice(0, 2).join(" & ")}`);
  }
  // A hobby already named by a shared circle ("Football") would only repeat it.
  const circleWords = sharedCircles
    .map((id) => circleInfo(id)?.label.toLowerCase() ?? id)
    .join(" ");
  const hobbies = overlap(viewer.hobbies, person.hobbies).filter(
    (hobby) => !circleWords.includes(hobby.toLowerCase()),
  );
  if (hobbies.length) {
    add(
      2 * Math.min(hobbies.length, 3),
      `Both into ${hobbies.slice(0, 2).join(" & ").toLowerCase()}`,
    );
  }
  const languages = overlap(viewer.languages, person.languages).filter(
    (language) => language !== "English" && language !== "Other",
  );
  if (languages.length) add(2, `Both speak ${languages[0]}`);
  if (viewer.vibe && viewer.vibe === person.vibe) {
    add(3, `Same vibe today: ${vibeInfo(person.vibe)?.label.toLowerCase()}`);
  }
  if (viewer.relationshipGoal && viewer.relationshipGoal === person.relationshipGoal) {
    add(2, `Both looking for ${GOAL_LABELS[person.relationshipGoal] ?? person.relationshipGoal}`);
  }
  const sameTown =
    viewer.town &&
    person.town &&
    viewer.town.trim().toLowerCase() === person.town.trim().toLowerCase();
  if (sameTown) add(3, `Also in ${person.town}`);
  else if (viewer.region && viewer.region === person.region) add(1, `Also in ${person.region}`);

  let score = reasons.reduce((total, reason) => total + reason.weight, 0);
  if (now - person.lastActive < 3 * DAY_MS) score += 1;
  if (person.verified) score += 1;
  return {
    score,
    reasons: reasons.sort((a, b) => b.weight - a.weight).map((reason) => reason.text),
  };
}

/** Pick today's people: best fit, shuffled a little by day so the list changes. */
export function choosePicks(
  viewer: PickPerson,
  people: PickPerson[],
  day: string,
  count = DAILY_PICKS,
  now = Date.now(),
) {
  return people
    .map((person) => {
      const fit = scorePick(viewer, person, now);
      return {
        person,
        ...fit,
        rank: fit.score + 3 * dailyJitter(`${day}:${viewer.id}:${person.id}`),
      };
    })
    .filter((entry) => entry.reasons.length > 0)
    .sort((a, b) => b.rank - a.rank)
    .slice(0, count);
}
