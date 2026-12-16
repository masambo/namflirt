import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "convex/react";
import {
  BadgeCheck,
  CircleDot,
  MessageCircle,
  MessageCircleQuestion,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
} from "lucide-react";
import { CirclesMode } from "@/components/discover/CirclesMode";
import { PicksMode } from "@/components/discover/PicksMode";
import { QuestionMode } from "@/components/discover/QuestionMode";
import { VibesMode } from "@/components/discover/VibesMode";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FirstMessageDialog } from "@/components/FirstMessageDialog";
import { MemberAvatar } from "@/components/MemberPhoto";
import { api } from "@/lib/api";
import { actionError } from "@/lib/actionErrors";
import { isOnline, presenceLabel } from "@/lib/presence";
import { GENDERS, LANGUAGES, calcAge } from "@/lib/constants";
import { NAMIBIAN_TOWNS, POST_CHIPS, canonicalTown, type PostChip } from "../../../shared/board";
import { openersFor } from "../../../shared/connect";

const MODES = [
  { id: "picks", label: "For you", Icon: Sparkles },
  { id: "vibes", label: "Vibes", Icon: Sun },
  { id: "question", label: "Question", Icon: MessageCircleQuestion },
  { id: "circles", label: "Circles", Icon: CircleDot },
  { id: "search", label: "Search", Icon: Search },
] as const;

type Mode = (typeof MODES)[number]["id"];

interface DiscoverSearch {
  mode?: Mode;
  circle?: string;
}

export const Route = createFileRoute("/_authenticated/people")({
  component: People,
  validateSearch: (search: Record<string, unknown>): DiscoverSearch => ({
    mode: MODES.some((item) => item.id === search.mode) ? (search.mode as Mode) : undefined,
    circle: typeof search.circle === "string" ? search.circle.slice(0, 40) : undefined,
  }),
});

