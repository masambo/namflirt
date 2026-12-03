import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import type React from "react";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowLeft,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Flag,
  MapPin,
  MessageCircle,
} from "lucide-react";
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
type ActionResult = { status: string; kind?: string; limit?: number | null; conversationId?: string };

function ProfileView() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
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
    | { town: string; chipLabel: string }
    | null
    | undefined;
  const existing = useQuery(api.conversations.withProfile, { profileId: id }) as
    | { conversationId: string; incomingRequest: boolean; active: boolean }
    | null
    | undefined;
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

  function openMessage(anonymous: boolean) {
    if (existing?.conversationId && (existing.active || existing.incomingRequest)) {
      void navigate({ to: "/messages/$id", params: { id: existing.conversationId } });
      return;
    }
    setMessageAnonymous(anonymous);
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

  return (
    <>
      <main className="page-enter app-page page-width max-w-3xl pb-28 pt-4 md:pt-8">
        <Link to="/people" className="button-ghost">
          <ArrowLeft className="h-4 w-4" /> People
        </Link>
        <article className="mt-4 overflow-hidden rounded-[1.6rem] border border-white/10 bg-[#1a1a17]">
          <div className="grid md:grid-cols-[17rem_minmax(0,1fr)]">
            <div className="relative h-80 md:h-auto md:min-h-[22rem]">
              <ProfilePhotoGallery photos={target.photos} name={target.displayName} />
            </div>
            <div className="flex min-w-0 flex-col justify-center p-5 sm:p-7">
              <div className="flex min-w-0 items-center gap-2">
                <h1 className="min-w-0 truncate text-3xl font-semibold tracking-[-.045em] sm:text-4xl">
                  {target.displayName}
                  {calcAge(target.dateOfBirth) ? `, ${calcAge(target.dateOfBirth)}` : ""}
                </h1>
                {target.verified ? (
                  <BadgeCheck className="h-6 w-6 shrink-0 fill-primary text-black" />
                ) : null}
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-sm text-white/55">
                <MapPin className="h-4 w-4 shrink-0 text-primary" /> {formatLocation(target)}
              </p>
              {livePost ? (
                <p className="mt-3">
                  <span className="rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-white">
                    {livePost.chipLabel}
                  </span>
                  <span className="ml-2 text-sm text-white/45">Posted in {livePost.town}</span>
                </p>
              ) : (
                <p className="mt-3 text-sm text-white/35">No post on the board today.</p>
              )}
              <div className="mt-6 grid grid-cols-2 gap-2">
                <button
                  onClick={() => openMessage(false)}
                  className="tap inline-flex h-11 min-w-0 items-center justify-center gap-2 rounded-full bg-primary px-3 text-sm font-semibold text-white"
                >
                  <MessageCircle className="h-4 w-4" /> Message
                </button>
                <button
                  onClick={() => openMessage(true)}
                  className="tap inline-flex h-11 min-w-0 items-center justify-center rounded-full border border-white/15 px-3 text-sm font-semibold text-white/80"
                >
                  Anonymous
                </button>
              </div>
            </div>
          </div>
        </article>
        <section className="mt-4 space-y-4">
          <ProfileSection label="About">
            <p className="text-lg leading-relaxed text-white/80">
              {target.bio || "Still writing their story."}
            </p>
          </ProfileSection>
          <ProfileSection label="Details">
            <div className="grid gap-2 sm:grid-cols-2">
              <Detail label="Looking for" value={target.relationshipGoal} />
              <Detail label="Culture" value={target.tribe} />
              <Detail label="Languages" value={target.languages.join(", ")} />
              <Detail label="Work" value={target.occupation} />
              <Detail label="Education" value={target.education} />
              <Detail label="Faith" value={target.religion} />
            </div>
          </ProfileSection>
          {target.hobbies.length ? (
            <ProfileSection label="Into">
              <div className="flex flex-wrap gap-2">
                {target.hobbies.map((hobby) => (
                  <span
                    className="rounded-full bg-white/8 px-3 py-1.5 text-xs font-semibold text-white/75"
                    key={hobby}
                  >
                    {hobby}
                  </span>
                ))}
              </div>
            </ProfileSection>
          ) : null}
          <div className="flex gap-4 px-1">
            <button
              onClick={() => setReportOpen(true)}
              className="inline-flex items-center gap-2 py-2 text-xs font-semibold text-white/35 transition hover:text-red-300"
            >
              <Flag className="h-3.5 w-3.5" /> Report
            </button>
            <button
              onClick={async () => {
                const result = (await blockProfile({ profileId: id })) as ActionResult;
                const error = actionError(result);
                if (error) toast.error(error.title, { description: error.description });
                else {
                  toast.success("Blocked. Their posts and messages are hidden.");
                  await navigate({ to: "/people" });
                }
              }}
              className="inline-flex items-center gap-2 py-2 text-xs font-semibold text-white/35 transition hover:text-white"
            >
              Block
            </button>
          </div>
        </section>
      </main>
      <FirstMessageDialog
        open={messageOpen}
        title={messageAnonymous ? `Message ${target.displayName} anonymously` : `Message ${target.displayName}`}
        description="A first message lands in their requests."
        anonymous={messageAnonymous}
        showAnonymousToggle={false}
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

function ProfilePhotoGallery({ photos, name }: { photos: string[]; name: string }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const visiblePhotos = photos.length ? photos : [""];

  function goTo(index: number) {
    const next = Math.max(0, Math.min(visiblePhotos.length - 1, index));
    scroller.current?.scrollTo({ left: scroller.current.clientWidth * next, behavior: "smooth" });
    setActive(next);
  }

  return (
    <div className="absolute inset-0">
      <div
        ref={scroller}
        onScroll={(event) => {
          const width = event.currentTarget.clientWidth;
          if (width) setActive(Math.round(event.currentTarget.scrollLeft / width));
        }}
        className="flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label={`${name}'s photos`}
      >
        {visiblePhotos.map((photo, index) => (
          <div key={photo || "empty"} className="relative h-full min-w-full snap-center">
            {photo ? (
              <img
                src={photo}
                alt={`${name}, photo ${index + 1}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="grid h-full place-items-center bg-[radial-gradient(circle_at_30%_18%,rgba(255,79,135,.42),transparent_48%),linear-gradient(165deg,#3a2a32,#141412)]">
                <span className="text-7xl font-semibold tracking-[-.06em] text-white/75">
                  {name.trim().charAt(0).toUpperCase() || "?"}
                </span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/10" />
          </div>
        ))}
      </div>
      {visiblePhotos.length > 1 ? (
        <>
          <button
            type="button"
            onClick={() => goTo(active - 1)}
            disabled={active === 0}
            aria-label="Previous photo"
            className="absolute left-4 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/45 backdrop-blur-md transition hover:bg-black/70 disabled:opacity-25"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => goTo(active + 1)}
            disabled={active === visiblePhotos.length - 1}
            aria-label="Next photo"
            className="absolute right-4 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/45 backdrop-blur-md transition hover:bg-black/70 disabled:opacity-25"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          <div className="absolute left-1/2 top-5 flex -translate-x-1/2 gap-1.5 rounded-full bg-black/35 px-3 py-2 backdrop-blur-md">
            {visiblePhotos.map((photo, index) => (
              <button
                key={photo}
                type="button"
                onClick={() => goTo(index)}
                aria-label={`Show photo ${index + 1}`}
                className={`h-1.5 rounded-full transition-all ${index === active ? "w-6 bg-white" : "w-1.5 bg-white/45"}`}
              />
            ))}
          </div>
        </>
      ) : null}
    </div>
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

function ProfileSection({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[1.6rem] border border-white/10 bg-[#1a1a17] p-5 sm:p-6">
      <p className="eyebrow">{label}</p>
      <div className="mt-4">{children}</div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value?: string }) {
  return value ? (
    <div className="rounded-2xl border border-white/8 bg-black/20 p-4">
      <p className="text-[10px] font-semibold uppercase tracking-[.14em] text-white/25">{label}</p>
      <p className="mt-1.5 text-sm font-semibold capitalize text-white/75">{value}</p>
    </div>
  ) : null;
}
