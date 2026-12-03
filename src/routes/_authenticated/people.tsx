import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "convex/react";
import { BadgeCheck, MessageCircle, Search, SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FirstMessageDialog } from "@/components/FirstMessageDialog";
import { MemberAvatar } from "@/components/MemberPhoto";
import { api } from "@/lib/api";
import { actionError } from "@/lib/actionErrors";
import { isOnline, presenceLabel } from "@/lib/presence";
import { GENDERS, LANGUAGES, calcAge } from "@/lib/constants";
import { NAMIBIAN_TOWNS, POST_CHIPS, canonicalTown, type PostChip } from "../../../shared/board";

export const Route = createFileRoute("/_authenticated/people")({ component: People });

interface Person {
  lastActive: number;
  _id: string;
  displayName: string;
  dateOfBirth?: string;
  town?: string;
  bio?: string;
  photo?: string;
  verified: boolean;
  livePost: { town: string; chipLabel: string } | null;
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

function People() {
  const navigate = useNavigate();
  const [filtersOpen, setFiltersOpen] = useState(false);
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
  const range = ages.find((item) => item.id === age) ?? ages[0];
  const people = useQuery(api.people.search, {
    query: deferred || undefined,
    gender: gender || undefined,
    minAge: range.min,
    maxAge: range.max,
    language: language || undefined,
    chip: chip || undefined,
    town: town || undefined,
  }) as Person[] | undefined;

  useEffect(() => {
    const timer = window.setTimeout(() => setDeferred(query), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  async function send(text: string) {
    if (!target) return;
    setSending(true);
    try {
      const result = (await request({
        profileId: target._id,
        body: text,
        anonymous,
      })) as ActionResult;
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
    <main className="page-enter app-page page-width max-w-4xl">
      <header className="py-4 md:py-6">
        <h1 className="sr-only">People</h1>
        <div className="flex items-center gap-2">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search people</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name or town"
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
      <h2 className="mb-3 text-sm font-semibold text-white/70">Recently active</h2>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {!people
          ? Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-28 animate-pulse rounded-2xl bg-white/5" />
            ))
          : null}
        {people?.map((person) => {
          const ageYears = calcAge(person.dateOfBirth);
          return (
            <article
              key={person._id}
              className="flex min-w-0 items-center gap-3 rounded-2xl border border-white/10 bg-[#1a1a17] p-4"
            >
              <Link
                to="/profile/$id"
                params={{ id: person._id }}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
              >
                <div className="relative shrink-0">
                  <MemberAvatar
                    src={person.photo}
                    name={person.displayName}
                    className="size-12 shrink-0 rounded-full"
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
                  {person.bio ? (
                    <span className="mt-1 line-clamp-2 text-sm leading-snug text-white/60">
                      {person.bio}
                    </span>
                  ) : null}
                  {person.livePost ? (
                    <span className="mt-1 block truncate text-xs font-medium text-primary">
                      {person.livePost.chipLabel} · {person.livePost.town}
                    </span>
                  ) : null}
                </span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setAnonymous(false);
                  setTarget(person);
                }}
                aria-label={`Message ${person.displayName}`}
                title={`Message ${person.displayName}`}
                className="tap ml-auto grid size-11 shrink-0 place-items-center rounded-full bg-primary/12 text-primary hover:bg-primary/20"
              >
                <MessageCircle className="size-5" />
              </button>
            </article>
          );
        })}
        {people && !people.length ? (
          <div className="rounded-[1.6rem] border border-white/10 px-6 py-12 text-center sm:col-span-2">
            <h2 className="text-xl font-semibold">No one matches that search.</h2>
            <p className="mt-2 text-sm text-white/40">
              Hidden profiles stay off this list. Try another town or clear a filter.
            </p>
          </div>
        ) : null}
      </div>
      <FirstMessageDialog
        open={Boolean(target)}
        title={target ? `Message ${target.displayName}` : "Message"}
        description="A first message lands in their requests."
        anonymous={anonymous}
        busy={sending}
        onAnonymousChange={setAnonymous}
        onOpenChange={(open) => {
          if (!open) setTarget(null);
        }}
        onSend={(text) => void send(text)}
      />
    </main>
  );
}
