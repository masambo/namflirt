import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useAction, useMutation, useQuery } from "convex/react";
import {
  BadgeCheck,
  ChevronDown,
  ImagePlus,
  Lightbulb,
  Shuffle,
  SquarePen,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { prepareBoardPhoto } from "@/lib/boardPhoto";
import { toast } from "sonner";
import { FirstMessageDialog } from "@/components/FirstMessageDialog";
import { AnonymousSwitch } from "@/components/AnonymousSwitch";
import { MemberAvatar } from "@/components/MemberPhoto";
import { MemberActionsMenu } from "@/components/MemberActionsMenu";
import { ReportDialog, type ReportReason } from "@/components/ReportDialog";
import { api } from "@/lib/api";
import { actionError } from "@/lib/actionErrors";
import type { Profile } from "@/lib/types";
import {
  NAMIBIAN_TOWNS,
  POST_AUDIENCES,
  POST_CHIPS,
  canonicalTown,
  type PostAudience,
  type PostChip,
} from "../../../shared/board";
import {
  POST_PROMPT_COUNT,
  openersFor,
  postPrompt,
  postedAgo,
  timeLeft,
} from "../../../shared/connect";

export const Route = createFileRoute("/_authenticated/board")({ component: Board });

interface BoardAuthor {
  _id: string;
  displayName: string;
  photo?: string;
  verified: boolean;
}

interface BoardPost {
  photoUrl?: string | null;
  chip: string;
  _id: string;
  town: string;
  body: string;
  chipLabel: string;
  audienceLabel: string;
  createdAt: number;
  /** Missing until the backend that sends it is deployed. */
  expiresAt?: number;
  anonymous: boolean;
  isMine: boolean;
  messageCount?: number;
  label: string;
  author: BoardAuthor | null;
}

interface ActionResult {
  status: string;
  kind?: string;
  limit?: number | null;
  conversationId?: string;
}

function Board() {
  const navigate = useNavigate();
  const viewer = useQuery(api.profiles.viewer, {}) as Profile | null | undefined;
  const [town, setTown] = useState("");
  const [ready, setReady] = useState(false);
  const [body, setBody] = useState("");
  const [chip, setChip] = useState<PostChip>();
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState("");
  const [preparing, setPreparing] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const url = photo ? URL.createObjectURL(photo) : "";
    setPreview(url);
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [photo]);
  const [audience, setAudience] = useState<PostAudience>("everyone");
  const [anonymous, setAnonymous] = useState(false);
  const [posting, setPosting] = useState(false);
  const [composing, setComposing] = useState(false);
  const [messagePost, setMessagePost] = useState<BoardPost | null>(null);
  const [messageAnonymous, setMessageAnonymous] = useState(false);
  const [sending, setSending] = useState(false);
  const [reportTarget, setReportTarget] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const [vibe, setVibe] = useState<PostChip | "">("");
  const [promptIndex, setPromptIndex] = useState(() =>
    Math.floor(Math.random() * POST_PROMPT_COUNT),
  );
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const feed = useQuery(api.posts.feed, ready ? { town: town || undefined } : "skip") as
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

  const place = town || "Namibia";
  const vibeCounts = new Map<string, number>();
  for (const post of feed?.posts ?? []) {
    vibeCounts.set(post.chip, (vibeCounts.get(post.chip) ?? 0) + 1);
  }
  const vibes = POST_CHIPS.filter((item) => vibeCounts.has(item.value) || vibe === item.value);
  const visiblePosts = (feed?.posts ?? []).filter((post) => !vibe || post.chip === vibe);
  const vibeLabel = POST_CHIPS.find((item) => item.value === vibe)?.label;
  const prompt = postPrompt(promptIndex, town || viewer?.town);
  const towns = [...NAMIBIAN_TOWNS] as string[];
  if (viewer?.town && !towns.some((item) => item.toLowerCase() === viewer.town?.toLowerCase())) {
    towns.unshift(canonicalTown(viewer.town));
  }

  async function publish() {
    setPosting(true);
    try {
      const fields = {
        town: town || viewer?.town || "",
        body,
        chip,
        audience,
        anonymous,
      };
      const result = (
        photo
          ? await createWithPhoto({ ...fields, photo: await photo.arrayBuffer() })
          : await createPost(fields)
      ) as ActionResult;
      const error = actionError(result);
      if (error) {
        toast.error(error.title, { description: error.description });
        return;
      }
      setBody("");
      setPhoto(null);
      setChip(undefined);
      setComposing(false);
      toast.success(anonymous ? "Posted anonymously." : "Posted to the board.");
    } catch {
      toast.error("Post not published", { description: "Please try again." });
    } finally {
      setPosting(false);
    }
  }

  async function sendMessage(text: string) {
    if (!messagePost) return;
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
      <header className="py-4 md:py-6">
        <h1 className="sr-only">Town board</h1>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <label className="min-w-0 max-w-full">
            <span className="sr-only">Town</span>
            <select
              value={town}
              onChange={(event) => setTown(event.target.value)}
              className="field-input h-11 w-full rounded-full px-4 font-semibold"
            >
              <option value="">All of Namibia</option>
              {towns.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <p className="text-sm text-white/60">
            {feed ? postingLine(feed.postingToday, town) : "Loading the board"}
          </p>
        </div>
      </header>

      {viewer && !viewer.completed ? (
        <section className="mb-4 rounded-2xl border border-primary/25 bg-primary/10 p-4">
          <p className="font-semibold">Finish your profile to post and message.</p>
          <Link to="/onboarding" className="button-primary mt-3 justify-center">
            Finish profile
          </Link>
        </section>
      ) : null}

      <section className="rounded-2xl border border-white/10 bg-[#1a1a17]">
        <button
          type="button"
          aria-expanded={composing}
          aria-controls="board-composer"
          onClick={() => setComposing(!composing)}
          className="flex w-full items-center gap-3 rounded-2xl p-4 text-left font-semibold hover:bg-white/[.025]"
        >
          <SquarePen className="size-5 text-primary" />
          <span className="min-w-0 flex-1">Post to {town || viewer?.town || place}</span>
          <ChevronDown className={`size-4 text-white/55 ${composing ? "rotate-180" : ""}`} />
        </button>
        <fieldset
          disabled={posting}
          id="board-composer"
          hidden={!composing}
          className="min-w-0 border-t border-white/8 px-4 pb-4"
        >
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={280}
            rows={3}
            aria-label="Post text"
            placeholder={photo ? "Add a caption (optional)" : "Write a post in your own words…"}
            className="field-input mt-4 min-h-24 w-full resize-none rounded-xl px-4 py-3"
          />
          {!body.trim() && !photo && (
            <div className="mt-2 flex items-center gap-1 rounded-xl bg-white/[.03] py-1 pl-3 pr-1">
              <Lightbulb className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setBody(prompt)}
                className="min-h-10 min-w-0 flex-1 px-1 text-left text-sm text-white/70 hover:text-white"
              >
                <span className="sr-only">Use this idea: </span>
                {prompt}
              </button>
              <button
                type="button"
                onClick={() => setPromptIndex(promptIndex + 1)}
                aria-label="Show another idea"
                title="Another idea"
                className="grid size-10 shrink-0 place-items-center rounded-full text-white/55 hover:bg-white/5 hover:text-white"
              >
                <Shuffle className="size-4" />
              </button>
            </div>
          )}
          <p className="mt-1 text-right text-[11px] text-white/35" aria-live="polite">
            {body.length > 220 ? `${280 - body.length} left` : ""}
          </p>
          {preview && (
            <img
              src={preview}
              alt="Selected board photo"
              className="mt-3 max-h-64 w-full rounded-xl bg-black/20 object-contain"
            />
          )}
          <div className="mt-2 flex items-center gap-3">
            <input
              ref={photoInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={async (event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                setPreparing(true);
                try {
                  setPhoto(await prepareBoardPhoto(file));
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "Choose another photo.");
                } finally {
                  setPreparing(false);
                }
              }}
            />
            <button
              type="button"
              disabled={preparing}
              onClick={() => photoInput.current?.click()}
              className="button-ghost"
            >
              <ImagePlus className="size-4" />{" "}
              {preparing ? "Preparing photo…" : photo ? "Change photo" : "Add photo"}
            </button>
            {photo && (
              <button
                type="button"
                disabled={preparing}
                onClick={() => setPhoto(null)}
                className="text-sm text-white/70"
              >
                Remove photo
              </button>
            )}
          </div>
          {anonymous && photo && (
            <p className="mt-2 text-sm text-white/70">
              Your name is hidden. People may still recognize you in this photo.
            </p>
          )}
          <details className="mt-3 border-y border-white/10 py-2">
            <summary className="cursor-pointer py-1 text-sm text-white/70">
              Tag and audience (optional)
            </summary>
            <div className="mt-3 flex flex-wrap gap-2">
              {POST_CHIPS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setChip(chip === item.value ? undefined : item.value)}
                  aria-pressed={chip === item.value}
                  className={`tap rounded-full px-3 py-1.5 text-xs font-semibold ${
                    chip === item.value ? "bg-primary text-white" : "bg-white/8 text-white/70"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {POST_AUDIENCES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setAudience(item.value)}
                  aria-pressed={audience === item.value}
                  className={`tap rounded-full border px-3 py-1.5 text-xs font-semibold ${
                    audience === item.value
                      ? "border-primary text-white"
                      : "border-white/10 text-white/50"
                  }`}
                >
                  For {item.label.toLowerCase()}
                </button>
              ))}
            </div>
          </details>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <AnonymousSwitch checked={anonymous} onChange={setAnonymous} disabled={posting} />
            <button
              type="button"
              disabled={posting || preparing || (!body.trim() && !photo)}
              onClick={() => void publish()}
              className="tap inline-flex h-11 shrink-0 items-center rounded-full bg-primary px-5 text-sm font-semibold text-white disabled:opacity-40"
            >
              {posting ? "Posting…" : anonymous ? "Post anonymously" : "Post"}
            </button>
          </div>
        </fieldset>
      </section>

      {vibes.length > 0 && (
        <div
          role="group"
          aria-label="Filter posts by vibe"
          className="-mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]"
        >
          {[{ value: "" as const, label: "All" }, ...vibes].map((item) => {
            const count = item.value ? (vibeCounts.get(item.value) ?? 0) : feed?.posts.length;
            return (
              <button
                key={item.value || "all"}
                type="button"
                aria-pressed={vibe === item.value}
                onClick={() => setVibe(item.value)}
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
            className="rounded-2xl border border-white/10 bg-[#1a1a17] p-4 sm:p-5"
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
                  ?
                </span>
              )}
              <div className="min-w-0 flex-1">
                {post.author ? (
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
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-white/40">
                  {post.chip !== "general" && (
                    <button
                      type="button"
                      onClick={() => setVibe(vibe === post.chip ? "" : (post.chip as PostChip))}
                      title={`Show ${post.chipLabel} posts`}
                      className="rounded-full bg-primary/10 px-2 py-0.5 font-semibold text-primary hover:bg-primary/20"
                    >
                      {post.chipLabel}
                    </button>
                  )}
                  <span>
                    {postedAgo(post.createdAt)} · {post.town}
                    {post.audienceLabel === "Everyone"
                      ? ""
                      : ` · For ${post.audienceLabel.toLowerCase()}`}
                    {post.isMine ? " · You" : ""}
                  </span>
                </p>
              </div>
              {!post.isMine && (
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
                      await removePost({ postId: post._id });
                      toast.success("Post deleted.");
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
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMessageAnonymous(false);
                    setMessagePost(post);
                  }}
                  className="tap inline-flex h-11 min-w-0 items-center justify-center rounded-full bg-primary px-3 text-sm font-semibold text-white"
                >
                  Message
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMessageAnonymous(true);
                    setMessagePost(post);
                  }}
                  className="tap inline-flex h-11 min-w-0 items-center justify-center rounded-full border border-white/15 px-3 text-sm font-semibold text-white/80"
                >
                  Anonymous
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
            <button
              type="button"
              onClick={() => {
                if (vibe) setChip(vibe);
                setComposing(true);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="button-ghost mt-5"
            >
              <SquarePen className="size-4" /> Write a post
            </button>
          </div>
        ) : null}
      </div>

      <FirstMessageDialog
        key={messagePost?._id ?? "closed"}
        starters={messagePost ? openersFor({ chip: messagePost.chip, town: messagePost.town }) : []}
        open={Boolean(messagePost)}
        title={messageAnonymous ? "Message anonymously" : "Message"}
        description={
          messagePost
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

function postingLine(count: number, town: string) {
  const people = count === 1 ? "1 person posting" : `${count} people posting`;
  return town ? `${people} today in ${town}` : `${people} today`;
}
