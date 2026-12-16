import {
  createFileRoute,
  Link,
  useNavigate,
  useRouter,
  useCanGoBack,
} from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { ArrowLeft, MessageCircle } from "lucide-react";
import { AnonymousSwitch } from "@/components/AnonymousSwitch";
import { ProfileCollection } from "@/components/ProfileCollection";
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
import type { Profile } from "@/lib/types";
import { openersFor, vibeOpeners } from "../../../shared/connect";
import { activeVibe, vibeInfo } from "../../../shared/discover";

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
  const router = useRouter();
  const canGoBack = useCanGoBack();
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
    { town: string; chip: string; chipLabel: string } | null | undefined;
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
  const vibe = vibeInfo(activeVibe(target));
  return (
    <>
      <main className="member-profile mx-auto grid min-w-0 max-w-6xl grid-rows-[auto_minmax(0,1fr)_auto] px-3 md:px-6">
        <header className="flex items-center justify-between gap-2 py-1 md:py-2">
          <button
            type="button"
            onClick={() => (canGoBack ? router.history.back() : void navigate({ to: "/people" }))}
            aria-label="Go back"
            className="icon-button"
          >
            <ArrowLeft className="size-5" />
          </button>
          <p className="truncate text-sm font-semibold text-white/80">
            {vibe ? `${vibe.emoji} ${vibe.label}` : "Profile"}
          </p>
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
        <ProfileCollection profile={target} viewer={self ? null : viewer} livePost={livePost} />
        <div className="profile-actions flex items-center justify-end gap-2 py-2.5 md:py-4">
          {self ? (
            <Link to="/edit-profile" className="button-ghost">
              Edit profile
            </Link>
          ) : (
            <>
              {(existing === null || existing?.sendingAnonymously !== undefined) && (
                <div title={existing ? "Identity used in your existing chat" : undefined}>
                  <AnonymousSwitch
                    checked={existing?.sendingAnonymously ?? messageAnonymous}
                    disabled={Boolean(existing)}
                    onChange={setMessageAnonymous}
                  />
                </div>
              )}
              <button
                type="button"
                disabled={existing === undefined}
                onClick={openMessage}
                className="inline-flex min-h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-bold text-black disabled:opacity-50 md:flex-none md:min-w-44"
              >
                <MessageCircle className="size-4 shrink-0" />
                {existing ? "Open chat" : "Message"}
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
        starters={
          vibe
            ? vibeOpeners(vibe.value, target.town)
            : openersFor({
                chip: livePost?.chip,
                town: livePost?.town ?? target.town,
                sharedInterest: target.hobbies.find((hobby) =>
                  viewer?.hobbies.some((mine) => mine.toLowerCase() === hobby.toLowerCase()),
                ),
                interest: target.hobbies[0],
              })
        }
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
      action: "Back to Discover",
      to: "/people" as const,
    },
    unexpected: {
      eyebrow: "Something went wrong",
      title: "We couldn't open this profile.",
      copy: "Return to Discover and try again in a moment.",
      action: "Back to Discover",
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
