import { Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "convex/react";
import { ArrowLeft, BadgeCheck, Check, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { FirstMessageDialog } from "@/components/FirstMessageDialog";
import { MemberAvatar } from "@/components/MemberPhoto";
import { api } from "@/lib/api";
import { actionError } from "@/lib/actionErrors";
import { useNow } from "@/hooks/use-now";
import type { DiscoverPerson } from "@/lib/types";
import { PersonCard } from "./PersonCard";
import { useMessagePerson } from "./useMessagePerson";
import { circleOpeners, postedAgo } from "../../../shared/connect";

interface CircleSummary {
  id: string;
  emoji: string;
  label: string;
  blurb: string;
  joined: boolean;
  members: number;
  nearby: number;
}

interface CirclePost {
  _id: string;
  body: string;
  town: string;
  createdAt: number;
  isMine: boolean;
  author: { _id: string; displayName: string; photo?: string; verified: boolean } | null;
}

interface CircleDetail extends Omit<CircleSummary, "members" | "nearby"> {
  town: string;
  memberCount: number;
  members: DiscoverPerson[];
  posts: CirclePost[];
}

type Result = { status: string; kind?: string; limit?: number | null; conversationId?: string };

function useMembership() {
  const join = useMutation(api.discover.joinCircle);
  const leave = useMutation(api.discover.leaveCircle);
  return async (circle: CircleSummary | CircleDetail, joined: boolean) => {
    try {
      const result = (await (joined ? leave : join)({ circle: circle.id })) as Result;
      const error = actionError(result);
      if (error) toast.error(error.title, { description: error.description });
      else toast.success(joined ? `Left ${circle.label}.` : `Joined ${circle.label}.`);
    } catch {
      toast.error("Not saved", { description: "Please try again." });
    }
  };
}

/** Interest circles: find people through something you both care about. */
export function CirclesMode({ circle }: { circle?: string }) {
  if (circle) return <CircleView id={circle} key={circle} />;
  return <CircleList />;
}

function CircleList() {
  const data = useQuery(api.discover.circles, {}) as
    { max: number; town: string; circles: CircleSummary[] } | null | undefined;
  const toggle = useMembership();
  const joined = data?.circles.filter((item) => item.joined).length ?? 0;

  return (
    <section aria-labelledby="circles-title">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="circles-title" className="text-2xl font-semibold tracking-[-.03em]">
            Interest circles
          </h2>
          <p className="mt-1 text-sm text-white/60">
            Join up to {data?.max ?? 5} circles and meet people through what you love.
          </p>
        </div>
        {data && (
          <p className="text-xs font-semibold text-white/55">
            {joined} of {data.max} joined
          </p>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {data === undefined &&
          Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-32 animate-pulse rounded-2xl bg-white/5" />
          ))}
        {data?.circles.map((item) => (
          <article
            key={item.id}
            className={`flex gap-3 rounded-2xl border p-4 ${item.joined ? "border-primary/35 bg-primary/[.06]" : "border-white/10 bg-[#1c1a19]"}`}
          >
            <Link
              to="/people"
              search={{ mode: "circles", circle: item.id }}
              className="flex min-w-0 flex-1 gap-3"
            >
              <span
                aria-hidden="true"
                className="grid size-10 sm:size-12 shrink-0 place-items-center rounded-2xl bg-white/[.06] text-2xl"
              >
                {item.emoji}
              </span>
              <span className="min-w-0">
                <span className="block font-semibold">{item.label}</span>
                <span className="block text-sm text-white/60">{item.blurb}</span>
                <span className="mt-1.5 block text-xs text-white/45">
                  {item.members} {item.members === 1 ? "member" : "members"}
                  {data.town && item.nearby ? ` · ${item.nearby} in ${data.town}` : ""}
                </span>
              </span>
            </Link>
            <button
              type="button"
              onClick={() => void toggle(item, item.joined)}
              aria-pressed={item.joined}
              aria-label={item.joined ? `Leave ${item.label}` : `Join ${item.label}`}
              className={`tap inline-flex min-h-11 shrink-0 items-center gap-1 self-start rounded-full px-3 text-xs font-semibold ${item.joined ? "bg-primary text-white" : "border border-white/15 text-white/80 hover:bg-white/5"}`}
            >
              {item.joined ? (
                <>
                  <Check className="size-3.5" /> Joined
                </>
              ) : (
                "Join"
              )}
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

function CircleView({ id }: { id: string }) {
  const data = useQuery(api.discover.circle, { circle: id }) as CircleDetail | null | undefined;
  const viewer = useQuery(api.profiles.viewer, {}) as { town?: string } | null | undefined;
  const createPost = useMutation(api.posts.create);
  const reply = useMutation(api.posts.reply);
  const toggle = useMembership();
  const navigate = useNavigate();
  const now = useNow();
  const message = useMessagePerson();
  const [tab, setTab] = useState<"people" | "board">("board");
  const [body, setBody] = useState("");
  const [posting, setPosting] = useState(false);
  const [replyTo, setReplyTo] = useState<CirclePost | null>(null);
  const [replyAnonymous, setReplyAnonymous] = useState(false);
  const [sending, setSending] = useState(false);

  if (data === undefined) return <div className="h-64 animate-pulse rounded-2xl bg-white/5" />;
  if (data === null) {
    return (
      <p className="py-12 text-center text-sm text-white/60">
        This circle doesn't exist.{" "}
        <Link to="/people" search={{ mode: "circles" }} className="text-primary">
          See all circles
        </Link>
      </p>
    );
  }
  const circle = data;

  async function publish() {
    setPosting(true);
    try {
      const result = (await createPost({
        town: viewer?.town || "Namibia",
        body,
        audience: "everyone",
        anonymous: false,
        circle: circle.id,
      })) as Result;
      const error = actionError(result);
      if (error) {
        toast.error(error.title, { description: error.description });
        return;
      }
      setBody("");
      toast.success(`Posted to ${circle.label}.`);
    } catch {
      toast.error("Post not published", { description: "Please try again." });
    } finally {
      setPosting(false);
    }
  }

  async function sendReply(text: string) {
    if (!replyTo) return;
    setSending(true);
    try {
      const result = (await reply({
        postId: replyTo._id,
        body: text,
        anonymous: replyAnonymous,
      })) as Result;
      const error = actionError(result);
      if (error) {
        toast.error(error.title, { description: error.description });
        return;
      }
      setReplyTo(null);
      if (result.conversationId) {
        await navigate({ to: "/messages/$id", params: { id: result.conversationId } });
      }
    } catch {
      toast.error("Message not sent", { description: "Please try again." });
    } finally {
      setSending(false);
    }
  }

  return (
    <section aria-labelledby="circle-title">
      <Link
        to="/people"
        search={{ mode: "circles" }}
        className="my-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-white/60 hover:text-white"
      >
        <ArrowLeft className="size-4" /> All circles
      </Link>
      <div className="rounded-3xl border border-white/10 bg-[radial-gradient(circle_at_100%_0%,rgba(255,79,135,.16),transparent_55%),#1a1a17] p-5">
        <div className="flex items-center gap-4">
          <span
            aria-hidden="true"
            className="grid size-16 shrink-0 place-items-center rounded-2xl bg-white/[.07] text-4xl"
          >
            {circle.emoji}
          </span>
          <div className="min-w-0">
            <h2 id="circle-title" className="text-2xl font-semibold tracking-[-.03em]">
              {circle.label}
            </h2>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-white/50">
              <Users className="size-3.5" /> {circle.memberCount}{" "}
              {circle.memberCount === 1 ? "member" : "members"}
              {circle.joined ? " · including you" : ""}
            </p>
          </div>
        </div>
        <p className="mt-3 text-sm text-white/70">{circle.blurb}</p>
        <button
          type="button"
          onClick={() => void toggle(circle, circle.joined)}
          className={`tap mt-4 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full text-sm font-semibold sm:w-auto sm:px-6 ${circle.joined ? "border border-white/15 text-white/75 hover:bg-white/5" : "bg-primary text-white"}`}
        >
          {circle.joined ? "Leave circle" : `Join ${circle.label}`}
        </button>
      </div>

      <div
        role="tablist"
        aria-label="Circle sections"
        className="mt-4 flex gap-1 border-b border-white/10"
      >
        {(
          [
            ["board", `Board (${circle.posts.length})`],
            ["people", `People (${circle.members.length})`],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className="min-h-11 border-b-2 border-transparent px-3 text-sm font-semibold text-white/55 aria-selected:border-primary aria-selected:text-white"
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "people" ? (
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {circle.members.map((person) => (
            <PersonCard
              key={person._id}
              variant="row"
              person={{
                ...person,
                // "Both into football" says nothing new inside the Football circle.
                interests: person.interests?.filter(
                  (item) => !circle.label.toLowerCase().includes(item.label.toLowerCase()),
                ),
              }}
              now={now}
              onMessage={(target) =>
                message.open(
                  target,
                  circleOpeners(circle.label, target.interests?.find((item) => item.shared)?.label),
                  `You found them in ${circle.label}. Your message goes to their requests.`,
                )
              }
            />
          ))}
          {!circle.members.length && (
            <p className="rounded-2xl border border-white/10 px-5 py-10 text-center text-sm text-white/60 sm:col-span-2">
              {circle.joined
                ? "You're the first one here. Others will see you when they join."
                : "No one here yet. Join and be the first."}
            </p>
          )}
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {circle.joined ? (
            <div className="rounded-2xl border border-white/10 bg-[#1a1a17] p-4">
              <textarea
                value={body}
                onChange={(event) => setBody(event.target.value)}
                maxLength={280}
                rows={2}
                aria-label={`Post to ${circle.label}`}
                placeholder={`Say something to the ${circle.label} circle…`}
                className="field-input min-h-20 w-full resize-none rounded-xl px-4 py-3"
              />
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="text-xs text-white/45">Posted with your name · gone in 24 hours</p>
                <button
                  type="button"
                  disabled={posting || !body.trim()}
                  onClick={() => void publish()}
                  className="tap h-10 rounded-full bg-primary px-5 text-sm font-semibold text-white disabled:opacity-40"
                >
                  {posting ? "Posting…" : "Post"}
                </button>
              </div>
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-white/15 px-5 py-4 text-sm text-white/60">
              Join {circle.label} to post here.
            </p>
          )}
          {circle.posts.map((post) => (
            <article key={post._id} className="rounded-2xl border border-white/10 bg-[#1c1a19] p-4">
              {post.author && (
                <Link
                  to="/profile/$id"
                  params={{ id: post.author._id }}
                  className="flex items-center gap-3"
                >
                  <MemberAvatar
                    src={post.author.photo}
                    name={post.author.displayName}
                    className="size-10 shrink-0 rounded-full"
                  />
                  <span className="min-w-0">
                    <span className="flex items-center gap-1 font-semibold">
                      <span className="truncate">{post.author.displayName}</span>
                      {post.author.verified && (
                        <BadgeCheck className="size-4 shrink-0 fill-primary text-black" />
                      )}
                    </span>
                    <span className="block text-xs text-white/45">
                      {postedAgo(post.createdAt, now)} · {post.town}
                      {post.isMine ? " · You" : ""}
                    </span>
                  </span>
                </Link>
              )}
              <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-white/85 [overflow-wrap:anywhere]">
                {post.body}
              </p>
              {!post.isMine && (
                <button
                  type="button"
                  onClick={() => {
                    setReplyAnonymous(false);
                    setReplyTo(post);
                  }}
                  className="tap mt-3 inline-flex h-10 items-center rounded-full border border-white/15 px-4 text-sm font-semibold text-white/80 hover:bg-white/5"
                >
                  Reply privately
                </button>
              )}
            </article>
          ))}
          {!circle.posts.length && (
            <p className="py-6 text-center text-sm text-white/55">No posts in the last 24 hours.</p>
          )}
        </div>
      )}
      {message.dialog}
      <FirstMessageDialog
        key={replyTo?._id ?? "reply-closed"}
        open={Boolean(replyTo)}
        title={replyTo?.author ? `Reply to ${replyTo.author.displayName}` : "Reply"}
        description={
          replyTo
            ? `Replying to “${replyTo.body.slice(0, 90)}${replyTo.body.length > 90 ? "…" : ""}”`
            : ""
        }
        starters={circleOpeners(circle.label)}
        anonymous={replyAnonymous}
        busy={sending}
        onAnonymousChange={setReplyAnonymous}
        onOpenChange={(open) => {
          if (!open) setReplyTo(null);
        }}
        onSend={(text) => void sendReply(text)}
      />
    </section>
  );
}
