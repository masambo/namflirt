import { Link } from "@tanstack/react-router";
import { BadgeCheck, MessageCircle } from "lucide-react";
import type { ReactNode } from "react";
import { MemberAvatar } from "@/components/MemberPhoto";
import { calcAge } from "@/lib/constants";
import { isOnline, presenceLabel } from "@/lib/presence";
import type { DiscoverPerson } from "@/lib/types";
import { vibeInfo } from "../../../shared/discover";

/**
 * A person in a Discover mode. "card" shows why they were shown; "row" is a quick,
 * compact line for longer lists such as circle members and shared vibes.
 */
export function PersonCard({
  person,
  now,
  onMessage,
  messageLabel = "Say hello",
  variant = "card",
  hideVibe = false,
  children,
}: {
  person: DiscoverPerson;
  now: number;
  onMessage: (person: DiscoverPerson) => void;
  messageLabel?: string;
  variant?: "card" | "row";
  hideVibe?: boolean;
  children?: ReactNode;
}) {
  const age = calcAge(person.dateOfBirth);
  const vibe = hideVibe ? null : vibeInfo(person.vibe);
  const online = isOnline(person.lastActive, now);
  const shared = person.interests?.filter((item) => item.shared) ?? [];

  const identity = (
    <Link
      to="/profile/$id"
      params={{ id: person._id }}
      className="flex min-w-0 flex-1 items-center gap-3 rounded-xl"
    >
      <div className="relative shrink-0">
        <MemberAvatar
          src={person.photo}
          name={person.displayName}
          className={`${variant === "row" ? "size-12" : "size-14"} shrink-0 rounded-2xl`}
        />
        {online && (
          <span
            aria-hidden="true"
            className="absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-2 border-[#1c1a19] bg-emerald-400"
          />
        )}
      </div>
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-1 font-semibold">
          <span className="truncate">
            {person.displayName}
            {age ? `, ${age}` : ""}
          </span>
          {person.verified && <BadgeCheck className="size-4 shrink-0 fill-primary text-black" />}
        </span>
        <span className="block truncate text-[13px] text-white/55">
          {person.town || "Namibia"}
          {" · "}
          <span className={online ? "text-emerald-300" : ""}>
            {presenceLabel(person.lastActive, now)}
          </span>
        </span>
      </span>
    </Link>
  );

  if (variant === "row") {
    return (
      <article className="rounded-2xl border border-white/8 bg-[#1c1a19] p-3">
        <div className="flex items-center gap-2">
          {identity}
          <button
            type="button"
            onClick={() => onMessage(person)}
            aria-label={`${messageLabel}: ${person.displayName}`}
            title={messageLabel}
            className="tap grid size-11 shrink-0 place-items-center rounded-full bg-primary/15 text-primary hover:bg-primary hover:text-white"
          >
            <MessageCircle className="size-[18px]" />
          </button>
        </div>
        {(vibe || shared.length > 0) && (
          <p className="mt-2 flex flex-wrap gap-1.5 pl-[3.75rem]">
            {vibe && (
              <span className="rounded-full bg-white/[.06] px-2.5 py-0.5 text-xs text-white/75">
                {vibe.emoji} {vibe.label}
              </span>
            )}
            {shared.slice(0, 2).map((item) => (
              <span
                key={item.label}
                className="rounded-full bg-primary/12 px-2.5 py-0.5 text-xs text-[#ffa4c0]"
              >
                Both into {item.label.toLowerCase()}
              </span>
            ))}
          </p>
        )}
        {children}
      </article>
    );
  }

  return (
    <article className="flex min-w-0 flex-col gap-3 rounded-2xl border border-white/10 bg-[#1c1a19] p-4">
      {identity}
      {vibe && (
        <p className="w-fit rounded-full bg-white/[.06] px-3 py-1 text-xs font-semibold text-white/80">
          {vibe.emoji} {vibe.label}
        </p>
      )}
      {person.reasons?.length ? (
        <ul aria-label="Why you might click" className="space-y-1.5">
          {person.reasons.map((reason) => (
            <li key={reason} className="flex items-start gap-2 text-sm text-[#ffb3cb]">
              <span
                aria-hidden="true"
                className="mt-[7px] size-1.5 shrink-0 rounded-full bg-primary"
              />
              {reason}
            </li>
          ))}
        </ul>
      ) : person.interests?.length ? (
        <ul aria-label="Interests" className="flex flex-wrap gap-1.5">
          {person.interests.map(({ label, shared: both }) => (
            <li
              key={label}
              className={`rounded-full px-2.5 py-1 text-xs ${both ? "bg-primary/12 text-[#ffa4c0]" : "bg-white/6 text-white/70"}`}
            >
              {both ? `Both into ${label}` : label}
            </li>
          ))}
        </ul>
      ) : null}
      {children}
      <button
        type="button"
        onClick={() => onMessage(person)}
        className="tap mt-auto inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/12 text-sm font-semibold hover:bg-white/6"
      >
        <MessageCircle className="size-4 text-primary" /> {messageLabel}
      </button>
    </article>
  );
}
