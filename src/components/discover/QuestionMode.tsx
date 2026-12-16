import { Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowRight,
  BadgeCheck,
  Clock3,
  Flag,
  Lock,
  MessageCircle,
  Pencil,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { MemberAvatar } from "@/components/MemberPhoto";
import { ReportDialog, type ReportReason } from "@/components/ReportDialog";
import { api } from "@/lib/api";
import { actionError } from "@/lib/actionErrors";
import { calcAge } from "@/lib/constants";
import { untilLabel, useNow } from "@/hooks/use-now";
import type { DiscoverPerson } from "@/lib/types";
import { useMessagePerson } from "./useMessagePerson";
import { answerOpeners, postedAgo } from "../../../shared/connect";

interface Answer {
  _id: string;
  body: string;
  town: string;
  createdAt: number;
}

interface QuestionData {
  question: string;
  endsAt: number;
  maxLength: number;
  myAnswer: { _id: string; body: string } | null;
  answerCount: number;
  answers: Answer[];
}

/** One question a day for all of Namibia. Answers come first; faces come after. */
export function QuestionMode() {
  const data = useQuery(api.discover.question, {}) as QuestionData | null | undefined;
  const answer = useMutation(api.discover.answerQuestion);
  const removeAnswer = useMutation(api.discover.removeAnswer);
  const reportAnswer = useMutation(api.discover.reportAnswer);
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reportTarget, setReportTarget] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const now = useNow();
  const message = useMessagePerson();
  const writing = data && (!data.myAnswer || editing);

  async function submit() {
    setSaving(true);
    try {
      const result = (await answer({ body: draft })) as { status: string };
      const error = actionError(result);
      if (error) {
        toast.error(error.title, { description: error.description });
        return;
      }
      setEditing(false);
      setDraft("");
      toast.success(data?.myAnswer ? "Answer updated." : "Answered! Now read everyone else's.");
    } catch {
      toast.error("Answer not saved", { description: "Please try again." });
    } finally {
      setSaving(false);
    }
  }

  async function submitReport(reason: ReportReason, details: string) {
    if (!reportTarget) return;
    setReporting(true);
    try {
      const result = (await reportAnswer({
        answerId: reportTarget,
        reason,
        details: details || undefined,
      })) as { status: string };
      const error = actionError(result);
      if (error) toast.error(error.title, { description: error.description });
      else toast.success("Report received.");
      setReportTarget(null);
    } catch {
      toast.error("Report not sent");
    } finally {
      setReporting(false);
    }
  }

  if (data === undefined) {
    return <div className="h-64 animate-pulse rounded-2xl bg-white/5" />;
  }
  if (data === null) return null;

  return (
    <section aria-labelledby="question-title">
      <div className="rounded-2xl bg-[#eee3d5] p-5 text-[#392d28] sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-[#785343]">
          <span>Question of the day</span>
          <span className="inline-flex items-center gap-1 normal-case tracking-normal">
            <Clock3 className="size-3.5" /> New question in {untilLabel(data.endsAt, now)}
          </span>
        </div>
        <h2
          id="question-title"
          className="mt-3 font-serif text-[clamp(1.6rem,5vw,2.4rem)] leading-tight"
        >
          {data.question}
        </h2>

        {writing ? (
          <div className="mt-5">
            <label className="sr-only" htmlFor="question-answer">
              Your answer
            </label>
            <textarea
              id="question-answer"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={data.maxLength}
              rows={3}
              placeholder="Your answer, in your own words…"
              className="w-full resize-none rounded-xl border border-[#d6c6b3] bg-white/70 px-4 py-3 text-base text-[#2b211d] outline-none placeholder:text-[#9b8574] focus:border-[#785343]"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <p className="max-w-md text-xs leading-relaxed text-[#6b5144]">
                Answers show without names. Someone who also answered can tap yours to see who wrote
                it.
              </p>
              <div className="flex items-center gap-2">
                {editing && (
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="min-h-11 rounded-full px-4 text-sm font-semibold text-[#6b5144]"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving || !draft.trim()}
                  onClick={() => void submit()}
                  className="tap min-h-11 rounded-full bg-[#2b211d] px-5 text-sm font-semibold text-[#f6ede2] disabled:opacity-40"
                >
                  {saving ? "Saving…" : editing ? "Save answer" : "Answer"}
                </button>
              </div>
            </div>
          </div>
        ) : (
          data.myAnswer && (
            <div className="mt-5 rounded-xl bg-white/55 px-4 py-3">
              <p className="text-xs font-semibold text-[#785343]">Your answer</p>
              <p className="mt-1 text-base [overflow-wrap:anywhere]">{data.myAnswer.body}</p>
              <div className="mt-2 flex gap-3 text-xs font-semibold text-[#6b5144]">
                <button
                  type="button"
                  onClick={() => {
                    setDraft(data.myAnswer?.body ?? "");
                    setEditing(true);
                  }}
                  className="inline-flex min-h-8 items-center gap-1 hover:text-[#2b211d]"
                >
                  <Pencil className="size-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await removeAnswer({});
                    toast.success("Answer removed.");
                  }}
                  className="inline-flex min-h-8 items-center gap-1 hover:text-[#2b211d]"
                >
                  <Trash2 className="size-3.5" /> Remove
                </button>
              </div>
            </div>
          )
        )}
      </div>

      {!data.myAnswer ? (
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-dashed border-white/15 px-5 py-6">
          <Lock className="size-5 shrink-0 text-primary" />
          <p className="text-sm text-white/70">
            {data.answerCount
              ? `${data.answerCount} ${data.answerCount === 1 ? "person has" : "people have"} answered today. Add yours to read them.`
              : "No answers yet today. Be the first, and you'll see others as they come in."}
          </p>
        </div>
      ) : (
        <div className="mt-4 columns-1 gap-3 sm:columns-2 [&>*]:mb-3">
          {data.answers.map((item) => (
            <AnswerCard
              key={item._id}
              answer={item}
              now={now}
              onReport={() => setReportTarget(item._id)}
              onMessage={(person) =>
                message.open(
                  person,
                  answerOpeners(item.body),
                  `About their answer: “${item.body.length > 80 ? `${item.body.slice(0, 80)}…` : item.body}”`,
                )
              }
            />
          ))}
          {!data.answers.length && (
            <p className="rounded-2xl border border-white/10 px-5 py-10 text-center text-sm text-white/60">
              You're the first today. Answers appear here as people add them.
            </p>
          )}
        </div>
      )}
      <ReportDialog
        open={Boolean(reportTarget)}
        title="Report this answer"
        busy={reporting}
        onOpenChange={(open) => {
          if (!open) setReportTarget(null);
        }}
        onSubmit={(reason, details) => void submitReport(reason, details)}
      />
      {message.dialog}
    </section>
  );
}

