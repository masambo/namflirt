export const POST_TTL_MS = 24 * 60 * 60 * 1000;
export const BOARD_PHOTO_MAX_BYTES = 640 * 1024;
export const NEW_ACCOUNT_MS = 3 * 24 * 60 * 60 * 1000;

export const POST_CHIPS = [
  { value: "tonight", label: "Tonight" },
  { value: "weekend", label: "This weekend" },
  { value: "serious", label: "Serious" },
  { value: "new_in_town", label: "New in town" },
  { value: "just_chat", label: "Just chat" },
] as const;

export type PostChip = (typeof POST_CHIPS)[number]["value"];

export const POST_AUDIENCES = [
  { value: "women", label: "Women" },
  { value: "men", label: "Men" },
  { value: "everyone", label: "Everyone" },
] as const;

export type PostAudience = (typeof POST_AUDIENCES)[number]["value"];

export const NAMIBIAN_TOWNS = [
  "Windhoek",
  "Walvis Bay",
  "Swakopmund",
  "Rundu",
  "Oshakati",
  "Ondangwa",
  "Katima Mulilo",
  "Otjiwarongo",
  "Keetmanshoop",
  "Gobabis",
  "Tsumeb",
  "Rehoboth",
  "Okahandja",
  "Grootfontein",
  "Lüderitz",
] as const;

export const BOARD_LIMITS = {
  free: { postsPerDay: 5, anonymousPostsPerDay: 2, newChatsPerDay: 5, anonymousMessagesPerDay: 3 },
  premium: {
    postsPerDay: 15,
    anonymousPostsPerDay: 8,
    newChatsPerDay: 30,
    anonymousMessagesPerDay: 15,
  },
  vip: {
    postsPerDay: null,
    anonymousPostsPerDay: null,
    newChatsPerDay: null,
    anonymousMessagesPerDay: null,
  },
} as const;

export type BoardPlan = keyof typeof BOARD_LIMITS;

export function boardLimits(plan: BoardPlan, createdAt: number, now = Date.now()) {
  const limits = BOARD_LIMITS[plan];
  const fresh = now - createdAt < NEW_ACCOUNT_MS;
  if (!fresh || plan !== "free") return limits;
  return {
    postsPerDay: 2,
    anonymousPostsPerDay: 1,
    newChatsPerDay: 2,
    anonymousMessagesPerDay: 1,
  };
}

export function withinLimit(used: number, limit: number | null) {
  return limit === null || used < limit;
}

export function chipLabel(chip: string) {
  if (chip === "general") return "Board post";
  return POST_CHIPS.find((item) => item.value === chip)?.label ?? chip;
}

export function audienceLabel(audience: string) {
  return POST_AUDIENCES.find((item) => item.value === audience)?.label ?? "Everyone";
}

export function canonicalTown(town: string) {
  const clean = town.trim().replace(/\s+/g, " ");
  const known = NAMIBIAN_TOWNS.find((item) => item.toLowerCase() === clean.toLowerCase());
  return known ?? clean.slice(0, 60);
}

export function anonymousLabel(town?: string | null) {
  const place = town?.trim() || "Namibia";
  return `Anonymous in ${place}`;
}

export function containsPhoneNumber(text: string) {
  const compact = text.replace(/[\s().-]/g, "");
  return /(?:\+|00)?\d{8,}/.test(compact);
}

export function ageFromDateOfBirth(dob?: string | null, now = Date.now()) {
  if (!dob) return null;
  const born = new Date(dob);
  if (Number.isNaN(born.getTime())) return null;
  return Math.floor((now - born.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
}

export function isLivePost(post: { expiresAt: number; removedAt?: number }, now = Date.now()) {
  return !post.removedAt && post.expiresAt > now;
}
