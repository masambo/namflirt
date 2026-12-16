import { Link } from "@tanstack/react-router";
import { useQuery } from "convex/react";
import { BadgeCheck, Clock3, MapPin, MessageCircle, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { calcAge } from "@/lib/constants";
import { isOnline } from "@/lib/presence";
import { PhotoCover } from "@/components/MemberPhoto";
import { untilLabel, useNow } from "@/hooks/use-now";
import type { DiscoverPerson } from "@/lib/types";
import { useMessagePerson } from "./useMessagePerson";
import { openersFor } from "../../../shared/connect";
import { vibeInfo } from "../../../shared/discover";

interface Picks {
  endsAt: number;
  hasInterests: boolean;
  picks: DiscoverPerson[];
}

/** Three people a day, each with the reasons they were picked. Gone at midnight. */
export function PicksMode({ onExplore }: { onExplore: (mode: "circles" | "vibes") => void }) {
  const data = useQuery(api.discover.picks, {}) as Picks | null | undefined;
  const now = useNow();
  const message = useMessagePerson();

  function sayHello(person: DiscoverPerson) {
    message.open(
      person,
      openersFor({
        town: person.town,
        sharedInterest: person.interests?.find((item) => item.shared)?.label,
        interest: person.interests?.[0]?.label,
      }),
      person.reasons?.[0]
        ? `${person.reasons[0]}. A first message lands in their requests.`
        : undefined,
    );
  }

  return (
    <section aria-labelledby="picks-title">
      <div className="mb-5">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
          <Clock3 className="size-3.5" />
          {data ? `New picks in ${untilLabel(data.endsAt, now)}` : "Today's picks"}
        </p>
        <h2 id="picks-title" className="mt-1 text-[1.75rem] font-semibold tracking-[-.04em]">
          Three for today
        </h2>
        <p className="mt-1 text-sm text-white/60">
          Chosen for you, not shuffled from a pile. Say hello before midnight.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {data === undefined &&
          Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="aspect-[4/5] animate-pulse rounded-3xl bg-white/5" />
          ))}
        {data?.picks.map((person, index) => (
          <PickCard
            key={person._id}
            person={person}
            position={index + 1}
            total={data.picks.length}
            now={now}
            onMessage={sayHello}
          />
        ))}
      </div>

      {data && data.picks.length < 3 && (
        <div className="mt-4 rounded-3xl border border-white/10 bg-[#1a1a17] px-5 py-8 text-center">
          <Sparkles className="mx-auto size-6 text-primary" />
          <h3 className="mt-3 text-lg font-semibold">
            {data.picks.length ? "That's everyone for today." : "Your picks are on the way."}
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-white/60">
            Picks get better the more you share. Add interests, join a circle, or set today's vibe.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {!data.hasInterests && (
              <Link to="/edit-profile" className="button-ghost">
                Add interests
              </Link>
            )}
            <button type="button" onClick={() => onExplore("circles")} className="button-ghost">
              Join a circle
            </button>
            <button type="button" onClick={() => onExplore("vibes")} className="button-ghost">
              Set your vibe
            </button>
          </div>
        </div>
      )}
      {message.dialog}
    </section>
  );
}

function PickCard({
  person,
  position,
  total,
  now,
  onMessage,
}: {
  person: DiscoverPerson;
  position: number;
  total: number;
  now: number;
  onMessage: (person: DiscoverPerson) => void;
}) {
  const age = calcAge(person.dateOfBirth);
  const vibe = vibeInfo(person.vibe);
  const online = isOnline(person.lastActive, now);
  return (
    <article className="overflow-hidden rounded-3xl border border-white/10 bg-[#1c1a19]">
      <Link
        to="/profile/$id"
        params={{ id: person._id }}
        aria-label={`Open ${person.displayName}'s profile`}
        className="relative block aspect-[4/5] max-h-[26rem] w-full"
      >
        <PhotoCover src={person.photo} name={person.displayName} loading="lazy" />
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.35)_0%,transparent_22%,transparent_50%,rgba(10,10,9,.92)_100%)]"
        />
        <span className="absolute left-3 top-3 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
          {position} of {total}
        </span>
        {vibe && (
          <span className="absolute right-3 top-3 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
            {vibe.emoji} {vibe.label}
          </span>
        )}
        <span className="absolute inset-x-4 bottom-4">
          <span className="flex items-center gap-1.5 text-[1.6rem] font-semibold leading-tight tracking-[-.03em] text-white">
            <span className="truncate">
              {person.displayName}
              {age ? `, ${age}` : ""}
            </span>
            {person.verified && <BadgeCheck className="size-5 shrink-0 fill-primary text-black" />}
          </span>
          <span className="mt-1 flex items-center gap-1.5 text-sm text-white/80">
            <MapPin className="size-3.5" /> {person.town || "Namibia"}
            {online && (
              <span className="ml-1 inline-flex items-center gap-1 text-emerald-300">
                <span className="size-1.5 rounded-full bg-emerald-400" /> Online
              </span>
            )}
          </span>
        </span>
      </Link>
      <div className="p-4">
        {person.reasons?.length ? (
          <>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/45">
              Why you two
            </p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {person.reasons.map((reason) => (
                <li
                  key={reason}
                  className="rounded-full bg-primary/12 px-3 py-1 text-[13px] text-[#ffb3cb]"
                >
                  {reason}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {person.bio && (
          <p className="mt-3 line-clamp-2 font-serif text-[17px] leading-snug text-[#ebe1d6] [overflow-wrap:anywhere]">
            {person.bio}
          </p>
        )}
        <button
          type="button"
          onClick={() => onMessage(person)}
          className="tap mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-white shadow-[0_10px_28px_rgba(255,79,135,.22)]"
        >
          <MessageCircle className="size-4" /> Say hello to {person.displayName}
        </button>
      </div>
    </article>
  );
}