/** Discover: several ways to find people, each with its own reason to look. */
function People() {
  const { mode = "picks", circle } = Route.useSearch();
  const navigate = useNavigate({ from: "/people" });
  const go = (next: Mode) => void navigate({ search: { mode: next } });
  return (
    <main className="page-enter app-page page-width max-w-4xl">
      <h1 className="sr-only">Discover people</h1>
      <nav
        aria-label="Ways to discover"
        className="my-3 grid grid-cols-5 gap-1 rounded-2xl border border-white/8 bg-white/[.025] p-1 md:my-5"
      >
        {MODES.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            aria-current={mode === id ? "page" : undefined}
            onClick={() => go(id)}
            className={`tap flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[11px] font-semibold transition sm:flex-row sm:gap-1.5 sm:text-sm ${
              mode === id
                ? "bg-primary text-white shadow-[0_6px_18px_rgba(255,79,135,.25)]"
                : "text-white/60 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Icon className="size-[18px] shrink-0" strokeWidth={mode === id ? 2.4 : 1.9} />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </nav>
      {mode === "picks" && <PicksMode onExplore={go} />}
      {mode === "vibes" && <VibesMode />}
      {mode === "question" && <QuestionMode />}
      {mode === "circles" && <CirclesMode circle={circle} />}
      {mode === "search" && <SearchMode />}
    </main>
  );
}

interface Person {
  lastActive: number;
  _id: string;
  displayName: string;
  dateOfBirth?: string;
  town?: string;
  bio?: string;
  photo?: string;
  verified: boolean;
  interests?: { label: string; shared: boolean }[];
  livePost: {
    id: string;
    town: string;
    chip: string;
    chipLabel: string;
    body: string;
    expiresAt: number;
  } | null;
}

interface ActionResult {
  status: string;
  kind?: string;
  limit?: number | null;
  conversationId?: string;
}

const ages = [
  { id: "any", label: "Any age", min: 18, max: 99 },
  { id: "18-24", label: "18–24", min: 18, max: 24 },
  { id: "25-34", label: "25–34", min: 25, max: 34 },
  { id: "35+", label: "35+", min: 35, max: 99 },
] as const;

function SearchMode() {
  const navigate = useNavigate();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sharedOnly, setSharedOnly] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const [query, setQuery] = useState("");
  const [deferred, setDeferred] = useState("");
  const [gender, setGender] = useState("");
  const [age, setAge] = useState<(typeof ages)[number]["id"]>("any");
  const [town, setTown] = useState("");
  const [language, setLanguage] = useState("");
  const [chip, setChip] = useState<"" | PostChip>("");
  const [target, setTarget] = useState<Person | null>(null);
  const [anonymous, setAnonymous] = useState(false);
  const [sending, setSending] = useState(false);
  const filterCount = [gender, town, language, chip, age === "any" ? "" : age].filter(
    Boolean,
  ).length;
  const request = useMutation(api.conversations.request);
  const reply = useMutation(api.posts.reply);
  const range = ages.find((item) => item.id === age) ?? ages[0];
  const people = useQuery(api.people.search, {
    query: deferred || undefined,
    gender: gender || undefined,
    minAge: range.min,
    maxAge: range.max,
    language: language || undefined,
    chip: chip || undefined,
    town: town || undefined,
    sharedInterestsOnly: sharedOnly || undefined,
  }) as Person[] | undefined;

  useEffect(() => {
    const timer = window.setTimeout(() => setDeferred(query), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  async function send(text: string) {
    if (!target) return;
    setSending(true);
    try {
      const result = (
        target.livePost?.id
          ? await reply({ postId: target.livePost.id, body: text, anonymous })
          : await request({ profileId: target._id, body: text, anonymous })
      ) as ActionResult;
      const error = actionError(result);
      if (error) {
        toast.error(error.title, { description: error.description });
        return;
      }
      setTarget(null);
      if (result.conversationId) {
        await navigate({ to: "/messages/$id", params: { id: result.conversationId } });
      }
    } catch {
      toast.error("Message not sent", { description: "Please try again." });
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <header className="pb-4">
        <div className="flex items-center gap-2">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search people</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Name, town or interest"
              className="field-input h-12 w-full rounded-full pl-11"
            />
          </label>
          <button
            type="button"
            aria-expanded={filtersOpen}
            aria-controls="people-filters"
            onClick={() => setFiltersOpen(!filtersOpen)}
            className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full border border-white/15 px-4 text-sm font-semibold hover:bg-white/5"
          >
            <SlidersHorizontal className="size-4 text-primary" />
            Filters{" "}
            {filterCount > 0 && (
              <span className="rounded-full bg-primary/15 px-1.5 text-xs text-primary">
                {filterCount}
              </span>
            )}
          </button>
        </div>
        <div id="people-filters" hidden={!filtersOpen}>
          <div className="mt-3 grid grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-[#1a1a17] p-4 sm:grid-cols-3">
            <label className="filter-field">
              Gender
              <select value={gender} onChange={(event) => setGender(event.target.value)}>
                <option value="">Anyone</option>
                {GENDERS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="filter-field">
              Age
              <select value={age} onChange={(event) => setAge(event.target.value as typeof age)}>
                {ages.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="filter-field">
              Town
              <select value={town} onChange={(event) => setTown(event.target.value)}>
                <option value="">Any town</option>
                {NAMIBIAN_TOWNS.map((item) => (
                  <option key={item} value={canonicalTown(item)}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label className="filter-field">
              Language
              <select value={language} onChange={(event) => setLanguage(event.target.value)}>
                <option value="">Any language</option>
                {LANGUAGES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label className="filter-field">
              Posting
              <select value={chip} onChange={(event) => setChip(event.target.value as typeof chip)}>
                <option value="">Any post status</option>
                {POST_CHIPS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </header>
      <div
        role="group"
        aria-label="Browse people"
        className="mb-4 flex gap-1 border-b border-white/10"
      >
        {["Recently active", "Interests in common"].map((label, i) => (
          <button
            key={label}
            type="button"
            aria-pressed={sharedOnly === Boolean(i)}
            onClick={() => setSharedOnly(Boolean(i))}
            className="min-h-11 border-b-2 border-transparent px-3 text-sm font-semibold text-white/55 aria-pressed:border-primary aria-pressed:text-white"
          >
            {label}
          </button>
        ))}
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {!people
          ? Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-28 animate-pulse rounded-2xl bg-white/5" />
            ))
          : null}
        {people?.map((person) => {
          const ageYears = calcAge(person.dateOfBirth);
          const post = person.livePost && person.livePost.expiresAt > now ? person.livePost : null;
          return (
            <article
              key={person._id}
              className="flex min-w-0 flex-col gap-3 rounded-2xl border border-white/10 bg-[#1c1a19] p-4 sm:p-5"
            >
              <Link
                to="/profile/$id"
                params={{ id: person._id }}
                className="flex min-w-0 items-center gap-4 rounded-xl text-left"
              >
                <div className="relative shrink-0">
                  <MemberAvatar
                    src={person.photo}
                    name={person.displayName}
                    className="size-16 shrink-0 rounded-xl"
                  />
                  {isOnline(person.lastActive, now) && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-[#1a1a17] bg-emerald-400"
                    />
                  )}
                </div>
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-center gap-1 font-semibold">
                    <span className="truncate">
                      {person.displayName}
                      {ageYears ? `, ${ageYears}` : ""}
                    </span>
                    {person.verified ? (
                      <BadgeCheck className="h-4 w-4 shrink-0 fill-primary text-black" />
                    ) : null}
                  </span>
                  <span className="mt-0.5 block truncate text-sm text-white/65">
                    {person.town || "Namibia"}
                  </span>
                  <span
                    className={`block text-xs ${isOnline(person.lastActive, now) ? "text-emerald-300" : "text-white/55"}`}
                  >
                    {presenceLabel(person.lastActive, now)}
                  </span>
                </span>
              </Link>
              {post ? (
                <div className="rounded-xl bg-[#eee3d5] px-4 py-3 text-[#392d28]">
                  <p className="mb-1 text-xs font-semibold text-[#785343]">
                    {post.chipLabel} · {post.town}
                  </p>
                  <p className="line-clamp-4 whitespace-pre-line break-words font-serif text-xl leading-snug">
                    {post.body || "Shared a photo on the board."}
                  </p>
                </div>
              ) : (
                person.bio && (
                  <p className="line-clamp-3 break-words font-serif text-xl leading-snug text-[#ebe1d6]">
                    {person.bio}
                  </p>
                )
              )}
              {Boolean(person.interests?.length) && (
                <ul aria-label="Interests" className="flex flex-wrap gap-1.5">
                  {person.interests?.map(({ label, shared }) => (
                    <li
                      key={label}
                      className={`rounded-full px-2.5 py-1 text-xs ${shared ? "bg-primary/12 text-[#ffa4c0]" : "bg-white/6 text-white/75"}`}
                    >
                      {shared ? `Both into ${label}` : label}
                    </li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                onClick={() => {
                  setAnonymous(false);
                  setTarget({ ...person, livePost: post });
                }}
                aria-label={`Message ${person.displayName}`}
                title={`Message ${person.displayName}`}
                className="tap mt-auto inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/12 text-sm font-semibold hover:bg-white/6"
              >
                <MessageCircle className="size-4 text-primary" />{" "}
                {post ? "Reply to post" : "Say hello"}
              </button>
            </article>
          );
        })}
        {people && !people.length ? (
          <div className="rounded-[1.6rem] border border-white/10 px-6 py-12 text-center sm:col-span-2">
            <h2 className="text-xl font-semibold">
              {sharedOnly ? "No shared interests here yet." : "No one matches that search."}
            </h2>
            <p className="mt-2 text-sm text-white/40">
              {sharedOnly
                ? "Add interests to your profile or browse recently active people."
                : "Try another town, name or interest."}
            </p>
            {sharedOnly && (
              <Link to="/edit-profile" className="button-ghost mt-3">
                Edit interests
              </Link>
            )}
          </div>
        ) : null}
      </div>
      <FirstMessageDialog
        key={target?._id ?? "closed"}
        open={Boolean(target)}
        title={target ? `Message ${target.displayName}` : "Message"}
        description={
          target?.livePost?.body
            ? `Replying to “${target.livePost.body}”`
            : "A first message lands in their requests."
        }
        starters={
          target
            ? openersFor({
                chip: target.livePost?.chip,
                town: target.livePost?.town ?? target.town,
                sharedInterest: target.interests?.find((item) => item.shared)?.label,
                interest: target.interests?.[0]?.label,
              })
            : []
        }
        anonymous={anonymous}
        busy={sending}
        onAnonymousChange={setAnonymous}
        onOpenChange={(open) => {
          if (!open) setTarget(null);
        }}
        onSend={(text) => void send(text)}
      />
    </div>
  );
}