function AnswerCard({
  answer,
  now,
  onMessage,
  onReport,
}: {
  answer: Answer;
  now: number;
  onMessage: (person: DiscoverPerson) => void;
  onReport: () => void;
}) {
  const [revealed, setRevealed] = useState(false);
  const author = useQuery(
    api.discover.answerAuthor,
    revealed ? { answerId: answer._id } : "skip",
  ) as DiscoverPerson | null | undefined;
  const age = calcAge(author?.dateOfBirth);

  return (
    <article className="break-inside-avoid rounded-2xl border border-white/10 bg-[#1c1a19] px-4 pb-2 pt-4">
      <p className="font-serif text-xl leading-snug text-[#f1e7db] [overflow-wrap:anywhere]">
        “{answer.body}”
      </p>
      <div className="mt-3 flex items-center gap-1 text-xs text-white/45">
        <span className="min-w-0 flex-1 truncate">
          {answer.town} · {postedAgo(answer.createdAt, now)}
        </span>
        <button
          type="button"
          onClick={onReport}
          aria-label="Report this answer"
          title="Report"
          className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-white/5 hover:text-white"
        >
          <Flag className="size-3.5" />
        </button>
        {!revealed && (
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className="tap inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-primary/12 px-3 text-xs font-semibold text-[#ffb3cb] hover:bg-primary hover:text-white"
          >
            Who wrote this? <ArrowRight className="size-3.5" />
          </button>
        )}
      </div>
      {!revealed ? null : author === undefined ? (
        <div className="mb-2 mt-1 h-16 animate-pulse rounded-xl bg-white/5" />
      ) : author === null ? (
        <p className="mb-2 mt-1 text-sm text-white/50">This person isn't available.</p>
      ) : (
        <div className="bubble-in mb-2 mt-1 flex items-center gap-3 rounded-xl bg-white/[.04] p-2.5">
          <Link
            to="/profile/$id"
            params={{ id: author._id }}
            className="flex min-w-0 flex-1 items-center gap-3"
          >
            <MemberAvatar
              src={author.photo}
              name={author.displayName}
              className="size-11 shrink-0 rounded-xl"
            />
            <span className="min-w-0">
              <span className="flex items-center gap-1 font-semibold">
                <span className="truncate">
                  {author.displayName}
                  {age ? `, ${age}` : ""}
                </span>
                {author.verified && (
                  <BadgeCheck className="size-4 shrink-0 fill-primary text-black" />
                )}
              </span>
              <span className="block truncate text-xs text-white/55">
                {author.town || "Namibia"}
              </span>
            </span>
          </Link>
          <button
            type="button"
            onClick={() => onMessage(author)}
            aria-label={`Message ${author.displayName}`}
            className="tap grid size-11 shrink-0 place-items-center rounded-full bg-primary text-white"
          >
            <MessageCircle className="size-4" />
          </button>
        </div>
      )}
    </article>
  );
}
