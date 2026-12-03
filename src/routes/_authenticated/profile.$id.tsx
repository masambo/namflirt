import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { ArrowLeft, BadgeCheck, MapPin, MessageCircle } from "lucide-react";
import { AnonymousSwitch } from "@/components/AnonymousSwitch";
import { ProfileAlbum } from "@/components/ProfileAlbum";
import { MemberActionsMenu } from "@/components/MemberActionsMenu";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { FirstMessageDialog } from "@/components/FirstMessageDialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { actionError } from "@/lib/actionErrors";
import { calcAge } from "@/lib/constants";
import { formatLocation } from "@/lib/location";
import type { Profile } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/profile/$id")({ component: ProfileView });

type ProfileLoadIssue = "plan_limit" | "profile_required" | "not_found" | "unexpected";
type ProfileLoadResult =
  | { status: "ready"; profile: Profile }
  | { status: "plan_limit"; plan: string; limit: number }
  | { status: "profile_required" | "not_found" };
type ReportReason = "fake_profile" | "harassment" | "spam" | "inappropriate" | "other";
type ActionResult = {
  status: string;
  kind?: string;
  limit?: number | null;
  conversationId?: string;
};

function ProfileView() {
  const { id } = Route.useParams();
  return <MemberProfile key={id} id={id} />;
}

