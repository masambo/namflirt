import { createFileRoute, Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "convex/react";
import { MessageCircle, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { isOnline } from "@/lib/presence";
import type { Conversation } from "@/lib/types";
import { MemberAvatar } from "@/components/MemberPhoto";
import { inboxTime } from "../../../shared/connect";

export const Route = createFileRoute("/_authenticated/messages")({ component: MessagesLayout });

function MessagesLayout() {
  const conversations = useQuery(api.conversations.list, {}) as Conversation[] | undefined;
  const accept = useMutation(api.conversations.accept);
  const ignore = useMutation(api.conversations.ignore);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const detail = pathname.startsWith("/messages/");
  const split = detail || Boolean(conversations?.length);
  const [query, setQuery] = useState("");
  const [now, setNow] = useState(Date.now());
  const term = query.trim().toLowerCase();
  const visible = (conversations ?? []).filter(
    (conversation) =>
      !term ||
      conversation.displayName.toLowerCase().includes(term) ||
      conversation.lastMessage?.toLowerCase().includes(term),
  );
  const requests = visible.filter((conversation) => conversation.incomingRequest);
  const filteredChats = visible.filter((conversation) => !conversation.incomingRequest);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(interval);
  }, []);

  async function acceptRequest(id: string) {
    await accept({ conversationId: id });
    await navigate({ to: "/messages/$id", params: { id } });
  }

  async function ignoreRequest(id: string) {
    await ignore({ conversationId: id });
    toast.success("Request ignored.");
  }

  return (
    <main className="page-enter inbox-layout mx-auto max-w-6xl md:p-4 lg:p-6">
      {!detail && <h1 className="sr-only">Chats</h1>}
      <div
        className={`grid h-full min-h-0 overflow-hidden md:rounded-2xl md:border md:border-white/10 md:bg-[#181816] ${split ? "md:grid-cols-[minmax(16rem,32%)_minmax(0,1fr)]" : ""}`}
      >
        <aside
          aria-label="Conversation list"
          className={`min-w-0 overflow-y-auto px-4 py-4 ${detail ? "hidden md:block" : "block"} ${split ? "md:border-r md:border-white/10" : ""}`}
        >
          {split && (
            <div className="relative">
              <label htmlFor="chat-search" className="sr-only">
                Search conversations
              </label>
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/25" />
              <input
                id="chat-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search conversations"
                className="field-input h-11 min-h-11 rounded-full pl-11 pr-11"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-white/35 hover:bg-white/5 hover:text-white"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          )}
          <div className="mt-4 space-y-4">
            {!conversations ? (
              Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="h-20 animate-pulse rounded-2xl bg-white/5" />
              ))
            ) : (
              <>
                {requests.length ? (
                  <section>
                    <h2 className="mb-2 flex items-center gap-2 px-1 text-sm font-semibold">
                      Requests
                      <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[10px] font-black text-white">
                        {requests.length}
                      </span>
                    </h2>
                    <div className="stagger-in space-y-2">
                      {requests.map((conversation) => (
                        <article
                          key={conversation._id}
                          className="rounded-2xl border border-white/10 bg-[#1a1a17] p-3"
                        >
                          <div className="flex items-center gap-3">
                            <ConversationBody conversation={conversation} now={now} />
                          </div>
                          {conversation.post?.mine ? (
                            <p className="mt-2 truncate rounded-lg bg-white/[.04] px-3 py-1.5 text-xs text-white/55">
                              Re: your post “{conversation.post.body || "Photo"}”
                            </p>
                          ) : null}
                          <div className="mt-3 flex gap-2">
                            <button
                              type="button"
                              onClick={() => void acceptRequest(conversation._id)}
                              className="tap rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-white"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => void ignoreRequest(conversation._id)}
                              className="tap rounded-full border border-white/15 px-4 py-1.5 text-xs font-semibold text-white/70"
                            >
                              Ignore
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  </section>
                ) : null}
                <section className="stagger-in space-y-1.5">
                  {filteredChats.length ? (
                    filteredChats.map((conversation) => (
                      <ConversationRow
                        key={conversation._id}
                        conversation={conversation}
                        active={pathname.endsWith(conversation._id)}
                        now={now}
                      />
                    ))
                  ) : term && !requests.length ? (
                    <div className="rounded-2xl border border-white/8 px-5 py-10 text-center">
                      <p className="text-sm font-semibold">No conversations found</p>
                    </div>
                  ) : !requests.length ? (
                    <div className="mx-auto max-w-sm px-5 py-12 text-center">
                      <MessageCircle className="mx-auto h-5 w-5 text-primary" />
                      <h2 className="mt-4 text-xl font-semibold">No conversations yet</h2>
                      <p className="mt-2 text-sm leading-relaxed text-white/60">
                        Reply to a board post to start a conversation.
                      </p>
                      <Link to="/board" className="button-ghost mt-5">
                        Open the board
                      </Link>
                    </div>
                  ) : null}
                </section>
              </>
            )}
          </div>
        </aside>
        {split && (
          <section className={detail ? "min-h-0 min-w-0" : "hidden md:grid md:place-items-center"}>
            {detail ? (
              <Outlet />
            ) : (
              <div className="text-center text-white/25">
                <MessageCircle className="mx-auto h-7 w-7" />
                <p className="mt-3 text-sm text-white/55">
                  {requests.length && !filteredChats.length && !query
                    ? "Accept a request to start chatting"
                    : "Choose a conversation"}
                </p>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}

function ConversationRow({
  conversation,
  active,
  now,
}: {
  conversation: Conversation;
  active: boolean;
  now: number;
}) {
  const unread = conversation.unreadCount ?? 0;
  return (
    <Link
      to="/messages/$id"
      params={{ id: conversation._id }}
      className={`flex items-center gap-3 rounded-2xl border p-3 transition ${
        active
          ? "border-primary/30 bg-primary/[.08]"
          : unread
            ? "border-white/10 bg-white/[.045]"
            : "border-transparent hover:bg-white/[.035]"
      }`}
    >
      <ConversationBody conversation={conversation} now={now} />
    </Link>
  );
}

function ConversationBody({ conversation, now }: { conversation: Conversation; now: number }) {
  const online = !conversation.anonymous && isOnline(conversation.other?.lastActive, now);
  const unread = conversation.unreadCount ?? 0;
  return (
    <>
      <div className="relative h-12 w-12 shrink-0">
        {conversation.anonymous ? (
          <span className="grid h-12 w-12 place-items-center rounded-full bg-white/8 text-sm font-black text-white/70">
            ?
          </span>
        ) : (
          <MemberAvatar
            src={conversation.other?.photos[0]}
            name={conversation.displayName}
            className="h-12 w-12 rounded-full"
          />
        )}
        {online ? (
          <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-[3px] border-[#181816] bg-[#55d89a]" />
        ) : null}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h2 className={`truncate tracking-[-.02em] ${unread ? "font-black" : "font-semibold"}`}>
            {conversation.displayName}
          </h2>
          <time className="shrink-0 text-xs text-white/55">
            {conversation.lastMessageAt ? inboxTime(conversation.lastMessageAt, now) : "New"}
          </time>
        </div>
        <div className="mt-1 flex items-center gap-2">
          <p
            className={`min-w-0 flex-1 truncate text-sm ${unread ? "text-white/80" : "text-white/55"}`}
          >
            {conversation.outgoingRequest ? "Request sent · " : ""}
            {conversation.lastMessage ?? "Start the conversation"}
          </p>
          {unread ? (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[9px] font-black text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </div>
      </div>
    </>
  );
}
