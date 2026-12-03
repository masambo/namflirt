import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { ArrowLeft, Check, CheckCheck, Send } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { actionError } from "@/lib/actionErrors";
import { MemberAvatar } from "@/components/MemberPhoto";
import { ReportDialog, type ReportReason } from "@/components/ReportDialog";
import { isOnline, presenceLabel } from "@/lib/presence";
import type { Message, Profile } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/messages/$id")({
  component: ConversationView,
});

interface Detail {
  other: Profile | null;
  displayName: string;
  anonymous: boolean;
  canReveal: boolean;
  incomingRequest: boolean;
  ignored: boolean;
  messages: Message[];
  viewerProfileId: string;
  canSeeReadReceipts: boolean;
}

type SendMessageResult = {
  status: string;
  messageId?: string;
  kind?: string;
  limit?: number | null;
};

function ConversationView() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const detail = useQuery(api.conversations.detail, { conversationId: id }) as
    | Detail
    | null
    | undefined;
  const sendMessage = useMutation(api.conversations.send);
  const markRead = useMutation(api.conversations.markRead);
  const reveal = useMutation(api.conversations.reveal);
  const accept = useMutation(api.conversations.accept);
  const ignore = useMutation(api.conversations.ignore);
  const block = useMutation(api.conversations.block);
  const report = useMutation(api.conversations.report);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [now, setNow] = useState(Date.now());
  const bottomRef = useRef<HTMLDivElement>(null);
  const openedMessages = useRef<{ id: string; ids: Set<string> } | null>(null);
  const messageCount = detail?.messages.length;
  if (detail && openedMessages.current?.id !== id) {
    openedMessages.current = {
      id,
      ids: new Set(detail.messages.map((message) => message._id)),
    };
  }

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [detail?.messages.length]);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (messageCount === undefined) return;
    function markVisibleMessagesRead() {
      if (document.visibilityState === "visible") {
        void markRead({ conversationId: id });
      }
    }
    markVisibleMessagesRead();
    document.addEventListener("visibilitychange", markVisibleMessagesRead);
    return () => document.removeEventListener("visibilitychange", markVisibleMessagesRead);
  }, [id, markRead, messageCount]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const body = text.trim();
    if (!body) return;
    setBusy(true);
    setText("");
    try {
      const result = (await sendMessage({ conversationId: id, body })) as SendMessageResult;
      const error = actionError(result);
      if (error) {
        setText(body);
        toast.error(error.title, { description: error.description });
      }
    } catch {
      setText(body);
      toast.error("Message not sent", { description: "Your message is still here. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  async function submitReport(reason: ReportReason, details: string) {
    setReporting(true);
    try {
      const result = (await report({
        conversationId: id,
        reason,
        details: details || undefined,
      })) as SendMessageResult;
      const error = actionError(result);
      if (error) toast.error(error.title, { description: error.description });
      else toast.success("Report received.");
      setReportOpen(false);
    } catch {
      toast.error("Report not sent");
    } finally {
      setReporting(false);
    }
  }

  if (detail === undefined) {
    return (
      <div className="grid h-[70vh] place-items-center text-sm text-white/30">
        Loading conversation…
      </div>
    );
  }
  if (detail === null) {
    return (
      <div className="grid h-[70vh] place-items-center px-6 text-center text-sm text-white/40">
        This conversation is no longer available.
      </div>
    );
  }
  const other = detail.other;
  const otherOnline = !detail.anonymous && isOnline(other?.lastActive, now);
  const canWrite = !detail.incomingRequest && !detail.ignored;
  return (
    <div
      key={id}
      className="chat-panel page-enter flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#181816] sm:rounded-[2rem]"
    >
      <header className="flex items-center gap-3 border-b border-white/8 px-4 py-3.5">
        <Link to="/messages" aria-label="Back to conversations" className="icon-button md:hidden">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        {detail.anonymous || !other ? (
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/8 text-sm font-black">
              ?
            </span>
            <div className="min-w-0">
              <h1 className="truncate font-semibold">{detail.displayName}</h1>
              <p className="mt-0.5 text-[10px] font-semibold text-white/35">
                Hidden until they reveal
              </p>
            </div>
          </div>
        ) : (
          <Link
            to="/profile/$id"
            params={{ id: other._id }}
            className="flex min-w-0 flex-1 items-center gap-3"
          >
            <MemberAvatar
              src={other.photos[0]}
              name={detail.displayName}
              className="h-11 w-11 shrink-0 rounded-full"
            />
            <div className="min-w-0">
              <h1 className="truncate font-semibold tracking-[-.025em]">{detail.displayName}</h1>
              <p
                className={`mt-0.5 flex items-center gap-1.5 text-[10px] font-semibold ${
                  otherOnline ? "text-[#55d89a]" : "text-white/35"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${otherOnline ? "bg-[#55d89a]" : "bg-white/20"}`}
                />
                {presenceLabel(other.lastActive, now)}
              </p>
            </div>
          </Link>
        )}
      </header>
      <div className="min-h-0 flex-1 overscroll-contain overflow-y-auto px-4 py-6 sm:px-6">
        {detail.canReveal ? (
          <button
            type="button"
            onClick={() => void reveal({ conversationId: id })}
            className="tap mx-auto mb-6 block rounded-full border border-primary px-4 py-2 text-sm font-semibold text-primary"
          >
            Reveal me
          </button>
        ) : null}
        <div className="space-y-2.5">
          {detail.messages.map((message) => {
            const mine = message.senderProfileId === detail.viewerProfileId;
            const arrived = openedMessages.current?.id === id && !openedMessages.current.ids.has(message._id);
            return (
              <div key={message._id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div
                  className={`${arrived ? "bubble-in" : ""} max-w-[85%] [overflow-wrap:anywhere] rounded-[1.35rem] px-4 py-2.5 text-sm leading-relaxed sm:max-w-[78%] ${mine ? "rounded-br-md bg-primary text-white shadow-[0_8px_24px_rgba(255,79,135,.18)]" : "rounded-bl-md border border-white/8 bg-white/[.06] text-white/85"}`}
                >
                  <p>{message.body}</p>
                  <span
                    className={`mt-1 flex items-center justify-end gap-1.5 text-[9px] ${mine ? "text-white/58" : "text-white/25"}`}
                  >
                    <time>
                      {new Intl.DateTimeFormat("en", {
                        hour: "numeric",
                        minute: "2-digit",
                      }).format(message.createdAt)}
                    </time>
                    {mine && detail.canSeeReadReceipts ? (
                      <span className="inline-flex items-center gap-0.5 font-semibold">
                        {message.readAt ? (
                          <CheckCheck className="h-3 w-3" />
                        ) : (
                          <Check className="h-3 w-3" />
                        )}
                        {message.readAt ? "Read" : "Sent"}
                      </span>
                    ) : null}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
        <div ref={bottomRef} />
      </div>
      {detail.incomingRequest ? (
        <div className="grid grid-cols-2 gap-2 border-t border-white/8 p-3">
          <button
            type="button"
            onClick={() => void accept({ conversationId: id })}
            className="tap inline-flex h-11 min-w-0 items-center justify-center rounded-full bg-primary px-3 text-sm font-semibold text-white"
          >
            Accept
          </button>
          <button
            type="button"
            onClick={async () => {
              await ignore({ conversationId: id });
              await navigate({ to: "/messages" });
            }}
            className="tap inline-flex h-11 min-w-0 items-center justify-center rounded-full border border-white/15 px-3 text-sm font-semibold text-white/70"
          >
            Ignore
          </button>
        </div>
      ) : null}
      {detail.ignored ? (
        <p className="border-t border-white/8 p-4 text-center text-sm text-white/40">
          This request was ignored.
        </p>
      ) : null}
      {canWrite ? (
        <form onSubmit={send} className="flex gap-2 border-t border-white/8 p-3">
          <input
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Write a message"
            maxLength={1000}
            className="field-input h-12 min-h-12 min-w-0 flex-1 rounded-full"
          />
          <button
            type="submit"
            disabled={busy || !text.trim()}
            className="tap grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary text-white hover:scale-105 disabled:opacity-40"
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      ) : null}
      <div className="flex justify-center gap-4 px-4 pb-3 text-[11px] font-semibold text-white/35">
        <button type="button" onClick={() => setReportOpen(true)} className="hover:text-white">
          Report
        </button>
        <button
          type="button"
          onClick={async () => {
            await block({ conversationId: id });
            toast.success("Blocked. Their posts and messages are hidden.");
            await navigate({ to: "/messages" });
          }}
          className="hover:text-white"
        >
          Block
        </button>
      </div>
      <ReportDialog
        open={reportOpen}
        title="Report this chat"
        busy={reporting}
        onOpenChange={setReportOpen}
        onSubmit={(reason, details) => void submitReport(reason, details)}
      />
    </div>
  );
}
