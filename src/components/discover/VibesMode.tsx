import { Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "convex/react";
import { EyeOff, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { actionError } from "@/lib/actionErrors";
import { untilLabel, useNow } from "@/hooks/use-now";
import type { DiscoverPerson } from "@/lib/types";
import { PersonCard } from "./PersonCard";
import { useMessagePerson } from "./useMessagePerson";
import { vibeOpeners } from "../../../shared/connect";
import { VIBES, vibeInfo, type Vibe } from "../../../shared/discover";

interface VibesData {
  myVibe: Vibe | null;
  myVibeEndsAt: number | null;
  hiddenFromSearch: boolean;
  town: string;
  selected: Vibe | null;
  counts: Record<string, number>;
  people: DiscoverPerson[];
}

/** Say what you're up for today, then see who in town is up for the same. */
export function VibesMode() {
  const [browse, setBrowse] = useState<Vibe | undefined>();
  const [everywhere, setEverywhere] = useState(false);
  const data = useQuery(api.discover.vibes, {
    vibe: browse,
    town: everywhere ? "" : undefined,
  }) as VibesData | null | undefined;
  const setVibe = useMutation(api.discover.setVibe);
  const [saving, setSaving] = useState(false);
  const now = useNow();
  const message = useMessagePerson();
  const place = data?.town || "Namibia";
  const selected = data?.selected ?? null;
  const selectedInfo = vibeInfo(selected);

  async function choose(vibe: Vibe | null) {
    setSaving(true);
    try {
      const result = (await setVibe({ vibe })) as { status: string };
      const error = actionError(result);
      if (error) toast.error(error.title, { description: error.description });
      else {
        setBrowse(vibe ?? undefined);
        toast.success(vibe ? "Vibe set for 24 hours." : "Vibe cleared.");
      }
    } catch {
      toast.error("Vibe not saved", { description: "Please try again." });
    } finally {
      setSaving(false);
    }
  }

  const others = VIBES.filter((item) => item.value !== selected);

  return (
    <section aria-labelledby="vibe-title">
      <div className="rounded-3xl border border-white/10 bg-[radial-gradient(circle_at_85%_0%,rgba(255,79,135,.14),transparent_55%),#1a1a17] p-4 sm:p-5">
        <h2 id="vibe-title" className="text-[1.6rem] font-semibold leading-tight tracking-[-.04em]">
          What are you up for today?
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {VIBES.map((item) => {
            const mine = data?.myVibe === item.value;
            return (
              <button
                key={item.value}
                type="button"
                disabled={saving || data === undefined}
                aria-pressed={mine}
                onClick={() => void choose(mine ? null : item.value)}
                className="tap flex min-h-[4.25rem] flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-white/[.03] px-2 py-3 text-center min-[480px]:flex-row min-[480px]:justify-start min-[480px]:gap-3 min-[480px]:px-3 min-[480px]:text-left transition hover:border-white/25 aria-pressed:border-primary aria-pressed:bg-primary/[.14] aria-pressed:shadow-[0_0_0_1px_rgba(255,79,135,.4)]"
              >
                <span className="text-2xl" aria-hidden="true">
                  {item.emoji}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-tight">{item.label}</span>
                  <span className="mt-0.5 block text-xs text-white/65 [overflow-wrap:anywhere]">
                    {data ? `${data.counts[item.value] ?? 0} in ${place}` : "\u00a0"}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        <p
          className="mt-3 flex min-h-9 flex-wrap items-center gap-x-2 text-sm text-white/65"
          aria-live="polite"
        >
          {data?.myVibe && data.myVibeEndsAt ? (
            <>
              <span>
                You're{" "}
                <b className="font-semibold text-white">
                  {vibeInfo(data.myVibe)?.label.toLowerCase()}
                </b>{" "}
                · {untilLabel(data.myVibeEndsAt, now)} left
              </span>
              <button
                type="button"
                disabled={saving}
                onClick={() => void choose(null)}
                className="inline-flex min-h-9 items-center gap-1 rounded-full px-2 text-xs font-semibold text-white/55 hover:bg-white/5 hover:text-white"
              >
                <X className="size-3.5" /> Clear
              </button>
            </>
          ) : (
            "Tap one to let people know. It clears itself after 24 hours."
          )}
        </p>
        {data?.hiddenFromSearch && data.myVibe && (
          <p className="mt-1 flex items-start gap-2 text-xs text-white/55">
            <EyeOff className="mt-0.5 size-3.5 shrink-0" />
            You're hidden from search, so others won't find you by your vibe.{" "}
            <Link to="/me" className="font-semibold text-primary">
              Change in You
            </Link>
          </p>
        )}
      </div>

      {selected && selectedInfo ? (
        <>
          <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-semibold tracking-[-.02em]">
              {selectedInfo.emoji} {selectedInfo.label}
              <span className="font-normal text-white/50"> in {place}</span>
            </h3>
            <div
              role="group"
              aria-label="Where to look"
              className="inline-flex rounded-full border border-white/10 p-0.5 text-xs font-semibold"
            >
              {[
                { value: false, label: data?.town && !everywhere ? data.town : "My town" },
                { value: true, label: "All Namibia" },
              ].map((option) => (
                <button
                  key={String(option.value)}
                  type="button"
                  aria-pressed={everywhere === option.value}
                  onClick={() => setEverywhere(option.value)}
                  className="min-h-8 rounded-full px-3 text-white/60 aria-pressed:bg-white/10 aria-pressed:text-white"
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {data === undefined &&
              Array.from({ length: 2 }).map((_, index) => (
                <div key={index} className="h-20 animate-pulse rounded-2xl bg-white/5" />
              ))}
            {data?.people.map((person) => (
              <PersonCard
                key={person._id}
                variant="row"
                hideVibe
                person={person}
                now={now}
                onMessage={(target) =>
                  message.open(
                    target,
                    vibeOpeners(target.vibe, target.town),
                    `${target.displayName} is ${vibeInfo(target.vibe)?.label.toLowerCase() ?? "around"} today.`,
                  )
                }
              />
            ))}
            {data && !data.people.length && (
              <div className="rounded-2xl border border-dashed border-white/15 px-5 py-8 text-center sm:col-span-2">
                <p className="font-semibold">No one else yet.</p>
                <p className="mt-1 text-sm text-white/55">
                  {data.myVibe === selected
                    ? "You're first. Anyone who picks it today will see you."
                    : everywhere
                      ? "Check back later today."
                      : "Try All Namibia, or check back later."}
                </p>
              </div>
            )}
          </div>
        </>
      ) : (
        <p className="mt-6 rounded-2xl border border-dashed border-white/15 px-5 py-8 text-center text-sm text-white/60">
          Pick your vibe to see who's up for the same thing, or browse below.
        </p>
      )}

      <div className="mt-6">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/45">
          {selected ? "Other vibes" : "Browse vibes"}
        </p>
        <div className="flex flex-wrap gap-2">
          {others.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setBrowse(item.value)}
              className="tap inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/10 px-3.5 text-sm text-white/75 hover:border-white/25 hover:text-white"
            >
              <span aria-hidden="true">{item.emoji}</span> {item.label}
              {data && (
                <span className="text-xs text-white/45">{data.counts[item.value] ?? 0}</span>
              )}
            </button>
          ))}
        </div>
      </div>
      {message.dialog}
    </section>
  );
}
