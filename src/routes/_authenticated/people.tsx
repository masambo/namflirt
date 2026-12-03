import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "convex/react";
import { BadgeCheck, MessageCircle, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Brand } from "@/components/Brand";
import { FirstMessageDialog } from "@/components/FirstMessageDialog";
import { MemberAvatar } from "@/components/MemberPhoto";
import { api } from "@/lib/api";
import { actionError } from "@/lib/actionErrors";
import { GENDERS, LANGUAGES, calcAge } from "@/lib/constants";
import {
  NAMIBIAN_TOWNS,
  POST_CHIPS,
  canonicalTown,
  type PostChip,
} from "../../../shared/board";

export const Route = createFileRoute("/_authenticated/people")({ component: People });

interface Person {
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
    <main className="page-enter app-page page-width max-w-5xl pb-28">
      <header className="py-4 md:py-6">
        <div className="mb-4 lg:hidden">
          <Brand to="/board" />
        </div>
        <p className="eyebrow">Namibia</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-[-.06em]">People</h1>
        <p className="mt-2 max-w-lg text-sm text-white/45">
          Search members who are visible. A first hello lands in their requests.
        </p>
        <label className="relative mt-5 block max-w-xl">
          <span className="sr-only">Search people</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name or town"
            className="field-input h-12 w-full rounded-full pl-11"
          />
        </label>
        <div className="mt-4 flex flex-wrap gap-2">
          <FilterChip active={gender === ""} onClick={() => setGender("")}>
            Anyone
          </FilterChip>
          {GENDERS.map((item) => (
            <FilterChip
              key={item.value}
              active={gender === item.value}
              onClick={() => setGender(item.value)}
            >
              {item.label}
            </FilterChip>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {ages.map((item) => (
            <FilterChip key={item.id} active={age === item.id} onClick={() => setAge(item.id)}>
              {item.label}
            </FilterChip>
          ))}
          <select
            value={town}
            onChange={(event) => setTown(event.target.value)}
            className="field-input !h-9 !min-h-0 !w-auto min-w-32 rounded-full px-3 text-xs font-semibold"
            aria-label="Town"
          >
            <option value="">Any town</option>
            {NAMIBIAN_TOWNS.map((item) => (
              <option key={item} value={canonicalTown(item)}>
                {item}
              </option>
            ))}
          </select>
          <select
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
            className="field-input !h-9 !min-h-0 !w-auto min-w-32 rounded-full px-3 text-xs font-semibold"
            aria-label="Language"
          >
            <option value="">Any language</option>
            {LANGUAGES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[11px] font-bold uppercase tracking-[.14em] text-white/30">
            Posting
          </span>
          <FilterChip active={chip === ""} onClick={() => setChip("")}>
            Anyone
          </FilterChip>
          {POST_CHIPS.map((item) => (
            <FilterChip
              key={item.value}
              active={chip === item.value}
              onClick={() => setChip(item.value)}
            >
              {item.label}
            </FilterChip>
          ))}
        </div>
      </header>
      <div className="stagger-in grid gap-3 sm:grid-cols-2">
        {!people
          ? Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-36 animate-pulse rounded-[1.4rem] bg-white/5" />
            ))
          : null}
        {people?.map((person) => {
          const ageYears = calcAge(person.dateOfBirth);
          return (
            <article
              key={person._id}
              className="flex min-w-0 flex-col rounded-[1.4rem] border border-white/10 bg-[#1a1a17] p-3"
            >
              <button
                type="button"
                onClick={() =>
                  void navigate({ to: "/profile/$id", params: { id: person._id } })
                }
                className="flex min-w-0 items-start gap-3 text-left"
              >
                <MemberAvatar
                  src={person.photo}
                  name={person.displayName}
                  className="h-16 w-16 shrink-0 rounded-2xl"
                />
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
                  <span className="mt-0.5 block truncate text-sm text-white/45">
                    {person.town || "Namibia"}
                  </span>
                  {person.bio ? (
                    <span className="mt-1 line-clamp-2 block text-sm leading-snug text-white/55">
                      {person.bio}
                    </span>
                  ) : null}
                </span>
              </button>
              <div className="mt-3 flex items-center justify-between gap-3">
                {person.livePost ? (
                  <span className="min-w-0 truncate rounded-full bg-primary/15 px-2.5 py-1 text-[11px] font-semibold text-primary">
                    {person.livePost.chipLabel} · {person.livePost.town}
                  </span>
                ) : (
                  <span className="text-xs text-white/30">No post today</span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setAnonymous(false);
                    setTarget(person);
                  }}
                  className="tap inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-primary px-3 text-xs font-semibold text-white"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> Message
                </button>
              </div>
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

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`tap rounded-full px-3 py-1.5 text-xs font-semibold ${
        active ? "bg-primary text-white" : "bg-white/8 text-white/60"
      }`}
    >
      {children}
    </button>
  );
}
