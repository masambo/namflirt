import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useAction, useMutation, useQuery } from "convex/react";
import {
  BadgeCheck,
  ChevronDown,
  Bot,
  Clock3,
  MapPin,
  MessageCircle,
  VenetianMask,
  Pause,
  Play,
  SquarePen,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BoardComposer, type BoardDraft } from "@/components/BoardComposer";
import { useDemoBoard, type BoardPost } from "@/hooks/use-demo-board";
import { useNow } from "@/hooks/use-now";
import { toast } from "sonner";
import { FirstMessageDialog } from "@/components/FirstMessageDialog";
import { MemberAvatar } from "@/components/MemberPhoto";
import { MemberActionsMenu } from "@/components/MemberActionsMenu";
import { ReportDialog, type ReportReason } from "@/components/ReportDialog";
import { api } from "@/lib/api";
import { actionError } from "@/lib/actionErrors";
import type { Profile } from "@/lib/types";
import { NAMIBIAN_TOWNS, POST_CHIPS, canonicalTown, type PostChip } from "../../../shared/board";
import { openersFor, postedAgo, timeLeft } from "../../../shared/connect";

export const Route = createFileRoute("/_authenticated/board")({ component: Board });

interface ActionResult {
  status: string;
  kind?: string;
  limit?: number | null;
  conversationId?: string;
}

function Board() {
  const [demo, setDemo] = useState(false);
  return <TownBoard key={String(demo)} demo={demo} switchBoard={() => setDemo(!demo)} />;
}

