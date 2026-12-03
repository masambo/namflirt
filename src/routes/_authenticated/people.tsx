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
    <main className="page-enter app-page page-width max-w-xl pb-28">
      <header className="py-4 md:py-6">
        <div className="mb-4 lg:hidden">
          <Brand to="/board" />
        </div>
        <h1 className="text-4xl font-semibold tracking-[-.06em]">People</h1>
        <label className="relative mt-4 block">
          <span className="sr-only">Search people</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name or town"
            className="field-input h-12 w-full rounded-full pl-11"
          />
        </label>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
          <select
            value={gender}
            onChange={(event) => setGender(event.target.value)}
            className="field-input h-10 shrink-0 rounded-full px-3 text-xs"
            aria-label="Gender"
          >
            <option value="">Anyone</option>
            {GENDERS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
          <select
            value={age}
            onChange={(event) => setAge(event.target.value as (typeof ages)[number]["id"])}
            className="field-input h-10 shrink-0 rounded-full px-3 text-xs"
            aria-label="Age"
          >
            {ages.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
          <select
            value={town}
            onChange={(event) => setTown(event.target.value)}
            className="field-input h-10 shrink-0 rounded-full px-3 text-xs"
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
            className="field-input h-10 shrink-0 rounded-full px-3 text-xs"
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
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setChip("")}
            className={`tap rounded-full px-3 py-1.5 text-xs font-semibold ${chip === "" ? "bg-primary text-white" : "bg-white/8 text-white/60"}`}
          >
            Anyone
          </button>
          {POST_CHIPS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setChip(item.value)}
              className={`tap rounded-full px-3 py-1.5 text-xs font-semibold ${
                chip === item.value ? "bg-primary text-white" : "bg-white/8 text-white/60"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>
      <div className="stagger-in space-y-3">
        {!people
          ? Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-24 animate-pulse rounded-2xl bg-white/5" />
            ))
          : null}
        {people?.map((person) => {
          const ageYears = calcAge(person.dateOfBirth);
          return (
            <article
              key={person._id}
              className="flex items-center gap-3 rounded-[1.4rem] border border-white/10 bg-[#1a1a17] p-3"
            >
              <button
                type="button"
                onClick={() =>
                  void navigate({ to: "/profile/$id", params: { id: person._id } })
                }
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
              >
                <MemberAvatar
                  src={person.photo}
                  name={person.displayName}
                  className="h-14 w-14 rounded-full"
                />
                <span className="min-w-0">
                  <span className="flex min-w-0 items-center gap-1 font-semibold">
                    <span className="truncate">
                      {person.displayName}
                      {ageYears ? `, ${ageYears}` : ""}
                    </span>
                    {person.verified ? (
                      <BadgeCheck className="h-4 w-4 shrink-0 fill-primary text-black" />
                    ) : null}
                  </span>
                  <span className="mt-0.5 block truncate text-sm text-white/45">{person.town || "Namibia"}</span>
                  {person.livePost ? (
                    <span className="mt-1 block truncate text-xs text-white/35">
                      Posted in {person.livePost.town} · {person.livePost.chipLabel}
                    </span>
                  ) : null}
                </span>
              </button>
              <button
                type="button"
                aria-label={`Message ${person.displayName}`}
                onClick={() => {
                  setAnonymous(false);
                  setTarget(person);
                }}
                className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary/15 text-primary"
              >
                <MessageCircle className="h-4 w-4" />
              </button>
            </article>
          );
        })}
        {people && !people.length ? (
          <div className="rounded-[1.6rem] border border-white/10 px-6 py-12 text-center">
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
