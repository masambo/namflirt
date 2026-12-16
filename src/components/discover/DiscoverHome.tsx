import { Link } from "@tanstack/react-router";
import { useQuery } from "convex/react";
import { ArrowRight, ArrowUpRight, AudioLines, Quote, Search, UsersRound } from "lucide-react";
import { api } from "@/lib/api";
import type { Profile } from "@/lib/types";
import { useNow } from "@/hooks/use-now";
import {
  CIRCLES,
  activeVibe,
  namibiaDay,
  questionForDay,
  suggestedCircles,
  vibeInfo,
} from "../../../shared/discover";

export function DiscoverHome() {
  const viewer = useQuery(api.profiles.viewer, {}) as Profile | null | undefined;
  const now = useNow();
  const vibe = viewer && vibeInfo(activeVibe(viewer, now));
  const suggested = viewer ? suggestedCircles(viewer) : [];
  const groups = [
    ...new Set([
      ...suggested,
      ...CIRCLES.filter((c) => ["students", "music", "outdoors"].includes(c.id)),
    ]),
  ].slice(0, 3);

  return (
    <>
      <header className="flex items-center justify-between gap-3 py-5 md:py-7">
        <h1 className="text-[2rem] font-extrabold tracking-[-.055em] md:text-4xl">Discover</h1>
        <Link
          to="/people"
          search={{ mode: "search" }}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 px-4 text-sm font-semibold hover:bg-white/5"
        >
          <Search className="size-4" /> Search
        </Link>
      </header>
      <nav aria-label="Ways to discover" className="grid grid-cols-2 gap-3 sm:gap-4">
        <Link
          to="/people"
          search={{ mode: "picks" }}
          className="discovery-match tap relative isolate col-span-2 overflow-hidden rounded-3xl p-5 sm:p-8"
        >
          <Sunset />
          <span className="block text-[clamp(1.55rem,4vw,2.3rem)] font-extrabold tracking-[-.05em]">
            Find my match
          </span>
          <span className="mt-1 block max-w-[65%] text-[13px] leading-relaxed text-white/85 sm:text-base">
            Up to three daily picks and what you have in common.
          </span>
          <span className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-full bg-[#fff1eb] px-4 text-sm font-bold text-[#50132c]">
            See my picks <ArrowRight className="size-4" />
          </span>
        </Link>
        <Link
          to="/people"
          search={{ mode: "vibes" }}
          className="tap rounded-3xl border border-[#b69bf4]/20 bg-[linear-gradient(140deg,#382c4a,#221e2c)] p-4 sm:p-6"
        >
          <span className="flex items-center justify-between text-[#d4bcff]">
            <AudioLines className="size-7" />
            <ArrowUpRight className="size-5" />
          </span>
          <span className="mt-5 block text-lg font-bold leading-tight tracking-tight sm:text-2xl">
            Today's vibes
          </span>
          <span className="mt-2 block text-[13px] leading-relaxed text-[#ddd3ed] sm:text-base">
            {vibe
              ? `${vibe.emoji} ${vibe.label} · See who feels the same.`
              : "Coffee, a workout or a chat? Find someone in the mood."}
          </span>
        </Link>
        <Link
          to="/people"
          search={{ mode: "question" }}
          className="tap rounded-3xl bg-[#f2e6d4] p-4 text-[#382724] sm:p-6"
        >
          <span className="flex items-center justify-between text-[#98425b]">
            <Quote className="size-7 fill-current" />
            <ArrowUpRight className="size-5" />
          </span>
          <span className="mt-5 block text-lg font-bold leading-tight tracking-tight sm:text-2xl">
            Question of the day
          </span>
          <span className="mt-2 block font-serif text-base italic leading-snug sm:text-xl">
            {questionForDay(namibiaDay(now))}
          </span>
        </Link>
        <section
          className="col-span-2 rounded-3xl border border-white/10 bg-card p-4 sm:p-6"
          aria-labelledby="groups-heading"
        >
          <Link
            to="/people"
            search={{ mode: "circles" }}
            className="flex min-h-11 items-center gap-3"
          >
            <UsersRound className="size-6 text-[#ff96b5]" />
            <h2 id="groups-heading" className="flex-1 text-lg font-bold tracking-tight sm:text-2xl">
              Interest groups
            </h2>
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-[#ff96b5]">
              See all <ArrowRight className="size-4" />
            </span>
          </Link>
          <p className="mt-1 text-sm leading-relaxed text-white/65">
            {suggested.length
              ? "Explore circles related to your interests."
              : "Join a circle and start a conversation."}
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {groups.map((group) => (
              <Link
                key={group.id}
                to="/people"
                search={{ mode: "circles", circle: group.id }}
                className="tap flex min-w-0 flex-col items-center justify-center gap-2 rounded-2xl bg-white/[.05] px-1 py-3 text-center text-xs font-semibold hover:bg-white/10 sm:flex-row sm:text-sm"
              >
                <span aria-hidden="true" className="text-2xl">
                  {group.emoji}
                </span>
                {group.label}
              </Link>
            ))}
          </div>
        </section>
      </nav>
    </>
  );
}

function Sunset() {
  return (
    <svg
      viewBox="0 0 320 200"
      aria-hidden="true"
      className="discovery-sunset pointer-events-none absolute right-0 bottom-0 -z-10 h-full max-w-[76%]"
      preserveAspectRatio="xMaxYMax slice"
    >
      <defs>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#ffebbc" />
          <stop offset="1" stopColor="#ff8c61" />
        </linearGradient>
      </defs>
      <circle cx="239" cy="113" r="72" fill="#ffb076" opacity=".16" />
      <circle cx="239" cy="113" r="56" fill="url(#sun)" />
      <path fill="#e86561" d="M55 200Q170 117 208 122T320 98V200Z" />
      <path fill="#a63256" d="M34 200Q128 116 179 140T320 122V200Z" />
      <path fill="#732045" d="M0 200C131 184 166 121 320 169V200Z" />
      <path fill="#441630" d="M58 200C183 190 207 180 320 139V200Z" />
      <g fill="#fff3d8">
        <path d="m176 38 2 8 8 2-8 2-2 8-2-8-8-2 8-2zM292 18l1.5 6 6 1.5-6 1.5-1.5 6-1.5-6-6-1.5 6-1.5z" />
        <circle cx="213" cy="24" r="1.8" />
        <circle cx="151" cy="72" r="1.5" />
        <circle cx="261" cy="42" r="1.5" />
      </g>
      <path d="M239 108C215 91 236 81 239 92C243 81 263 91 239 108" fill="#ab3053" />
    </svg>
  );
}