function TownBoard({ demo, switchBoard }: { demo: boolean; switchBoard: () => void }) {
  const navigate = useNavigate();
  const viewer = useQuery(api.profiles.viewer, {}) as Profile | null | undefined;
  const [town, setTown] = useState("");
  const [ready, setReady] = useState(false);
  const [composing, setComposing] = useState(false);
  const [messagePost, setMessagePost] = useState<BoardPost | null>(null);
  const [messageAnonymous, setMessageAnonymous] = useState(false);
  const [sending, setSending] = useState(false);
  const [reportTarget, setReportTarget] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const [vibe, setVibe] = useState<PostChip | "">("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const live = useQuery(api.posts.feed, ready && !demo ? { town: town || undefined } : "skip") as
    { posts: BoardPost[]; postingToday: number; homeTown: string } | undefined;
  const createPost = useMutation(api.posts.create);
  const createWithPhoto = useAction(api.posts.createWithPhoto);
  const removePost = useMutation(api.posts.remove);
  const reply = useMutation(api.posts.reply);
  const blockPost = useMutation(api.posts.block);
  const reportPost = useMutation(api.posts.report);

  useEffect(() => {
    if (ready || !viewer) return;
    setTown(viewer.town ? canonicalTown(viewer.town) : "");
    setReady(true);
  }, [ready, viewer]);

  const now = useNow();
  const place = town || "Namibia";
  const destination = town || viewer?.town || (demo ? "Windhoek" : "");
  const preview = useDemoBoard(
    demo,
    destination,
    composing || Boolean(messagePost) || Boolean(vibe),
  );
  const replyPreview = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (preview.answer) replyPreview.current?.scrollIntoView({ block: "center" });
  }, [preview.answer]);
  const feed = demo ? { posts: preview.posts, postingToday: 0 } : live;
  const posts = feed?.posts.filter((post) => !post.expiresAt || post.expiresAt > now) ?? [];
  const vibeCounts = new Map<string, number>();
  for (const post of posts) {
    vibeCounts.set(post.chip, (vibeCounts.get(post.chip) ?? 0) + 1);
  }
  const vibes = POST_CHIPS.filter((item) => vibeCounts.has(item.value) || vibe === item.value);
  const visiblePosts = posts.filter((post) => !vibe || post.chip === vibe);
  const vibeLabel = POST_CHIPS.find((item) => item.value === vibe)?.label;

  const towns = [...NAMIBIAN_TOWNS] as string[];
  if (viewer?.town && !towns.some((item) => item.toLowerCase() === viewer.town?.toLowerCase())) {
    towns.unshift(canonicalTown(viewer.town));
  }

  function openComposer() {
    if (!destination) {
      toast.info("Choose a town first.");
      return;
    }
    setComposing(true);
  }

  async function publish(fields: BoardDraft, photo: Blob | null) {
    if (demo) {
      preview.publish(fields, photo);
    } else {
      const result = (
        photo
          ? await createWithPhoto({ ...fields, photo: await photo.arrayBuffer() })
          : await createPost(fields)
      ) as ActionResult;
      const error = actionError(result);
      if (error) {
        toast.error(error.title, { description: error.description });
        return false;
      }
      toast.success(fields.anonymous ? "Posted anonymously." : "Posted to the board.");
    }
    setVibe("");
    return true;
  }

  async function sendMessage(text: string) {
    if (!messagePost) return;
    if (demo) {
      preview.respond(messagePost._id, text);
      setMessagePost(null);
      return;
    }
    setSending(true);
    try {
      const result = (await reply({
        postId: messagePost._id,
        body: text,
        anonymous: messageAnonymous,
      })) as ActionResult;
      const error = actionError(result);
      if (error) {
        toast.error(error.title, { description: error.description });
        return;
      }
      setMessagePost(null);
      if (result.conversationId) {
        await navigate({ to: "/messages/$id", params: { id: result.conversationId } });
      }
    } catch {
      toast.error("Message not sent", { description: "Please try again." });
    } finally {
      setSending(false);
    }
  }

  async function submitReport(reason: ReportReason, details: string) {
    if (!reportTarget) return;
    setReporting(true);
    try {
      const result = (await reportPost({
        postId: reportTarget,
        reason,
        details: details || undefined,
      })) as ActionResult;
      const error = actionError(result);
      if (error) toast.error(error.title, { description: error.description });
      else
        toast.success(
          result.status === "already_reported" ? "Report already received." : "Report received.",
        );
      setReportTarget(null);
    } catch {
      toast.error("Report not sent");
    } finally {
      setReporting(false);
    }
  }

  return (
    <main className="page-enter app-page page-width max-w-2xl">
      <header className="py-5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-[1.85rem] font-extrabold tracking-[-.05em]">
            {demo ? "Demo board" : "Town board"}
          </h1>
          <button
            type="button"
            onClick={switchBoard}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-[#ff97b6] hover:bg-white/5"
          >
            <Bot className="size-4" />
            {demo ? "Exit demo" : "Try demo"}
          </button>
        </div>
        {demo ? (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-[#aa93df]/25 bg-[#30243f] p-3 text-sm text-[#ede0ff]">
            <p>Sample posts and scripted replies in {destination}. Only you see this preview.</p>
            {!preview.answer && !vibe && (
              <button
                type="button"
                className="icon-button shrink-0"
                onClick={preview.toggle}
                aria-label={preview.paused ? "Resume demo" : "Pause demo"}
              >
                {preview.paused ? <Play className="size-4" /> : <Pause className="size-4" />}
              </button>
            )}
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <label className="relative min-w-0 max-w-full">
              <span className="sr-only">Town</span>
              <MapPin className="pointer-events-none absolute left-3 top-3.5 size-4 text-primary" />
              <select
                value={town}
                onChange={(event) => {
                  setTown(event.target.value);
                  setVibe("");
                }}
                className="field-input h-11 min-h-11 max-w-full appearance-none rounded-full py-1 pr-9 pl-9 font-semibold"
              >
                <option value="">All of Namibia</option>
                {towns.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-3.5 size-4 text-white/60" />
            </label>
            <p className="text-sm text-white/65">
              {feed ? postingLine(feed.postingToday) : "Loading the board"}
            </p>
          </div>
        )}
      </header>

      {!demo && viewer && !viewer.completed ? (
        <section className="mb-4 rounded-2xl border border-primary/25 bg-primary/10 p-4">
          <p className="font-semibold">Finish your profile to post and message.</p>
          <Link to="/onboarding" className="button-primary mt-3 justify-center">
            Finish profile
          </Link>
        </section>
      ) : null}

      {(demo || viewer?.completed) && (
        <>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={openComposer}
            className="tap flex w-full items-center gap-3 rounded-3xl border border-primary/25 bg-[linear-gradient(110deg,#341e28,#211b1d)] p-4 text-left"
          >
            <MemberAvatar
              src={demo ? undefined : viewer?.photos[0]}
              name={demo ? "You" : viewer?.displayName || "You"}
              className="size-11 shrink-0 rounded-full"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">
                {demo
                  ? "Write a demo post"
                  : destination
                    ? "Post to " + destination
                    : "Select a town to post"}
              </span>
              <span className="mt-1 flex items-center gap-1.5 text-xs text-white/65">
                <Clock3 className="size-3.5" />{" "}
                {demo ? "Local preview only" : "24 hours · Private replies"}
              </span>
            </span>
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-black">
              <SquarePen className="size-5" />
            </span>
          </button>
          <BoardComposer
            open={composing}
            onClose={() => setComposing(false)}
            initialChip={vibe || undefined}
            town={destination}
            name={demo ? "You" : viewer?.displayName || "You"}
            demo={demo}
            onPublish={publish}
          />
        </>
      )}

      {vibes.length > 0 && (
        <div
          role="group"
          aria-label="Filter posts by vibe"
          className="-mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]"
        >
          {[{ value: "" as const, label: "All" }, ...vibes].map((item) => {
            const count = item.value ? (vibeCounts.get(item.value) ?? 0) : posts.length;
            return (
              <button
                key={item.value || "all"}
                type="button"
                aria-pressed={vibe === item.value}
                onClick={() => {
                  setVibe(item.value);
                  preview.clearAnswer();
                }}
                className="tap inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-white/10 px-3 text-xs font-semibold text-white/65 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-white"
              >
                {item.label}
                <span className="opacity-70">{count}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="stagger-in mt-3 space-y-3">
        {!feed
          ? Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="h-40 animate-pulse rounded-[1.6rem] bg-white/5" />
            ))
          : null}
        {visiblePosts.map((post) => (
          <article
            key={post._id}
            className="rounded-3xl border border-white/10 bg-[#1d1b1b] p-4 sm:p-5"
          >
            <div className="flex items-center gap-3">
              {post.author ? (
                <MemberAvatar
                  src={post.author.photo}
                  name={post.author.displayName}
                  className="h-12 w-12 shrink-0 rounded-full"
                />
              ) : (
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white/8 text-sm font-black text-white/70">
                  <VenetianMask className="size-5" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                {demo ? (
                  <p className="truncate font-semibold">
                    {post.label} <span className="ml-1 text-xs text-[#cfb4ff]">Demo</span>
                  </p>
                ) : post.author ? (
                  <Link
                    to="/profile/$id"
                    params={{ id: post.author._id }}
                    className="flex min-w-0 items-center gap-1 font-semibold"
                  >
                    <span className="truncate">{post.author.displayName}</span>
                    {post.author.verified ? (
                      <BadgeCheck className="h-4 w-4 shrink-0 fill-primary text-black" />
                    ) : null}
                  </Link>
                ) : (
                  <p className="truncate font-semibold">{post.label}</p>
                )}
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-white/65">
                  {post.chip !== "general" && (
                    <button
                      type="button"
                      onClick={() => {
                        setVibe(vibe === post.chip ? "" : (post.chip as PostChip));
                        preview.clearAnswer();
                      }}
                      title={`Show ${post.chipLabel} posts`}
                      className="rounded-full bg-primary/10 px-2 py-0.5 font-semibold text-primary hover:bg-primary/20"
                    >
                      {post.chipLabel}
                    </button>
                  )}
                  <span>
                    {postedAgo(post.createdAt, now)} · {post.town}
                    {post.audienceLabel === "Everyone"
                      ? ""
                      : ` · For ${post.audienceLabel.toLowerCase()}`}
                    {post.isMine ? " · You" : ""}
                  </span>
                </p>
              </div>
              {!demo && !post.isMine && (
                <MemberActionsMenu
                  label={`Options for post by ${post.label}`}
                  onReport={() => setReportTarget(post._id)}
                  onBlock={async () => {
                    const result = (await blockPost({ postId: post._id })) as ActionResult;
                    const error = actionError(result);
                    if (error) toast.error(error.title, { description: error.description });
                    else toast.success("Blocked. Their posts and messages are hidden.");
                  }}
                />
              )}
            </div>
            {post.body && (
              <p className="mt-4 whitespace-pre-line text-[15px] leading-relaxed text-white/85 [overflow-wrap:anywhere]">
                {post.body}
              </p>
            )}
            {post.photoUrl && (
              <img
                src={post.photoUrl}
                alt="Photo attached to this post"
                loading="lazy"
                className="mt-3 max-h-[32rem] w-full rounded-xl bg-black/20 object-contain"
              />
            )}
            {post.isMine ? (
              <div className="mt-4 flex items-center justify-between gap-3">
                <p className="text-xs text-white/50">
                  {post.messageCount ?? 0}{" "}
                  {post.messageCount === 1 ? "person messaged" : "people messaged"}
                  {post.expiresAt ? ` · ${timeLeft(post.expiresAt)}` : ""}
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    if (confirmDelete !== post._id) {
                      setConfirmDelete(post._id);
                      return;
                    }
                    setConfirmDelete(null);
                    try {
                      if (demo) preview.remove(post._id);
                      else await removePost({ postId: post._id });
                      if (!demo) toast.success("Post deleted.");
                    } catch {
                      toast.error("Post not deleted", { description: "Please try again." });
                    }
                  }}
                  onBlur={() => setConfirmDelete(null)}
                  className={`inline-flex min-h-9 items-center gap-1 rounded-full px-2 text-xs font-semibold ${
                    confirmDelete === post._id
                      ? "bg-red-500/15 text-red-300"
                      : "text-white/45 hover:text-white"
                  }`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {confirmDelete === post._id ? "Tap again to delete" : "Delete"}
                </button>
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/8 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setMessageAnonymous(false);
                    setMessagePost(post);
                  }}
                  className="tap inline-flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-full bg-primary px-2 text-sm font-bold text-black"
                >
                  <MessageCircle className="size-4" /> Message
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMessageAnonymous(true);
                    setMessagePost(post);
                  }}
                  className="tap inline-flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-full border border-white/15 px-1 text-sm font-semibold text-white/85"
                >
                  <VenetianMask className="size-4" /> Anonymous
                </button>
              </div>
            )}
            {demo && preview.answer?.id === post._id && (
              <div
                className="mt-3 space-y-2 rounded-xl bg-white/5 p-3 text-sm [overflow-wrap:anywhere]"
                ref={replyPreview}
                role="status"
              >
                <p className="text-white/70">You · {preview.answer.text}</p>
                <p>
                  {post.label} · {preview.answer.reply}
                </p>
                <button
                  type="button"
                  className="min-h-10 font-semibold text-[#ff98b6]"
                  onClick={preview.clearAnswer}
                >
                  Close demo reply
                </button>
              </div>
            )}
          </article>
        ))}
        {feed && !visiblePosts.length ? (
          <div className="rounded-[1.6rem] border border-white/10 px-6 py-12 text-center">
            <h2 className="text-xl font-semibold">
              {vibeLabel ? `No ${vibeLabel} posts right now.` : "Nothing on the board yet."}
            </h2>
            <p className="mt-2 text-sm text-white/55">
              Be the first to post in {place}. It's gone in 24 hours.
            </p>
            {(demo || viewer?.completed) && (
              <button
                type="button"
                onClick={() => {
                  openComposer();
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="button-ghost mt-5"
              >
                <SquarePen className="size-4" /> Write a post
              </button>
            )}
          </div>
        ) : null}
      </div>

      <FirstMessageDialog
        key={messagePost?._id ?? "closed"}
        starters={messagePost ? openersFor({ chip: messagePost.chip, town: messagePost.town }) : []}
        open={Boolean(messagePost)}
        title={demo ? "Try a demo message" : messageAnonymous ? "Message anonymously" : "Message"}
        description={
          demo
            ? "You’ll get a scripted reply here. This stays on your device."
            : messagePost
              ? messagePost.body
                ? `Replying to “${messagePost.body.length > 90 ? `${messagePost.body.slice(0, 90)}…` : messagePost.body}”. It lands in ${messagePost.label}'s requests.`
                : `This goes to ${messagePost.label} and lands in their requests.`
              : ""
        }
        anonymous={messageAnonymous}
        busy={sending}
        onAnonymousChange={setMessageAnonymous}
        onOpenChange={(open) => {
          if (!open) setMessagePost(null);
        }}
        onSend={(text) => void sendMessage(text)}
      />
      <ReportDialog
        open={Boolean(reportTarget)}
        title="Report this post"
        busy={reporting}
        onOpenChange={(open) => {
          if (!open) setReportTarget(null);
        }}
        onSubmit={(reason, details) => void submitReport(reason, details)}
      />
    </main>
  );
}

function postingLine(count: number) {
  const people = count === 1 ? "1 person posting" : `${count} people posting`;
  return count ? `${people} today` : "Start today’s conversation";
}