function MemberProfile({ id }: { id: string }) {
  const navigate = useNavigate();
  const [showAbout, setShowAbout] = useState(false);
  const viewer = useQuery(api.profiles.viewer, {}) as Profile | null | undefined;
  const [target, setTarget] = useState<Profile | null>(null);
  const [loadIssue, setLoadIssue] = useState<ProfileLoadIssue | null>(null);
  const [messageOpen, setMessageOpen] = useState(false);
  const [messageAnonymous, setMessageAnonymous] = useState(false);
  const [messaging, setMessaging] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<ReportReason>("fake_profile");
  const [reportDetails, setReportDetails] = useState("");
  const [reporting, setReporting] = useState(false);
  const livePost = useQuery(api.posts.forProfile, { profileId: id }) as
    { town: string; chipLabel: string } | null | undefined;
  const existing = useQuery(api.conversations.withProfile, { profileId: id }) as
    { conversationId: string; sendingAnonymously?: boolean } | null | undefined;
  const viewProfile = useMutation(api.profiles.viewProfile);
  const requestConversation = useMutation(api.conversations.request);
  const blockProfile = useMutation(api.blocks.blockProfile);
  const submitReport = useMutation(api.reports.submit);

  useEffect(() => {
    let active = true;
    setTarget(null);
    setLoadIssue(null);
    void viewProfile({ profileId: id })
      .then((result: ProfileLoadResult) => {
        if (!active) return;
        if (result.status === "ready") {
          setTarget(result.profile);
          return;
        }
        setLoadIssue(result.status);
      })
      .catch((error) => {
        if (import.meta.env.DEV) console.error("Profile could not be opened.", error);
        if (active) setLoadIssue("unexpected");
      });
    return () => {
      active = false;
    };
  }, [id, viewProfile]);

  if (loadIssue) return <ProfileLoadFeedback issue={loadIssue} />;

  if (!target)
    return (
      <div className="grid min-h-[70vh] place-items-center text-sm text-white/30">
        Loading profile...
      </div>
    );

  function openMessage() {
    if (existing?.conversationId) {
      void navigate({ to: "/messages/$id", params: { id: existing.conversationId } });
      return;
    }
    setMessageOpen(true);
  }

  async function sendMessage(text: string) {
    setMessaging(true);
    try {
      const result = (await requestConversation({
        profileId: id,
        body: text,
        anonymous: messageAnonymous,
      })) as ActionResult;
      const error = actionError(result);
      if (error) {
        toast.error(error.title, { description: error.description });
        return;
      }
      setMessageOpen(false);
      if (result.conversationId) {
        await navigate({ to: "/messages/$id", params: { id: result.conversationId } });
      }
    } catch {
      toast.error("Message not sent", { description: "Please try again in a moment." });
    } finally {
      setMessaging(false);
    }
  }

  async function report() {
    setReporting(true);
    try {
      const result = await submitReport({
        profileId: id,
        reason: reportReason,
        details: reportDetails.trim() || undefined,
      });
      setReportOpen(false);
      setReportDetails("");
      toast.success(
        result.status === "already_reported" ? "Report already received." : "Report received.",
        { description: "Our safety team will review this profile." },
      );
    } catch {
      toast.error("Report not sent", { description: "Please try again in a moment." });
    } finally {
      setReporting(false);
    }
  }

  const self = viewer?._id === id;
  const age = calcAge(target.dateOfBirth);
  const identity = (
    <>
      <div className="flex items-baseline gap-2">
        <h1 className="min-w-0 break-words font-serif text-[clamp(2rem,5vw,3.75rem)] italic leading-none tracking-[-.045em]">
          {target.displayName}
          {age ? <span className="ml-2 font-sans text-[.42em] font-medium">{age}</span> : null}
        </h1>
        {target.verified && (
          <BadgeCheck
            aria-label="Verified profile"
            className="size-5 shrink-0 self-center fill-primary text-black"
          />
        )}
      </div>
      <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium opacity-80">
        <MapPin className="size-3.5 shrink-0" />
        {formatLocation(target)}
      </p>
    </>
  );
  return (
    <>
      <main className="member-profile mx-auto grid min-w-0 max-w-6xl grid-rows-[auto_minmax(0,1fr)_auto] px-3 md:px-6">
        <header className="flex items-center justify-between gap-2 py-1 md:py-2">
          <Link to="/people" aria-label="Back to People" className="icon-button">
            <ArrowLeft className="size-5" />
          </Link>
          <div
            className="flex items-center gap-1 rounded-full border border-white/10 p-1 md:hidden"
            aria-label="Profile view"
            role="group"
          >
            {["Photos", "About"].map((label, i) => (
              <button
                type="button"
                key={label}
                aria-pressed={showAbout === Boolean(i)}
                onClick={() => setShowAbout(Boolean(i))}
                className="rounded-full px-4 py-2 text-sm font-semibold text-white/60 aria-pressed:bg-white/12 aria-pressed:text-white"
              >
                {label}
              </button>
            ))}
          </div>
          {!self ? (
            <MemberActionsMenu
              label="Profile options"
              onReport={() => setReportOpen(true)}
              onBlock={async () => {
                const result = (await blockProfile({ profileId: id })) as ActionResult;
                const error = actionError(result);
                if (error) toast.error(error.title, { description: error.description });
                else {
                  toast.success("Blocked. Their posts and messages are hidden.");
                  await navigate({ to: "/people" });
                }
              }}
            />
          ) : (
            <span className="size-11" />
          )}
        </header>
        <article className="grid min-h-0 overflow-hidden rounded-xl border border-white/10 bg-[#33292a] md:grid-cols-[minmax(0,1.5fr)_minmax(17rem,1fr)]">
          <div className={`min-h-0 min-w-0 ${showAbout ? "hidden md:block" : ""}`}>
            <ProfileAlbum photos={target.photos} name={target.displayName} caption={identity} />
          </div>
          <section
            aria-label="About this member"
            className={`collection-notes min-h-0 overflow-y-auto overscroll-contain p-6 md:block md:p-8 lg:p-10 ${showAbout ? "" : "hidden"}`}
          >
            <div className="mb-5 md:hidden">{identity}</div>
            <h2 className="mb-4 border-t border-[#a78b77]/60 pt-4 text-xs font-bold uppercase tracking-[.14em]">About {target.displayName.split(" ")[0]}</h2>
            {target.bio && (
              <p className="whitespace-pre-line break-words font-serif text-[clamp(1.3rem,2.3vw,1.85rem)] leading-snug">
                {target.bio}
              </p>
            )}
            {livePost && (
              <p className="my-4 inline-flex border-l-2 border-[#9d4b65] pl-3 text-sm font-semibold text-[#83374e]">
                {livePost.chipLabel} · {livePost.town}
              </p>
            )}
            <dl className="mt-5 divide-y divide-[#392721]/15">
              <Detail label="Looking for" value={target.relationshipGoal} />
              <Detail label="Culture" value={target.tribe} />
              <Detail label="Languages" value={target.languages.join(", ")} />
              <Detail label="Work" value={target.occupation} />
              <Detail label="Education" value={target.education} />
              <Detail label="Faith" value={target.religion} />
            </dl>
            {target.hobbies.length > 0 && (
              <div className="mt-5">
                <h3 className="text-xs font-semibold text-[#695950]">Interests</h3>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {target.hobbies.map((hobby) => (
                    <li
                      key={hobby}
                      className="rounded-sm border border-[#392721]/20 px-2.5 py-1 font-serif text-base italic"
                    >
                      {hobby}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </article>
        <div className="flex items-center justify-end gap-2 py-2.5 md:py-4">
          {self ? (
            <Link to="/edit-profile" className="button-ghost">
              Edit profile
            </Link>
          ) : (
            <>
              {(existing === null || existing?.sendingAnonymously !== undefined) && (
                <div title={existing ? "Identity used in your existing chat" : undefined}>
                  <AnonymousSwitch checked={existing?.sendingAnonymously ?? messageAnonymous} disabled={Boolean(existing)} onChange={setMessageAnonymous} />
                </div>
              )}
              <button
                type="button"
                disabled={existing === undefined}
                onClick={openMessage}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-bold text-black disabled:opacity-50 md:flex-none md:min-w-44"
              >
                <MessageCircle className="size-4 shrink-0" />
                {existing ? "Open chat" : messageAnonymous ? "Message anonymously" : "Message"}
              </button>
            </>
          )}
        </div>
      </main>
      <FirstMessageDialog
        open={messageOpen}
        title={
          messageAnonymous
            ? `Message ${target.displayName} anonymously`
            : `Message ${target.displayName}`
        }
        description="A first message lands in their requests."
        anonymous={messageAnonymous}
        busy={messaging}
        onAnonymousChange={setMessageAnonymous}
        onOpenChange={setMessageOpen}
        onSend={(text) => void sendMessage(text)}
      />
      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent className="border-white/10 bg-[#191917] text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Report {target?.displayName ?? "this profile"}</DialogTitle>
            <DialogDescription className="text-white/45">
              Reports are private. Choose the concern that best describes what happened.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <label className="block">
              <span className="admin-label">Reason</span>
              <select
                value={reportReason}
                onChange={(event) => setReportReason(event.target.value as ReportReason)}
                className="admin-input mt-2 w-full"
              >
                <option value="fake_profile" className="bg-[#191917]">
                  Fake or misleading profile
                </option>
                <option value="harassment" className="bg-[#191917]">
                  Harassment or threatening behavior
                </option>
                <option value="spam" className="bg-[#191917]">
                  Spam or solicitation
                </option>
                <option value="inappropriate" className="bg-[#191917]">
                  Inappropriate content
                </option>
                <option value="other" className="bg-[#191917]">
                  Something else
                </option>
              </select>
            </label>
            <label className="block">
              <span className="admin-label">Details (optional)</span>
              <textarea
                value={reportDetails}
                onChange={(event) => setReportDetails(event.target.value.slice(0, 500))}
                placeholder="Add anything that will help our review."
                rows={4}
                className="mt-2 w-full resize-none rounded-md border border-white/10 bg-white/[.025] p-3 text-sm text-white outline-none placeholder:text-white/25 focus:border-white/25"
              />
              <span className="mt-1 block text-right text-[10px] text-white/25">
                {reportDetails.length}/500
              </span>
            </label>
          </div>
          <DialogFooter>
            <button onClick={() => setReportOpen(false)} className="admin-button-secondary">
              Cancel
            </button>
            <button
              onClick={() => void report()}
              disabled={reporting}
              className="admin-button-primary"
            >
              {reporting ? "Sending..." : "Submit report"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function ProfileLoadFeedback({ issue }: { issue: ProfileLoadIssue }) {
  const content = {
    plan_limit: {
      eyebrow: "Plan limit",
      title: "You've used this month's profile views.",
      copy: "New members receive Premium access for 30 days.",
      action: "See plans",
      to: "/plans" as const,
    },
    profile_required: {
      eyebrow: "Profile needed",
      title: "Complete your profile first.",
      copy: "Finish your profile so we can personalize the people you discover.",
      action: "Complete profile",
      to: "/onboarding" as const,
    },
    not_found: {
      eyebrow: "Profile unavailable",
      title: "This profile isn't available.",
      copy: "It may have been removed or is no longer visible.",
      action: "Back to people",
      to: "/people" as const,
    },
    unexpected: {
      eyebrow: "Something went wrong",
      title: "We couldn't open this profile.",
      copy: "Return to People and try again in a moment.",
      action: "Back to people",
      to: "/people" as const,
    },
  }[issue];

  return (
    <div className="grid min-h-[70vh] place-items-center px-6 text-center">
      <div>
        <p className="eyebrow justify-center">{content.eyebrow}</p>
        <h1 className="mt-4 text-4xl font-semibold tracking-[-.055em]">{content.title}</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-white/45">
          {content.copy}
        </p>
        <Link to={content.to} className="button-primary mt-7">
          {content.action}
        </Link>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value?: string }) {
  return value ? (
    <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3 py-3 text-sm">
      <dt className="text-[#695950]">{label}</dt>
      <dd className="break-words font-medium">{value}</dd>
    </div>
  ) : null;
}
